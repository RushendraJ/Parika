import { CartItem } from "../models/CartItem.js";
import { Product } from "../models/Product.js";
import { WishlistItem } from "../models/WishlistItem.js";
import { removeUpload } from "../middleware/upload.js";
import { ApiError } from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";

/** GET /api/products?section=jewellery|ethnic-wear */
export const listProducts = asyncHandler(async (req, res) => {
  const filter = ["jewellery", "ethnic-wear"].includes(req.query.section) ? { section: req.query.section } : {};
  res.json(await Product.find(filter).sort({ createdAt: 1 }));
});

/** POST /api/products (admin, multipart/form-data with optional `image`) */
export const createProduct = asyncHandler(async (req, res) => {
  const imageUrl = req.file ? `/uploads/${req.file.filename}` : null;
  const stock = req.body.stock ?? 10;
  const product = await Product.create({ ...req.body, stock, inStock: stock > 0, imageUrl });
  res.status(201).json(product);
});

/** PATCH /api/products/:id (admin) - supports editing price, mrp, stock, addStock, metadata & image */
export const updateProduct = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) throw ApiError.notFound("Product not found");

  const { addStock, stock, inStock, price, mrp, ...rest } = req.body;

  const nextPrice = price ?? product.price;
  const nextMrp = mrp !== undefined ? mrp : product.mrp;
  if (nextMrp !== null && nextMrp < nextPrice) {
    throw ApiError.badRequest("MRP must be greater than or equal to the discounted price");
  }

  Object.assign(product, rest);
  if (price !== undefined) product.price = price;
  if (mrp !== undefined) product.mrp = mrp;

  if (addStock !== undefined) {
    const nextStock = Math.max(0, (product.stock ?? 0) + addStock);
    product.stock = nextStock;
    product.inStock = nextStock > 0;
  } else if (stock !== undefined) {
    product.stock = stock;
    product.inStock = stock > 0;
  } else if (inStock !== undefined) {
    product.inStock = inStock;
    if (inStock && (product.stock ?? 0) === 0) {
      product.stock = 1;
    } else if (!inStock) {
      product.stock = 0;
    }
  }

  if (req.file) {
    removeUpload(product.imageUrl);
    product.imageUrl = `/uploads/${req.file.filename}`;
  }

  await product.save();
  res.json(product);
});

/** DELETE /api/products/:id (admin) - also clears it from carts and wishlists. */
export const deleteProduct = asyncHandler(async (req, res) => {
  const product = await Product.findByIdAndDelete(req.params.id);
  if (!product) throw ApiError.notFound("Product not found");
  await Promise.all([
    CartItem.deleteMany({ product: product._id }),
    WishlistItem.deleteMany({ product: product._id }),
  ]);
  removeUpload(product.imageUrl);
  for (const img of product.images ?? []) removeUpload(img);
  res.status(204).end();
});
