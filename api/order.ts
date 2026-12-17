import { getCatalog } from './_catalog.js';
import { noStore } from './_sheets.js';
import { OrderError, submitOrder } from './_order-core.js';
import { orderEnvironment, orderStore, storageReady } from './_order-store.js';
import { waitUntil } from '@vercel/functions';
import { notifyOrder } from './_order-notifications.js';
import { syncOrderToSheets } from './_order-sheets.js';

async function notifyMerchant(key:string):ReturnType<typeof notifyOrder>{
  const [telegram,sheets]=await Promise.allSettled([notifyOrder(key),syncOrderToSheets(key)]);
  if(sheets.status==='rejected')console.warn('ZOKI_SHEETS_SYNC_DEFERRED');
  return telegram.status==='fulfilled'?telegram.value:{outcome:'pending'};
}

type HandlerDependencies = {
  submit: typeof submitOrder;
  notify: typeof notifyOrder;
  background: (promise: Promise<unknown>) => void;
};

export function createOrderHandler(overrides: Partial<HandlerDependencies> = {}) {
  const dependencies: HandlerDependencies = {submit: submitOrder, notify: notifyMerchant, background: waitUntil, ...overrides};
  return async function handler(req: any, res: any) {
    noStore(res);
    if (req.method !== 'POST') return res.status(405).json({code: 'METHOD_NOT_ALLOWED', error: 'Method not allowed'});
    if (process.env.ZOKI_CHECKOUT_ENABLED !== 'true') return res.status(503).json({code: 'CHECKOUT_DISABLED', error: 'استقبال الطلبات غير متاح مؤقتًا.'});
    if (!storageReady()) return res.status(503).json({code: 'ORDER_STORAGE_UNAVAILABLE', error: 'تسجيل الطلبات غير متاح مؤقتًا. برجاء المحاولة لاحقًا.'});
    if (!String(req.headers['content-type'] || '').toLowerCase().startsWith('application/json')) return res.status(415).json({code: 'INVALID_REQUEST', error: 'برجاء إرسال الطلب من الموقع.'});
    const origin = req.headers.origin;
    const allowedOrigins = new Set(['https://zokikids.vercel.app']);
    for (const host of [process.env.VERCEL_URL, process.env.VERCEL_BRANCH_URL, req.headers.host]) {
      if (typeof host === 'string' && /^[A-Za-z0-9.-]+(?::\d+)?$/.test(host)) allowedOrigins.add('https://' + host);
    }
    if (process.env.VERCEL_ENV !== 'production') allowedOrigins.add('http://localhost:5173');
    if (req.headers['sec-fetch-site'] === 'cross-site' || (origin && (typeof origin !== 'string' || !allowedOrigins.has(origin)))) {
      return res.status(403).json({code: 'ORIGIN_REJECTED', error: 'برجاء إرسال الطلب من موقع Zoki.'});
    }
    let length = Number(req.headers['content-length'] || 0);
    try { length = Math.max(length, Buffer.byteLength(JSON.stringify(req.body) || '')); }
    catch { return res.status(400).json({code: 'INVALID_REQUEST', error: 'بيانات الطلب غير صحيحة.'}); }
    if (!Number.isFinite(length) || length > 20000) return res.status(413).json({code: 'REQUEST_TOO_LARGE', error: 'بيانات الطلب أطول من الحد المسموح.'});
    try {
      const result = await dependencies.submit(req.body, {catalog: getCatalog, store: orderStore, environment: orderEnvironment()});
      // A saved order stays successful even if the alert service or background hook is unavailable.
      // Successful replays also recover alerts after a lost storage acknowledgement.
      try {
        const key = String(req.body?.idempotencyKey || '').trim().toLowerCase();
        dependencies.background(dependencies.notify(key).catch(() => {
          console.error('ZOKI_NOTIFICATION_DEFERRED');
        }));
      } catch {
        console.error('ZOKI_NOTIFICATION_DEFERRED');
      }
      return res.status(result.status).json(result.receipt);
    } catch (error) {
      if (error instanceof OrderError) return res.status(error.status).json({code: error.code, error: error.message});
      // Never log addresses, phone numbers, tokens, request bodies or upstream error text.
      console.error('ZOKI_ORDER_STORAGE_FAILURE', {category: 'persistence_or_catalog'});
      return res.status(503).json({code: 'ORDER_STORAGE_UNAVAILABLE', error: 'تعذر تأكيد حفظ الطلب. أعد المحاولة بنفس البيانات؛ لن يتكرر الطلب المحفوظ.'});
    }
  }
}

export default createOrderHandler();
