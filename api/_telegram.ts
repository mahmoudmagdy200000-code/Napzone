import type { StoredOrder } from './_order-core.js';

export type TelegramConfig = {token: string; chatId: string};
type TelegramErrorCode = 'NOT_CONFIGURED' | 'INVALID_TARGET' | 'RATE_LIMITED' | 'TIMEOUT'
  | 'NETWORK_ERROR' | 'INVALID_RESPONSE' | 'REDIRECT_REJECTED' | 'TELEGRAM_REJECTED' | 'SERVICE_UNAVAILABLE';

/** Only these safe codes may reach logs or retry metadata; never retain an upstream error. */
export class TelegramDeliveryError extends Error {
  readonly code: TelegramErrorCode;
  readonly retryAfterSeconds?: number;
  constructor(code: TelegramErrorCode, retryAfterSeconds?: number) {
    super('Telegram delivery failed: ' + code);
    this.name = 'TelegramDeliveryError'; this.code = code;
    if (Number.isSafeInteger(retryAfterSeconds) && Number(retryAfterSeconds) > 0)
      this.retryAfterSeconds = Math.min(Number(retryAfterSeconds), 86400);
  }
}

function validConfig(config: TelegramConfig): boolean {
  return /^\d{5,20}:[A-Za-z0-9_-]{20,100}$/.test(config.token)
    && /^[1-9]\d{0,15}$/.test(config.chatId) && Number.isSafeInteger(Number(config.chatId));
}

export function getTelegramConfig(env: NodeJS.ProcessEnv = process.env): TelegramConfig | null {
  if (env.VERCEL_ENV !== 'production') return null;
  const config = {token: env.ZOKI_TELEGRAM_BOT_TOKEN?.trim() || '', chatId: env.ZOKI_TELEGRAM_CHAT_ID?.trim() || ''};
  return validConfig(config) ? config : null;
}

function text(value: unknown, limit: number): string {
  const content = String(value ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
  if (content.length <= limit) return content;
  // Telegram's limit is measured in UTF-16 code units; do not split an emoji surrogate pair.
  let clipped = content.slice(0, Math.max(0, limit - 1));
  if (/[\uD800-\uDBFF]$/.test(clipped)) clipped = clipped.slice(0, -1);
  return clipped + '…';
}

function money(value: number | null): string {
  return value !== null && Number.isSafeInteger(value) && value >= 0
    ? new Intl.NumberFormat('en-EG', {maximumFractionDigits: 0}).format(value) + ' ج.م'
    : 'بانتظار التأكيد';
}

const colorLabels: Record<string, string> = {
  'Cream / Pink': 'كريمي ووردي', 'Black / Pink': 'أسود ووردي', 'Black / Lilac': 'أسود وموف'
};

/** One plain-text message. Every approved cart line and the recorded totals are retained. */
export function formatTelegramOrder(order: StoredOrder): string {
  const date = new Date(order.createdAt);
  const timestamp = Number.isFinite(date.getTime())
    ? new Intl.DateTimeFormat('ar-EG', {timeZone: 'Africa/Cairo', dateStyle: 'short', timeStyle: 'short'}).format(date)
    : text(order.createdAt, 40);
  const header = ['🔔 طلب جديد من ZOKI', 'رقم الطلب: ' + text(order.orderId, 80), 'التاريخ: ' + timestamp,
    'الحالة: بانتظار تأكيد الطلب', 'الدفع: عند الاستلام'].join('\n');
  const customer = ['العميل: ' + text(order.customer.name, 100), 'الموبايل: ' + text(order.customer.phone, 40),
    'المحافظة: ' + text(order.customer.governorate, 60), 'العنوان: ' + text(order.customer.address, 300)].join('\n');
  const totals = ['إجمالي المنتجات: ' + money(order.subtotal), 'الشحن: ' + money(order.shipping),
    'الإجمالي: ' + money(order.total)].join('\n');
  const notes = text(order.customer.notes, 500);
  const prefix = header + '\n\n' + customer + '\n\nالقطع:\n';
  const suffix = '\n\n' + totals + (notes ? '\n\nملاحظات: ' + notes : '');
  const items = order.items.slice(0, 15);
  const perItemBudget = Math.floor((4000 - prefix.length - suffix.length - Math.max(0, items.length - 1) * 2) / Math.max(1, items.length));
  const lines = items.map((item, index) => {
    const quantity = Number.isInteger(item.quantity) && item.quantity >= 1 && item.quantity <= 15 ? item.quantity : '—';
    const detail = `${text(colorLabels[item.color] || item.color, 40)} · مقاس ${text(item.requestedSize, 40)} · عدد ${quantity} · ${money(item.price * item.quantity)}`;
    const number = `${index + 1}. `;
    const nameLimit = Math.min(80, Math.max(1, perItemBudget - number.length - detail.length - 1));
    return number + text(item.productName || item.productId, nameLimit) + '\n' + detail;
  });
  const result = prefix + lines.join('\n\n') + suffix;
  if (result.length > 4000) throw new TelegramDeliveryError('INVALID_RESPONSE');
  return result;
}

const isTimeout = (error: unknown, signal: AbortSignal): boolean => signal.aborted
  || (error instanceof Error && (error.name === 'AbortError' || error.name === 'TimeoutError'));

async function telegramRequest(config: TelegramConfig, method: 'getChat' | 'sendMessage', body: Record<string, unknown>, fetcher: typeof fetch): Promise<Record<string, unknown>> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);
  try {
    let response: Response;
    try {
      response = await fetcher(`https://api.telegram.org/bot${config.token}/${method}`, {
        method: 'POST', redirect: 'error', signal: controller.signal,
        headers: {'content-type': 'application/json', accept: 'application/json'}, body: JSON.stringify(body)
      });
    } catch (error) {
      throw new TelegramDeliveryError(isTimeout(error, controller.signal) ? 'TIMEOUT' : 'NETWORK_ERROR');
    }
    if (response.redirected || (response.status >= 300 && response.status < 400)) throw new TelegramDeliveryError('REDIRECT_REJECTED');
    let data: Record<string, unknown> | null = null;
    try {
      const value: unknown = await response.json();
      if (value && typeof value === 'object' && !Array.isArray(value)) data = value as Record<string, unknown>;
    } catch (error) {
      if (isTimeout(error, controller.signal)) throw new TelegramDeliveryError('TIMEOUT');
    }
    const upstreamCode = typeof data?.error_code === 'number' ? data.error_code : response.status;
    if (response.status === 429 || upstreamCode === 429) {
      const parameters = data?.parameters;
      const retryAfter = parameters && typeof parameters === 'object' && !Array.isArray(parameters)
        ? (parameters as Record<string, unknown>).retry_after : undefined;
      throw new TelegramDeliveryError('RATE_LIMITED', typeof retryAfter === 'number' ? retryAfter : undefined);
    }
    if (response.status >= 500 || upstreamCode >= 500) throw new TelegramDeliveryError('SERVICE_UNAVAILABLE');
    if (!response.ok || data?.ok === false) throw new TelegramDeliveryError('TELEGRAM_REJECTED');
    if (data?.ok !== true || !data.result || typeof data.result !== 'object' || Array.isArray(data.result))
      throw new TelegramDeliveryError('INVALID_RESPONSE');
    return data.result as Record<string, unknown>;
  } finally {
    clearTimeout(timer);
  }
}

export async function sendTelegramOrder(order: StoredOrder, config: TelegramConfig, fetcher: typeof fetch = fetch): Promise<{messageId: number}> {
  if (!validConfig(config) || order.environment !== 'production') throw new TelegramDeliveryError('NOT_CONFIGURED');
  const chat = await telegramRequest(config, 'getChat', {chat_id: config.chatId}, fetcher);
  if (chat.type !== 'private' || String(chat.id) !== config.chatId) throw new TelegramDeliveryError('INVALID_TARGET');
  const result = await telegramRequest(config, 'sendMessage', {
    chat_id: config.chatId, text: formatTelegramOrder(order),
    link_preview_options: {is_disabled: true}
  }, fetcher);
  const sentChat = result.chat;
  if (!Number.isSafeInteger(result.message_id) || Number(result.message_id) < 1 || !sentChat || typeof sentChat !== 'object'
    || Array.isArray(sentChat) || String((sentChat as Record<string, unknown>).id) !== config.chatId
    || (sentChat as Record<string, unknown>).type !== 'private') throw new TelegramDeliveryError('INVALID_RESPONSE');
  return {messageId: Number(result.message_id)};
}
