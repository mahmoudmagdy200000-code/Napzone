export interface ProductVariant {
  sku: string;
  productId: string;
  color: string;
  size: string;
  /** null means availability must be confirmed, never an asserted stock count. */
  stock: number | null;
  requestSize?: boolean;
  /** Approved choices for a size-request variant; availability is confirmed separately. */
  sizeOptions?: string[];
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
  orderMode?: 'confirmation' | 'stock';
}

export interface CartLine {
  sku: string;
  quantity: number;
  requestedSize?: string;
}

export interface ResolvedCartLine {
  sku: string;
  product: Product;
  variant: ProductVariant;
  quantity: number;
  requestedSize?: string;
}

export interface ConfirmedOrder {
  orderId: string;
  subtotal: number;
  shipping: number | null;
  total: number | null;
  message: string;
  status?: 'PENDING_CONFIRMATION';
  duplicate?: boolean;
}

export const normalizePhone = (value: string): string => value
  .replace(/[٠-٩]/g, digit => String(digit.charCodeAt(0) - 0x0660))
  .replace(/[۰-۹]/g, digit => String(digit.charCodeAt(0) - 0x06f0))
  .replace(/[\s()-]/g, '')
  .replace(/^(?:\+20|0020)/, '0');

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
