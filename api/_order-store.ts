import { get, put } from '@vercel/blob';
import type { OrderStore, StoredOrder } from './_order-core.js';

export function storageReady(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN || (process.env.BLOB_STORE_ID && process.env.VERCEL_OIDC_TOKEN));
}
export function orderEnvironment(): string {
  return process.env.VERCEL_ENV === 'production' ? 'production' : process.env.VERCEL_ENV === 'preview' ? 'preview' : 'development';
}
function pathname(key: string, environment: string): string {
  if (!/^[0-9a-f-]{36}$/.test(key)) throw new Error('Invalid storage key');
  return `${environment}/orders/${key}.json`;
}
export function createBlobOrderStore(client = {get, put}, environment = orderEnvironment()): OrderStore {
  async function read(key: string): Promise<StoredOrder | null> {
    const result = await client.get(pathname(key, environment), {access: 'private', useCache: false});
    if (!result) return null;
    if (result.statusCode !== 200 || !result.stream) throw new Error('Unexpected storage response');
    const value: unknown = await new Response(result.stream).json();
    const order = value as Partial<StoredOrder> | null;
    if (!order || order.schemaVersion !== 1 || order.idempotencyKey !== key || typeof order.requestFingerprint !== 'string'
      || typeof order.orderId !== 'string' || order.status !== 'PENDING_CONFIRMATION' || !Number.isFinite(order.subtotal)) throw new Error('Invalid stored order');
    return order as StoredOrder;
  }
  return {
    read,
    async create(key, order) {
      try {
        await client.put(pathname(key, environment), JSON.stringify(order), {
          access: 'private', contentType: 'application/json', addRandomSuffix: false,
          allowOverwrite: false, cacheControlMaxAge: 60
        });
        return true;
      } catch (error) {
        // A concurrent create or a lost write acknowledgement is safe to retry.
        // The caller compares the durable record's fingerprint before returning it.
        const existing = await read(key);
        if (existing) return false;
        throw error;
      }
    }
  };
}
export const orderStore = createBlobOrderStore();
