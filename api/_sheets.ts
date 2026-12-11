import { createSign } from 'node:crypto';

const catalogId = process.env.ZOKI_CATALOG_SHEET_ID || '';
const ordersId = process.env.ZOKI_ORDERS_SHEET_ID || '';

export class ApiError extends Error {
  constructor(public status: number, message: string) {super(message);}
}

function serviceAccount(): {client_email:string;private_key:string} {
  const raw = process.env.GOOGLE_SERVICE_ACCOUNT_JSON;
  if (!raw || !catalogId || !ordersId) throw new ApiError(503,'Google Sheets is not configured');
  let account: unknown;
  try { account = JSON.parse(raw); } catch { throw new ApiError(503,'Invalid Google Sheets configuration'); }
  if (!account || typeof account !== 'object') throw new ApiError(503,'Invalid service account');
  const credentials = account as {client_email?:unknown;private_key?:unknown};
  if (typeof credentials.client_email!=='string'||typeof credentials.private_key!=='string')
    throw new ApiError(503,'Invalid service account credentials');
  return {client_email:credentials.client_email,private_key:credentials.private_key};
}
let tokenCache: {token:string;expires:number}|null=null;
function base64url(input:string|Buffer):string {
  return Buffer.from(input).toString('base64url');
}
async function authToken():Promise<string>{
  if(tokenCache && tokenCache.expires>Date.now()+60000)return tokenCache.token;
  const account=serviceAccount();
  const now=Math.floor(Date.now()/1000);
  const header=base64url(JSON.stringify({alg:'RS256',typ:'JWT'}));
  const claims=base64url(JSON.stringify({
    iss:account.client_email,scope:'https://www.googleapis.com/auth/spreadsheets',
    aud:'https://oauth2.googleapis.com/token',iat:now,exp:now+3600
  }));
  const payload=header+'.'+claims;
  const signature=createSign('RSA-SHA256').update(payload).sign(account.private_key).toString('base64url');
  const body=new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion:payload+'.'+signature});
  const response=await fetch('https://oauth2.googleapis.com/token',{method:'POST',headers:{'content-type':'application/x-www-form-urlencoded'},body,signal:AbortSignal.timeout(6000)});
  if(!response.ok)throw new ApiError(503,'Google authentication is unavailable');
  const output=await response.json() as {access_token?:string;expires_in?:number};
  if(!output.access_token)throw new ApiError(503,'Google authentication failed');
  tokenCache={token:output.access_token,expires:Date.now()+(output.expires_in||3600)*1000};
  return output.access_token;
}
async function sheetsRequest(path:string,init?:RequestInit):Promise<any>{
  const bearer=await authToken();
  const res=await fetch('https://sheets.googleapis.com/v4/spreadsheets/'+path,{
    ...init,redirect:'error',signal:AbortSignal.timeout(6000),headers:{authorization:'Bearer '+bearer,...init?.headers}
  });
  if(!res.ok){throw new ApiError(503,'Google Sheets service is unavailable');}
  return res.json();
}
function safeSheetId(id:string):string {
  if(!/^[A-Za-z0-9_-]{10,200}$/.test(id))throw new ApiError(503,'Sheet ID is invalid');
  return id;
}
async function readRange(id:string,range:string):Promise<unknown[][]>{
  const data=await sheetsRequest(encodeURIComponent(safeSheetId(id))+'/values/'+encodeURIComponent(range)+'?valueRenderOption=UNFORMATTED_VALUE');
  return Array.isArray(data.values)?data.values:[];
}
export async function readCatalogRows(){
  serviceAccount();
  const [products,variants,shipping]=await Promise.all([
    readRange(catalogId,"'Products'!A1:L501"),
    readRange(catalogId,"'Variants'!A1:F1501"),
    readRange(catalogId,"'Shipping'!A1:C101")
  ]);
  return {products,variants,shipping};
}
export async function findOrder(key:string):Promise<string|null>{
  serviceAccount();
  const rows=await readRange(ordersId,"'Orders'!A2:C5001");
  const found=rows.find(r=>String(r[2]||'')===key);
  return found?String(found[0]):null;
}
export async function appendOrder(row:Array<string|number>):Promise<void>{
  serviceAccount();
  await sheetsRequest(encodeURIComponent(safeSheetId(ordersId))+'/values/'+encodeURIComponent("'Orders'!A1:P1")+':append?valueInputOption=RAW&insertDataOption=INSERT_ROWS',{
    method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({majorDimension:'ROWS',values:[row]})
  });
}
/** Read the entire populated idempotency-key column, not a fixed 5,000-row cutoff. */
export async function findOrderRow(key:string):Promise<number|null>{
  const rows=await readRange(ordersId,"'Orders'!C2:C");
  const matches=rows.flatMap((row,i)=>String(row[0]??'')===key?[i+2]:[]);
  if(matches.length>1)throw new ApiError(503,'Duplicate sheet order key requires review');
  return matches[0]??null;
}
export function ordersSheetReady():boolean{
  return Boolean(process.env.ZOKI_SHEETS_SYNC_ENABLED==='true'&&process.env.GOOGLE_SERVICE_ACCOUNT_JSON&&catalogId&&ordersId);
}
export async function appendOrderRow(row:Array<string|number>):Promise<number>{
  const data=await sheetsRequest(encodeURIComponent(safeSheetId(ordersId))+'/values/'+encodeURIComponent("'Orders'!A1:P1")+':append?valueInputOption=RAW&insertDataOption=INSERT_ROWS',{
    method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({majorDimension:'ROWS',values:[row]})
  });
  const range=String(data?.updates?.updatedRange??'');
  const match=/![A-Z]+(\d+):[A-Z]+\d+$/.exec(range);
  const rowNumber=Number(match?.[1]);
  if(!Number.isSafeInteger(rowNumber)||rowNumber<2)throw new ApiError(503,'Invalid Sheets append acknowledgement');
  return rowNumber;
}
export const noStore=(res:any)=>{res.setHeader('Cache-Control','no-store, max-age=0');res.setHeader('X-Content-Type-Options','nosniff');};
