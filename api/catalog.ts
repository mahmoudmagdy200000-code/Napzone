import { getCatalog } from './_catalog.js';
import { ApiError, noStore } from './_sheets.js';
import { storageReady } from './_order-store.js';
export default async function handler(req:any,res:any){
  noStore(res);
  if(req.method!=='GET')return res.status(405).json({error:'Method not allowed'});
  try{return res.status(200).json({...await getCatalog(),checkoutEnabled:process.env.ZOKI_CHECKOUT_ENABLED==='true'&&storageReady()});}
  catch(error){return res.status(error instanceof ApiError?error.status:503).json({error:'Catalog unavailable'});}
}
