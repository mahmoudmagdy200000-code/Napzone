import {list,get} from '@vercel/blob';
import type {StoredOrder} from './_order-core.js';

export default async function handler(req:any,res:any){
  res.setHeader('Cache-Control','no-store');
  if(process.env.VERCEL_ENV!=='preview'||req.method!=='GET'||Date.now()>Date.parse('2026-12-12T23:00:00Z'))return res.status(404).end();
  try{
    let cursor:string|undefined,stored=0,test=0,other=0,unreadable=0,newSinceLast=0,today=0;
    const keyPattern=/^production\/orders\/[0-9a-f-]{36}\.json$/;
    do{
      const page=await list({prefix:'production/orders/',limit:100,...(cursor?{cursor}:{}),abortSignal:AbortSignal.timeout(5000)});
      const files=page.blobs.filter(b=>keyPattern.test(b.pathname));
      for(let i=0;i<files.length;i+=8){
        await Promise.all(files.slice(i,i+8).map(async b=>{
          stored++;
          try{
            const blob=await get(b.pathname,{access:'private',useCache:false,abortSignal:AbortSignal.timeout(5000)});
            if(!blob||blob.statusCode!==200||!blob.stream)throw new Error();
            const o=await new Response(blob.stream).json() as StoredOrder;
            if(o.environment!=='production'||o.schemaVersion!==1||typeof o.orderId!=='string')throw new Error();
            if(!['ZK-20261208-E8661ED032F0','ZK-20261211-48AD21F3CC19','ZK-20261211-84B20E44A6D6'].includes(o.orderId))newSinceLast++;
            if(o.createdAt && new Date(o.createdAt).getTime()>=Date.parse('2026-12-11T22:00:00Z'))today++;
            if(['ZK-20261208-E8661ED032F0','ZK-20261211-48AD21F3CC19','ZK-20261211-84B20E44A6D6'].includes(o.orderId)||/\btest\b|اختبار|لا تشحن/i.test([o.customer?.name,o.customer?.address,o.customer?.notes].join(' ')))test++;
            else other++;
          }catch{unreadable++;}
        }));
      }
      if(page.hasMore&&!page.cursor)throw new Error();
      cursor=page.hasMore?page.cursor:undefined;
    }while(cursor);
    console.info('ZOKI_ORDER_COUNT_AUDIT',JSON.stringify({stored,test,other,unreadable,newSinceLast,today}));
    return res.status(200).json({stored,test,other,unreadable,newSinceLast,today});
  }catch{console.error('ZOKI_ORDER_COUNT_AUDIT_FAILED');return res.status(503).end();}
}
