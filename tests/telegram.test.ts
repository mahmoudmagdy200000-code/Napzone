import assert from 'node:assert/strict';
import test from 'node:test';
import { formatTelegramOrder, getTelegramConfig, sendTelegramOrder, TelegramDeliveryError } from '../api/_telegram.js';
import type { StoredOrder } from '../api/_order-core.js';

const config = {token: '123456789:TEST_ONLY_NOT_A_REAL_BOT_TOKEN_123456', chatId: '123456789'};
const environment = {VERCEL_ENV: 'production', ZOKI_TELEGRAM_BOT_TOKEN: config.token, ZOKI_TELEGRAM_CHAT_ID: config.chatId};
const fixture = (): StoredOrder => ({
  schemaVersion: 1, idempotencyKey: 'f970db9c-704a-4b86-8cb8-98fa338f5b3c', requestFingerprint: 'fixture',
  orderId: 'ZK-TEST-DO-NOT-FULFIL', createdAt: '2026-12-09T18:00:00Z', environment: 'production', status: 'PENDING_CONFIRMATION',
  customer: {name: 'اختبار زوكي', phone: '01000000000', governorate: 'القاهرة', address: 'عنوان اختبار غير مخصص للشحن', notes: 'TEST ONLY — DO NOT FULFIL OR CONTACT'},
  items: [{sku: 'ZK006-BLACK-PINK-REQUEST', productId: 'ZK006', productName: 'Papillon Bow Set', color: 'Black / Pink', requestedSize: '12', quantity: 1, price: 1300}],
  subtotal: 1300, shipping: 120, total: 1420, shippingStatus: 'QUOTED', message: '', terms: {version: '2026-12-09', acceptedAt: '2026-12-09T18:00:00Z'}
});
const json = (value: unknown, status = 200): Response => new Response(JSON.stringify(value), {status, headers: {'content-type': 'application/json'}});
const chatResponse = () => json({ok: true, result: {id: Number(config.chatId), type: 'private'}});
const sentResponse = () => json({ok: true, result: {message_id: 123, chat: {id: Number(config.chatId), type: 'private'}}});
async function rejectsCode(run: () => Promise<unknown>, code: string) {
  await assert.rejects(run, error => error instanceof TelegramDeliveryError && error.code === code);
}

test('Telegram configuration is server-only and production-only with a positive private chat identifier', () => {
  assert.deepEqual(getTelegramConfig(environment), config);
  for (const VERCEL_ENV of ['preview', 'development', undefined]) assert.equal(getTelegramConfig({...environment, VERCEL_ENV}), null);
  for (const ZOKI_TELEGRAM_CHAT_ID of ['', '-100123456', '@group', '00123', '1.5', '9007199254740992'])
    assert.equal(getTelegramConfig({...environment, ZOKI_TELEGRAM_CHAT_ID}), null);
  for (const ZOKI_TELEGRAM_BOT_TOKEN of ['', 'not-a-token', '12345:abc\nsecret'])
    assert.equal(getTelegramConfig({...environment, ZOKI_TELEGRAM_BOT_TOKEN}), null);
});

test('plain-text order notification includes recorded customer, items, totals and status', () => {
  const order = fixture(), message = formatTelegramOrder(order);
  for (const content of [order.orderId, order.customer.name, order.customer.phone, order.customer.governorate, order.customer.address,
    order.customer.notes, 'Papillon Bow Set', 'أسود ووردي', 'مقاس 12', 'عدد 1', '1,300 ج.م', '120 ج.م', '1,420 ج.م', 'بانتظار تأكيد الطلب', 'التاريخ:'])
    assert(message.includes(content), 'Missing expected notification field');
  assert(message.length <= 4000);
  order.shipping = null; order.total = null;
  const unknown = formatTelegramOrder(order);
  assert(unknown.includes('الشحن: بانتظار التأكيد')); assert(unknown.includes('الإجمالي: بانتظار التأكيد'));
});

test('long messages retain every cart line and totals within Telegram UTF-16 limits', () => {
  const order = fixture();
  order.customer.name = 'اسم '.repeat(1000); order.customer.address = 'العنوان '.repeat(1000); order.customer.notes = '🧸'.repeat(4000);
  order.items = Array.from({length: 15}, (_, index) => ({...order.items[0], productName: `PRODUCT-${index + 1} ` + '🧸'.repeat(1000), color: 'لون '.repeat(1000), requestedSize: 'مقاس '.repeat(1000)}));
  const message = formatTelegramOrder(order);
  assert(message.length <= 4000);
  for (let index = 1; index <= 15; index++) assert(message.includes(`PRODUCT-${index} `), 'A cart line was lost');
  assert(message.includes('إجمالي المنتجات: 1,300 ج.م')); assert(message.includes('الإجمالي: 1,420 ج.م'));
  assert(!/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/.test(message));
});

test('delivery verifies the exact private chat before sending plaintext and returns the message ID', async () => {
  const calls: Array<{url: string; options: RequestInit}> = [];
  const fetcher = (async (input: RequestInfo | URL, options?: RequestInit) => {
    calls.push({url: String(input), options: options || {}});
    return calls.length === 1 ? chatResponse() : sentResponse();
  }) as typeof fetch;
  assert.deepEqual(await sendTelegramOrder(fixture(), config, fetcher), {messageId: 123});
  assert.equal(calls.length, 2); assert(calls[0].url.endsWith('/getChat')); assert(calls[1].url.endsWith('/sendMessage'));
  for (const call of calls) {
    assert.equal(call.options.method, 'POST'); assert.equal(call.options.redirect, 'error'); assert(call.options.signal instanceof AbortSignal);
  }
  const body = JSON.parse(calls[1].options.body as string);
  assert.equal(body.chat_id, config.chatId); assert.equal(body.parse_mode, undefined);
  assert.deepEqual(body.link_preview_options, {is_disabled: true}); assert.equal(body.protect_content, undefined);
});

test('group chats and mismatched recipients are rejected without sending order details', async () => {
  for (const chat of [{id: Number(config.chatId), type: 'group'}, {id: 987654321, type: 'private'}]) {
    let calls = 0;
    const fetcher = (async () => {calls++; return json({ok: true, result: chat});}) as typeof fetch;
    await rejectsCode(() => sendTelegramOrder(fixture(), config, fetcher), 'INVALID_TARGET'); assert.equal(calls, 1);
  }
});

test('preview records and invalid credentials cannot trigger outbound requests', async () => {
  let calls = 0;
  const fetcher = (async () => {calls++; return chatResponse();}) as typeof fetch;
  const order = fixture(); order.environment = 'preview';
  await rejectsCode(() => sendTelegramOrder(order, config, fetcher), 'NOT_CONFIGURED');
  await rejectsCode(() => sendTelegramOrder(fixture(), {...config, chatId: '-1'}, fetcher), 'NOT_CONFIGURED');
  assert.equal(calls, 0);
});

test('Telegram rate limits retain only bounded retry metadata', async () => {
  const fetcher = (async () => json({ok: false, error_code: 429, description: config.token, parameters: {retry_after: 37}}, 429)) as typeof fetch;
  await assert.rejects(() => sendTelegramOrder(fixture(), config, fetcher), error => {
    assert(error instanceof TelegramDeliveryError); assert.equal(error.code, 'RATE_LIMITED'); assert.equal(error.retryAfterSeconds, 37);
    assert(!String(error).includes(config.token)); return true;
  });
});

test('a stalled Telegram request is aborted after six seconds', async context => {
  context.mock.timers.enable({apis: ['setTimeout']});
  let aborted = false;
  const fetcher = (async (_input: RequestInfo | URL, options?: RequestInit) => new Promise<Response>((_resolve, reject) => {
    options?.signal?.addEventListener('abort', () => {aborted = true; reject(new DOMException('test timeout', 'AbortError'));}, {once: true});
  })) as typeof fetch;
  const pending = sendTelegramOrder(fixture(), config, fetcher);
  context.mock.timers.tick(5999); assert.equal(aborted, false);
  context.mock.timers.tick(1); assert.equal(aborted, true);
  await rejectsCode(() => pending, 'TIMEOUT');
});

test('timeouts and upstream/network failures never expose tokens, phone or response bodies', async () => {
  const secret = config.token + ' ' + fixture().customer.phone;
  const cases: Array<[string, typeof fetch]> = [
    ['TIMEOUT', (async () => {throw new DOMException(secret, 'AbortError');}) as typeof fetch],
    ['NETWORK_ERROR', (async () => {throw new Error(secret);}) as typeof fetch],
    ['TELEGRAM_REJECTED', (async () => json({ok: false, description: secret}, 403)) as typeof fetch],
    ['SERVICE_UNAVAILABLE', (async () => new Response(secret, {status: 503})) as typeof fetch],
    ['INVALID_RESPONSE', (async () => new Response(secret, {status: 200})) as typeof fetch],
    ['REDIRECT_REJECTED', (async () => new Response(null, {status: 302, headers: {location: 'https://unrelated.example'}})) as typeof fetch]
  ];
  for (const [code, fetcher] of cases) {
    await assert.rejects(() => sendTelegramOrder(fixture(), config, fetcher), error => {
      assert(error instanceof TelegramDeliveryError); assert.equal(error.code, code);
      const visible = String(error) + JSON.stringify(error);
      assert(!visible.includes(config.token)); assert(!visible.includes(fixture().customer.phone)); return true;
    });
  }
});

test('a send response needs a valid message identifier and the verified private destination', async () => {
  for (const result of [{message_id: 0, chat: {id: Number(config.chatId), type: 'private'}}, {message_id: 123, chat: {id: 987654321, type: 'private'}}]) {
    let calls = 0;
    const fetcher = (async () => ++calls === 1 ? chatResponse() : json({ok: true, result})) as typeof fetch;
    await rejectsCode(() => sendTelegramOrder(fixture(), config, fetcher), 'INVALID_RESPONSE'); assert.equal(calls, 2);
  }
});
