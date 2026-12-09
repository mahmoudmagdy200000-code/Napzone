import { createHash } from 'node:crypto';
import type { Catalog } from '../src/types.js';
import { GOVERNORATES } from '../src/types.js';

export class OrderError extends Error {
  readonly status: number;
  readonly code: string;
  constructor(status: number, code: string, message: string) {
    super(message); this.name = 'OrderError'; this.status = status; this.code = code;
  }
}

export interface OrderCustomer {name: string; phone: string; governorate: string; address: string; notes: string}
export interface RequestedLine {sku: string; quantity: number; requestedSize: string}
export interface OrderReceipt {
  orderId: string; status: 'PENDING_CONFIRMATION'; subtotal: number; shipping: number | null; total: number | null;
  shippingStatus: 'QUOTED' | 'PENDING_CONFIRMATION'; message: string; duplicate?: boolean;
}
export interface StoredOrder extends OrderReceipt {
  schemaVersion: 1; idempotencyKey: string; requestFingerprint: string; createdAt: string; environment: string;
  customer: OrderCustomer;
  items: Array<RequestedLine & {productId: string; productName: string; color: string; price: number}>;
  terms: {version: string; acceptedAt: string};
  /** Only newly accepted live orders enter the owner's notification recovery scan. */
  notificationEligible?: true;
}
export interface OrderStore {
  read(key: string): Promise<StoredOrder | null>;
  /** Atomically creates a new record; false means the key already exists. */
  create(key: string, order: StoredOrder): Promise<boolean>;
}
export interface OrderDependencies {
  catalog: () => Promise<Catalog>; store: OrderStore; environment: string; now?: () => Date;
}

const keyPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const invalid = (code: string, message: string): never => { throw new OrderError(400, code, message); };
function field(value: unknown, max: number): string {
  if (value == null) return '';
  if (typeof value !== 'string' || value.length > max || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u.test(value))
    return invalid('INVALID_REQUEST', 'برجاء مراجعة البيانات المكتوبة.');
  return value.trim().replace(/\s+/g, ' ');
}
function phoneNumber(value: unknown): string {
  return field(value, 40).replace(/[٠-٩]/g, digit => String(digit.charCodeAt(0) - 0x660))
    .replace(/[۰-۹]/g, digit => String(digit.charCodeAt(0) - 0x6f0))
    .replace(/[\s()-]/g, '').replace(/^(?:\+20|0020)/, '0');
}
function normalizeRequest(input: unknown) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return invalid('INVALID_REQUEST', 'بيانات الطلب غير صحيحة.');
  const body = input as Record<string, unknown>;
  const idempotencyKey = field(body.idempotencyKey, 80).toLowerCase();
  if (!keyPattern.test(idempotencyKey)) return invalid('INVALID_REQUEST', 'برجاء تحديث الصفحة والمحاولة مرة أخرى.');
  if (body.acceptedTerms !== true) return invalid('TERMS_REQUIRED', 'برجاء الموافقة على سياسة الطلب والخصوصية.');
  if (body.website != null && body.website !== '') return invalid('INVALID_REQUEST', 'تعذر إرسال الطلب.');
  if (!body.customer || typeof body.customer !== 'object' || Array.isArray(body.customer)) return invalid('INVALID_CUSTOMER', 'بيانات التواصل غير مكتملة.');
  const customerInput = body.customer as Record<string, unknown>;
  const customer: OrderCustomer = {
    name: field(customerInput.name, 100), phone: phoneNumber(customerInput.phone), governorate: field(customerInput.governorate, 60),
    address: field(customerInput.address, 300), notes: field(customerInput.notes, 500)
  };
  if (customer.name.length < 3 || !/^01[0125]\d{8}$/.test(customer.phone) || customer.address.length < 10
    || !(GOVERNORATES as readonly string[]).includes(customer.governorate))
    return invalid('INVALID_CUSTOMER', 'برجاء كتابة الاسم ورقم موبايل مصري صحيح والمحافظة والعنوان بالتفصيل.');
  if (!Array.isArray(body.lines) || body.lines.length < 1 || body.lines.length > 15) return invalid('INVALID_CART', 'السلة غير صحيحة.');
  const seen = new Set<string>();
  const lines: RequestedLine[] = body.lines.map(value => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return invalid('INVALID_CART', 'بيانات الموديلات غير صحيحة.');
    const line = value as Record<string, unknown>;
    const sku = field(line.sku, 80);
    if (typeof line.requestedSize !== 'string') return invalid('INVALID_SIZE', 'برجاء اختيار المقاس من المقاسات المتاحة.');
    const requestedSize = field(line.requestedSize, 40);
    if (!sku || !/^[A-Za-z0-9_-]+$/.test(sku) || !Number.isInteger(line.quantity)
      || Number(line.quantity) < 1 || Number(line.quantity) > 15) return invalid('INVALID_CART', 'الكمية المطلوبة غير صحيحة.');
    if (!requestedSize) return invalid('INVALID_SIZE', 'برجاء تحديد المقاس المطلوب لكل طقم.');
    const identity = sku + ':' + requestedSize.toLowerCase();
    if (seen.has(identity)) return invalid('INVALID_CART', 'برجاء دمج الكميات المتكررة لنفس المقاس.');
    seen.add(identity);
    return {sku, quantity: Number(line.quantity), requestedSize};
  });
  // Browser-supplied prices, totals, inventory and status are never trusted.
  const canonicalLines = lines.map(line => ({...line, requestedSize: line.requestedSize.toLowerCase()}))
    .sort((a, b) => (a.sku + ':' + a.requestedSize).localeCompare(b.sku + ':' + b.requestedSize));
  const requestFingerprint = createHash('sha256').update(JSON.stringify({customer, lines: canonicalLines, acceptedTerms: true})).digest('hex');
  return {idempotencyKey, customer, lines, requestFingerprint};
}
export function publicReceipt(order: StoredOrder, duplicate = false): OrderReceipt {
  return {
    orderId: order.orderId, status: order.status, subtotal: order.subtotal, shipping: order.shipping, total: order.total,
    shippingStatus: order.shippingStatus, message: order.message, ...(duplicate ? {duplicate: true} : {})
  };
}
function replay(order: StoredOrder, fingerprint: string): OrderReceipt {
  if (order.requestFingerprint !== fingerprint) throw new OrderError(409, 'IDEMPOTENCY_CONFLICT', 'رقم المحاولة مرتبط بطلب مختلف. راجع الطلب قبل إرساله من جديد.');
  return publicReceipt(order, true);
}

/** Durable request intake. A receipt never claims stock reservation or payment. */
export async function submitOrder(input: unknown, dependencies: OrderDependencies): Promise<{status: 200 | 201; receipt: OrderReceipt}> {
  const request = normalizeRequest(input);
  const existing = await dependencies.store.read(request.idempotencyKey);
  if (existing) return {status: 200, receipt: replay(existing, request.requestFingerprint)};
  const catalog = await dependencies.catalog();
  const variants = new Map(catalog.products.flatMap(product => product.variants.map(variant => [variant.sku, {product, variant}] as const)));
  const quantities = new Map<string, number>();
  const items = request.lines.map(line => {
    const found = variants.get(line.sku);
    if (!found || !Number.isFinite(found.product.price) || found.product.price <= 0) throw new OrderError(409, 'ITEM_UNAVAILABLE', 'الموديل أو اللون المطلوب غير متاح للطلب حاليًا.');
    const {product, variant} = found;
    const quantity = (quantities.get(line.sku) || 0) + line.quantity;
    quantities.set(line.sku, quantity);
    if (variant.stock === null) {
      if (!variant.requestSize || catalog.orderMode !== 'confirmation') throw new OrderError(409, 'ITEM_UNAVAILABLE', 'توافر هذا المقاس لم يتأكد بعد.');
    } else if (!Number.isFinite(variant.stock) || variant.stock < quantity) {
      throw new OrderError(409, 'ITEM_UNAVAILABLE', 'الكمية المطلوبة غير متاحة. راجع السلة من فضلك.');
    }
    const validSize = variant.requestSize
      ? variant.sizeOptions?.includes(line.requestedSize) === true
      : line.requestedSize === variant.size;
    if (!validSize) throw new OrderError(400, 'INVALID_SIZE', 'برجاء اختيار المقاس من المقاسات المتاحة لهذا الموديل.');
    return {...line, productId: product.id, productName: product.name, color: variant.color, price: product.price};
  });
  const fee = catalog.shipping[request.customer.governorate];
  const shipping = typeof fee === 'number' && Number.isFinite(fee) && fee >= 0 ? fee : null;
  if (shipping === null && catalog.orderMode !== 'confirmation') throw new OrderError(422, 'SHIPPING_UNAVAILABLE', 'الشحن لهذه المحافظة غير متاح حاليًا.');
  const subtotal = items.reduce((sum, line) => sum + line.price * line.quantity, 0);
  if (!Number.isSafeInteger(subtotal) || subtotal > 250000) return invalid('INVALID_CART', 'إجمالي الطلب غير صحيح.');
  const now = (dependencies.now || (() => new Date()))();
  const dateCode = new Intl.DateTimeFormat('en-CA', {timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit'}).format(now).replace(/-/g, '');
  const createdAt = now.toISOString();
  const order: StoredOrder = {
    schemaVersion: 1, idempotencyKey: request.idempotencyKey, requestFingerprint: request.requestFingerprint,
    orderId: 'ZK-' + dateCode + '-' + request.idempotencyKey.replace(/-/g, '').slice(0, 12).toUpperCase(),
    createdAt, environment: dependencies.environment, status: 'PENDING_CONFIRMATION', customer: request.customer, items,
    subtotal, shipping, total: shipping === null ? null : subtotal + shipping,
    shippingStatus: shipping === null ? 'PENDING_CONFIRMATION' : 'QUOTED',
    message: shipping === null
      ? 'استلمنا طلبك. هنتواصل معاك لتأكيد المقاس والتوفر ومصاريف الشحن قبل تجهيز الطلب. الدفع عند الاستلام.'
      : 'استلمنا طلبك. الإجمالي شامل مصاريف الشحن الموضحة للطلب كله. هنتواصل معاك لتأكيد المقاس والتوفر وإمكانية التوصيل قبل التجهيز. الدفع عند الاستلام.',
    terms: {version: '2026-12-09', acceptedAt: createdAt},
    ...(dependencies.environment === 'production' ? {notificationEligible: true as const} : {})
  };
  const created = await dependencies.store.create(request.idempotencyKey, order);
  if (!created) {
    const concurrent = await dependencies.store.read(request.idempotencyKey);
    if (!concurrent) throw new OrderError(503, 'ORDER_STORAGE_UNAVAILABLE', 'تعذر التأكد من حفظ الطلب. أعد المحاولة بنفس بيانات الطلب.');
    return {status: 200, receipt: replay(concurrent, request.requestFingerprint)};
  }
  return {status: 201, receipt: publicReceipt(order)};
}
