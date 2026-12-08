import type { Product, ProductColorway } from '../types.js';

// The owner's chosen campaign image stays independent of the displayed assortment.
export const heroImage = '/images/ZK001/gray-urban.webp';
const storefrontProductIds = new Set(['ZK006', 'ZK007']);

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

/** Keep curated color galleries when the private catalog connection is enabled. */
export function withProductPresentation(product: Product): Product {
  if (product.id === 'ZK006') return {...product, ...bowPresentation};
  if (product.id === 'ZK007') return {...product, ...catworkPresentation};
  return product;
}

/** Only the two owner-selected models belong to this launch collection. */
export function storefrontProducts(products: Product[]): Product[] {
  return products.filter(product => storefrontProductIds.has(product.id)).map(withProductPresentation);
}
