export interface ProductVariant {
  sku: string;
  productId: string;
  color: string;
  size: string;
  stock: number;
}

export interface ProductColorway {
  id: string;
  /** Exact color value used by inventory variants. */
  color: string;
  labelAr: string;
  labelEn: string;
  swatches: string[];
  images: string[];
}

export interface Product {
  id: string;
  name: string;
  subtitle: string;
  description: string;
  category: string;
  price: number;
  oldPrice?: number;
  featured: boolean;
  material?: string;
  images: string[];
  colorways?: ProductColorway[];
  variants: ProductVariant[];
}

export interface Catalog {
  products: Product[];
  shipping: Record<string, number>;
}

export interface CartLine {
  sku: string;
  quantity: number;
}

export interface ResolvedCartLine {
  sku: string;
  product: Product;
  variant: ProductVariant;
  quantity: number;
}

export interface ConfirmedOrder {
  orderId: string;
  subtotal: number;
  shipping: number | null;
  total: number | null;
  message: string;
}

export const GOVERNORATES = [
  'القاهرة', 'الجيزة', 'الإسكندرية', 'القليوبية', 'الشرقية',
  'الدقهلية', 'الغربية', 'المنوفية', 'البحيرة', 'كفر الشيخ',
  'دمياط', 'بورسعيد', 'الإسماعيلية', 'السويس', 'الفيوم',
  'بني سويف', 'المنيا', 'أسيوط', 'سوهاج', 'قنا', 'الأقصر',
  'أسوان', 'البحر الأحمر', 'الوادي الجديد', 'مطروح',
  'شمال سيناء', 'جنوب سيناء'
] as const;

export const formatPrice = (price: number): string =>
  new Intl.NumberFormat('en-EG', {maximumFractionDigits: 0}).format(price) + ' ج.م';
