import { Router } from "express";

import { adminListReels, createReel, deleteReel, listReels, updateReel } from "../controllers/reelController.js";
import { adminOnly, protect } from "../middleware/auth.js";
import { uploadReelAssets } from "../middleware/upload.js";
import { validate } from "../middleware/validate.js";
import { idParam, reelPatchSchema, reelSchema } from "../validations/schemas.js";

const router = Router();

router.get("/", listReels);
router.get("/admin", protect, adminOnly, adminListReels);
router.post("/", protect, adminOnly, uploadReelAssets, validate(reelSchema), createReel);
router.patch("/:id", protect, adminOnly, validate(idParam, "params"), validate(reelPatchSchema), updateReel);
router.delete("/:id", protect, adminOnly, validate(idParam, "params"), deleteReel);

export default router;
