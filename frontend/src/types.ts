export type Section = "jewellery" | "ethnic-wear";
export type ReelSection = "all" | Section;

export type User = {
  id: string;
  fullName: string;
  email?: string;
  phone?: string;
  city: string;
  role: "user" | "admin";
  createdAt: string;
};

export type Product = {
  id: string;
  name: string;
  description: string;
  section: Section;
  category: string;
  price: number;
  mrp: number | null;
  imageUrl: string | null;
  images?: string[];
  stock?: number;
  inStock: boolean;
  createdAt: string;
};

export type Reel = {
  id: string;
  title: string;
  caption: string;
  section: ReelSection;
  videoUrl: string;
  thumbnailUrl: string | null;
  product: Product | null;
  isActive: boolean;
  sortOrder: number;
  createdAt: string;
};

export type CartLine = { id: string; quantity: number; product: Product };
export type WishlistLine = { id: string; product: Product };

export type OrderItem = { product?: string; name: string; price: number; quantity: number; imageUrl: string | null };

export type OrderUser = {
  id?: string;
  fullName?: string;
  email?: string;
  phone?: string;
};

export type Order = {
  id: string;
  user?: OrderUser | string;
  total: number;
  status: string;
  paymentMethod: "cod" | "online" | "upi";
  razorpayOrderId?: string | null;
  razorpayPaymentId?: string | null;
  upiUtr?: string | null;
  fullName: string;
  phone: string;
  addressLine: string;
  city: string;
  state: string;
  pincode: string;
  items: OrderItem[];
  createdAt: string;
};

export type AuthResponse = { token: string; user: User };
