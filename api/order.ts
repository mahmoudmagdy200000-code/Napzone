import { randomUUID } from 'node:crypto';
import { getCatalog } from './_catalog';
import { ApiError, appendOrder, findOrder, noStore } from './_sheets';

const phoneFormat=/^01[0125]\d{8}$/;
const governorates=['القاهرة','الجيزة','الإسكندرية','القليوبية','الشرقية','الدقهلية','الغربية','المنوفية','البحيرة','كفر الشيخ','دمياط','بورسعيد','الإسماعيلية','السويس','الفيوم','بني سويف','المنيا','أسيوط','سوهاج','قنا','الأقصر','أسوان','البحر الأحمر','الوادي الجديد','مطروح','شمال سيناء','جنوب سيناء'];
const clean=(value:unknown,max:number):string=>typeof value==='string'?value.trim().slice(0,max):'';
const guard=(value:string):string=>/^[=+\-@\t\r]/.test(value)?"'"+value:value;

export default async function handler(req:any,res:any){
  noStore(res);
  if(req.method!=='POST')return res.status(405).json({error:'Method not allowed'});
  if(process.env.ZOKI_CHECKOUT_ENABLED!=='true')return res.status(503).json({error:'استقبال الطلبات لم يتم تفعيله بعد.'});
  if(Number(req.headers['content-length']||0)>10000)return res.status(413).json({error:'Request too large'});
  const body=req.body;
  if(!body||typeof body!=='object'||Array.isArray(body))return res.status(400).json({error:'Invalid order'});
  const key=clean(body.idempotencyKey,80),customer=body.customer,lines=body.lines;
  const name=clean(customer?.name,100),phone=clean(customer?.phone,25).replace(/[\s-]/g,'');
  const address=clean(customer?.address,300),governorate=clean(customer?.governorate,60),notes=clean(customer?.notes,250);
  if(!/^[0-9a-f-]{36}$/i.test(key)||name.length<3||!phoneFormat.test(phone)||address.length<10||!governorates.includes(governorate))
    return res.status(400).json({error:'بيانات الطلب غير مكتملة أو غير صحيحة.'});
  if(!Array.isArray(lines)||lines.length<1||lines.length>15)return res.status(400).json({error:'Invalid cart'});
  const skuSet=new Set<string>();const requested:Array<{sku:string;quantity:number}>=[];
  for(const line of lines){
    if(!line||typeof line.sku!=='string'||!Number.isInteger(line.quantity)||line.quantity<1||line.quantity>15||skuSet.has(line.sku))
      return res.status(400).json({error:'Invalid cart items'});
    skuSet.add(line.sku);requested.push({sku:line.sku,quantity:line.quantity});
  }
  try{
    const previously=await findOrder(key);
    if(previously)return res.status(200).json({orderId:previously,message:'Order previously submitted',duplicate:true});
    const catalog=await getCatalog(),shipping=catalog.shipping[governorate];
    if(typeof shipping!=='number')return res.status(422).json({error:'الشحن غير متاح لهذه المحافظة حاليًا.'});
    const variants=new Map(catalog.products.flatMap(p=>p.variants.map(v=>[v.sku,{product:p,variant:v}] as const)));
    const resolved=requested.map(line=>({...line,found:variants.get(line.sku)}));
    if(resolved.some(line=>!line.found||line.quantity>line.found.variant.stock))
      return res.status(409).json({error:'بعض المقاسات لم تعد متاحة. حدّث السلة من فضلك.'});
    const subtotal=resolved.reduce((sum,line)=>sum+line.found!.product.price*line.quantity,0);
    if(subtotal>250000)return res.status(400).json({error:'Cart total is too high'});
    const orderId='ZK-'+new Date().toISOString().slice(0,10).replace(/-/g,'')+'-'+randomUUID().slice(0,8).toUpperCase();
    const items=resolved.map(line=>({sku:line.sku,quantity:line.quantity,price:line.found!.product.price,productName:line.found!.product.name}));
    const row=[orderId,new Date().toISOString(),key,guard(name),phone,guard(governorate),guard(address),guard(notes),JSON.stringify(items),subtotal,shipping,subtotal+shipping,'PENDING_CONFIRMATION','','',''];
    await appendOrder(row);
    return res.status(201).json({orderId,subtotal,shipping,total:subtotal+shipping,message:'Order received, pending phone confirmation'});
  }catch(error){return res.status(error instanceof ApiError?error.status:503).json({error:'نظام الطلبات غير متاح حاليًا، لم يتم تأكيد الطلب.'});}
}
