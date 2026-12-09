import { timingSafeEqual } from 'node:crypto';
import { noStore } from './_sheets.js';
import { sendDailyReport } from './_order-email.js';

export default async function handler(req:any,res:any){
  noStore(res);
  if(req.method!=='GET')return res.status(405).json({error:'Method not allowed'});
  const secret=process.env.CRON_SECRET;
  const provided=req.headers?.authorization;
  if(!secret||secret.length<32||typeof provided!=='string')return res.status(401).json({error:'Unauthorized'});
  const expected=Buffer.from('Bearer '+secret),actual=Buffer.from(provided);
  if(actual.length!==expected.length||!timingSafeEqual(actual,expected))return res.status(401).json({error:'Unauthorized'});
  try{return res.status(200).json(await sendDailyReport());}
  catch{console.error('ZOKI_DAILY_EMAIL_DEFERRED');return res.status(503).json({error:'Report unavailable'});}
}
