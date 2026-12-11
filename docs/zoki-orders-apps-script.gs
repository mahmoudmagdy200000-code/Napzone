// Zoki Kids — paste this entire file into a Google Apps Script project.
// Run setup once as the spreadsheet owner, then Deploy > New deployment > Web app.
const SHEET_ID = '1Ze4Sez7v6CHrb04GxrqLYuyOnLvPdgJfqw-NlE9OWuE';
const OWNER_EMAIL = 'zokikids.eg1@gmail.com';
const TZ = 'Africa/Cairo';
const HEADERS = ['OrderID','CreatedAt','IdempotencyKey','CustomerName','Phone','Governorate','Address','Notes','ItemsJSON','SubtotalEGP','ShippingEGP','TotalEGP','Status','UTMSource','UTMMedium','UTMCampaign','EmailStatus','EmailSentAt'];
const TEST_IDS = ['ZK-20261208-E8661ED032F0','ZK-20261211-48AD21F3CC19','ZK-20261211-84B20E44A6D6'];

function setup() {
  const s=orders_();
  const current=s.getRange(1,1,1,18).getDisplayValues()[0];
  if(HEADERS.slice(0,16).some((h,i)=>current[i]!==h)) throw Error('Orders headers do not match; no changes made.');
  if(current[16] && current[16]!==HEADERS[16] || current[17] && current[17]!==HEADERS[17]) throw Error('Email columns already occupied.');
  s.getRange(1,17,1,2).setValues([HEADERS.slice(16)]);
  const props=PropertiesService.getScriptProperties();
  if(!props.getProperty('ZOKI_APPS_SCRIPT_SECRET')) props.setProperty('ZOKI_APPS_SCRIPT_SECRET',Utilities.getUuid().replace(/-/g,'')+Utilities.getUuid().replace(/-/g,''));
  if(!ScriptApp.getProjectTriggers().some(t=>t.getHandlerFunction()==='dailyReport')) {
    ScriptApp.newTrigger('dailyReport').timeBased().everyDays(1).atHour(0).nearMinute(20).inTimezone(TZ).create();
  }
  // Request mail scope without sending a message.
  MailApp.getRemainingDailyQuota();
  console.log('Setup complete. Open Project Settings > Script Properties to copy ZOKI_APPS_SCRIPT_SECRET directly into Vercel.');
}

function orders_() {
  const s=SpreadsheetApp.openById(SHEET_ID).getSheetByName('Orders');
  if(!s) throw Error('Orders tab missing');
  return s;
}
function response_(value) {
  return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON);
}
function equal_(a,b) {
  if(typeof a!=='string'||typeof b!=='string'||a.length!==b.length||b.length<32)return false;
  let mismatch=0;for(let i=0;i<b.length;i++)mismatch|=a.charCodeAt(i)^b.charCodeAt(i);
  return mismatch===0;
}
function isTest_(r) {
  return TEST_IDS.includes(String(r[0]))||String(r[12])==='TEST_DO_NOT_FULFIL'||/\btest\b|اختبار|لا تشحن/i.test([r[3],r[6],r[7]].join(' '));
}
function safeCell_(v) {
  // Keep user input literal, including leading zeros and spreadsheet formula prefixes.
  return typeof v==='string' && /^[\s]*[=+\-@]/.test(v)?"'"+v:v;
}
function doPost(e) {
  let lock;
  try {
    const raw=e&&e.postData&&e.postData.contents;
    if(typeof raw!=='string'||raw.length>60000)return response_({ok:false});
    const data=JSON.parse(raw);
    const secret=PropertiesService.getScriptProperties().getProperty('ZOKI_APPS_SCRIPT_SECRET');
    if(!equal_(data.secret,secret))return response_({ok:false});
    const r=data.row;
    if(!Array.isArray(r)||r.length!==16||!r.every(v=>typeof v==='string'||typeof v==='number'&&Number.isFinite(v))||
       !/^ZK-\d{8}-[A-F0-9]{12}$/.test(r[0])||!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(r[2]))return response_({ok:false});
    lock=LockService.getScriptLock();if(!lock.tryLock(5000))return response_({ok:false});
    const s=orders_(),last=s.getLastRow();
    const matches=last>1?s.getRange(2,3,last-1,1).createTextFinder(r[2]).matchEntireCell(true).matchCase(true).findAll():[];
    if(matches.length>1)return response_({ok:false});
    let n=matches.length?matches[0].getRow():last+1;
    if(!matches.length){
      if(n>s.getMaxRows())s.insertRowsAfter(s.getMaxRows(),100);
      s.getRange(n,5).setNumberFormat('@');
      s.getRange(n,2).setNumberFormat('@');
      const row=r.slice();if(isTest_(row))row[12]='TEST_DO_NOT_FULFIL';
      s.getRange(n,1,1,18).setValues([row.map(safeCell_).concat([isTest_(row)?'SKIPPED_TEST':'PENDING',''])]);
      SpreadsheetApp.flush();
    }
    const saved=s.getRange(n,1,1,18).getValues()[0];
    if(String(saved[0])!==r[0])return response_({ok:false});
    if(isTest_(saved)){
      s.getRange(n,13).setValue('TEST_DO_NOT_FULFIL');
      s.getRange(n,17).setValue('SKIPPED_TEST');
      SpreadsheetApp.flush();
      return response_({ok:true,row:n});
    }
    if(saved[16]!=='SENT'){
      if(MailApp.getRemainingDailyQuota()<1)return response_({ok:false});
      MailApp.sendEmail(OWNER_EMAIL,'ZOKI | New order '+saved[0],orderText_(saved));
      s.getRange(n,17,1,2).setValues([['SENT',new Date().toISOString()]]);
      SpreadsheetApp.flush();
    }
    return response_({ok:true,row:n});
  }catch(err){console.warn('ZOKI_DELIVERY_DEFERRED');return response_({ok:false});}
  finally{if(lock&&lock.hasLock())lock.releaseLock();}
}
function orderText_(r){
  let items=[];try{items=JSON.parse(String(r[8]));if(!Array.isArray(items))items=[];}catch{}
  const lines=items.map(i=>[i.productName,i.color,'size '+i.requestedSize,'qty '+i.quantity].join(' | '));
  return ['طلب جديد — '+r[0],'الاسم: '+r[3],'الهاتف: '+r[4],'المحافظة: '+r[5],'العنوان: '+r[6],'ملاحظات: '+r[7],...lines,'المنتجات: '+r[9]+' EGP','الشحن: '+(r[10]===''?'غير مؤكد':r[10]+' EGP'),'الإجمالي: '+(r[11]===''?'غير مؤكد':r[11]+' EGP'),'الحالة: '+r[12],'الدفع عند الاستلام — يجب التأكيد قبل الشحن.','https://docs.google.com/spreadsheets/d/'+SHEET_ID+'/edit'].join('\n');
}
function dailyReport(){
  const lock=LockService.getScriptLock();if(!lock.tryLock(5000))return;
  try {
    const p=PropertiesService.getScriptProperties();
    const today=Utilities.formatDate(new Date(),TZ,'yyyy-MM-dd');
    const previous=new Date(today+'T12:00:00Z');previous.setUTCDate(previous.getUTCDate()-1);
    const day=Utilities.formatDate(previous,'UTC','yyyy-MM-dd');
    if(p.getProperty('ZOKI_LAST_DAILY_REPORT')===day)return;
    const s=orders_(),last=s.getLastRow(),rows=last>1?s.getRange(2,1,last-1,18).getValues():[];
    const real=rows.filter(r=>{if(isTest_(r)||!r[0])return false;const date=new Date(r[1]);return !isNaN(date.getTime())&&Utilities.formatDate(date,TZ,'yyyy-MM-dd')===day;});
    let total=0,unquoted=0;real.forEach(r=>{if(r[11]===''||r[11]===null||!Number.isFinite(Number(r[11])))unquoted++;else total+=Number(r[11]);});
    if(MailApp.getRemainingDailyQuota()<1)throw Error('Mail quota exhausted');
    const body=['ملخص الطلبات — '+day,'عدد الطلبات: '+real.length,'إجمالي القيمة المسعرة (غير محصلة): '+total+' EGP','طلبات بإجمالي غير مؤكد: '+unquoted,'',...real.map(r=>orderText_(r)), 'ملاحظة: التقرير يعتمد على الطلبات المتزامنة مع الشيت فقط.'].join('\n\n');
    MailApp.sendEmail(OWNER_EMAIL,'ZOKI | Daily orders '+day,body);
    p.setProperty('ZOKI_LAST_DAILY_REPORT',day);
  }finally{lock.releaseLock();}
}
