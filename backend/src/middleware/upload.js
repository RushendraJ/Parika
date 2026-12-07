import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import crypto from "node:crypto";
import multer from "multer";

import { ApiError } from "../utils/ApiError.js";

export const uploadDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../uploads");
fs.mkdirSync(uploadDir, { recursive: true });

const ALLOWED_IMAGES = { "image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp" };
const ALLOWED_VIDEOS = {
  "video/mp4": ".mp4",
  "video/webm": ".webm",
  "video/quicktime": ".mov",
  "video/x-m4v": ".m4v",
};

const imageStorage = multer.diskStorage({
  destination: uploadDir,
  filename: (_req, file, cb) => cb(null, `${crypto.randomUUID()}${ALLOWED_IMAGES[file.mimetype] || ".jpg"}`),
});

const reelStorage = multer.diskStorage({
  destination: uploadDir,
  filename: (_req, file, cb) => {
    const ext = ALLOWED_VIDEOS[file.mimetype] || ALLOWED_IMAGES[file.mimetype] || path.extname(file.originalname) || ".mp4";
    cb(null, `reel-${crypto.randomUUID()}${ext}`);
  },
});

/** Single product photo in the `image` field. */
export const uploadProductImage = multer({
  storage: imageStorage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) =>
    ALLOWED_IMAGES[file.mimetype] ? cb(null, true) : cb(ApiError.badRequest("Only JPG, PNG or WebP images are allowed")),
}).single("image");

/** Reel video (`video`, up to 100 MB) and optional poster image (`thumbnail`). */
export const uploadReelAssets = multer({
  storage: reelStorage,
  limits: { fileSize: 100 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.fieldname === "video") {
      return ALLOWED_VIDEOS[file.mimetype]
        ? cb(null, true)
        : cb(ApiError.badRequest("Only MP4, WebM, MOV or M4V video files are allowed"));
    }
    if (file.fieldname === "thumbnail") {
      return ALLOWED_IMAGES[file.mimetype]
        ? cb(null, true)
        : cb(ApiError.badRequest("Thumbnail must be a JPG, PNG or WebP image"));
    }
    return cb(ApiError.badRequest("Unexpected upload field"));
  },
}).fields([
  { name: "video", maxCount: 1 },
  { name: "thumbnail", maxCount: 1 },
]);

export function removeUpload(fileUrl) {
  if (!fileUrl?.startsWith("/uploads/")) return;
  const file = path.join(uploadDir, path.basename(fileUrl));
  fs.promises.unlink(file).catch(() => {});
}
