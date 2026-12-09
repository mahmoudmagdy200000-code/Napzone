import assert from 'node:assert/strict';
import test from 'node:test';
import { randomUUID } from 'node:crypto';
import { createOrderHandler } from '../api/order.js';
import { createNotificationsHandler } from '../api/notifications.js';
import { OrderError, submitOrder, type StoredOrder } from '../api/_order-core.js';
import { launchCatalog } from '../src/data/launchCatalog.js';

function response() {
  return {
    statusCode: 200, body: undefined as any, headers: {} as Record<string, string>,
    setHeader(key: string, value: string) { this.headers[key] = value; },
    status(code: number) { this.statusCode = code; return this; },
    json(body: unknown) { this.body = body; return this; }
  };
}
const request = () => ({
  method: 'POST', headers: {'content-type': 'application/json', origin: 'https://zokikids.vercel.app'},
  body: {
    idempotencyKey: randomUUID(), acceptedTerms: true, website: '',
    customer: {name: 'اختبار تلقائي', phone: '01000000000', governorate: 'القاهرة', address: 'عنوان اختبار غير مخصص للشحن', notes: 'TEST — DO NOT FULFIL'},
    lines: [{sku: 'ZK006-BLACK-PINK-REQUEST', quantity: 1, requestedSize: '12'}]
  }
});
function fixture(t: any) {
  const original = {...process.env};
  process.env.ZOKI_CHECKOUT_ENABLED = 'true';
  process.env.BLOB_READ_WRITE_TOKEN = 'synthetic-test-storage-token';
  process.env.VERCEL_ENV = 'production';
  t.after(() => { process.env = original; });
  const records = new Map<string, StoredOrder>();
  const submit: typeof submitOrder = (input) => submitOrder(input, {
    environment: 'production', catalog: async () => structuredClone(launchCatalog),
    store: {
      async read(key) { return records.get(key) || null; },
      async create(key, order) {
        if (records.has(key)) return false;
        records.set(key, structuredClone(order)); return true;
      }
    }
  });
  return {records, submit};
}

test('order handler queues only the persisted key, including successful replays', async t => {
  const memory = fixture(t), req = request();
  Object.assign(req.body, {chatId: 'forged-recipient', total: 1});
  const queued: string[] = [], work: Promise<unknown>[] = [];
  const handler = createOrderHandler({submit: memory.submit, background: promise => {work.push(promise);}, notify: async key => {
    assert.equal(memory.records.has(key), true, 'The order must already be durably accepted');
    queued.push(key); return {outcome: 'sent'};
  }});
  const first = response(); await handler(req, first);
  const replay = response(); await handler(req, replay); await Promise.all(work);
  assert.equal(first.statusCode, 201); assert.equal(replay.statusCode, 200);
  assert.equal(first.body.total, 1420); assert.equal(replay.body.orderId, first.body.orderId);
  assert.deepEqual(queued, [req.body.idempotencyKey, req.body.idempotencyKey]);
  assert.equal(memory.records.size, 1);
  assert.equal(memory.records.get(req.body.idempotencyKey)!.notificationEligible, true);
  assert.equal('notificationEligible' in first.body, false);
  assert.equal('customer' in first.body, false);
});

test('notification rejection or background scheduling failure never changes the saved receipt', async t => {
  const memory = fixture(t), logs: unknown[][] = [], originalLog = console.error;
  console.error = (...args) => { logs.push(args); };
  t.after(() => { console.error = originalLog; });
  for (const mode of ['rejected', 'thrown', 'scheduler']) {
    const work: Promise<unknown>[] = [];
    const handler = createOrderHandler({submit: memory.submit,
      notify: (key: string) => {
        if (mode === 'thrown') throw new Error('sensitive-upstream-description');
        if (mode === 'rejected') return Promise.reject(new Error('sensitive-upstream-description'));
        return Promise.resolve({outcome: 'sent'});
      },
      background: promise => { work.push(promise); if (mode === 'scheduler') throw new Error('sensitive-upstream-description'); }
    });
    const res = response(); await handler(request(), res); await Promise.all(work);
    assert.equal(res.statusCode, 201); assert.equal(res.body.total, 1420);
  }
  assert.equal(memory.records.size, 3);
  assert.equal(logs.length, 3);
  assert.equal(JSON.stringify(logs).includes('sensitive-upstream-description'), false);
});

test('invalid or unpersisted orders never queue a notification', async t => {
  fixture(t); let notifications = 0;
  const originalLog = console.error; console.error = () => {};
  t.after(() => { console.error = originalLog; });
  for (const error of [new OrderError(400, 'INVALID_SIZE', 'مقاس غير صحيح'), new Error('private storage error')]) {
    const handler = createOrderHandler({submit: async () => { throw error; }, notify: async () => {
      notifications++; return {outcome: 'sent'};
    }, background: () => {throw new Error('must not schedule');}});
    const res = response(); await handler(request(), res);
    assert.equal(res.statusCode, error instanceof OrderError ? 400 : 503);
    assert.equal(JSON.stringify(res.body).includes('private storage error'), false);
  }
  assert.equal(notifications, 0);
});

test('notification endpoint fails closed for missing, short, wrong or query-string credentials', async t => {
  fixture(t); let calls = 0;
  const handler = createNotificationsHandler(async () => {calls++; return {outcome:'complete', scanned:1, sent:1, pending:0};});
  const secret = 'test-only-cron-secret-longer-than-32-characters';
  for (const [configured, authorization] of [[undefined, undefined], ['short', 'Bearer short'], [secret, undefined], [secret, 'Bearer wrong'], [secret, ['Bearer ' + secret]]] as const) {
    if (configured) process.env.CRON_SECRET = configured; else delete process.env.CRON_SECRET;
    const res = response(); await handler({method:'GET', headers:{authorization}, query:{secret}}, res);
    assert.equal(res.statusCode, 401); assert.deepEqual(res.body, {error:'Unauthorized'});
  }
  assert.equal(calls, 0);
});

test('only an authenticated production request runs recovery and exposes safe counts', async t => {
  fixture(t); const secret = 'test-only-cron-secret-longer-than-32-characters'; process.env.CRON_SECRET = secret;
  let calls = 0;
  const handler = createNotificationsHandler(async () => {calls++; return {outcome:'complete', scanned:3, sent:2, pending:1, privateData:'not-returned'};});
  const req = {method:'GET', headers:{authorization:'Bearer ' + secret}};
  process.env.VERCEL_ENV = 'preview';
  const preview = response(); await handler(req, preview);
  assert.equal(preview.statusCode, 200); assert.equal(preview.body.outcome, 'disabled'); assert.equal(calls, 0);
  process.env.VERCEL_ENV = 'production';
  const production = response(); await handler(req, production);
  assert.equal(production.statusCode, 200);
  assert.deepEqual(production.body, {outcome:'complete', scanned:3, sent:2, pending:1});
  assert.equal(calls, 1);
  const wrongMethod = response(); await handler({...req, method:'POST'}, wrongMethod);
  assert.equal(wrongMethod.statusCode, 405); assert.equal(calls, 1);
});

test('recovery errors never reveal raw exceptions, credentials or customer records', async t => {
  fixture(t); process.env.CRON_SECRET = 'test-only-cron-secret-longer-than-32-characters';
  const logs: unknown[][] = [], originalLog = console.error;
  console.error = (...args) => {logs.push(args);}; t.after(() => {console.error = originalLog;});
  const handler = createNotificationsHandler(async () => { throw new Error('secret-customer-and-token'); });
  const res = response();
  await handler({method:'GET', headers:{authorization:'Bearer ' + process.env.CRON_SECRET}}, res);
  assert.equal(res.statusCode, 503);
  assert.deepEqual(res.body, {error:'Notification recovery unavailable'});
  assert.deepEqual(logs, [['ZOKI_NOTIFICATION_RECOVERY_DEFERRED']]);
});
