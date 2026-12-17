import assert from 'node:assert/strict';
import test from 'node:test';
import type {StoredOrder} from '../api/_order-core.js';
import {orderSheetRow,createSheetDelivery,sheetConfig} from '../api/_order-sheets.js';
const sample={orderId:'ZK-20261211-48AD21F3CC19',createdAt:'2026-12-11T12:00:00Z',idempotencyKey:'48ad21f3-cc19-48e1-8a33-460de782f915',customer:{name:'TEST',phone:'01000000000',governorate:'القاهرة',address:'عنوان اختبار داخلي',notes:'لا تشحن'},items:[{sku:'ZK008-BURGUNDY-REQUEST',requestedSize:'8',quantity:1,productId:'ZK008',productName:'Royal Knit Set',color:'Burgundy',price:1100}],subtotal:1100,shipping:120,total:1220,status:'PENDING_CONFIRMATION'} as StoredOrder;
const config={url:'https://script.google.com/macros/s/test-deployment/exec',secret:'x'.repeat(64)};
test('sheet mapping matches 16 headers and excludes known smoke orders',()=>{
 const row=orderSheetRow(sample);assert.equal(row.length,16);assert.equal(row[2],sample.idempotencyKey);assert.equal(row[4],'01000000000');assert.equal(row[11],1220);assert.equal(row[12],'TEST_DO_NOT_FULFIL');
 assert.equal(orderSheetRow({...sample,orderId:'ZK-20261211-84B20E44A6D6',customer:{...sample.customer,name:'Mahmoud Magdy',address:'Test test test',notes:''}})[12],'TEST_DO_NOT_FULFIL');
 assert.equal(orderSheetRow({...sample,orderId:'ZK-REAL',customer:{...sample.customer,name:'Customer',address:'Real address',notes:''}})[12],'PENDING_CONFIRMATION');
});
test('configuration fails closed and restricts destination',()=>{
 assert.equal(sheetConfig({}),null);
 assert.equal(sheetConfig({ZOKI_SHEETS_SYNC_ENABLED:'true',ZOKI_APPS_SCRIPT_URL:'https://example.org',ZOKI_APPS_SCRIPT_SECRET:config.secret}),null);
 assert.deepEqual(sheetConfig({ZOKI_SHEETS_SYNC_ENABLED:'true',ZOKI_APPS_SCRIPT_URL:config.url,ZOKI_APPS_SCRIPT_SECRET:config.secret}),config);
});
test('bridge posts authenticated row and requires positive acknowledgement',async()=>{
 let calls=0;
 const deliver=createSheetDelivery(async (url,init)=>{calls++;assert.equal(url,config.url);assert.equal(init?.method,'POST');assert.deepEqual(JSON.parse(String(init?.body)),{secret:config.secret,row:orderSheetRow(sample)});return new Response(JSON.stringify({ok:true,row:2}));});
 assert.deepEqual(await deliver(sample,config),{messageId:2});assert.equal(calls,1);
 const failing=createSheetDelivery(async()=>new Response(JSON.stringify({ok:false})));
 await assert.rejects(()=>failing(sample,config));
});
