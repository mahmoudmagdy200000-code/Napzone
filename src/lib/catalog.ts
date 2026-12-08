import type { Catalog, CartLine, Product, ResolvedCartLine } from '../types';
import { demoCatalog } from '../data/demoProducts';
import { storefrontProducts } from '../data/productPresentation';

export interface CatalogResult {
  catalog: Catalog;
  demo: boolean;
  issue?: string;
}

function isProduct(input: unknown): input is Product {
  if (!input || typeof input !== 'object') return false;
  const item = input as Partial<Product>;
  return typeof item.id === 'string' && typeof item.name === 'string'
    && typeof item.price === 'number' && Number.isFinite(item.price)
    && Array.isArray(item.variants) && Array.isArray(item.images);
}

export async function fetchCatalog(preview = false): Promise<CatalogResult> {
  try {
    const response = await fetch('/api/catalog', {cache:'no-store'});
    if (!response.ok) throw new Error('Catalog service is unavailable');
    const data: unknown = await response.json();
    if (!data || typeof data !== 'object') throw new Error('Invalid catalog response');
    const candidate = data as Partial<Catalog>;
    if (!Array.isArray(candidate.products)) throw new Error('Missing products');
    const products = storefrontProducts(candidate.products.filter(isProduct));
    return {
      catalog: {
        // A display preview may fill missing cards; only the API enables ordering.
        products: preview
          ? demoCatalog.products.map(product => products.find(item => item.id === product.id) || {...product, variants: []})
          : products,
        shipping: candidate.shipping && typeof candidate.shipping === 'object'
          ? Object.fromEntries(Object.entries(candidate.shipping)
            .filter(([,fee]) => typeof fee === 'number' && Number.isFinite(fee) && fee >= 0)) : {},
        orderMode: candidate.orderMode === 'confirmation' ? 'confirmation' : 'stock'
      },
      demo: (candidate as Partial<Catalog> & {checkoutEnabled?:boolean}).checkoutEnabled!==true
    };
  } catch {
    return {
      catalog:demoCatalog, demo:true,
      issue:'تعذر الاتصال بنظام الطلبات حاليًا. حاول مرة أخرى بعد قليل.'
    };
  }
}

export const cartLineKey = (line: Pick<CartLine, 'sku' | 'requestedSize'>): string =>
  line.sku + ':' + (line.requestedSize || '').trim().replace(/\s+/g, ' ').toLowerCase();

export function resolveCart(lines: CartLine[], products: Product[]): ResolvedCartLine[] {
  const variants = new Map<string, {product:Product; variant:Product['variants'][number]}>();
  products.forEach(product => product.variants.forEach(variant => {
    variants.set(variant.sku, {product, variant});
  }));
  return lines.flatMap(line => {
    const found = variants.get(line.sku);
    if (!found || !Number.isInteger(line.quantity) || line.quantity < 1 || line.quantity > 15) return [];
    const requestedSize = line.requestedSize?.trim().replace(/\s+/g, ' ');
    if (found.variant.requestSize && (!requestedSize || requestedSize.length > 40)) return [];
    return [{sku:line.sku, quantity:line.quantity, requestedSize, ...found}];
  });
}
