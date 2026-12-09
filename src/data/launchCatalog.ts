import type { Catalog } from '../types.js';
import { bowPresentation, catworkPresentation } from './productPresentation.js';

const launchSizes = ['6', '8', '10', '12', '14', '16'];

/** Owner-approved prices. Size, availability and delivery are confirmed before dispatch. */
export const launchCatalog: Catalog = {
  orderMode: 'confirmation',
  shipping: {},
  products: [
    {
      id: 'ZK006', ...bowPresentation, category: 'أطقم', price: 1300, featured: false,
      variants: [{
        sku: 'ZK006-CREAM-PINK-REQUEST', productId: 'ZK006', color: 'Cream / Pink',
        size: 'اختاري المقاس', stock: null, requestSize: true, sizeOptions: [...launchSizes]
      }]
    },
    {
      id: 'ZK007', ...catworkPresentation, category: 'أطقم', price: 1100, featured: false,
      variants: [{
        sku: 'ZK007-BLACK-LILAC-REQUEST', productId: 'ZK007', color: 'Black / Lilac',
        size: 'اختاري المقاس', stock: null, requestSize: true, sizeOptions: [...launchSizes]
      }]
    }
  ]
};
