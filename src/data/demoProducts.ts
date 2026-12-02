import type { Catalog, Product } from '../types';

const models: Array<{id:string; name:string; subtitle:string; category:string; price:number; color:string}> = [
  { id:'ZK001', name:'Urban Zip Set', subtitle:'طقم جاكيت بسوستة وبنطلون واسع', category:'أطقم', price:1399, color:'رمادي' },
  { id:'ZK002', name:'Rose Edition', subtitle:'طقم كاجوال بألوان هادئة', category:'أطقم', price:1399, color:'روز' },
  { id:'ZK003', name:'Mono Street Set', subtitle:'تصميم كاجوال مريح', category:'أطقم', price:1399, color:'أسود' },
  { id:'ZK004', name:'Contrast Edition', subtitle:'طقم بتفاصيل لونية متباينة', category:'أطقم', price:1399, color:'أوف وايت' },
  { id:'ZK005', name:'Studio Set', subtitle:'ستايل واسع للحركة اليومية', category:'أطقم', price:1399, color:'موف' },
  { id:'ZK006', name:'Everyday Set', subtitle:'طقم يومي بقصة عصرية', category:'أطقم', price:1399, color:'بيج' }
];

export const demoProducts: Product[] = models.map((item, index) => ({
  id:item.id, name:item.name, subtitle:item.subtitle,
  description:'بيانات عرض تجريبية — أضف صور المنتج ووصف الخامة والمقاسات الفعلية داخل Google Sheets قبل الإطلاق.',
  category:item.category, price:item.price, featured:index < 2,
  images:[],
  variants:['6','8','10','12'].map(size => ({
    sku:item.id + '-' + size,
    productId:item.id, color:item.color, size, stock:2
  }))
}));

export const demoCatalog: Catalog = { products:demoProducts, shipping:{} };
