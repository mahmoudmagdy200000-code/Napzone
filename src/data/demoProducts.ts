import type { Catalog, Product } from '../types';
import { bowPresentation, catworkPresentation } from './productPresentation';

/** Preview only: verified prices, sizes and inventory will be added at launch. */
export const demoProducts: Product[] = [
  {
    id: 'ZK006', ...bowPresentation,
    category: 'أطقم', price: 0, featured: false, variants: []
  },
  {
    id: 'ZK007', ...catworkPresentation,
    category: 'أطقم', price: 0, featured: false, variants: []
  }
];

export const demoCatalog: Catalog = {products: demoProducts, shipping: {}};
