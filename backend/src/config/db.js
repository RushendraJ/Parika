import mongoose from "mongoose";

import { User } from "../models/User.js";
import { env } from "./env.js";

/**
 * Ensures User unique indexes are partial (email/phone) so phone-only or
 * email-only accounts never collide on missing/empty fields.
 */
async function ensureUserIndexes() {
  try {
    await User.updateMany({ phone: "" }, { $unset: { phone: 1 } });
    await User.updateMany({ email: "" }, { $unset: { email: 1 } });
    const indexes = await User.collection.indexes();
    const legacyEmail = indexes.find((idx) => idx.name === "email_1" && !idx.partialFilterExpression);
    if (legacyEmail) {
      await User.collection.dropIndex("email_1");
    }
    await User.syncIndexes();
  } catch (err) {
    console.warn("User index sync note:", err.message);
  }
}

export async function connectDB() {
  mongoose.set("strictQuery", true);
  await mongoose.connect(env.mongoUri);
  console.log(`MongoDB connected: ${mongoose.connection.host}/${mongoose.connection.name}`);
  await ensureUserIndexes();
}
