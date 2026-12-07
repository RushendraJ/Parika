import mongoose from "mongoose";

import { cleanJson } from "./plugins.js";

export const REEL_SECTIONS = ["all", "jewellery", "ethnic-wear"];

const reelSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 120 },
    caption: { type: String, trim: true, default: "", maxlength: 400 },
    section: { type: String, enum: REEL_SECTIONS, default: "all", index: true },
    videoUrl: { type: String, required: true, trim: true },
    thumbnailUrl: { type: String, default: null },
    product: { type: mongoose.Schema.Types.ObjectId, ref: "Product", default: null },
    isActive: { type: Boolean, default: true, index: true },
    sortOrder: { type: Number, default: 0 },
  },
  { timestamps: true },
);

cleanJson(reelSchema);

export const Reel = mongoose.model("Reel", reelSchema);
