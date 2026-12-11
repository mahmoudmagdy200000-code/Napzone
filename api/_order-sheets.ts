import type { StoredOrder } from './_order-core.js';
import { orderStore, orderEnvironment, storageReady } from './_order-store.js';
import { createBlobNotificationStore, createOrderNotificationService } from './_order-notifications.js';
import { appendOrderRow, findOrderRow, ordersSheetReady } from './_sheets.js';

export function orderSheetRow(order:StoredOrder):(string|number)[]{
  return [order.orderId,order.createdAt,order.idempotencyKey,order.customer.name,order.customer.phone,
    order.customer.governorate,order.customer.address,order.customer.notes,JSON.stringify(order.items),
    order.subtotal,order.shipping??'',order.total??'',
    order.orderId==='ZK-20261211-48AD21F3CC19'?'TEST_DO_NOT_FULFIL':order.status,'','',''];
}

export function createSheetDelivery(deps={find:findOrderRow,append:appendOrderRow}){
  return async function deliver(order:StoredOrder):Promise<{messageId:number}>{
    // Check before append, including retries after a lost response. The private outbox
    // lease serializes delivery for each key. Raw input preserves phone numbers and
    // prevents customer-entered values from being evaluated as formulas.
    const row=await deps.find(order.idempotencyKey);
    if(row!==null)return {messageId:row};
    return {messageId:await deps.append(orderSheetRow(order))};
  };
}
const service=createOrderNotificationService<true>({
  orders:orderStore,storage:createBlobNotificationStore(undefined,'production/notifications/sheets'),
  environment:orderEnvironment,config:()=>storageReady()&&ordersSheetReady()?true:null,
  deliver:createSheetDelivery(),includeHistorical:true,
  diagnostic:code=>console.warn('[order-sheets]',code)
});
export const syncOrderToSheets=service.notifyOrder;
export const recoverSheetsOrders=service.retryOrderNotifications;
