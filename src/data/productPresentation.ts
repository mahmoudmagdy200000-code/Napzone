import type { Product, ProductColorway } from '../types.js';

// The owner's chosen campaign image stays independent of the displayed assortment.
export const heroImage = '/images/ZK001/gray-urban.webp';
const storefrontProductIds = new Set(['ZK006', 'ZK007', 'ZK008', 'ZK009']);

const galleryViews = [
  'front', 'three-quarter', 'side', 'flat-lay', 'hoodie-detail', 'pants-detail'
];

export const bowColorways: ProductColorway[] = [
  {
    id: 'cream-pink', color: 'Cream / Pink',
    labelAr: 'كريمي ووردي', labelEn: 'Cream & Pink',
    swatches: ['#f1e7d5', '#ee91bc'],
    images: galleryViews.map(view => `/images/ZK006/cream-pink/${view}.webp`)
  },
  {
    id: 'black-pink', color: 'Black / Pink',
    labelAr: 'أسود ووردي', labelEn: 'Black & Pink',
    swatches: ['#191919', '#ee91bc'],
    images: galleryViews.map(view => `/images/ZK006/black-pink/${view}.webp`)
  }
];

/** Owner-supplied photographs, kept separate from price, sizes and inventory. */
export const bowPresentation = {
  name: 'Papillon Bow Set',
  subtitle: 'طقم هودي وبنطلون واسع بتفاصيل الفيونكات',
  description: 'هودي بجيب أمامي وغطاء رأس بلون مختلف، مع بنطلون واسع وفيونكات بارزة. اختار اللون وشوف الطقم من كل الزوايا وتفاصيل كل قطعة.',
  images: bowColorways[0].images,
  colorways: bowColorways
};

export const catworkColorways: ProductColorway[] = [
  {
    id: 'black-lilac', color: 'Black / Lilac',
    labelAr: 'أسود وموف', labelEn: 'Black & Lilac',
    swatches: ['#191919', '#bb91ce'],
    images: ['front', 'three-quarter', 'side', 'flat-lay', 'sweatshirt-detail', 'pants-detail']
      .map(view => `/images/ZK007/black-lilac/${view}.webp`)
  }
];

export const catworkPresentation = {
  name: 'Catwork Lilac Set',
  subtitle: 'طقم سويت شيرت أسود وبنطلون موف واسع',
  description: 'سويت شيرت أسود برقبة دائرية وطبعة موف، مع بنطلون موف واسع بوسط مطاطي وجيوب جانبية. شوف الطقم كامل ومن زوايا مختلفة، وتفاصيل كل قطعة.',
  images: catworkColorways[0].images,
  colorways: catworkColorways
};

export const royalKnitColorways: ProductColorway[] = [
  {id: 'ivory', color: 'Ivory', labelAr: 'أوف وايت', labelEn: 'Ivory', swatches: ['#e8dfcf'], images: ['/images/ZK008/ivory/front.webp']},
  {id: 'grey', color: 'Grey', labelAr: 'رمادي', labelEn: 'Grey', swatches: ['#a3a3a5'], images: ['/images/ZK008/grey/front.webp']},
  {id: 'chocolate', color: 'Chocolate', labelAr: 'بني', labelEn: 'Chocolate', swatches: ['#65382a'], images: ['/images/ZK008/chocolate/front.webp']},
  {id: 'burgundy', color: 'Burgundy', labelAr: 'نبيتي', labelEn: 'Burgundy', swatches: ['#781d36'], images: ['/images/ZK008/burgundy/front.webp']}
];

export const royalKnitPresentation = {
  name: 'Royal Knit Set',
  subtitle: 'طقم جاكيت تريكو بسوستة وبنطلون واسع',
  description: 'طقم من قطعتين بتصميم شتوي أنيق: جاكيت بياقة عالية وسوستة أمامية وتفاصيل بارزة وأزرار معدنية، مع بنطلون واسع بتفاصيل متناسقة عند الأطراف. متاح بأربع درجات ألوان. الإكسسوارات للتنسيق فقط وغير مشمولة في سعر الطقم.',
  images: royalKnitColorways[0].images,
  colorways: royalKnitColorways
};

const fuchsiaColorways: ProductColorway[] = [{
  id: 'fuchsia', color: 'Fuchsia', labelAr: 'فوشيا', labelEn: 'Fuchsia',
  swatches: ['#de367a'],
  images: ['front', 'three-quarter', 'back', 'pants-detail', 'flat-lay']
    .map(view => `/images/ZK009/fuchsia/${view}.webp`)
}];

export const fuchsiaPresentation = {
  name: 'Fuchsia Cargo Set',
  subtitle: 'طقم فوشيا بهودي بسوستة وبنطلون كارجو واسع',
  description: 'هودي بجيبين قدّام وسوستة بنفس لون الطقم، مع بنطلون واسع بوسط مطاطي ورباط وجيوب جانبية كبيرة. خط أبيض رفيع بيحدّد الجيوب وبيكمّل على جانبي البنطلون.',
  images: fuchsiaColorways[0].images,
  colorways: fuchsiaColorways
};

/** Keep curated color galleries when the private catalog connection is enabled. */
export function withProductPresentation(product: Product): Product {
  if (product.id === 'ZK006') return {...product, ...bowPresentation};
  if (product.id === 'ZK007') return {...product, ...catworkPresentation};
  if (product.id === 'ZK008') return {...product, ...royalKnitPresentation};
  if (product.id === 'ZK009') return {...product, ...fuchsiaPresentation};
  return product;
}

/** Only the owner-selected models belong to this launch collection. */
export function storefrontProducts(products: Product[]): Product[] {
  return products.filter(product => storefrontProductIds.has(product.id)).map(withProductPresentation);
}
