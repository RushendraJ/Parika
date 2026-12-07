import crypto from "node:crypto";
import { OAuth2Client } from "google-auth-library";

import { env } from "../config/env.js";
import { PhoneOtp } from "../models/PhoneOtp.js";
import { User } from "../models/User.js";
import { sendPasswordResetEmail } from "../services/mailer.js";
import {
  checkTwilioVerifyOtp,
  sendOtpSms,
  sendTwilioVerifyOtp,
  smsConfigured,
  twilioVerifyConfigured,
} from "../services/sms.js";
import { ApiError } from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { normalizePhone } from "../utils/phone.js";
import { randomToken, sha256, signToken } from "../utils/token.js";

const isAdminEmail = (email) => Boolean(env.adminEmail && email === env.adminEmail);
const isAdminPhone = (phone) => Boolean(phone && env.adminPhones.includes(phone));
const roleFor = (email, phone) => (isAdminEmail(email) || isAdminPhone(phone) ? "admin" : "user");
const session = (user) => ({ token: signToken(user._id), user });

/** POST /api/auth/phone/send-otp */
export const sendPhoneOtp = asyncHandler(async (req, res) => {
  if (!smsConfigured()) {
    throw new ApiError(
      503,
      "SMS OTP service is not configured yet. Add Twilio, Fast2SMS, or MSG91 credentials in backend/.env.",
    );
  }

  const { phone } = req.body;
  const existing = await User.exists({ phone });

  if (twilioVerifyConfigured()) {
    try {
      await sendTwilioVerifyOtp(phone);
    } catch (err) {
      console.error("Twilio Verify send error:", err?.message || err);
      throw new ApiError(502, err?.message || "Could not send OTP SMS to your mobile number.");
    }
  } else {
    const otp = String(crypto.randomInt(100000, 1000000));
    await PhoneOtp.findOneAndUpdate(
      { phone },
      {
        phone,
        otpHash: sha256(otp),
        attempts: 0,
        expiresAt: new Date(Date.now() + 5 * 60 * 1000),
      },
      { upsert: true, new: true },
    );

    try {
      await sendOtpSms(phone, otp);
    } catch (err) {
      console.error("SMS send error:", err?.message || err);
      throw new ApiError(502, err?.message || "Could not send OTP SMS to your mobile number.");
    }
  }

  res.json({
    ok: true,
    isNewUser: !existing,
    isAdminPhone: isAdminPhone(phone),
  });
});

/** POST /api/auth/phone/verify-otp */
export const verifyPhoneOtp = asyncHandler(async (req, res) => {
  const { phone, otp, fullName, email } = req.body;

  if (twilioVerifyConfigured()) {
    let valid = false;
    try {
      valid = await checkTwilioVerifyOtp(phone, otp);
    } catch (err) {
      console.error("Twilio Verify check error:", err?.message || err);
      throw new ApiError(502, err?.message || "Could not verify OTP right now.");
    }
    if (!valid) {
      throw ApiError.unauthorized("Invalid or expired OTP. Please check and try again.");
    }
  } else {
    const record = await PhoneOtp.findOne({ phone });

    if (!record || record.expiresAt <= new Date()) {
      throw ApiError.unauthorized("OTP has expired or was not requested. Please request a new OTP.");
    }

    if (record.attempts >= 5) {
      await record.deleteOne();
      throw ApiError.badRequest("Too many incorrect attempts. Please request a new OTP.");
    }

    const submittedHash = Buffer.from(sha256(otp), "hex");
    const expectedHash = Buffer.from(record.otpHash, "hex");
    const match =
      submittedHash.length === expectedHash.length && crypto.timingSafeEqual(submittedHash, expectedHash);

    if (!match) {
      record.attempts += 1;
      await record.save();
      throw ApiError.unauthorized("Invalid OTP. Please check and try again.");
    }

    await record.deleteOne();
  }

  const adminMatch = isAdminPhone(phone);
  let user = await User.findOne({ phone });

  if (!user) {
    if (email && (await User.exists({ email }))) {
      throw ApiError.conflict("An account with this email already exists");
    }
    user = await User.create({
      fullName: fullName || (adminMatch ? env.adminName : ""),
      phone,
      ...(email ? { email } : {}),
      role: roleFor(email, phone),
    });
  } else {
    let changed = false;
    if (adminMatch && user.role !== "admin") {
      user.role = "admin";
      changed = true;
    }
    if (fullName && !user.fullName) {
      user.fullName = fullName;
      changed = true;
    }
    if (changed) await user.save();
  }

  res.json(session(user));
});

/** POST /api/auth/signup */
export const signup = asyncHandler(async (req, res) => {
  const { fullName, email, phone, password } = req.body;
  if (email && (await User.exists({ email }))) {
    throw ApiError.conflict("An account with this email already exists");
  }
  if (phone && (await User.exists({ phone }))) {
    throw ApiError.conflict("An account with this phone number already exists");
  }
  const user = new User({
    fullName,
    ...(email ? { email } : {}),
    ...(phone ? { phone } : {}),
    role: roleFor(email, phone),
  });
  await user.setPassword(password);
  await user.save();
  res.status(201).json(session(user));
});

/** POST /api/auth/login */
export const login = asyncHandler(async (req, res) => {
  const { identifier, email, phone, password } = req.body;
  let query;

  if (email) {
    query = { email };
  } else if (phone) {
    query = { phone };
  } else if (identifier) {
    const raw = identifier.trim();
    if (raw.includes("@")) {
      query = { email: raw.toLowerCase() };
    } else {
      const normalized = normalizePhone(raw);
      if (!normalized) throw ApiError.unauthorized("Email/phone or password is incorrect");
      query = { phone: normalized };
    }
  }

  const user = await User.findOne(query).select("+passwordHash");
  if (!user || !(await user.checkPassword(password))) {
    throw ApiError.unauthorized("Email/phone or password is incorrect");
  }
  if ((isAdminEmail(user.email) || isAdminPhone(user.phone)) && user.role !== "admin") {
    user.role = "admin";
    await user.save();
  }
  res.json(session(user));
});

/** POST /api/auth/google - body: { credential } (Google ID token from Google Identity Services) */
export const googleLogin = asyncHandler(async (req, res) => {
  if (!env.googleClientId) throw ApiError.badRequest("Google sign-in is not configured");
  const client = new OAuth2Client(env.googleClientId);
  let payload;
  try {
    const ticket = await client.verifyIdToken({ idToken: req.body.credential, audience: env.googleClientId });
    payload = ticket.getPayload();
  } catch (err) {
    console.error("Google verifyIdToken error:", err?.message || err);
    throw ApiError.unauthorized("Google sign-in failed: " + (err?.message || "Invalid token"));
  }
  if (!payload?.email || !payload.email_verified) throw ApiError.unauthorized("Google account email is not verified");

  const email = payload.email.toLowerCase();
  let user = await User.findOne({ email });
  if (!user) {
    user = await User.create({ email, fullName: payload.name || "", googleId: payload.sub, role: roleFor(email, null) });
  } else if (!user.googleId) {
    user.googleId = payload.sub;
    await user.save();
  }
  res.json(session(user));
});

/** GET /api/auth/me */
export const me = (req, res) => res.json({ user: req.user });

/** POST /api/auth/forgot-password - always answers the same so emails can't be probed. */
export const forgotPassword = asyncHandler(async (req, res) => {
  const user = await User.findOne({ email: req.body.email });
  if (user) {
    const raw = randomToken();
    user.resetTokenHash = sha256(raw);
    user.resetTokenExpires = new Date(Date.now() + 60 * 60 * 1000);
    await user.save();
    const link = `${env.clientUrls[0]}/reset-password?token=${raw}`;
    try {
      await sendPasswordResetEmail(user.email, link);
    } catch (err) {
      console.error("Could not send reset email:", err.message);
    }
  }
  res.json({ message: "If that email has an account, a reset link is on its way." });
});

/** POST /api/auth/reset-password */
export const resetPassword = asyncHandler(async (req, res) => {
  const user = await User.findOne({
    resetTokenHash: sha256(req.body.token),
    resetTokenExpires: { $gt: new Date() },
  }).select("+resetTokenHash +resetTokenExpires");
  if (!user) throw ApiError.badRequest("This reset link is invalid or has expired");
  await user.setPassword(req.body.password);
  user.resetTokenHash = undefined;
  user.resetTokenExpires = undefined;
  await user.save();
  res.json(session(user));
});
