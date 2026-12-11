import type { StoredOrder } from './_order-core.js';
import { orderStore, orderEnvironment, storageReady } from './_order-store.js';
import { createBlobNotificationStore, createOrderNotificationService } from './_order-notifications.js';

const TEST_ORDERS=new Set(['ZK-20261208-E8661ED032F0','ZK-20261211-48AD21F3CC19','ZK-20261211-84B20E44A6D6']);
type Config={url:string;secret:string};
export function orderSheetRow(order:StoredOrder):(string|number)[]{
  const test=TEST_ORDERS.has(order.orderId)||/\btest\b|اختبار|لا تشحن/i.test([order.customer.name,order.customer.address,order.customer.notes].join(' '));
  return [order.orderId,order.createdAt,order.idempotencyKey,order.customer.name,order.customer.phone,
    order.customer.governorate,order.customer.address,order.customer.notes,JSON.stringify(order.items),
    order.subtotal,order.shipping??'',order.total??'',test?'TEST_DO_NOT_FULFIL':order.status,'','',''];
}
export function sheetConfig(env=process.env):Config|null{
  const url=env.ZOKI_APPS_SCRIPT_URL||'',secret=env.ZOKI_APPS_SCRIPT_SECRET||'';
  if(env.ZOKI_SHEETS_SYNC_ENABLED!=='true'||!/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(url)||secret.length<32)return null;
  return {url,secret};
}
export function createSheetDelivery(request=fetch){
  return async function deliver(order:StoredOrder,config:Config):Promise<{messageId:number}>{
    const response=await request(config.url,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({secret:config.secret,row:orderSheetRow(order)}),redirect:'follow',signal:AbortSignal.timeout(20000)});
    if(!response.ok)throw new Error('Sheets delivery unavailable');
    const result=await response.json() as {ok?:boolean;row?:number};
    if(result.ok!==true||!Number.isSafeInteger(result.row)||Number(result.row)<2)throw new Error('Sheets delivery deferred');
    return {messageId:Number(result.row)};
  };
}
const service=createOrderNotificationService<Config>({
  orders:orderStore,storage:createBlobNotificationStore(undefined,'production/notifications/sheets'),
  environment:orderEnvironment,config:()=>storageReady()?sheetConfig():null,
  deliver:createSheetDelivery(),includeHistorical:true,
  diagnostic:code=>console.warn('[order-sheets]',code)
});
export const syncOrderToSheets=service.notifyOrder;
export const recoverSheetsOrders=service.retryOrderNotifications;
