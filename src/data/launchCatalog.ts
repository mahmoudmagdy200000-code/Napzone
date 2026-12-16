import type { Catalog } from '../types.js';
import { bowPresentation, catworkPresentation, royalKnitPresentation, fuchsiaPresentation } from './productPresentation.js';

const launchSizes = ['6', '8', '10', '12', '14', '16'];

/** Owner-approved prices. Size availability and delivery coverage are confirmed before dispatch. */
export const launchCatalog: Catalog = {
  orderMode: 'confirmation',
  // Current Zoki customer fees, charged once per order; not a contracted carrier tariff.
  // Reviewed on 2026-12-09. Research and update notes: docs/shipping-rates.md.
  shipping: {
    'القاهرة': 120, 'الجيزة': 120, 'القليوبية': 120, 'الشرقية': 120,
    'الإسكندرية': 130, 'الدقهلية': 130, 'الغربية': 130, 'المنوفية': 130,
    'البحيرة': 130, 'كفر الشيخ': 130, 'دمياط': 130, 'بورسعيد': 130,
    'الإسماعيلية': 130, 'السويس': 130,
    'الفيوم': 150, 'بني سويف': 150, 'المنيا': 150, 'أسيوط': 150,
    'سوهاج': 170, 'قنا': 170, 'الأقصر': 170, 'أسوان': 170,
    'البحر الأحمر': 170, 'مطروح': 170,
    'الوادي الجديد': 190, 'شمال سيناء': 190, 'جنوب سيناء': 190
  },
  products: [
    {
      id: 'ZK006', ...bowPresentation, category: 'أطقم', price: 1300, featured: false,
      variants: [{
        sku: 'ZK006-CREAM-PINK-REQUEST', productId: 'ZK006', color: 'Cream / Pink',
        size: 'اختاري المقاس', stock: null, requestSize: true, sizeOptions: [...launchSizes]
      }, {
        sku: 'ZK006-BLACK-PINK-REQUEST', productId: 'ZK006', color: 'Black / Pink',
        size: 'اختاري المقاس', stock: null, requestSize: true, sizeOptions: [...launchSizes]
      }]
    },
    {
      id: 'ZK007', ...catworkPresentation, category: 'أطقم', price: 1100, featured: false,
      variants: [{
        sku: 'ZK007-BLACK-LILAC-REQUEST', productId: 'ZK007', color: 'Black / Lilac',
        size: 'اختاري المقاس', stock: null, requestSize: true, sizeOptions: [...launchSizes]
      }]
    },
    {
      id: 'ZK008', ...royalKnitPresentation, category: 'أطقم', price: 1100, featured: false,
      variants: [{
        sku: 'ZK008-IVORY-REQUEST', productId: 'ZK008', color: 'Ivory',
        size: 'اختاري المقاس', stock: null, requestSize: true, sizeOptions: [...launchSizes]
      }, {
        sku: 'ZK008-GREY-REQUEST', productId: 'ZK008', color: 'Grey',
        size: 'اختاري المقاس', stock: null, requestSize: true, sizeOptions: [...launchSizes]
      }, {
        sku: 'ZK008-CHOCOLATE-REQUEST', productId: 'ZK008', color: 'Chocolate',
        size: 'اختاري المقاس', stock: null, requestSize: true, sizeOptions: [...launchSizes]
      }, {
        sku: 'ZK008-BURGUNDY-REQUEST', productId: 'ZK008', color: 'Burgundy',
        size: 'اختاري المقاس', stock: null, requestSize: true, sizeOptions: [...launchSizes]
      }]
    },
    {
      id: 'ZK009', ...fuchsiaPresentation, category: 'أطقم', price: 1300, featured: false,
      variants: [{
        sku: 'ZK009-FUCHSIA-REQUEST', productId: 'ZK009', color: 'Fuchsia',
        size: 'اختاري المقاس', stock: null, requestSize: true, sizeOptions: [...launchSizes]
      }]
    }
  ]
};
