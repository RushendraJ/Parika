import { removeUpload } from "../middleware/upload.js";
import { Product } from "../models/Product.js";
import { REEL_SECTIONS, Reel } from "../models/Reel.js";
import { ApiError } from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const PRODUCT_FIELDS = "name price mrp imageUrl images inStock stock section category";

/** GET /api/reels?section=jewellery|ethnic-wear */
export const listReels = asyncHandler(async (req, res) => {
  const filter = { isActive: true };
  if (REEL_SECTIONS.includes(req.query.section) && req.query.section !== "all") {
    filter.section = { $in: ["all", req.query.section] };
  }
  const reels = await Reel.find(filter)
    .populate("product", PRODUCT_FIELDS)
    .sort({ sortOrder: 1, createdAt: -1 });
  res.json(reels);
});

/** GET /api/reels/admin (admin) - all reels including hidden/draft ones */
export const adminListReels = asyncHandler(async (_req, res) => {
  const reels = await Reel.find()
    .populate("product", PRODUCT_FIELDS)
    .sort({ sortOrder: 1, createdAt: -1 });
  res.json(reels);
});

/** POST /api/reels (admin) */
export const createReel = asyncHandler(async (req, res) => {
  const videoFile = req.files?.video?.[0];
  const thumbFile = req.files?.thumbnail?.[0];

  const videoUrl = videoFile ? `/uploads/${videoFile.filename}` : req.body.videoUrl;
  if (!videoUrl) {
    throw ApiError.badRequest("Please upload a video file or provide a video URL");
  }

  let product = null;
  if (req.body.productId) {
    const exists = await Product.exists({ _id: req.body.productId });
    if (!exists) throw ApiError.badRequest("Selected product was not found");
    product = req.body.productId;
  }

  const reel = await Reel.create({
    title: req.body.title,
    caption: req.body.caption,
    section: req.body.section,
    videoUrl,
    thumbnailUrl: thumbFile ? `/uploads/${thumbFile.filename}` : null,
    product,
    isActive: req.body.isActive,
    sortOrder: req.body.sortOrder,
  });

  await reel.populate("product", PRODUCT_FIELDS);
  res.status(201).json(reel);
});

/** PATCH /api/reels/:id (admin) */
export const updateReel = asyncHandler(async (req, res) => {
  const reel = await Reel.findById(req.params.id);
  if (!reel) throw ApiError.notFound("Reel not found");

  const { productId, ...rest } = req.body;
  Object.assign(reel, rest);

  if (productId !== undefined) {
    if (productId === null) {
      reel.product = null;
    } else {
      const exists = await Product.exists({ _id: productId });
      if (!exists) throw ApiError.badRequest("Selected product was not found");
      reel.product = productId;
    }
  }

  await reel.save();
  await reel.populate("product", PRODUCT_FIELDS);
  res.json(reel);
});

/** DELETE /api/reels/:id (admin) */
export const deleteReel = asyncHandler(async (req, res) => {
  const reel = await Reel.findByIdAndDelete(req.params.id);
  if (!reel) throw ApiError.notFound("Reel not found");
  removeUpload(reel.videoUrl);
  removeUpload(reel.thumbnailUrl);
  res.status(204).end();
});
