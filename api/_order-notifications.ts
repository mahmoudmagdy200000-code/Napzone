import { randomUUID } from 'node:crypto';
import { get, list, put, type GetCommandOptions, type PutCommandOptions } from '@vercel/blob';
import type { OrderStore, StoredOrder } from './_order-core.js';
import { orderEnvironment, orderStore, storageReady } from './_order-store.js';
import { getTelegramConfig, sendTelegramOrder, TelegramDeliveryError, type TelegramConfig } from './_telegram.js';

const KEY = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const PREFIX = 'production/notifications/telegram';
const LEASE_MS = 90_000; // Longer than the two bounded Telegram requests and storage writes.
const STORAGE_TIMEOUT_MS = 4_000;
const DELIVERY_BUDGET_MS = 32_000;
const ERROR_CODES = new Set(['NOT_CONFIGURED', 'INVALID_TARGET', 'RATE_LIMITED', 'TIMEOUT',
  'NETWORK_ERROR', 'INVALID_RESPONSE', 'REDIRECT_REJECTED', 'TELEGRAM_REJECTED', 'SERVICE_UNAVAILABLE', 'DELIVERY_FAILED']);

type StateBase = {schemaVersion: 1; key: string; attempts: number; updatedAt: number};
export type NotificationState = StateBase & (
  | {phase: 'sending'; leaseId: string; leaseUntil: number}
  | {phase: 'sent'; messageId: number}
  | {phase: 'retry'; retryAt: number; errorCode: string}
);
export interface RecoveryState {
  schemaVersion: 1;
  /** Next Blob page. Unprocessed keys from the current page are retained separately. */
  cursor: string | null;
  pendingKeys: string[];
  atEnd: boolean;
  leaseId: string | null;
  leaseUntil: number;
  updatedAt: number;
}
export interface Versioned<T> {value: T; etag: string}
export interface NotificationStore {
  readState(key: string): Promise<Versioned<NotificationState> | null>;
  /** null ETag means create-only; all later writes must match the last observed ETag. */
  writeState(key: string, value: NotificationState, expectedEtag: string | null): Promise<string>;
  readRecovery(): Promise<Versioned<RecoveryState> | null>;
  writeRecovery(value: RecoveryState, expectedEtag: string | null): Promise<string>;
  listOrders(cursor: string | null, limit: number): Promise<{keys: string[]; cursor: string | null; hasMore: boolean}>;
}
export interface NotificationBlobClient {
  get(path: string, options: GetCommandOptions): Promise<{
    statusCode: number; stream: ReadableStream<Uint8Array> | null; blob: {etag: string}
  } | null>;
  put(path: string, body: string, options: PutCommandOptions): Promise<{etag: string}>;
  list(options: {prefix: string; limit: number; cursor?: string; abortSignal: AbortSignal}): Promise<{
    blobs: Array<{pathname: string}>; cursor?: string; hasMore: boolean
  }>;
}

function validTime(value: unknown): value is number {
  return Number.isSafeInteger(value) && Number(value) >= 0;
}
function stateFrom(value: unknown, key: string): NotificationState {
  const state = value as Record<string, unknown> | null;
  if (!state || state.schemaVersion !== 1 || state.key !== key || !Number.isSafeInteger(state.attempts)
    || Number(state.attempts) < 1 || !validTime(state.updatedAt)) throw new Error('Invalid notification state');
  const base: StateBase = {schemaVersion: 1, key, attempts: Number(state.attempts), updatedAt: state.updatedAt};
  if (state.phase === 'sent' && Number.isSafeInteger(state.messageId) && Number(state.messageId) > 0)
    return {...base, phase: 'sent', messageId: Number(state.messageId)};
  if (state.phase === 'sending' && typeof state.leaseId === 'string' && KEY.test(state.leaseId) && validTime(state.leaseUntil))
    return {...base, phase: 'sending', leaseId: state.leaseId, leaseUntil: state.leaseUntil};
  if (state.phase === 'retry' && validTime(state.retryAt) && typeof state.errorCode === 'string' && ERROR_CODES.has(state.errorCode))
    return {...base, phase: 'retry', retryAt: state.retryAt, errorCode: state.errorCode};
  throw new Error('Invalid notification state');
}
function recoveryFrom(value: unknown): RecoveryState {
  const state = value as Record<string, unknown> | null;
  if (!state || state.schemaVersion !== 1 || !(state.cursor === null || (typeof state.cursor === 'string' && state.cursor.length <= 4096))
    || !Array.isArray(state.pendingKeys) || state.pendingKeys.length > 100
    || !state.pendingKeys.every(key => typeof key === 'string' && KEY.test(key))
    || typeof state.atEnd !== 'boolean' || !validTime(state.leaseUntil) || !validTime(state.updatedAt)
    || !(state.leaseId === null || (typeof state.leaseId === 'string' && KEY.test(state.leaseId))))
    throw new Error('Invalid notification recovery state');
  return {schemaVersion: 1, cursor: state.cursor, pendingKeys: [...state.pendingKeys], atEnd: state.atEnd,
    leaseId: state.leaseId, leaseUntil: state.leaseUntil, updatedAt: state.updatedAt};
}

/** Separate private metadata only. Immutable customer orders remain the durable source of work. */
export function createBlobNotificationStore(client: NotificationBlobClient = {get, put, list}, prefix = PREFIX): NotificationStore {
  async function read(path: string): Promise<Versioned<unknown> | null> {
    const result = await client.get(path, {access: 'private', useCache: false, abortSignal: AbortSignal.timeout(STORAGE_TIMEOUT_MS)});
    if (!result) return null;
    if (result.statusCode !== 200 || !result.stream || !result.blob.etag) throw new Error('Invalid notification storage response');
    return {value: await new Response(result.stream).json(), etag: result.blob.etag};
  }
  async function write(path: string, value: unknown, expectedEtag: string | null): Promise<string> {
    const result = await client.put(path, JSON.stringify(value), {access: 'private', contentType: 'application/json',
      addRandomSuffix: false, cacheControlMaxAge: 60, allowOverwrite: expectedEtag !== null,
      ...(expectedEtag === null ? {} : {ifMatch: expectedEtag}), abortSignal: AbortSignal.timeout(STORAGE_TIMEOUT_MS)});
    if (!result.etag) throw new Error('Missing notification storage version');
    return result.etag;
  }
  const statePath = (key: string): string => {
    if (!KEY.test(key)) throw new Error('Invalid notification key');
    return `${prefix}/orders/${key}.json`;
  };
  return {
    async readState(key) {
      const result = await read(statePath(key));
      return result && {value: stateFrom(result.value, key), etag: result.etag};
    },
    writeState: (key, value, etag) => write(statePath(key), stateFrom(value, key), etag),
    async readRecovery() {
      const result = await read(`${prefix}/recovery.json`);
      return result && {value: recoveryFrom(result.value), etag: result.etag};
    },
    writeRecovery: (value, etag) => write(`${prefix}/recovery.json`, recoveryFrom(value), etag),
    async listOrders(cursor, limit) {
      const result = await client.list({prefix: 'production/orders/', limit,
        ...(cursor === null ? {} : {cursor}), abortSignal: AbortSignal.timeout(STORAGE_TIMEOUT_MS)});
      if (result.hasMore && !result.cursor) throw new Error('Missing notification pagination cursor');
      return {keys: result.blobs.flatMap(blob => {
        const match = /^production\/orders\/([0-9a-f-]+)\.json$/.exec(blob.pathname);
        return match && KEY.test(match[1]) ? [match[1]] : [];
      }), cursor: result.hasMore ? result.cursor! : null, hasMore: result.hasMore};
    }
  };
}

export type NotifyOutcome = 'disabled' | 'skipped' | 'pending' | 'already_sent' | 'sent';
export type NotifyResult = {outcome: NotifyOutcome};
export type RecoveryResult = {outcome: 'disabled' | 'busy' | 'unavailable' | 'pending' | 'complete'; scanned: number; sent: number; pending: number};
type Diagnostic = 'ORDER_READ_FAILED' | 'STATE_READ_FAILED' | 'LEASE_WRITE_FAILED' | 'DELIVERY_FAILED'
  | 'STATE_WRITE_FAILED' | 'RECOVERY_FAILED';
export interface NotificationDependencies<T = TelegramConfig> {
  orders: Pick<OrderStore, 'read'>;
  storage: NotificationStore;
  environment: () => string;
  config: () => T | null;
  deliver: (order: StoredOrder, config: T) => Promise<{messageId: number}>;
  includeHistorical?: boolean;
  now?: () => number;
  leaseId?: () => string;
  diagnostic?: (code: Diagnostic) => void;
  recovery?: {maxOrders?: number; pageSize?: number; maxPages?: number; maxRunMs?: number};
}

async function boundedRead<T>(read: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([read, new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error('Order read timed out')), STORAGE_TIMEOUT_MS);
    })]);
  } finally { if (timer) clearTimeout(timer); }
}

/** Best effort delivery with a durable lease/outbox. Telegram has no end-to-end idempotency key. */
export function createOrderNotificationService<T = TelegramConfig>(dependencies: NotificationDependencies<T>) {
  const now = dependencies.now || Date.now;
  const leaseId = dependencies.leaseId || randomUUID;
  const diagnostic = (code: Diagnostic) => {
    // Diagnostics must never affect checkout, or include customer data / upstream errors.
    try { dependencies.diagnostic?.(code); } catch { /* logging is optional */ }
  };
  function configuration(): T | null {
    try { return dependencies.environment() === 'production' ? dependencies.config() : null; }
    catch { return null; }
  }
  async function notify(key: string, config: T): Promise<NotifyResult> {
    if (!KEY.test(key)) return {outcome: 'skipped'};
    let order: StoredOrder | null;
    try { order = await boundedRead(dependencies.orders.read(key)); }
    catch { diagnostic('ORDER_READ_FAILED'); return {outcome: 'pending'}; }
    if (!order || order.environment !== 'production' || (!dependencies.includeHistorical && order.notificationEligible !== true) || order.idempotencyKey !== key)
      return {outcome: 'skipped'};
    let current: Versioned<NotificationState> | null;
    try { current = await dependencies.storage.readState(key); }
    catch { diagnostic('STATE_READ_FAILED'); return {outcome: 'pending'}; }
    const time = now();
    if (current?.value.phase === 'sent') return {outcome: 'already_sent'};
    if (current?.value.phase === 'sending' && current.value.leaseUntil > time) return {outcome: 'pending'};
    if (current?.value.phase === 'retry' && current.value.retryAt > time) return {outcome: 'pending'};
    const claim: NotificationState = {schemaVersion: 1, key, phase: 'sending', attempts: (current?.value.attempts || 0) + 1,
      updatedAt: time, leaseId: leaseId(), leaseUntil: time + LEASE_MS};
    let claimEtag: string;
    try { claimEtag = await dependencies.storage.writeState(key, claim, current?.etag || null); }
    catch { diagnostic('LEASE_WRITE_FAILED'); return {outcome: 'pending'}; }

    let next: NotificationState;
    try {
      const receipt = await dependencies.deliver(order, config);
      if (!Number.isSafeInteger(receipt.messageId) || receipt.messageId <= 0) throw new TelegramDeliveryError('INVALID_RESPONSE');
      next = {schemaVersion: 1, key, phase: 'sent', attempts: claim.attempts, updatedAt: now(), messageId: receipt.messageId};
    } catch (error) {
      diagnostic('DELIVERY_FAILED');
      const backoff = Math.min(3_600_000, 60_000 * 2 ** Math.min(claim.attempts - 1, 10));
      const retryAfter = error instanceof TelegramDeliveryError ? (error.retryAfterSeconds || 0) * 1000 : 0;
      next = {schemaVersion: 1, key, phase: 'retry', attempts: claim.attempts, updatedAt: now(),
        retryAt: now() + Math.max(backoff, retryAfter),
        errorCode: error instanceof TelegramDeliveryError && ERROR_CODES.has(error.code) ? error.code : 'DELIVERY_FAILED'};
    }
    try { await dependencies.storage.writeState(key, next, claimEtag); }
    catch {
      // A lost Telegram reply or sent-marker acknowledgement can cause a later duplicate.
      // The immutable order ID in every message lets the operator recognise that case.
      diagnostic('STATE_WRITE_FAILED'); return {outcome: 'pending'};
    }
    return {outcome: next.phase === 'sent' ? 'sent' : 'pending'};
  }

  async function notifyOrder(key: string): Promise<NotifyResult> {
    const config = configuration();
    if (!config) return {outcome: 'disabled'};
    try { return await notify(key, config); }
    catch { diagnostic('DELIVERY_FAILED'); return {outcome: 'pending'}; }
  }

  async function retryOrderNotifications(): Promise<RecoveryResult> {
    const result: RecoveryResult = {outcome: 'disabled', scanned: 0, sent: 0, pending: 0};
    const config = configuration();
    if (!config) return result;
    const maxOrders = Math.min(100, Math.max(1, dependencies.recovery?.maxOrders || 25));
    const pageSize = Math.min(100, Math.max(1, dependencies.recovery?.pageSize || 20));
    const maxPages = Math.min(10, Math.max(1, dependencies.recovery?.maxPages || 5));
    const deadline = now() + Math.min(45_000, dependencies.recovery?.maxRunMs || 45_000);
    let checkpoint: Versioned<RecoveryState> | null = null;
    let ownsLease = false;
    try {
      checkpoint = await dependencies.storage.readRecovery();
      if (checkpoint && checkpoint.value.leaseUntil > now()) return {...result, outcome: 'busy'};
      const previous = checkpoint?.value;
      const state: RecoveryState = {schemaVersion: 1, cursor: previous?.cursor || null,
        pendingKeys: previous?.pendingKeys || [], atEnd: previous?.pendingKeys.length ? previous.atEnd : false,
        leaseId: leaseId(), leaseUntil: now() + LEASE_MS, updatedAt: now()};
      const etag = await dependencies.storage.writeRecovery(state, checkpoint?.etag || null);
      checkpoint = {value: state, etag}; ownsLease = true;
      let pages = 0;
      while (result.scanned < maxOrders && now() + DELIVERY_BUDGET_MS <= deadline) {
        if (!checkpoint.value.pendingKeys.length) {
          if (checkpoint.value.atEnd || pages >= maxPages) break;
          const page = await dependencies.storage.listOrders(checkpoint.value.cursor, pageSize);
          const fetched: RecoveryState = {...checkpoint.value, pendingKeys: [...page.keys], cursor: page.cursor,
            atEnd: !page.hasMore, updatedAt: now()};
          const fetchedEtag = await dependencies.storage.writeRecovery(fetched, checkpoint.etag);
          checkpoint = {value: fetched, etag: fetchedEtag}; pages++;
          if (!page.keys.length) continue;
          // Listing/checkpointing can consume the time reserved for one complete attempt.
          if (now() + DELIVERY_BUDGET_MS > deadline) break;
        }
        const key = checkpoint.value.pendingKeys[0];
        const delivery = await notify(key, config);
        result.scanned++;
        if (delivery.outcome === 'sent') result.sent++;
        if (delivery.outcome === 'pending') result.pending++;
        const advanced: RecoveryState = {...checkpoint.value, pendingKeys: checkpoint.value.pendingKeys.slice(1), updatedAt: now()};
        const advancedEtag = await dependencies.storage.writeRecovery(advanced, checkpoint.etag);
        checkpoint = {value: advanced, etag: advancedEtag};
      }
      result.outcome = checkpoint.value.pendingKeys.length || !checkpoint.value.atEnd || result.pending ? 'pending' : 'complete';
    } catch {
      diagnostic('RECOVERY_FAILED'); result.outcome = 'unavailable';
    } finally {
      if (ownsLease && checkpoint) {
        try {
          await dependencies.storage.writeRecovery({...checkpoint.value, leaseId: null, leaseUntil: 0, updatedAt: now()}, checkpoint.etag);
        } catch { diagnostic('RECOVERY_FAILED'); result.outcome = 'unavailable'; }
      }
    }
    return result;
  }
  return {notifyOrder, retryOrderNotifications};
}

const notifications = createOrderNotificationService({orders: orderStore, storage: createBlobNotificationStore(),
  environment: orderEnvironment, config: () => storageReady() ? getTelegramConfig() : null,
  deliver: sendTelegramOrder, diagnostic: code => console.warn('[order-notifications]', code)});

export const notifyOrder = notifications.notifyOrder;
export const retryOrderNotifications = notifications.retryOrderNotifications;
