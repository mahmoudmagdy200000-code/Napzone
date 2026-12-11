import assert from 'node:assert/strict';
import test from 'node:test';
import {cairoDay,previousDay,csvCell,dailyEmail,orderEmail,emailConfig,sendResend} from '../api/_order-email.js';
import type {StoredOrder} from '../api/_order-core.js';
const order={orderId:'ZK-TEST',createdAt:'2026-12-09T21:59:00Z',customer:{name:'اختبار',phone:'01000000000',governorate:'القاهرة',address:'عنوان اختبار فقط',notes:'=1+1'},items:[{productName:'Bow',color:'Pink',requestedSize:'8',price:1300,quantity:1}],subtotal:1300,shipping:120,total:1420,status:'PENDING_CONFIRMATION'} as StoredOrder;
test('Cairo calendar boundaries in winter and summer',()=>{
  assert.equal(cairoDay(new Date('2026-12-09T21:59:00Z')),'2026-12-09');
  assert.equal(previousDay(new Date('2026-12-09T22:01:00Z')),'2026-12-09');
  assert.equal(previousDay(new Date('2026-07-09T21:01:00Z')),'2026-07-09');
});
test('daily CSV includes all details and neutralizes formulas',()=>{
  const email=dailyEmail('2026-12-09',[order]);
  assert.match(email.text,/1420/);
  const csv=Buffer.from(email.attachments![0].content,'base64').toString('utf8');
  assert.match(csv,/ZK-TEST/);assert.match(csv,/01000000000/);assert.ok(csv.includes("'=1+1"));
  assert.equal(csvCell('=2+2'),"\"'=2+2\"");
  assert.match(orderEmail(order).text,/1420/);
});
test('email off without production flag or provider credentials',()=>{
  assert.equal(emailConfig({VERCEL_ENV:'preview',ZOKI_EMAIL_ENABLED:'true',RESEND_API_KEY:'test',ZOKI_EMAIL_FROM:'test@example.com'}),null);
  assert.equal(emailConfig({VERCEL_ENV:'production'}),null);
});
test('provider request has fixed merchant recipient and stable idempotency key',async()=>{
  const mock:typeof fetch=async(_url,init)=>{
    assert.equal(new Headers(init?.headers).get('Idempotency-Key'),'zoki/test');
    const body=JSON.parse(String(init?.body));assert.deepEqual(body.to,['zokikids.eg1@gmail.com']);
    return new Response(JSON.stringify({id:'test-email'}),{status:200});
  };
  assert.equal(await sendResend(orderEmail(order),'zoki/test',{key:'synthetic',from:'test@example.com'},mock),'test-email');
});
