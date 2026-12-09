import assert from 'node:assert/strict';
import test from 'node:test';
import { randomUUID } from 'node:crypto';
import type { PutCommandOptions } from '@vercel/blob';
import type { StoredOrder } from '../api/_order-core.js';
import { createBlobNotificationStore, createOrderNotificationService, type NotificationBlobClient,
  type NotificationDependencies, type NotificationState } from '../api/_order-notifications.js';
import { TelegramDeliveryError } from '../api/_telegram.js';

const token = '123456:abcdefghijklmnopqrstuvwxyz_FAKE_TEST_ONLY';
const config = {token, chatId: '123456789'};
const start = new Date('2026-12-09T12:00:00Z').getTime();
function fixture(overrides: Partial<StoredOrder> = {}): StoredOrder {
  return {schemaVersion: 1, idempotencyKey: randomUUID(), requestFingerprint: 'fixture-fingerprint',
    orderId: 'ZOKI-FIXTURE', createdAt: new Date(start).toISOString(), environment: 'production', notificationEligible: true,
    status: 'PENDING_CONFIRMATION', subtotal: 1300, shipping: 80, total: 1380, shippingStatus: 'QUOTED', message: 'fixture',
    customer: {name: 'TEST CUSTOMER — NEVER SEND', phone: '01000000000', governorate: 'القاهرة',
      address: 'PRIVATE FIXTURE ADDRESS', notes: 'AUTOMATED TEST DO NOT FULFIL'},
    items: [{sku: 'ZK006-BLACK-PINK-REQUEST', quantity: 1, requestedSize: '8', productId: 'ZK006',
      productName: 'Papillon Bow Set', color: 'Black / Pink', price: 1300}],
    terms: {version: 'test', acceptedAt: new Date(start).toISOString()}, ...overrides};
}

function harness(records: StoredOrder[] = [fixture()], overrides: Partial<NotificationDependencies> = {}) {
  let clock = start, version = 0;
  const orders = new Map(records.map(order => [order.idempotencyKey, structuredClone(order)]));
  const blobs = new Map<string, {body: string; etag: string}>();
  const deliveries: StoredOrder[] = [];
  const diagnostics: string[] = [];
  const writes: Array<{path: string; body: string; options: PutCommandOptions}> = [];
  const pages: Array<string | undefined> = [];
  const faults: {beforePut?: (path: string, value: any, options: PutCommandOptions) => void;
    afterPut?: (path: string, value: any) => void; beforeGet?: (path: string) => void;
    deliver?: NotificationDependencies['deliver']} = {};
  const client: NotificationBlobClient = {
    async get(path, options) {
      assert.equal(options.access, 'private'); assert.equal(options.useCache, false);
      assert(options.abortSignal instanceof AbortSignal);
      faults.beforeGet?.(path);
      const value = blobs.get(path);
      return value ? {statusCode: 200, stream: new Response(value.body).body!, blob: {etag: value.etag}} : null;
    },
    async put(path, body, options) {
      writes.push({path, body, options}); faults.beforePut?.(path, JSON.parse(body), options);
      assert.equal(options.access, 'private'); assert.equal(options.addRandomSuffix, false);
      assert(options.abortSignal instanceof AbortSignal);
      const existing = blobs.get(path);
      if (options.ifMatch !== undefined && options.ifMatch !== existing?.etag) throw new Error('CAS conflict');
      if (existing && !options.allowOverwrite) throw new Error('Create conflict');
      if (options.allowOverwrite) assert.equal(typeof options.ifMatch, 'string');
      const etag = `v${++version}`;
      blobs.set(path, {body, etag}); faults.afterPut?.(path, JSON.parse(body));
      return {etag};
    },
    async list(options) {
      assert.equal(options.prefix, 'production/orders/'); assert(options.abortSignal instanceof AbortSignal);
      pages.push(options.cursor);
      const keys = [...orders.keys()];
      const offset = Number(options.cursor || 0);
      const next = offset + options.limit;
      return {blobs: keys.slice(offset, next).map(key => ({pathname: `production/orders/${key}.json`})),
        hasMore: next < keys.length, ...(next < keys.length ? {cursor: String(next)} : {})};
    }
  };
  const storage = createBlobNotificationStore(client);
  const deps: NotificationDependencies = {orders: {async read(key) {return structuredClone(orders.get(key) || null);}}, storage,
    environment: () => 'production', config: () => config, now: () => clock,
    async deliver(order, destination) {
      assert.deepEqual(destination, config);
      if (faults.deliver) return faults.deliver(order, destination);
      deliveries.push(structuredClone(order)); return {messageId: deliveries.length};
    }, diagnostic: code => diagnostics.push(code), ...overrides};
  return {service: createOrderNotificationService(deps), storage, client, deps, orders, blobs, deliveries, diagnostics, writes, pages, faults,
    advance(ms: number) {clock += ms;}, get time() {return clock;},
    async state(key = records[0].idempotencyKey) {return (await storage.readState(key))?.value;}};
}

test('concurrent notifications acquire one durable lease, then sent marker prevents every replay', async () => {
  const order = fixture(), h = harness([order]);
  const outcomes = await Promise.all(Array.from({length: 8}, () => h.service.notifyOrder(order.idempotencyKey)));
  assert.equal(outcomes.filter(value => value.outcome === 'sent').length, 1);
  assert.equal(h.deliveries.length, 1);
  assert.equal((await h.state())?.phase, 'sent');
  assert.deepEqual(await h.service.notifyOrder(order.idempotencyKey), {outcome: 'already_sent'});
  assert.equal(h.deliveries.length, 1);
  assert.deepEqual(h.orders.get(order.idempotencyKey), order, 'immutable order must never be edited');
});

test('failed initial lease write prevents sending and remains discoverable from saved orders', async () => {
  const order = fixture(), h = harness([order]);
  h.faults.beforePut = (_path, value) => {if (value.phase === 'sending') throw new Error('private storage failure');};
  assert.deepEqual(await h.service.notifyOrder(order.idempotencyKey), {outcome: 'pending'});
  assert.equal(h.deliveries.length, 0);
  assert.equal(await h.state(), undefined);
  h.faults.beforePut = undefined;
  assert.deepEqual(await h.service.retryOrderNotifications(), {outcome: 'complete', scanned: 1, sent: 1, pending: 0});
  assert.equal(h.deliveries.length, 1);
});

test('lost lease-write acknowledgement never sends before a confirmed lease and is recovered after expiry', async () => {
  const order = fixture(), h = harness([order]);
  h.faults.afterPut = (_path, value) => {if (value.phase === 'sending') throw new Error('lost acknowledgement');};
  assert.equal((await h.service.notifyOrder(order.idempotencyKey)).outcome, 'pending');
  assert.equal(h.deliveries.length, 0); assert.equal((await h.state())?.phase, 'sending');
  h.faults.afterPut = undefined;
  assert.equal((await h.service.notifyOrder(order.idempotencyKey)).outcome, 'pending');
  h.advance(90_001);
  assert.equal((await h.service.notifyOrder(order.idempotencyKey)).outcome, 'sent');
  assert.equal(h.deliveries.length, 1);
  assert.equal((await h.state())?.attempts, 2);
});

test('Telegram failure persists safe backoff and honours retry_after before later success', async () => {
  const order = fixture(), h = harness([order]);
  h.faults.deliver = async () => {throw new TelegramDeliveryError('RATE_LIMITED', 180);};
  assert.equal((await h.service.notifyOrder(order.idempotencyKey)).outcome, 'pending');
  const state = await h.state();
  assert(state?.phase === 'retry'); assert.equal(state.errorCode, 'RATE_LIMITED'); assert.equal(state.retryAt, start + 180_000);
  h.faults.deliver = undefined; h.advance(179_999);
  assert.equal((await h.service.notifyOrder(order.idempotencyKey)).outcome, 'pending');
  assert.equal(h.deliveries.length, 0);
  h.advance(1);
  assert.equal((await h.service.notifyOrder(order.idempotencyKey)).outcome, 'sent');
  assert.equal((await h.state())?.attempts, 2);
});

test('missing credentials, preview runtime and old or preview orders do not produce metadata or messages', async () => {
  const eligible = fixture();
  for (const overrides of [{config: () => null}, {environment: () => 'preview'}, {environment: () => 'development'}]) {
    const h = harness([eligible], overrides);
    assert.equal((await h.service.notifyOrder(eligible.idempotencyKey)).outcome, 'disabled');
    assert.equal((await h.service.retryOrderNotifications()).outcome, 'disabled');
    assert.equal(h.deliveries.length, 0); assert.equal(h.writes.length, 0);
  }
  for (const order of [fixture({notificationEligible: undefined}), fixture({environment: 'preview'})]) {
    const h = harness([order]);
    assert.equal((await h.service.notifyOrder(order.idempotencyKey)).outcome, 'skipped');
    assert.equal(h.deliveries.length, 0); assert.equal(h.writes.length, 0);
  }
});

test('recovery preserves remaining page keys and advances the cursor across bounded batches', async () => {
  const orders = Array.from({length: 7}, () => fixture());
  const h = harness(orders, {recovery: {maxOrders: 2, pageSize: 3}});
  for (let run = 0; run < 4; run++) {
    const result = await h.service.retryOrderNotifications();
    assert(result.scanned <= 2);
    assert.equal(result.sent, run === 3 ? 1 : 2);
  }
  assert.equal(h.deliveries.length, 7);
  assert.deepEqual(h.pages, [undefined, '3', '6']);
  assert.deepEqual(new Set(h.deliveries.map(order => order.idempotencyKey)), new Set(orders.map(order => order.idempotencyKey)));
  // A later full cycle reads sent markers instead of sending again.
  for (let run = 0; run < 4; run++) await h.service.retryOrderNotifications();
  assert.equal(h.deliveries.length, 7);
});

test('bounded recovery time checkpoints the middle of a page rather than starving its remaining orders', async () => {
  const orders = Array.from({length: 3}, () => fixture());
  const h = harness(orders, {recovery: {maxOrders: 20, pageSize: 20}});
  h.faults.deliver = async order => {h.deliveries.push(order); h.advance(15_000); return {messageId: h.deliveries.length};};
  const first = await h.service.retryOrderNotifications();
  assert.equal(first.scanned, 1); assert.equal(first.outcome, 'pending');
  const cursor = await h.storage.readRecovery();
  assert.deepEqual(cursor?.value.pendingKeys, orders.slice(1).map(order => order.idempotencyKey));
  assert.equal(cursor?.value.leaseUntil, 0);
  await h.service.retryOrderNotifications(); await h.service.retryOrderNotifications();
  assert.equal(h.deliveries.length, 3); assert.deepEqual(h.pages, [undefined]);
});

test('recovery and checkout racing the same saved order still send only once', async () => {
  const order = fixture(), h = harness([order]);
  await Promise.all([h.service.retryOrderNotifications(), h.service.notifyOrder(order.idempotencyKey), h.service.retryOrderNotifications()]);
  assert.equal(h.deliveries.length, 1); assert.equal((await h.state())?.phase, 'sent');
  assert.equal((await h.service.notifyOrder(order.idempotencyKey)).outcome, 'already_sent');
});

test('the sent marker is retained after a lost write acknowledgement, preventing a later duplicate', async () => {
  const order = fixture(), h = harness([order]);
  h.faults.afterPut = (_path, value) => {if (value.phase === 'sent') throw new Error('lost response');};
  assert.equal((await h.service.notifyOrder(order.idempotencyKey)).outcome, 'pending');
  assert.equal(h.deliveries.length, 1);
  h.faults.afterPut = undefined; h.advance(120_000);
  assert.equal((await h.service.notifyOrder(order.idempotencyKey)).outcome, 'already_sent');
  assert.equal(h.deliveries.length, 1);
});

test('a lost Telegram response is retried under the same order ID; exactly-once delivery is not assumed', async () => {
  const order = fixture(), h = harness([order]);
  h.faults.deliver = async sent => {h.deliveries.push(structuredClone(sent)); throw new TelegramDeliveryError('TIMEOUT');};
  assert.equal((await h.service.notifyOrder(order.idempotencyKey)).outcome, 'pending');
  h.faults.deliver = undefined; h.advance(60_000);
  assert.equal((await h.service.notifyOrder(order.idempotencyKey)).outcome, 'sent');
  assert.equal(h.deliveries.length, 2);
  assert.equal(h.deliveries[0].orderId, h.deliveries[1].orderId);
});

test('metadata and diagnostics contain no customer record, token, raw upstream error or destination', async () => {
  const order = fixture(), h = harness([order]);
  h.faults.deliver = async () => {throw new Error(`${token} ${order.customer.address} upstream secret`);};
  await h.service.retryOrderNotifications();
  const stored = [...h.blobs.values()].map(value => value.body).join('\n');
  const logs = h.diagnostics.join('\n');
  for (const secret of [token, config.chatId, order.customer.name, order.customer.phone, order.customer.address, 'upstream secret']) {
    assert(!stored.includes(secret)); assert(!logs.includes(secret));
  }
  assert((await h.state())?.phase === 'retry');
  assert(logs.includes('DELIVERY_FAILED'));
});

test('state corruption fails closed, preserving any prior marker instead of risking a resend', async () => {
  const order = fixture(), h = harness([order]);
  const path = `production/notifications/telegram/orders/${order.idempotencyKey}.json`;
  h.blobs.set(path, {body: '{broken', etag: 'v-corrupt'});
  assert.equal((await h.service.notifyOrder(order.idempotencyKey)).outcome, 'pending');
  assert.equal(h.deliveries.length, 0); assert.equal(h.writes.length, 0);
});

test('stale CAS cannot overwrite a newer sent marker or steal an active recovery lease', async () => {
  const order = fixture(), h = harness([order]);
  const sending: NotificationState = {schemaVersion: 1, key: order.idempotencyKey, phase: 'sending', attempts: 1,
    leaseId: randomUUID(), leaseUntil: start + 90_000, updatedAt: start};
  const etag = await h.storage.writeState(order.idempotencyKey, sending, null);
  await h.storage.writeState(order.idempotencyKey, {schemaVersion: 1, key: order.idempotencyKey, phase: 'sent',
    attempts: 1, updatedAt: start, messageId: 42}, etag);
  await assert.rejects(() => h.storage.writeState(order.idempotencyKey, sending, etag));
  assert.equal((await h.state())?.phase, 'sent');
  await h.storage.writeRecovery({schemaVersion: 1, cursor: null, pendingKeys: [], atEnd: false,
    leaseId: randomUUID(), leaseUntil: start + 90_000, updatedAt: start}, null);
  assert.equal((await h.service.retryOrderNotifications()).outcome, 'busy');
  assert.equal(h.deliveries.length, 0);
});

test('read failures and logging failures are isolated from the saved checkout', async () => {
  const order = fixture(), h = harness([order], {orders: {async read() {throw new Error('fixture read failure');}},
    diagnostic() {throw new Error('logger failure');}});
  assert.deepEqual(await h.service.notifyOrder(order.idempotencyKey), {outcome: 'pending'});
  assert.equal(h.deliveries.length, 0); assert.equal(h.writes.length, 0);
  assert.deepEqual(h.orders.get(order.idempotencyKey), order);
});
