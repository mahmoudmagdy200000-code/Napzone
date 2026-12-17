import { get, list, put } from '@vercel/blob';
import type { StoredOrder } from './_order-core.js';
import { orderStore, storageReady } from './_order-store.js';

type Email={subject:string;text:string;attachments?:{filename:string;content:string}[]};
type Config={key:string;from:string};
const recipient='zokikids.eg1@gmail.com';
const prefix='production/notifications/email/';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
export function emailConfig(env:NodeJS.ProcessEnv=process.env):Config|null{
  if(env.VERCEL_ENV!=='production'||env.ZOKI_EMAIL_ENABLED!=='true'||!env.RESEND_API_KEY||!env.ZOKI_EMAIL_FROM)return null;
  return {key:env.RESEND_API_KEY,from:env.ZOKI_EMAIL_FROM};
}
export function cairoDay(date:Date):string{
  const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Cairo',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(date);
  return ['year','month','day'].map(type=>parts.find(p=>p.type===type)?.value).join('-');
}
export function previousDay(now:Date):string{
  const date=new Date(cairoDay(now)+'T00:00:00Z');date.setUTCDate(date.getUTCDate()-1);return date.toISOString().slice(0,10);
}
const clean=(v:unknown)=>String(v??'').replace(/[\u0000-\u001f\u007f]/g,' ').trim();
const money=(v:number|null)=>v===null?'بانتظار التأكيد':v.toFixed(0)+' ج.م';
export function orderEmail(o:StoredOrder):Email{
  const date=new Intl.DateTimeFormat('ar-EG',{timeZone:'Africa/Cairo',dateStyle:'medium',timeStyle:'short'}).format(new Date(o.createdAt));
  return {subject:'ZOKI KIDS | طلب جديد | '+o.orderId,text:[
    'طلب جديد — بانتظار التأكيد','رقم الطلب: '+o.orderId,'التاريخ: '+date,'الاسم: '+clean(o.customer.name),
    'الموبايل: '+clean(o.customer.phone),'المحافظة: '+clean(o.customer.governorate),'العنوان: '+clean(o.customer.address),
    'الملاحظات: '+(clean(o.customer.notes)||'—'),'','القطع:',
    ...o.items.map(i=>[clean(i.productName),clean(i.color),'مقاس '+clean(i.requestedSize),'عدد '+i.quantity,money(i.price*i.quantity)].join(' | ')),
    '','المنتجات: '+money(o.subtotal),'الشحن: '+money(o.shipping),'الإجمالي: '+money(o.total),'الدفع عند الاستلام'
  ].join('\n')};
}
export function csvCell(value:unknown):string{
  let v=String(value??'');
  if(/^[\s\u0000-\u001f]*[=+\-@]/.test(v)||/^[\t\r\n]/.test(v))v="'"+v;
  return '"'+v.replace(/"/g,'""')+'"';
}
export function dailyEmail(day:string,orders:StoredOrder[]):Email{
  const sorted=[...orders].sort((a,b)=>a.createdAt.localeCompare(b.createdAt)||a.orderId.localeCompare(b.orderId));
  const rows:unknown[][]=[['Order ID','Created (UTC)','Name','Phone','Governorate','Address','Notes','Items (model / color / size / qty / unit price)','Units','Subtotal EGP','Shipping EGP','Total EGP','Status','Payment']];
  let units=0,subtotal=0,shipping=0,total=0,pending=0;
  for(const o of sorted){
    const count=o.items.reduce((sum,i)=>sum+i.quantity,0);
    units+=count;subtotal+=o.subtotal;shipping+=o.shipping??0;total+=o.total??0;if(o.total===null)pending++;
    rows.push([o.orderId,o.createdAt,o.customer.name,"'"+o.customer.phone,o.customer.governorate,o.customer.address,o.customer.notes,
      o.items.map(i=>[i.productName,i.color,i.requestedSize,i.quantity,i.price].join(' / ')).join(' ; '),
      count,o.subtotal,o.shipping??'',o.total??'',o.status,'COD']);
  }
  const csv='\ufeff'+rows.map(row=>row.map(csvCell).join(',')).join('\r\n');
  return {subject:'ZOKI KIDS | تقرير الطلبات اليومي | '+day,text:[
    'تقرير الطلبات — '+day+' (بتوقيت القاهرة)','عدد الطلبات: '+sorted.length,'عدد القطع: '+units,
    'إجمالي المنتجات: '+money(subtotal),'الشحن المعروف: '+money(shipping),'الإجمالي المعروف: '+money(total),
    'طلبات في انتظار تحديد الإجمالي: '+pending,'القيم تمثل طلبات مسجلة وليست مبالغ محصلة.','كل التفاصيل في ملف CSV المرفق.'
  ].join('\n'),attachments:[{filename:'Zoki-orders-'+day+'.csv',content:Buffer.from(csv,'utf8').toString('base64')}]};
}
export async function sendResend(email:Email,id:string,config:Config,fetcher:typeof fetch=fetch):Promise<string>{
  const r=await fetcher('https://api.resend.com/emails',{method:'POST',redirect:'error',signal:AbortSignal.timeout(8000),
    headers:{authorization:'Bearer '+config.key,'content-type':'application/json','Idempotency-Key':id},
    body:JSON.stringify({from:config.from,to:[recipient],...email})});
  if(!r.ok)throw new Error('EMAIL_PROVIDER_'+r.status);
  const body=await r.json() as {id?:unknown};
  if(typeof body.id!=='string'||!body.id)throw new Error('EMAIL_INVALID_RESPONSE');
  return body.id;
}
async function sent(path:string):Promise<boolean>{
  const r=await get(path,{access:'private',useCache:false,abortSignal:AbortSignal.timeout(4000)});
  if(!r)return false;
  if(r.statusCode!==200||!r.stream)throw new Error('EMAIL_MARKER_READ');
  await r.stream.cancel();return true;
}
// Resend deduplicates concurrent/retried sends for 24 hours. Private sent markers persist longer.
async function sendOnce(name:string,email:Email,config:Config):Promise<boolean>{
  const path=prefix+name+'.json';
  if(await sent(path))return false;
  const id=await sendResend(email,'zoki/'+name,config);
  try{
    await put(path,JSON.stringify({id,sentAt:new Date().toISOString()}),{access:'private',contentType:'application/json',
      addRandomSuffix:false,allowOverwrite:false,abortSignal:AbortSignal.timeout(4000)});
  }catch{if(!await sent(path))throw new Error('EMAIL_MARKER_WRITE');}
  return true;
}
export async function notifyOrderEmail(key:string):Promise<void>{
  const config=emailConfig();
  if(!config||!storageReady()||!uuid.test(key))return;
  const order=await orderStore.read(key);
  if(!order||order.environment!=='production'||order.notificationEligible!==true)return;
  await sendOnce('order/'+key,orderEmail(order),config);
}
async function ordersForDay(day:string,deadline:number):Promise<StoredOrder[]>{
  const orders:StoredOrder[]=[];
  let cursor:string|undefined;
  const lower=Date.parse(day+'T00:00:00Z')-24*3600000;
  const upper=Date.parse(day+'T00:00:00Z')+48*3600000;
  do{
    if(Date.now()>deadline)throw new Error('EMAIL_REPORT_TIMEOUT');
    const page=await list({prefix:'production/orders/',limit:1000,...(cursor?{cursor}:{}),abortSignal:AbortSignal.timeout(5000)});
    const keys=page.blobs.flatMap(b=>{
      const match=/^production\/orders\/([0-9a-f-]+)\.json$/.exec(b.pathname);
      const uploaded=new Date(b.uploadedAt).getTime();
      return match&&uuid.test(match[1])&&uploaded>=lower&&uploaded<upper?[match[1]]:[];
    });
    for(let i=0;i<keys.length;i+=10){
      if(Date.now()>deadline)throw new Error('EMAIL_REPORT_TIMEOUT');
      const records=await Promise.all(keys.slice(i,i+10).map(key=>orderStore.read(key)));
      for(const o of records){
        if(!o)throw new Error('EMAIL_ORDER_MISSING');
        if(o.environment==='production'&&cairoDay(new Date(o.createdAt))===day)orders.push(o);
      }
    }
    if(page.hasMore&&!page.cursor)throw new Error('EMAIL_REPORT_CURSOR');
    cursor=page.hasMore?page.cursor:undefined;
  }while(cursor);
  return orders;
}
export async function sendDailyReport(now=new Date()):Promise<{outcome:string;count:number;recovered:number}>{
  const config=emailConfig();
  if(!config||!storageReady())return {outcome:'disabled',count:0,recovered:0};
  const day=previousDay(now);
  const deadline=Date.now()+35000;
  const orders=await ordersForDay(day,deadline);
  const delivered=await sendOnce('daily/'+day,dailyEmail(day,orders),config);
  let recovered=0;
  // The report includes all orders even if immediate email delivery failed.
  // Avoid retroactive alerts for orders older than the feature rollout; retry only yesterday's eligible orders.
  for(const o of orders){
    if(Date.now()+16000>deadline)break;
    if(o.notificationEligible!==true)continue;
    try{if(await sendOnce('order/'+o.idempotencyKey,orderEmail(o),config))recovered++;}
    catch{console.warn('ZOKI_EMAIL_RETRY_DEFERRED');break;}
  }
  return {outcome:delivered?'sent':'already_sent',count:orders.length,recovered};
}
