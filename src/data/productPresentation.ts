import type { Product, ProductColorway } from '../types';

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

/** Keep curated color galleries when the private catalog connection is enabled. */
export function withProductPresentation(product: Product): Product {
  return product.id === 'ZK006' ? {...product, ...bowPresentation} : product;
}
