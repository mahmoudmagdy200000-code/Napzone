import assert from 'node:assert/strict';
import test from 'node:test';
import type {StoredOrder} from '../api/_order-core.js';
import {orderSheetRow,createSheetDelivery} from '../api/_order-sheets.js';
const sample={orderId:'ZK-20261211-48AD21F3CC19',createdAt:'2026-12-11T12:00:00Z',idempotencyKey:'48ad21f3-cc19-48e1-8a33-460de782f915',customer:{name:'TEST',phone:'01000000000',governorate:'القاهرة',address:'عنوان اختبار داخلي',notes:'لا تشحن'},items:[{sku:'ZK008-BURGUNDY-REQUEST',requestedSize:'8',quantity:1,productId:'ZK008',productName:'Royal Knit Set',color:'Burgundy',price:1100}],subtotal:1100,shipping:120,total:1220,status:'PENDING_CONFIRMATION'} as StoredOrder;
test('sheet mapping exactly matches 16 existing headers and isolates known test order',()=>{
  const row=orderSheetRow(sample);assert.equal(row.length,16);assert.equal(row[2],sample.idempotencyKey);assert.equal(row[4],'01000000000');assert.equal(row[11],1220);assert.equal(row[12],'TEST_DO_NOT_FULFIL');
  assert.equal(orderSheetRow({...sample,orderId:'ZK-REAL',shipping:null,total:null})[12],'PENDING_CONFIRMATION');
});
test('delivery looks up existing idempotency key before appending',async()=>{
  let row:number|null=null,appends=0;
  const deliver=createSheetDelivery({find:async key=>{assert.equal(key,sample.idempotencyKey);return row;},append:async values=>{appends++;assert.equal(values[0],sample.orderId);row=2;return row;}});
  assert.deepEqual(await deliver(sample),{messageId:2});
  assert.deepEqual(await deliver(sample),{messageId:2});
  assert.equal(appends,1);
});
test('ambiguous append is reconciled on retry',async()=>{
  let row:number|null=null,appends=0;
  const deliver=createSheetDelivery({find:async()=>row,append:async()=>{appends++;row=3;throw new Error('lost acknowledgement');}});
  await assert.rejects(()=>deliver(sample));
  assert.deepEqual(await deliver(sample),{messageId:3});
  assert.equal(appends,1);
});
