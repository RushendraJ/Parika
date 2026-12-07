import { env } from "../config/env.js";

export function twilioVerifyConfigured() {
  return Boolean(env.sms.twilioSid && env.sms.twilioToken && env.sms.twilioVerifySid);
}

export function smsConfigured() {
  const hasTwilioVerify = twilioVerifyConfigured();
  const hasTwilioSms = Boolean(env.sms.twilioSid && env.sms.twilioToken && env.sms.twilioFrom);
  const hasFast2Sms = Boolean(env.sms.fast2SmsKey);
  const hasMsg91 = Boolean(env.sms.msg91AuthKey && env.sms.msg91TemplateId);
  return hasTwilioVerify || hasTwilioSms || hasFast2Sms || hasMsg91;
}

function twilioAuthHeader() {
  return `Basic ${Buffer.from(`${env.sms.twilioSid}:${env.sms.twilioToken}`).toString("base64")}`;
}

/** Sends a 6-digit OTP via Twilio Verify (works on Twilio Trial with default template). */
export async function sendTwilioVerifyOtp(phone) {
  const res = await fetch(
    `https://verify.twilio.com/v2/Services/${env.sms.twilioVerifySid}/Verifications`,
    {
      method: "POST",
      headers: {
        Authorization: twilioAuthHeader(),
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({ To: phone, Channel: "sms" }),
    },
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.message || `Twilio Verify failed (${res.status})`);
  }
}

/** Verifies a 6-digit OTP via Twilio Verify. */
export async function checkTwilioVerifyOtp(phone, code) {
  const res = await fetch(
    `https://verify.twilio.com/v2/Services/${env.sms.twilioVerifySid}/VerificationCheck`,
    {
      method: "POST",
      headers: {
        Authorization: twilioAuthHeader(),
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({ To: phone, Code: code }),
    },
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 404) return false; // verification expired or not found
    throw new Error(data?.message || `Twilio Verify check failed (${res.status})`);
  }
  return Boolean(data?.valid && data?.status === "approved");
}

/**
 * Sends a 6-digit OTP to the user's mobile number via Twilio Programmable SMS, Fast2SMS, or MSG91.
 */
export async function sendOtpSms(phone, otp) {
  const message = `Your Parika verification OTP is ${otp}. Valid for 5 minutes. Do not share it with anyone.`;

  if (env.sms.twilioSid && env.sms.twilioToken && env.sms.twilioFrom) {
    const body = new URLSearchParams({
      To: phone,
      From: env.sms.twilioFrom,
      Body: message,
    });
    const res = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${env.sms.twilioSid}/Messages.json`,
      {
        method: "POST",
        headers: {
          Authorization: twilioAuthHeader(),
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body,
      },
    );
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data?.message || `Twilio SMS failed (${res.status})`);
    }
    return;
  }

  if (env.sms.fast2SmsKey) {
    const localDigits = phone.replace(/^\+91/, "").replace(/\D/g, "");
    const headers = {
      authorization: env.sms.fast2SmsKey,
      "Content-Type": "application/json",
    };

    const otpRes = await fetch("https://www.fast2sms.com/dev/bulkV2", {
      method: "POST",
      headers,
      body: JSON.stringify({
        route: "otp",
        variables_values: otp,
        numbers: localDigits,
      }),
    });
    const otpData = await otpRes.json().catch(() => ({}));
    if (otpRes.ok && otpData.return !== false) return;

    // If Fast2SMS OTP route isn't approved yet (code 996: website verification pending), try Quick SMS route ("q")
    if (otpData?.status_code === 996) {
      const quickRes = await fetch("https://www.fast2sms.com/dev/bulkV2", {
        method: "POST",
        headers,
        body: JSON.stringify({
          route: "q",
          message,
          language: "english",
          numbers: localDigits,
        }),
      });
      const quickData = await quickRes.json().catch(() => ({}));
      if (quickRes.ok && quickData.return !== false) return;
      throw new Error(quickData?.message || otpData?.message || `Fast2SMS failed (${quickRes.status})`);
    }

    throw new Error(otpData?.message || `Fast2SMS failed (${otpRes.status})`);
  }

  if (env.sms.msg91AuthKey && env.sms.msg91TemplateId) {
    const mobile = phone.replace(/^\+/, "");
    const res = await fetch("https://control.msg91.com/api/v5/otp", {
      method: "POST",
      headers: {
        authkey: env.sms.msg91AuthKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        template_id: env.sms.msg91TemplateId,
        mobile,
        otp,
      }),
    });
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      throw new Error(`MSG91 SMS failed (${res.status}): ${text}`);
    }
    return;
  }

  throw new Error("SMS provider is not configured");
}
