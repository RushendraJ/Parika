import { z } from "zod";

import { SECTIONS } from "../models/Product.js";
import { REEL_SECTIONS } from "../models/Reel.js";
import { normalizePhone } from "../utils/phone.js";

const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Invalid id");
const email = z.string().trim().toLowerCase().email("Please enter a valid email").max(255);
const optionalEmail = z.preprocess(
  (v) => (typeof v === "string" && !v.trim() ? undefined : v),
  email.optional(),
);
const phoneField = z
  .string()
  .trim()
  .transform((v) => normalizePhone(v))
  .refine((v) => v !== null, "Please enter a valid 10-digit phone number");
const optionalPhone = z.preprocess(
  (v) => (typeof v === "string" && !v.trim() ? undefined : v),
  phoneField.optional(),
);
const password = z.string().min(8, "Password must be at least 8 characters").max(72);

export const signupSchema = z
  .object({
    fullName: z.string().trim().min(1, "Please enter your name").max(100),
    email: optionalEmail,
    phone: optionalPhone,
    password,
  })
  .refine((d) => Boolean(d.email || d.phone), {
    message: "Please provide an email address or phone number",
  });

export const loginSchema = z
  .object({
    identifier: z.string().trim().min(1).max(255).optional(),
    email: optionalEmail,
    phone: optionalPhone,
    password: z.string().min(1, "Please enter your password").max(72),
  })
  .refine((d) => Boolean(d.identifier || d.email || d.phone), {
    message: "Please enter your email or phone number",
  });

export const googleSchema = z.object({ credential: z.string().min(10) });
export const forgotSchema = z.object({ email });
export const resetSchema = z.object({ token: z.string().min(10), password });

export const sendOtpSchema = z.object({
  phone: phoneField,
});

export const verifyOtpSchema = z.object({
  phone: phoneField,
  otp: z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit OTP"),
  fullName: z.preprocess(
    (v) => (typeof v === "string" && !v.trim() ? undefined : v),
    z.string().trim().min(1).max(100).optional(),
  ),
  email: optionalEmail,
});

export const profileSchema = z.object({
  fullName: z.string().trim().min(1, "Please enter your name").max(100),
  phone: z
    .string()
    .trim()
    .max(20)
    .regex(/^[+\d\s-]*$/, "Phone can only contain digits, spaces, + and -")
    .transform((v) => (v.trim() ? normalizePhone(v) ?? v.trim() : "")),
  city: z.string().trim().max(60),
});

export const productSchema = z
  .object({
    name: z.string().trim().min(1, "Name is required").max(150),
    description: z.string().trim().max(2000).default(""),
    section: z.enum(SECTIONS),
    category: z.string().trim().min(1),
    price: z.coerce.number().int().positive("Price must be at least ₹1"),
    // multipart forms send "" for an empty field
    mrp: z.preprocess((v) => (v === "" || v == null ? null : v), z.coerce.number().int().positive().nullable()),
    stock: z.preprocess(
      (v) => (v === "" || v == null ? 10 : v),
      z.coerce.number().int().min(0, "Inventory cannot be negative"),
    ),
  })
  .refine((d) => d.mrp === null || d.mrp >= d.price, {
    message: "MRP must be greater than or equal to the discounted price",
  });

export const productPatchSchema = z.object({
  inStock: z.preprocess(
    (v) => (v === "true" ? true : v === "false" ? false : v),
    z.boolean().optional(),
  ),
  stock: z.coerce.number().int().min(0, "Inventory cannot be negative").optional(),
  addStock: z.coerce.number().int().optional(),
  price: z.coerce.number().int().positive("Discounted price must be at least ₹1").optional(),
  mrp: z.preprocess(
    (v) => (v === "" ? null : v),
    z.coerce.number().int().positive("MRP must be at least ₹1").nullable().optional(),
  ),
  name: z.string().trim().min(1).max(150).optional(),
  description: z.string().trim().max(2000).optional(),
  section: z.enum(SECTIONS).optional(),
  category: z.string().trim().min(1).optional(),
});

export const productIdBody = z.object({ productId: objectId });
export const quantityBody = z.object({ quantity: z.coerce.number().int().min(0).max(20) });
export const idParam = z.object({ id: objectId });

export const checkoutSchema = z.object({
  fullName: z.string().trim().min(1).max(100),
  phone: z.string().trim().regex(/^[+\d\s-]{10,15}$/, "Enter a valid phone number"),
  addressLine: z.string().trim().min(5).max(300),
  city: z.string().trim().min(2).max(60),
  state: z.string().trim().min(2).max(60),
  pincode: z.string().trim().regex(/^\d{6}$/, "Enter a valid 6-digit pincode"),
  paymentMethod: z.enum(["cod", "online", "upi"]),
  upiUtr: z.string().trim().max(30).optional(),
});

export const verifyPaymentSchema = z.object({
  orderId: objectId,
  razorpay_order_id: z.string().min(1),
  razorpay_payment_id: z.string().min(1),
  razorpay_signature: z.string().min(1),
});

export const orderStatusSchema = z.object({
  status: z.enum(["confirmed", "paid", "shipped", "delivered", "cancelled"]),
});

export const reelSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(120),
  caption: z.string().trim().max(400).default(""),
  section: z.enum(REEL_SECTIONS).default("all"),
  productId: z.preprocess(
    (v) => (v === "" || v == null ? null : v),
    objectId.nullable().optional(),
  ),
  videoUrl: z.preprocess(
    (v) => (typeof v === "string" && !v.trim() ? undefined : v?.trim()),
    z.string().max(500).optional(),
  ),
  isActive: z.preprocess(
    (v) => (v === "true" ? true : v === "false" ? false : v),
    z.boolean().default(true),
  ),
  sortOrder: z.preprocess(
    (v) => (v === "" || v == null ? 0 : v),
    z.coerce.number().int().default(0),
  ),
});

export const reelPatchSchema = z.object({
  title: z.string().trim().min(1).max(120).optional(),
  caption: z.string().trim().max(400).optional(),
  section: z.enum(REEL_SECTIONS).optional(),
  productId: z.preprocess(
    (v) => (v === "" ? null : v),
    objectId.nullable().optional(),
  ),
  isActive: z.boolean().optional(),
  sortOrder: z.coerce.number().int().optional(),
});
