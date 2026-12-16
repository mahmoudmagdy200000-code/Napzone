import assert from 'node:assert/strict';
import test from 'node:test';
import { randomUUID } from 'node:crypto';
import { submitOrder, OrderError, type OrderStore, type StoredOrder } from '../api/_order-core';
import { createBlobOrderStore } from '../api/_order-store';
import { catalogFromRows } from '../api/_catalog';
import handler from '../api/order';
import { launchCatalog } from '../src/data/launchCatalog';
import { GOVERNORATES } from '../src/types';

const fixture = () => ({
  idempotencyKey: randomUUID(), acceptedTerms:true, website:'',
  customer:{name:'اختبار متجر زوكي',phone:'01000000000',governorate:'القاهرة',address:'عنوان اختبار غير مخصص للشحن',notes:'AUTOMATED TEST — DO NOT FULFIL'},
  lines:[{sku:'ZK006-CREAM-PINK-REQUEST',quantity:1,requestedSize:'8'}]
});
function memoryStore() {
  const records = new Map<string,StoredOrder>(); let writes = 0;
  const store: OrderStore = {
    async read(key) { return records.get(key) || null; },
    async create(key, order) { if(records.has(key))return false; records.set(key, structuredClone(order));writes++;return true; }
  };
  return {store,records,get writes(){return writes;}};
}
function dependencies(store:OrderStore, catalog=structuredClone(launchCatalog)) {
  return {store,catalog:async()=>catalog,environment:'preview',now:()=>new Date('2026-12-08T15:00:00Z')};
}
async function rejectsCode(run:()=>Promise<unknown>,code:string,status?:number) {
  await assert.rejects(run, error=>error instanceof OrderError&&error.code===code&&(status===undefined||error.status===status));
}

test('trusted prices and color/size snapshots; unknown shipping never becomes free', async()=>{
  const memory=memoryStore(),input=fixture();
  const catalog=structuredClone(launchCatalog);catalog.shipping={};
  input.lines.push({sku:'ZK007-BLACK-LILAC-REQUEST',quantity:2,requestedSize:'10'});
  const forged={...input,subtotal:1,shipping:0,total:1,lines:input.lines.map(line=>({...line,price:1}))};
  const result=await submitOrder(forged,dependencies(memory.store,catalog));
  assert.equal(result.status,201);assert.equal(result.receipt.subtotal,3500);
  assert.equal(result.receipt.shipping,null);assert.equal(result.receipt.total,null);
  assert.equal(result.receipt.status,'PENDING_CONFIRMATION');assert.equal(result.receipt.shippingStatus,'PENDING_CONFIRMATION');
  const saved=memory.records.get(input.idempotencyKey)!;
  assert.deepEqual(saved.items.map(item=>[item.color,item.requestedSize,item.price]),[['Cream / Pink','8',1300],['Black / Lilac','10',1100]]);
  assert(!('customer' in result.receipt));assert(!('requestFingerprint' in result.receipt));assert(!('url' in result.receipt));
});

test('unknown color, unknown SKU and retired styles cannot be ordered',async()=>{
  for(const sku of ['ZK006-BLUE-REQUEST','ZK001-6','FORGED']) {
    const input=fixture(); input.lines[0].sku=sku;
    await rejectsCode(()=>submitOrder(input,dependencies(memoryStore().store)),'ITEM_UNAVAILABLE',409);
  }
});

test('invalid customer, terms, size, quantity and duplicate line are rejected before persistence',async()=>{
  const changes:Array<[string,(input:any)=>void]>=[
    ['INVALID_CUSTOMER',input=>input.customer.phone='123'],
    ['INVALID_CUSTOMER',input=>input.customer.address='short'],
    ['INVALID_CUSTOMER',input=>input.customer.governorate='غير موجود'],
    ['TERMS_REQUIRED',input=>input.acceptedTerms=false],
    ['INVALID_SIZE',input=>input.lines[0].requestedSize='  '],
    ['INVALID_CART',input=>input.lines[0].quantity=0],
    ['INVALID_CART',input=>input.lines[0].quantity=16],
    ['INVALID_CART',input=>input.lines[0].quantity=1.5],
    ['INVALID_CART',input=>input.lines.push({...input.lines[0]})],
    ['INVALID_REQUEST',input=>input.website='spam.example']
  ];
  for(const [code,change] of changes){const input=fixture(),memory=memoryStore();change(input);await rejectsCode(()=>submitOrder(input,dependencies(memory.store)),code);assert.equal(memory.writes,0);}
});

test('Arabic digits and Egypt international phone prefix normalize without changing stored meaning',async()=>{
  const input=fixture(),memory=memoryStore(); input.customer.phone='+٢٠ ١٠ ٠٠٠٠٠٠٠٠';
  await submitOrder(input,dependencies(memory.store));
  assert.equal(memory.records.get(input.idempotencyKey)!.customer.phone,'01000000000');
});

test('same product can be requested in two distinct sizes',async()=>{
  const input=fixture();input.lines.push({...input.lines[0],requestedSize:'10'});
  const result=await submitOrder(input,dependencies(memoryStore().store));
  assert.equal(result.receipt.subtotal,2600);
});

test('every launch color accepts each approved size and saves the exact choice',async()=>{
  const sizes=['6','8','10','12','14','16'];
  for(const product of launchCatalog.products){
    for(const variant of product.variants){
      assert.deepEqual(variant.sizeOptions,sizes);
      for(const requestedSize of sizes){
        const input=fixture(),memory=memoryStore();
        input.lines=[{sku:variant.sku,quantity:1,requestedSize}];
        const result=await submitOrder(input,dependencies(memory.store));
        assert.equal(result.status,201);assert.equal(result.receipt.subtotal,product.price);
        const item=memory.records.get(input.idempotencyKey)!.items[0];
        assert.equal(item.requestedSize,requestedSize);assert.equal(item.color,variant.color);
        assert.equal(memory.writes,1);
      }
    }
  }
});

test('black/pink bow is orderable alongside cream/pink without merging colors',async()=>{
  const input=fixture(),memory=memoryStore();
  input.lines.push({sku:'ZK006-BLACK-PINK-REQUEST',quantity:1,requestedSize:'8'});
  const result=await submitOrder(input,dependencies(memory.store));
  assert.equal(result.status,201);assert.equal(result.receipt.subtotal,2600);
  assert.deepEqual(memory.records.get(input.idempotencyKey)!.items.map(item=>[item.sku,item.color,item.requestedSize,item.price]),[
    ['ZK006-CREAM-PINK-REQUEST','Cream / Pink','8',1300],
    ['ZK006-BLACK-PINK-REQUEST','Black / Pink','8',1300]
  ]);
});

test('new requests reject sizes outside the approved choices before persistence',async()=>{
  for(const product of launchCatalog.products){
    for(const variant of product.variants){
      for(const requestedSize of ['4','7','18','08','8 سنوات','M','٦',7,18,null]){
        const input:any=fixture(),memory=memoryStore();
        input.lines=[{sku:variant.sku,quantity:1,requestedSize}];
        await rejectsCode(()=>submitOrder(input,dependencies(memory.store)),'INVALID_SIZE',400);
        assert.equal(memory.writes,0);
      }
    }
  }
  const noChoices=structuredClone(launchCatalog);delete noChoices.products[0].variants[0].sizeOptions;
  const memory=memoryStore();
  await rejectsCode(()=>submitOrder(fixture(),dependencies(memory.store,noChoices)),'INVALID_SIZE',400);
  assert.equal(memory.writes,0);
});

test('saved legacy free-text size replays safely after the catalog restricts size choices',async()=>{
  const input=fixture(),memory=memoryStore(),legacy=structuredClone(launchCatalog);
  input.lines[0].requestedSize='عمر 9 سنوات';
  // Seed a saved request using its historical catalog, then apply today's approved choices.
  legacy.products[0].variants[0].sizeOptions=[input.lines[0].requestedSize];
  const first=await submitOrder(input,dependencies(memory.store,legacy));
  const replay=await submitOrder(input,dependencies(memory.store));
  assert.equal(replay.status,200);assert.equal(replay.receipt.duplicate,true);
  assert.equal(replay.receipt.orderId,first.receipt.orderId);assert.equal(replay.receipt.subtotal,1300);
  assert.equal(memory.writes,1);
  assert.equal(memory.records.get(input.idempotencyKey)!.items[0].requestedSize,'عمر 9 سنوات');
  await rejectsCode(()=>submitOrder({...input,idempotencyKey:randomUUID()},dependencies(memory.store)),'INVALID_SIZE',400);
  assert.equal(memory.writes,1);
});

test('concurrent and subsequent retries create one durable order and return the same full receipt',async()=>{
  const input=fixture(),memory=memoryStore(),deps=dependencies(memory.store);
  const results=await Promise.all(Array.from({length:12},()=>submitOrder(input,deps)));
  assert.equal(memory.writes,1);assert.equal(results.filter(result=>result.status===201).length,1);
  assert.equal(new Set(results.map(result=>result.receipt.orderId)).size,1);
  const replay=await submitOrder(input,deps);assert.equal(replay.status,200);assert.equal(replay.receipt.duplicate,true);
  assert.equal(replay.receipt.subtotal,1300);assert.equal(replay.receipt.shipping,launchCatalog.shipping['القاهرة']);
});

test('an idempotency key cannot be reused for another customer or changed cart',async()=>{
  const input=fixture(),memory=memoryStore(),deps=dependencies(memory.store);await submitOrder(input,deps);
  await rejectsCode(()=>submitOrder({...input,lines:[{...input.lines[0],quantity:2}]},deps),'IDEMPOTENCY_CONFLICT',409);
  await rejectsCode(()=>submitOrder({...input,customer:{...input.customer,phone:'01100000000'}},deps),'IDEMPOTENCY_CONFLICT',409);
  assert.equal(memory.writes,1);
});

test('receipt survives product and shipping price changes when retrying a saved request',async()=>{
  const input=fixture(),memory=memoryStore();const first=await submitOrder(input,dependencies(memory.store));
  const changed=structuredClone(launchCatalog);changed.products[0].price=9999;changed.shipping['القاهرة']=999;
  const replay=await submitOrder(input,dependencies(memory.store,changed));
  assert.equal(replay.receipt.subtotal,1300);assert.equal(replay.receipt.shipping,first.receipt.shipping);
  assert.equal(replay.receipt.total,first.receipt.total);assert.equal(memory.writes,1);
});

test('legacy requests with unknown shipping retain their original null quote on retry',async()=>{
  const input=fixture(),memory=memoryStore(),legacy=structuredClone(launchCatalog);legacy.shipping={};
  const first=await submitOrder(input,dependencies(memory.store,legacy));
  const replay=await submitOrder(input,dependencies(memory.store));
  assert.equal(replay.status,200);assert.equal(replay.receipt.duplicate,true);
  assert.equal(replay.receipt.orderId,first.receipt.orderId);
  assert.equal(replay.receipt.shipping,null);assert.equal(replay.receipt.total,null);
  assert.equal(replay.receipt.shippingStatus,'PENDING_CONFIRMATION');assert.equal(memory.writes,1);
});

test('persistence failure cannot return a successful receipt',async()=>{
  const input=fixture();
  const store:OrderStore={read:async()=>null,create:async()=>{throw new Error('simulated storage outage');}};
  await assert.rejects(()=>submitOrder(input,dependencies(store)),/simulated storage outage/);
  const uncertain:OrderStore={read:async()=>null,create:async()=>false};
  await rejectsCode(()=>submitOrder(input,dependencies(uncertain)),'ORDER_STORAGE_UNAVAILABLE',503);
});

test('explicit shipping quote is computed by the server; blank sheet fees are excluded',async()=>{
  const catalog=structuredClone(launchCatalog);catalog.shipping['القاهرة']=80;
  const result=await submitOrder(fixture(),dependencies(memoryStore().store,catalog));
  assert.equal(result.receipt.shipping,80);assert.equal(result.receipt.total,1380);
  const parsed=catalogFromRows({products:[],variants:[],shipping:[['Governorate','FeeEGP','Active'],['القاهرة','',true],['الجيزة',0,true],['الشرقية',70,true]]});
  assert.equal(parsed.shipping['القاهرة'],undefined);assert.equal(parsed.shipping['الجيزة'],0);assert.equal(parsed.shipping['الشرقية'],70);
});

test('each governorate uses its server fee once per order and ignores forged shipping totals',async()=>{
  assert.deepEqual(Object.keys(launchCatalog.shipping).sort(),[...GOVERNORATES].sort());
  for(const governorate of GOVERNORATES){
    const input=fixture(),memory=memoryStore();input.customer.governorate=governorate;
    input.lines.push({sku:'ZK006-BLACK-PINK-REQUEST',quantity:2,requestedSize:'6'});
    input.lines.push({sku:'ZK007-BLACK-LILAC-REQUEST',quantity:1,requestedSize:'16'});
    const expectedFee=launchCatalog.shipping[governorate];
    assert(Number.isSafeInteger(expectedFee)&&expectedFee>0);
    const result=await submitOrder({...input,shipping:0,subtotal:1,total:1},dependencies(memory.store));
    assert.equal(result.receipt.subtotal,5000);assert.equal(result.receipt.shipping,expectedFee);
    assert.equal(result.receipt.total,5000+expectedFee);assert.equal(result.receipt.shippingStatus,'QUOTED');
    assert.equal(result.receipt.status,'PENDING_CONFIRMATION');
    const saved=memory.records.get(input.idempotencyKey)!;
    assert.equal(saved.shipping,expectedFee);assert.equal(saved.total,result.receipt.total);
    assert.match(result.receipt.message,/شامل مصاريف الشحن/);
  }
});

test('Blob adapter writes private create-only records and recovers a lost acknowledgement',async()=>{
  const saved=new Map<string,string>(),calls:Array<{path:string;options:any}>=[];
  const fake={
    get:async(path:string,options:any)=>{assert.equal(options.access,'private');assert.equal(options.useCache,false);const content=saved.get(path);return content?{statusCode:200,stream:new Response(content).body}:null;},
    put:async(path:string,body:string,options:any)=>{calls.push({path,options});if(saved.has(path))throw new Error('already exists');saved.set(path,body);throw new Error('lost acknowledgement after durable save');}
  };
  const store=createBlobOrderStore(fake as any,'preview'),input=fixture();
  const result=await submitOrder(input,dependencies(store));
  assert.equal(result.status,200);assert.equal(result.receipt.subtotal,1300);assert.equal(saved.size,1);
  assert.equal(calls[0].path,`preview/orders/${input.idempotencyKey}.json`);
  assert.equal(calls[0].options.access,'private');assert.equal(calls[0].options.allowOverwrite,false);assert.equal(calls[0].options.addRandomSuffix,false);
});

test('HTTP boundary rejects disabled checkout, cross-origin posts and oversized bodies',async()=>{
  const oldEnabled=process.env.ZOKI_CHECKOUT_ENABLED,oldToken=process.env.BLOB_READ_WRITE_TOKEN;
  const response=()=>({statusCode:0,body:null as any,setHeader(){},status(code:number){this.statusCode=code;return this;},json(value:any){this.body=value;return this;}});
  try{
    process.env.ZOKI_CHECKOUT_ENABLED='false';let res=response();
    await handler({method:'POST',headers:{},body:fixture()},res);assert.equal(res.statusCode,503);assert.equal(res.body.code,'CHECKOUT_DISABLED');
    process.env.ZOKI_CHECKOUT_ENABLED='true';process.env.BLOB_READ_WRITE_TOKEN='test-not-a-real-token';res=response();
    await handler({method:'POST',headers:{'content-type':'application/json',origin:'https://unrelated.example',host:'zokikids.vercel.app'},body:fixture()},res);assert.equal(res.statusCode,403);
    res=response();await handler({method:'POST',headers:{'content-type':'application/json','content-length':'30000'},body:fixture()},res);assert.equal(res.statusCode,413);
    res=response();await handler({method:'GET',headers:{}},res);assert.equal(res.statusCode,405);
  }finally{if(oldEnabled===undefined)delete process.env.ZOKI_CHECKOUT_ENABLED;else process.env.ZOKI_CHECKOUT_ENABLED=oldEnabled;if(oldToken===undefined)delete process.env.BLOB_READ_WRITE_TOKEN;else process.env.BLOB_READ_WRITE_TOKEN=oldToken;}
});

test('Fuchsia Cargo order preserves size and adds shipping once', async()=>{
  const memory=memoryStore(),input=fixture();
  input.lines=[{sku:'ZK009-FUCHSIA-REQUEST',quantity:2,requestedSize:'12'}];
  const result=await submitOrder(input,dependencies(memory.store));
  assert.equal(result.receipt.total,2*1300+120);
  const item=memory.records.get(input.idempotencyKey)!.items[0];
  assert.deepEqual([item.color,item.requestedSize,item.price],['Fuchsia','12',1300]);
});
