import type { Catalog, Product, ProductVariant } from '../src/types.js';
import { storefrontProducts } from '../src/data/productPresentation.js';
import { launchCatalog } from '../src/data/launchCatalog.js';
import { readCatalogRows } from './_sheets.js';
const text = (value:unknown):string => String(value??'').trim();
const active=(value:unknown)=>value===true || ['TRUE','YES','1'].includes(text(value).toUpperCase());
const money=(value:unknown)=>typeof value==='number'?value:Number(text(value));
const positiveNumber=(value:unknown)=>text(value)!==''&&Number.isFinite(money(value))&&money(value)>=0;

function productImage(input:string):string|undefined{
  if(input.startsWith('/images/') && !input.includes('..') && !input.includes('\\'))return input;
  try{const url=new URL(input);if(url.protocol==='https:')return url.href;}catch{}
  return undefined;
}
export async function getCatalog():Promise<Catalog> {
  // A future Sheets connection is an explicit source switch, not an accidental launch change.
  if(process.env.ZOKI_CATALOG_SOURCE!=='sheets')return structuredClone(launchCatalog);
  return catalogFromRows(await readCatalogRows());
}
export function catalogFromRows(rows:{products:unknown[][];variants:unknown[][];shipping:unknown[][]}):Catalog {
  const variantsByProduct=new Map<string,ProductVariant[]>();
  rows.variants.slice(1).forEach(r=>{
    const [sku,productId,color,size,stock,isActive]=r;
    if(!active(isActive)||!text(sku)||!text(productId)||!text(size)||!positiveNumber(stock))return;
    const value:ProductVariant={sku:text(sku),productId:text(productId),color:text(color),size:text(size),stock:Math.floor(money(stock))};
    variantsByProduct.set(value.productId,[...(variantsByProduct.get(value.productId)||[]),value]);
  });
  const products:Product[]=rows.products.slice(1).flatMap(r=>{
    const [id,name,subtitle,description,category,price,oldPrice,featured,material,images,isActive]=r;
    if(!active(isActive)||!text(id)||!text(name)||!positiveNumber(price)||money(price)===0)return[];
    const parsed=text(images).split(/\r?\n|\s*,\s*/).map(x=>productImage(x.trim())).filter((x):x is string=>Boolean(x));
    return [{
      id:text(id),name:text(name),subtitle:text(subtitle),description:text(description),
      category:text(category),price:money(price),oldPrice:positiveNumber(oldPrice)&&money(oldPrice)>money(price)?money(oldPrice):undefined,
      featured:active(featured),material:text(material),images:parsed,variants:variantsByProduct.get(text(id))||[]
    }];
  });
  const shipping:Record<string,number>={};
  rows.shipping.slice(1).forEach(r=>{if(active(r[2])&&text(r[0])&&positiveNumber(r[1]))shipping[text(r[0])]=money(r[1]);});
  return {products:storefrontProducts(products),shipping};
}
