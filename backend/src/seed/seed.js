import mongoose from "mongoose";

import { connectDB } from "../config/db.js";
import { assertEnv, env } from "../config/env.js";
import { CartItem } from "../models/CartItem.js";
import { Product } from "../models/Product.js";
import { User } from "../models/User.js";
import { WishlistItem } from "../models/WishlistItem.js";

export const bangleProducts = [
  {
    name: "Emerald Meenakari Lotus Kada Pair",
    description: "Hand-painted emerald green meenakari kadas with white lotus motifs and uncut kundan stones.",
    section: "jewellery",
    category: "Bangles",
    price: 1299,
    mrp: 1999,
    imageUrl: "/images/bangles/emerald-lotus-kada-front.jpg",
    images: ["/images/bangles/emerald-lotus-kada-angle.jpg"],
  },
  {
    name: "Ivory Meenakari Lotus Bangle Set (Set of 4)",
    description: "Set of four ivory enamel bangles adorned with gold-outlined lotus florals and kundan work.",
    section: "jewellery",
    category: "Bangles",
    price: 1799,
    mrp: 2799,
    imageUrl: "/images/bangles/ivory-lotus-bangle-set4.jpg",
    images: [],
  },
  {
    name: "Ivory Meenakari Lotus Kada Pair",
    description: "Ivory white meenakari kada pair featuring delicate lotus patterns and sparkling kundan stones.",
    section: "jewellery",
    category: "Bangles",
    price: 1299,
    mrp: 1999,
    imageUrl: "/images/bangles/ivory-lotus-kada-front.jpg",
    images: ["/images/bangles/ivory-lotus-kada-angle.jpg"],
  },
  {
    name: "Royal Polki Medallion Kada Pair",
    description: "Gold-tone hinged kadas with square-cut polki grid, round statement medallions, and pearl-beaded edges.",
    section: "jewellery",
    category: "Bangles",
    price: 1499,
    mrp: 2299,
    imageUrl: "/images/bangles/gold-polki-medallion-kada.jpg",
    images: [],
  },
  {
    name: "Ruby & Polki Medallion Kada Pair",
    description: "Regal gold kadas set with ruby-red medallions, uncut polki grid work, and pearl-beaded borders.",
    section: "jewellery",
    category: "Bangles",
    price: 1599,
    mrp: 2499,
    imageUrl: "/images/bangles/ruby-polki-medallion-kada.jpg",
    images: [],
  },
  {
    name: "Kundan Floral Jaali Paisley Kada Pair",
    description: "Openwork gold kadas crafted with floral and paisley kundan motifs and pearl edging.",
    section: "jewellery",
    category: "Bangles",
    price: 1399,
    mrp: 2199,
    imageUrl: "/images/bangles/kundan-jaali-paisley-front.jpg",
    images: ["/images/bangles/kundan-jaali-paisley-angle.jpg"],
  },
  {
    name: "Emerald & Ruby Navratan Polki Bangle Pair",
    description: "Gold kundan bangles alternating emerald green and ruby pink stones with delicate pearl borders.",
    section: "jewellery",
    category: "Bangles",
    price: 1199,
    mrp: 1899,
    imageUrl: "/images/bangles/emerald-ruby-polki-front.jpg",
    images: ["/images/bangles/emerald-ruby-polki-angle.jpg"],
  },
  {
    name: "Ruby Pink Polki Diamond Bangle Pair",
    description: "Vibrant ruby-pink diamond-cut stones framed by white kundan work and pearl-beaded edges.",
    section: "jewellery",
    category: "Bangles",
    price: 1149,
    mrp: 1799,
    imageUrl: "/images/bangles/ruby-pink-polki-bangle.jpg",
    images: [],
  },
  {
    name: "Classic White Polki Lattice Bangle Pair",
    description: "Timeless clear polki lattice bangles in gold finish bordered with lustrous seed pearls.",
    section: "jewellery",
    category: "Bangles",
    price: 1099,
    mrp: 1699,
    imageUrl: "/images/bangles/white-polki-lattice-front.jpg",
    images: ["/images/bangles/white-polki-lattice-angle.jpg"],
  },
];

// Starter catalogue
const baseProducts = [
  ["Kundan Choker Necklace Set", "Gold-tone kundan choker with matching earrings.", "jewellery", "Necklaces", 1499, 2499],
  ["Pearl Layered Rani Haar", "Three-layer pearl haar for festive wear.", "jewellery", "Necklaces", 1899, 2999],
  ["Chandbali Earrings", "Pink stone chandbalis with pearl drops.", "jewellery", "Earrings", 699, 1199],
  ["Peacock Jhumka with Ear Chain", "Enamel peacock jhumkas with pearl ear chain.", "jewellery", "Earrings", 899, 1499],
  ["Polki Maang Tikka", "Bridal polki tikka with pearl hangings.", "jewellery", "Maang Tikka", 549, 899],
  ["Emerald Cocktail Ring", "Adjustable statement ring with green stone.", "jewellery", "Rings", 399, 699],
  ["Bridal Jewellery Set", "Necklace, earrings, tikka and nath set.", "jewellery", "Bridal Sets", 4999, 7999],
  ["Banarasi Silk Saree", "Maroon banarasi silk with zari border.", "ethnic-wear", "Sarees", 3499, 5499],
  ["Georgette Party Saree", "Lightweight georgette with sequin work.", "ethnic-wear", "Sarees", 2199, 3299],
  ["Embroidered Palazzo Suit", "Cotton suit with palazzo and dupatta.", "ethnic-wear", "Suits", 1799, 2799],
  ["Bridal Lehenga Choli", "Heavy embroidered lehenga with net dupatta.", "ethnic-wear", "Lehengas", 8999, 13999],
  ["Printed Cotton Kurti", "Everyday A-line kurti.", "ethnic-wear", "Kurtis", 699, 1099],
  ["Zari Dupatta", "Chanderi dupatta with zari border.", "ethnic-wear", "Dupattas", 599, 999],
  ["Flared Anarkali Gown", "Floor-length anarkali with gota work.", "ethnic-wear", "Anarkalis", 2799, 4299],
].map(([name, description, section, category, price, mrp]) => ({ name, description, section, category, price, mrp }));

const products = [...baseProducts, ...bangleProducts];

async function syncBangles() {
  const placeholder = await Product.findOneAndDelete({
    name: "Antique Gold Kada Pair",
    category: "Bangles",
    imageUrl: null,
  });
  if (placeholder) {
    await Promise.all([
      CartItem.deleteMany({ product: placeholder._id }),
      WishlistItem.deleteMany({ product: placeholder._id }),
    ]);
    console.log("Replaced placeholder Antique Gold Kada Pair.");
  }

  for (const item of bangleProducts) {
    await Product.updateOne(
      { name: item.name },
      {
        $set: {
          description: item.description,
          section: item.section,
          category: item.category,
          imageUrl: item.imageUrl,
          images: item.images,
        },
        $setOnInsert: {
          price: item.price,
          mrp: item.mrp,
          stock: 10,
          inStock: true,
        },
      },
      { upsert: true },
    );
  }
  console.log(`Synced ${bangleProducts.length} bangle products with unique photos.`);
}

async function seedAdmin() {
  if (!env.adminEmail) return console.log("ADMIN_EMAIL not set - skipping admin account.");
  let admin = await User.findOne({ email: env.adminEmail });
  if (admin) {
    admin.role = "admin";
    await admin.save();
    return console.log(`Existing account ${env.adminEmail} is now an admin.`);
  }
  if (env.adminPassword.length < 8) {
    return console.log("ADMIN_PASSWORD (8+ chars) not set - admin account not created. Sign up in the app instead; ADMIN_EMAIL gets admin automatically.");
  }
  admin = new User({ email: env.adminEmail, fullName: env.adminName, role: "admin" });
  await admin.setPassword(env.adminPassword);
  await admin.save();
  console.log(`Admin account created: ${env.adminEmail}`);
}

async function run() {
  assertEnv();
  await connectDB();

  if (process.argv.includes("--destroy")) {
    await Promise.all([Product.deleteMany(), CartItem.deleteMany(), WishlistItem.deleteMany()]);
    console.log("Products, carts and wishlists removed.");
  } else if (process.argv.includes("--sync-bangles")) {
    await syncBangles();
  } else {
    if ((await Product.countDocuments()) === 0) {
      await Product.insertMany(products);
      console.log(`Inserted ${products.length} products.`);
    } else {
      console.log("Products already exist - skipping product seed.");
    }
    await seedAdmin();
  }
  await mongoose.disconnect();
}

run().catch(async (err) => {
  console.error(err);
  await mongoose.disconnect();
  process.exit(1);
});
