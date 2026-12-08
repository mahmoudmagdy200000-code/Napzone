import type { Catalog, Product } from '../types';
import { bowPresentation } from './productPresentation';

/**
 * Preview-only catalog. The published prices and size availability are NOT verified
 * against the workshop; checkout remains disabled until private Sheets setup is complete.
 * Photos are owner-provided references, not proof of ready inventory.
 */
const models: Array<{
  id:string; name:string; subtitle:string; category:string; price:number;
  color:string; images:string[]; description:string
}> = [
  {
    id:'ZK001', name:'Urban Zip Set', subtitle:'طقم رمادي واسع بسوستة وجيوب كارجو',
    category:'أطقم', price:1399, color:'Stone Gray',
    images:['/images/ZK001/gray-urban.webp'],
    description:'ستايل كاجوال واسع بجيوب أمامية وتفاصيل فاتحة. السعر والمقاسات تجريبية لحين تأكيد الخامة والتوفر.'
  },
  {
    id:'ZK002', name:'Pastel Smile Set', subtitle:'طقم أبيض وموف وبنك باستيل',
    category:'أطقم', price:1399, color:'Ivory / Lilac / Pink',
    images:['/images/ZK002/pastel-smile.webp'],
    description:'هودي ملون بتصميم سمايل وبنطلون واسع. السعر والمقاسات تجريبية لحين تأكيد التوفر.'
  },
  {
    id:'ZK003', name:'LOVE Street Set', subtitle:'طقم كاجوال بطبعة LOVE',
    category:'أطقم', price:1399, color:'Pink',
    images:['/images/ZK003/love-pink.webp','/images/ZK003/love-black.webp'],
    description:'طقم بطبعة LOVE مع لونين معروضين في الصور. الصور توضيحية للموديل؛ يجب تأكيد توافر كل لون ومقاس قبل البيع.'
  },
  {
    id:'ZK004', name:'Mother Lace Set', subtitle:'هودي أوف وايت وبنطلون روز برباط',
    category:'أطقم', price:1399, color:'Ivory / Rose',
    images:['/images/ZK004/mother-lace.webp'],
    description:'هودي أوف وايت مع جيب روز وتفاصيل رباط على البنطلون. السعر والمقاسات تحت التأكيد.'
  },
  {
    id:'ZK005', name:'Rage Pink Set', subtitle:'طقم أسود وفوشيا برسومات جريئة',
    category:'أطقم', price:1399, color:'Black / Pink',
    images:['/images/ZK005/rage-pink.webp'],
    description:'ستايل ستريت وير بطبعة جريئة وبنطلون فوشيا واسع. السعر والمقاسات تجريبية.'
  }
];

export const demoProducts: Product[] = models.map((item, index) => ({
  id:item.id,
  name:item.name,
  subtitle:item.subtitle,
  description:item.description,
  category:item.category,
  price:item.price,
  featured:index<2,
  images:item.images,
  variants:['6','8','10','12'].map(size => ({
    sku:item.id+'-'+size,
    productId:item.id,
    color:item.color,
    size,
    stock:2
  }))
}));

// ZK006 was reserved for the next model. No price, sizes or stock are asserted.
demoProducts.push({
  id:'ZK006', ...bowPresentation,
  category:'أطقم', price:0, featured:false, variants:[]
});

export const demoCatalog: Catalog = { products:demoProducts, shipping:{} };
