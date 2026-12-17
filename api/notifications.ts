import { timingSafeEqual } from 'node:crypto';
import { noStore } from './_sheets.js';
import { retryOrderNotifications } from './_order-notifications.js';
import { recoverSheetsOrders } from './_order-sheets.js';

async function recoverMerchant():ReturnType<typeof retryOrderNotifications>{
  const [telegram,sheets]=await Promise.allSettled([retryOrderNotifications(),recoverSheetsOrders()]);
  if(sheets.status==='fulfilled')console.info('ZOKI_SHEETS_RECOVERY',sheets.value);
  else console.warn('ZOKI_SHEETS_RECOVERY_DEFERRED');
  return telegram.status==='fulfilled'?telegram.value:{outcome:'unavailable',scanned:0,sent:0,pending:0};
}

export function createNotificationsHandler(run = recoverMerchant) {
  return async function handler(req: any, res: any) {
    noStore(res);
    if (req.method !== 'GET') return res.status(405).json({error: 'Method not allowed'});
    const secret = process.env.CRON_SECRET;
    const provided = req.headers?.authorization;
    // Fail closed if configuration is missing. The response never exposes order records.
    if (!secret || secret.length < 32 || typeof provided !== 'string') return res.status(401).json({error: 'Unauthorized'});
    const expected = Buffer.from('Bearer ' + secret);
    const actual = Buffer.from(provided);
    if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return res.status(401).json({error: 'Unauthorized'});
    if (process.env.VERCEL_ENV !== 'production') return res.status(200).json({outcome: 'disabled', scanned: 0, sent: 0, pending: 0});
    try {
      const result = await run();
      return res.status(200).json({outcome: result.outcome, scanned: result.scanned, sent: result.sent, pending: result.pending});
    } catch {
      console.error('ZOKI_NOTIFICATION_RECOVERY_DEFERRED');
      return res.status(503).json({error: 'Notification recovery unavailable'});
    }
  };
}

export default createNotificationsHandler();
