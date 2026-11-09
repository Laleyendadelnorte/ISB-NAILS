export type MarketCode = 'do' | 'us' | 've';
export type Market = {
  code: MarketCode;
  name: string;
  locale: string;
  currency: string;
  shippingMinor: number;
  taxBps: number;
  demo: boolean;
  contactEmail: string;
};
export type Variant = {
  id: string;
  sku: string;
  name: string;
  color?: string;
  size?: string;
  priceMinor: number;
  stock: number;
};
export type Product = {
  id: string;
  slug: string;
  name: string;
  description: string;
  category: string;
  image: string;
  images: string[];
  priceMinor: number;
  currency: string;
  stock: number;
  featured: boolean;
  variants: Variant[];
};
export type Course = {
  id: string;
  slug: string;
  title: string;
  description: string;
  image: string;
  level: string;
  modality: string;
  duration: string;
  priceMinor: number;
  currency: string;
  modules: { id: string; title: string; lessons: { id: string; title: string }[] }[];
};
export type User = { id: string; name: string; email: string; role: string; market: MarketCode };
export type CartItem = {
  variantId: string;
  productId: string;
  name: string;
  image: string;
  variantName: string;
  priceMinor: number;
  quantity: number;
  stock: number;
};
export type Cart = {
  items: CartItem[];
  subtotalMinor: number;
  currency: string;
  pricingMode?: 'retail' | 'wholesale';
  minOrderQuantity?: number;
};
export type Order = {
  id: string;
  number: string;
  status: string;
  totalMinor: number;
  currency: string;
  market: MarketCode;
  createdAt: string;
  items: CartItem[];
};
export type Enrollment = {
  id: string;
  courseId: string;
  courseTitle: string;
  courseSlug: string;
  image: string;
  progress: number;
  completedAt: string | null;
  expiresAt: string | null;
  lessons: { id: string; title: string; content: string; completed: boolean }[];
  certificateId?: string;
  expired?: boolean;
};
export type DistributorApplication = {
  id: string;
  businessName: string;
  status: string;
  createdAt?: string;
};
export type Certificate = {
  id: string;
  studentName?: string;
  name?: string;
  courseTitle: string;
  completedAt?: string;
  issuedAt?: string;
  demo?: boolean;
};
