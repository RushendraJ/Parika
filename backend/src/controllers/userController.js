import { User } from "../models/User.js";
import { ApiError } from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";

/** GET /api/users/me */
export const getProfile = (req, res) => res.json({ user: req.user });

/** PUT /api/users/me */
export const updateProfile = asyncHandler(async (req, res) => {
  const { fullName, phone, city } = req.body;
  if (phone) {
    const existing = await User.findOne({ phone, _id: { $ne: req.user._id } });
    if (existing) throw ApiError.conflict("This phone number is already linked to another account");
  }
  req.user.fullName = fullName;
  req.user.phone = phone || undefined;
  req.user.city = city;
  await req.user.save();
  res.json({ user: req.user });
});
