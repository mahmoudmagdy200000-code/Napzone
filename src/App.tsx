import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Loader2, Menu, Minus, Plus, ShoppingBag, Trash2, Truck, X } from 'lucide-react';
import type { CartLine, Catalog, ConfirmedOrder, Product, ProductColorway } from './types';
import { GOVERNORATES, formatPrice, normalizePhone } from './types';
import { cartLineKey, fetchCatalog, resolveCart } from './lib/catalog';
import ProductGallery from './components/ProductGallery';
import { heroImage } from './data/productPresentation';

type Language = 'ar' | 'en';
type Customer = {name:string; phone:string; governorate:string; address:string; notes:string; accepted:boolean};
type Status = 'idle' | 'submitting' | 'success' | 'error';
type CheckoutField = 'name' | 'phone' | 'governorate' | 'address' | 'accepted';
const checkoutFieldIds: Record<CheckoutField,string> = {name:'customer-name',phone:'customer-phone',governorate:'customer-governorate',address:'customer-address',accepted:'customer-accepted'};
function validateCustomer(customer:Customer,lang:Language):Partial<Record<CheckoutField,string>> {
  const errors:Partial<Record<CheckoutField,string>>={};
  if(customer.name.trim().replace(/\s+/g,' ').length<3)errors.name=lang==='ar'?'اكتبي الاسم بالكامل (٣ حروف على الأقل).':'Enter your full name (at least 3 characters).';
  if(!/^01[0125]\d{8}$/.test(normalizePhone(customer.phone)))errors.phone=lang==='ar'?'اكتبي رقم موبايل مصري صحيح من ١١ رقم.':'Enter a valid 11-digit Egyptian mobile number.';
  if(!GOVERNORATES.some(g=>g===customer.governorate))errors.governorate=lang==='ar'?'اختاري المحافظة.':'Choose your governorate.';
  if(customer.address.trim().replace(/\s+/g,' ').length<10)errors.address=lang==='ar'?'اكتبي عنوانًا واضحًا: المنطقة، الشارع ورقم العقار (١٠ حروف على الأقل).':'Enter a detailed address (at least 10 characters).';
  if(!customer.accepted)errors.accepted=lang==='ar'?'وافقي على تفاصيل الطلب والخصوصية قبل الإرسال.':'Accept the order and privacy terms before submitting.';
  return errors;
}
type Attempt = {key:string; body:string; createdAt:number};
type RestoredAttempt = {attempt:Attempt;customer:Customer;lines:CartLine[];website:string};
const initialCustomer: Customer = {name:'',phone:'',governorate:'',address:'',notes:'',accepted:false};
const label = (lang:Language, ar:string, en:string) => lang === 'ar' ? ar : en;
const colorName = (color:ProductColorway, lang:Language) => lang === 'ar' ? color.labelAr : color.labelEn;
const normalizeSize = (value:string) => value.trim().replace(/\s+/g,' ');
const cartStorageKey = 'zoki-cart-v2';
const attemptStorageKey = 'zoki-pending-checkout-v1';
const definiteRejectionCodes = new Set(['INVALID_CUSTOMER','INVALID_CART','INVALID_SIZE','TERMS_REQUIRED','INVALID_REQUEST','REQUEST_TOO_LARGE','ITEM_UNAVAILABLE','SHIPPING_UNAVAILABLE']);
const maxQuantity = 15;
const quantityLimit = (stock:number|null) => Math.min(maxQuantity,stock===null?maxQuantity:Math.max(0,stock));

function savedCart():CartLine[] {
  try {
    const value:unknown=JSON.parse(localStorage.getItem(cartStorageKey)||'[]');
    if(!Array.isArray(value))return [];
    return value.filter((line):line is CartLine=>Boolean(line&&typeof line==='object'&&typeof line.sku==='string'
      &&Number.isInteger(line.quantity)&&line.quantity>0&&line.quantity<=maxQuantity
      &&(line.requestedSize===undefined||(typeof line.requestedSize==='string'&&line.requestedSize.length<=40)))).slice(0,15);
  }catch{return [];}
}

function restoreAttempt():RestoredAttempt|null {
  try {
    const saved:unknown=JSON.parse(sessionStorage.getItem(attemptStorageKey)||'null');
    if(!saved||typeof saved!=='object')return null;
    const value=saved as Partial<Attempt>;
    if(typeof value.createdAt!=='number'||!Number.isFinite(value.createdAt)
      ||typeof value.key!=='string'||typeof value.body!=='string'||value.body.length>10000){
      sessionStorage.removeItem(attemptStorageKey);return null;
    }
    const payload=JSON.parse(value.body);
    const customer=payload?.customer,lines=payload?.lines;
    if(payload?.idempotencyKey!==value.key||payload.acceptedTerms!==true||!customer||!Array.isArray(lines)
      ||!lines.length||lines.length>15||!['name','phone','governorate','address','notes'].every(key=>typeof customer[key]==='string')
      ||lines.some(line=>!line||typeof line.sku!=='string'||!Number.isInteger(line.quantity)||line.quantity<1||line.quantity>maxQuantity
        ||typeof line.requestedSize!=='string'||!line.requestedSize.trim()||line.requestedSize.length>40)){
      sessionStorage.removeItem(attemptStorageKey);return null;
    }
    return {
      attempt:value as Attempt,
      customer:{name:customer.name,phone:customer.phone,governorate:customer.governorate,address:customer.address,notes:customer.notes,accepted:true},
      lines:lines.map((line:CartLine)=>({sku:line.sku,quantity:line.quantity,requestedSize:line.requestedSize})),
      website:typeof payload.website==='string'?payload.website:''
    };
  }catch{
    try{sessionStorage.removeItem(attemptStorageKey);}catch{/* Storage may be unavailable. */}
    return null;
  }
}
function persistAttempt(attempt:Attempt|null){
  try{
    if(attempt)sessionStorage.setItem(attemptStorageKey,JSON.stringify(attempt));
    else sessionStorage.removeItem(attemptStorageKey);
  }catch{/* In-memory retry remains available when tab storage is blocked. */}
}

const ColorSwatch = ({color}:{color:ProductColorway}) => <span className="color-swatch" aria-hidden="true"
  style={{background:color.swatches.length>1
    ? `linear-gradient(135deg, ${color.swatches[0]} 50%, ${color.swatches[1]} 50%)`
    : color.swatches[0]}}/>;

function Photo({src,name,className='',placeholder='THE ZOKI EDIT'}:{src?:string;name:string;className?:string;placeholder?:string}) {
  const [failed,setFailed] = useState(false);
  useEffect(()=>setFailed(false),[src]);
  return src&&!failed ?
    <img src={src} alt={name} className={'w-full h-full object-cover '+className} loading="lazy" onError={()=>setFailed(true)}/> :
    <div className={'photo-fallback w-full h-full flex flex-col items-center justify-center text-center '+className} role="img" aria-label={'صورة ' + name + ' غير متاحة'}>
      <span className="fallback-top">{placeholder}</span><span className="fallback-name">{name}</span>
    </div>;
}
const Logo = () => <a href="#top" className="logo-slot" aria-label="Zoki — الصفحة الرئيسية"><img src="/zoki-logo.svg" alt="ZOKI KIDS"/></a>;

export default function App() {
  const [restoredAttempt] = useState(restoreAttempt);
  const [lang,setLang] = useState<Language>('ar');
  const [catalog,setCatalog] = useState<Catalog>({products:[],shipping:{}});
  const [demo,setDemo] = useState(true);
  const [loading,setLoading] = useState(true);
  const [selected,setSelected] = useState<Product|null>(null);
  const [sku,setSku] = useState('');
  const [requestedSize,setRequestedSize] = useState('');
  const [selectedColorId,setSelectedColorId] = useState('');
  const [cart,setCart] = useState<CartLine[]>(()=>restoredAttempt?.lines||savedCart());
  const [cartNotice,setCartNotice] = useState('');
  const [cartOpen,setCartOpen] = useState(false);
  const [checkoutOpen,setCheckoutOpen] = useState(Boolean(restoredAttempt));
  const [customer,setCustomer] = useState<Customer>(restoredAttempt?.customer||initialCustomer);
  const [validationAttempted,setValidationAttempted] = useState(false);
  const [website,setWebsite] = useState(restoredAttempt?.website||'');
  const [status,setStatus] = useState<Status>(restoredAttempt?'error':'idle');
  const [confirmation,setConfirmation] = useState<ConfirmedOrder|null>(null);
  const [error,setError] = useState(restoredAttempt?'رجّعنا نفس محاولة الطلب. اضغطي إعادة المحاولة عشان نراجع تسجيلها من غير تكرار.':'');
  const [menuOpen,setMenuOpen] = useState(false);
  const [policyOpen,setPolicyOpen] = useState(false);
  const [attempt,setAttempt] = useState<Attempt|null>(restoredAttempt?.attempt||null);
  const [confirmNewAttempt,setConfirmNewAttempt] = useState(false);
  const attemptRef = useRef<Attempt|null>(restoredAttempt?.attempt||null);
  const fieldErrors:Partial<Record<CheckoutField,string>>=validationAttempted&&!attempt?validateCustomer(customer,lang):{};
  const invalidCount=Object.keys(fieldErrors).length;
  const fieldA11y=(field:CheckoutField)=>({'aria-invalid':Boolean(fieldErrors[field]),'aria-describedby':fieldErrors[field]?checkoutFieldIds[field]+'-error':undefined});
  const fieldMessage=(field:CheckoutField)=>fieldErrors[field]?<span id={checkoutFieldIds[field]+'-error'} className="block mt-1 text-sm font-medium text-red-700 leading-relaxed">{fieldErrors[field]}</span>:null;
  const inFlightRef = useRef(false);
  const productDialogRef = useRef<HTMLDivElement>(null);
  const cartDialogRef = useRef<HTMLElement>(null);
  const checkoutDialogRef = useRef<HTMLElement>(null);
  const menuDialogRef = useRef<HTMLElement>(null);
  const policyDialogRef = useRef<HTMLElement>(null);
  const errorRef = useRef<HTMLParagraphElement>(null);
  const activeDialog = policyOpen?'policy':checkoutOpen?'checkout':cartOpen?'cart':selected?'product':menuOpen?'menu':null;

  const refresh = async () => {
    setLoading(true);
    const result = await fetchCatalog(true);
    setCatalog(result.catalog);setDemo(result.demo);setLoading(false);
    return result;
  };
  useEffect(()=>{void refresh();},[]);
  useEffect(()=>{
    try{localStorage.setItem(cartStorageKey,JSON.stringify(cart));}catch{/* Browsing remains available when storage is blocked. */}
  },[cart]);
  useEffect(()=>{
    const escape=(e:KeyboardEvent)=>{
      if(e.key!=='Escape'||inFlightRef.current)return;
      if(policyOpen){setPolicyOpen(false);return;}
      setSelected(null);setCartOpen(false);setCheckoutOpen(false);setMenuOpen(false);
    };
    document.addEventListener('keydown',escape);
    return ()=>document.removeEventListener('keydown',escape);
  },[policyOpen]);
  useEffect(()=>{
    document.body.style.overflow=activeDialog?'hidden':'';
    return ()=>{document.body.style.overflow='';};
  },[activeDialog]);
  useEffect(()=>{
    const dialog=activeDialog==='policy'?policyDialogRef.current:activeDialog==='checkout'?checkoutDialogRef.current:
      activeDialog==='cart'?cartDialogRef.current:activeDialog==='product'?productDialogRef.current:activeDialog==='menu'?menuDialogRef.current:null;
    if(!dialog)return;
    const trigger=document.activeElement instanceof HTMLElement?document.activeElement:null;
    const selector='button:not([disabled]), a[href], input:not([disabled]):not([type="hidden"]), textarea:not([disabled]), select:not([disabled]), [tabindex="0"]';
    const controls=()=>Array.from(dialog.querySelectorAll<HTMLElement>(selector)).filter(element=>element.getClientRects().length>0);
    controls()[0]?.focus({preventScroll:true});
    const trapFocus=(event:KeyboardEvent)=>{
      if(event.key!=='Tab')return;
      const elements=controls(),first=elements[0],last=elements[elements.length-1];
      if(!first){event.preventDefault();return;}
      if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus();}
      else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}
    };
    dialog.addEventListener('keydown',trapFocus);
    return ()=>{dialog.removeEventListener('keydown',trapFocus);if(trigger?.isConnected)trigger.focus({preventScroll:true});};
  },[activeDialog]);
  useEffect(()=>{if(error)errorRef.current?.focus({preventScroll:false});},[error]);

  const products = useMemo(()=>catalog.products.filter(product=>product.images.length>0),[catalog]);
  const cartLines = useMemo(()=>resolveCart(cart,products),[cart,products]);
  const cartCount = cartLines.reduce((count,line)=>count+line.quantity,0);
  const subtotal = cartLines.reduce((sum,line)=>sum+line.product.price*line.quantity,0);
  const rate = customer.governorate && typeof catalog.shipping[customer.governorate]==='number'
    ? catalog.shipping[customer.governorate] : null;
  const shippingLabel = rate===null
    ? label(lang,customer.governorate?'هنأكد تكلفة الشحن معاكي قبل التجهيز':'اختاري المحافظة لحساب الشحن',customer.governorate?'Shipping cost to be confirmed before preparation':'Choose a governorate to calculate shipping')
    : formatPrice(rate);
  const shippingRateGroups = useMemo(()=>{
    const groups = new Map<number,string[]>();
    GOVERNORATES.forEach(governorate=>{
      const fee = catalog.shipping[governorate];
      if(typeof fee!=='number'||!Number.isFinite(fee)||fee<0)return;
      groups.set(fee,[...(groups.get(fee)||[]),governorate]);
    });
    return [...groups].sort((a,b)=>a[0]-b[0]);
  },[catalog.shipping]);
  const selectedColor = selected?.colorways?.find(color=>color.id===selectedColorId)||selected?.colorways?.[0];
  const visibleVariants = selected?.variants.filter(variant=>!selectedColor||variant.color===selectedColor.color)||[];
  const chosen = visibleVariants.find(variant=>variant.sku===sku)||(visibleVariants.length===1&&visibleVariants[0].requestSize?visibleVariants[0]:undefined);
  const selectedOrderable = Boolean(chosen&&quantityLimit(chosen.stock)>0);
  const cartLocked = Boolean(attempt)||status==='submitting';

  useEffect(()=>{
    if(loading||demo||attempt||status==='submitting')return;
    const reconciled=cartLines.flatMap(line=>{
      if(line.variant.requestSize&&!line.variant.sizeOptions?.includes(line.requestedSize||''))return [];
      const quantity=Math.min(line.quantity,quantityLimit(line.variant.stock));
      return quantity>0?[{sku:line.sku,quantity,...(line.requestedSize?{requestedSize:line.requestedSize}:{})}]:[];
    });
    if(JSON.stringify(reconciled)!==JSON.stringify(cart)){
      setCart(reconciled);setCartNotice('اتحدثت السلة حسب الموديلات والمقاسات المتاحة. راجعها قبل إرسال الطلب.');
    }
  },[cart,cartLines,loading,demo,attempt,status]);

  const changeCart=(value:string,size:string|undefined,delta:number)=>{
    if(cartLocked)return;
    const variant=products.flatMap(product=>product.variants).find(item=>item.sku===value);
    if(!variant)return;
    const item:CartLine={sku:value,quantity:1,...(size?{requestedSize:normalizeSize(size)}:{})};
    const key=cartLineKey(item);
    if(delta>0&&cart.length>=15&&!cart.some(line=>cartLineKey(line)===key)){
      setCartNotice('أقصى عدد اختيارات في الطلب الواحد ١٥.');return;
    }
    setCart(previous=>{
      const existing=previous.find(line=>cartLineKey(line)===key)?.quantity||0;
      const next=Math.max(0,Math.min(quantityLimit(variant.stock),existing+delta));
      if(next===0)return previous.filter(line=>cartLineKey(line)!==key);
      if(existing===0){
        if(previous.length>=15)return previous;
        return [...previous,{...item,quantity:next}];
      }
      return previous.map(line=>cartLineKey(line)===key?{...line,quantity:next}:line);
    });
  };
  const showProduct=(product:Product,colorId?:string)=>{
    setSelected(product);setSelectedColorId(colorId||product.colorways?.[0]?.id||'');setSku('');setRequestedSize('');
  };
  const selectColor=(color:ProductColorway)=>{setSelectedColorId(color.id);setSku('');setRequestedSize('');};
  const addSelected=()=>{
    if(!chosen||!selectedOrderable||demo||cartLocked)return;
    const size=chosen.requestSize?normalizeSize(requestedSize):undefined;
    if(chosen.requestSize&&(!size||!chosen.sizeOptions?.includes(size)))return;
    changeCart(chosen.sku,size,1);setSelected(null);setCartOpen(true);
  };
  const checkout=()=>{
    if(demo||(!cartLines.length&&!attemptRef.current)||inFlightRef.current)return;
    setCartOpen(false);setCheckoutOpen(true);
    if(!attemptRef.current){setStatus('idle');setError('');setConfirmation(null);setValidationAttempted(false);}
  };
  const editAttempt=()=>{
    if(inFlightRef.current||!confirmNewAttempt)return;
    persistAttempt(null);attemptRef.current=null;setAttempt(null);setConfirmNewAttempt(false);setStatus('idle');setError('');
  };
  const closeCheckout=()=>{
    if(inFlightRef.current)return;
    setCheckoutOpen(false);
    if(status==='success'){setCustomer(initialCustomer);setWebsite('');}
  };
  const submit=async(event:React.FormEvent)=>{
    event.preventDefault();
    if(inFlightRef.current||demo)return;
    let currentAttempt=attemptRef.current;
    if(!currentAttempt){
      setValidationAttempted(true);setError('');
      const errors=validateCustomer(customer,lang);
      const first=(Object.keys(errors) as CheckoutField[])[0];
      if(first){
        window.requestAnimationFrame(()=>{
          const control=document.getElementById(checkoutFieldIds[first]);
          control?.focus({preventScroll:true});
          control?.scrollIntoView({block:'center',behavior:'auto'});
        });
        return;
      }
      const phone=normalizePhone(customer.phone);
      if(!cartLines.length||cartLines.length!==cart.length){setError('السلة اتغيرت. راجع المنتجات قبل إرسال الطلب.');setCheckoutOpen(false);setCartOpen(true);return;}
      if(cartLines.some(line=>line.variant.requestSize&&!line.variant.sizeOptions?.includes(line.requestedSize||''))){setError('اختاري مقاسًا من المقاسات المتاحة لكل قطعة قبل إرسال الطلب.');return;}
      let key:string;
      try{key=crypto.randomUUID();}catch{
        setError(label(lang,'تعذر بدء الطلب. افتحي الموقع في متصفح حديث وحاولي مرة أخرى.','Unable to start the order. Open the site in a modern browser and try again.'));
        return;
      }
      currentAttempt={key,createdAt:Date.now(),body:JSON.stringify({idempotencyKey:key,
        customer:{name:customer.name.trim(),phone,governorate:customer.governorate,address:customer.address.trim(),notes:customer.notes.trim()},
        lines:cartLines.map(line=>({sku:line.sku,quantity:line.quantity,requestedSize:line.requestedSize||line.variant.size})),
        acceptedTerms:true,website})};
      persistAttempt(currentAttempt);attemptRef.current=currentAttempt;setAttempt(currentAttempt);setConfirmNewAttempt(false);
    }
    inFlightRef.current=true;setError('');setStatus('submitting');
    const controller=new AbortController();
    const timeout=window.setTimeout(()=>controller.abort(),45000);
    try{
      const response=await fetch('/api/order',{method:'POST',headers:{'Content-Type':'application/json'},body:currentAttempt.body,signal:controller.signal});
      const result:unknown=await response.json();
      const record=result&&typeof result==='object'?result as Record<string,unknown>:null;
      if(!response.ok){
        if(response.status>=400&&response.status<500&&typeof record?.code==='string'&&definiteRejectionCodes.has(record.code)){
          persistAttempt(null);attemptRef.current=null;setAttempt(null);setConfirmNewAttempt(false);
          if(response.status===409||response.status===422)void refresh();
        }
        throw new Error(typeof record?.error==='string'?record.error:'تعذر تسجيل الطلب. حاول مرة تانية بنفس الطلب.');
      }
      if(!record||typeof record.orderId!=='string'||record.status!=='PENDING_CONFIRMATION'
        ||typeof record.subtotal!=='number'||!Number.isFinite(record.subtotal)||record.subtotal<0
        ||!(record.shipping===null||(typeof record.shipping==='number'&&Number.isFinite(record.shipping)&&record.shipping>=0))
        ||!(record.total===null||(typeof record.total==='number'&&Number.isFinite(record.total)&&record.total>=0)))
        throw new Error('ما وصلناش تأكيد واضح. اضغط إعادة المحاولة لنفس الطلب؛ مش هنكرر تسجيله.');
      setConfirmation(record as unknown as ConfirmedOrder);setCart([]);setCartNotice('');setValidationAttempted(false);
      persistAttempt(null);attemptRef.current=null;setAttempt(null);setConfirmNewAttempt(false);setStatus('success');void refresh();
    }catch(reason){
      setError(reason instanceof Error&&reason.name==='AbortError'
        ?'الاتصال أخد وقت أطول من المتوقع. اضغط إعادة المحاولة لنفس الطلب عشان نراجع تسجيله من غير تكرار.'
        :reason instanceof Error?reason.message:'تعذر الاتصال. أعد المحاولة لنفس الطلب.');
      setStatus('error');
    }finally{window.clearTimeout(timeout);inFlightRef.current=false;}
  };
  const displayColor=(product:Product,color:string)=>{
    const value=product.colorways?.find(item=>item.color===color);return value?colorName(value,lang):color;
  };

  return <div id="top" dir={lang==='ar'?'rtl':'ltr'} lang={lang} className="min-h-screen bg-[#faf9f6] text-[#191919]">
    <div className="announcement" role="status"><span className="announce-signal" aria-hidden="true"/><span>ZOKI KIDS</span><span className="announce-divider" aria-hidden="true">/</span><span>{label(lang,demo?'تفاصيل صغيرة، حضور مختلف':'الطلبات متاحة — الدفع عند الاستلام',demo?'SMALL DETAILS, BOLD PERSONALITY':'ORDERS OPEN — CASH ON DELIVERY')}</span></div>
    <header className="top-header"><div className="site-shell nav-grid">
      <div className="nav-start"><button className="icon-button md:hidden" aria-label="القائمة" onClick={()=>setMenuOpen(true)}><Menu size={21}/></button><nav className="hidden md:flex nav-links"><a href="#collection">{label(lang,'المجموعة','Collection')}</a><a href="#story">{label(lang,'عن البراند','Our story')}</a></nav></div>
      <Logo/><div className="nav-end"><button className="language-button" onClick={()=>setLang(lang==='ar'?'en':'ar')}>{lang==='ar'?'EN':'عربي'}</button><button className="icon-button cart-icon" onClick={()=>setCartOpen(true)} aria-label="سلة المشتريات"><ShoppingBag size={22}/>{cartCount>0&&<span className="cart-bubble">{cartCount}</span>}</button></div>
    </div></header>
    {!loading&&demo&&<div className="preview-warning" role="status">{label(lang,'تسجيل الطلبات غير متاح لحظيًا. تقدر تتصفح المجموعة وتحاول تاني.','Ordering is temporarily unavailable. You can still explore the collection.')} <button className="text-button" onClick={()=>void refresh()}>{label(lang,'إعادة المحاولة','Retry')}</button></div>}
    <main>
      <section className="site-shell hero"><div className="hero-text"><span className="eyebrow">THE ZOKI EDIT</span><h1>{label(lang,'ستايل صغير،','Little looks,')}<br/><em>{label(lang,'شخصية كبيرة.','big character.')}</em></h1><p>{label(lang,'اختاري الطقم واللون والمقاس المناسب. هنراجع طلبك ونتواصل معاكي لتأكيد التوفر والشحن.','Choose your style, color and size. We will contact you to confirm availability and delivery.')}</p><a href="#collection" className="primary-link">{label(lang,'اكتشفي المجموعة','Explore collection')}{lang==='ar'?<ArrowLeft size={18}/>:<ArrowRight size={18}/>}</a><span className="hero-caption">CONTEMPORARY KIDSWEAR / ZOKI</span></div>
        <div className="hero-image"><Photo name="ZOKI" src={heroImage}/><span className="hero-image-caption">ZOKI / 2026</span></div>
      </section>
      <div className="service-band"><div className="site-shell service-items"><span><ShoppingBag size={17}/>{label(lang,'الدفع عند الاستلام','Cash on delivery')}</span><span><Check size={17}/>{label(lang,'بنأكد المقاس معاكي','Size confirmed with you')}</span><span><Truck size={17}/>{label(lang,'الشحن حسب المحافظة','Shipping by governorate')}</span></div></div>
      <section className="site-shell collection" id="collection"><div className="section-heading"><div><span className="eyebrow">THE COLLECTION</span><h2>{label(lang,'مختارات Zoki','The Zoki edit')}</h2></div><span className="collection-meta">{String(products.length).padStart(2,'0')} / STYLES</span></div>
        {loading?<p className="empty">{label(lang,'جاري تحميل المجموعة...','Loading the collection...')}</p>:products.length===0?<p className="empty">{label(lang,'لا توجد موديلات متاحة حاليًا.','No styles are available right now.')}</p>:<div className="product-grid">{products.map((product,index)=><article className="product" key={product.id} id={'product-'+product.id}>
          <button className="product-image" onClick={()=>showProduct(product)} aria-label={'تفاصيل '+product.name}><Photo src={product.images[0]} name={product.name}/><span className="image-index">{String(index+1).padStart(2,'0')}</span><span className="quick-action">{label(lang,'عرض الموديل','VIEW STYLE')}</span></button>
          <div className="product-meta"><div><h3>{product.name}</h3><p>{product.subtitle}</p></div><strong>{product.variants.length ? formatPrice(product.price) : label(lang,'للعرض فقط','Preview only')}</strong></div>
          {!!product.colorways?.length&&<div className="card-color-options" role="group" aria-label={label(lang,'ألوان '+product.name,product.name+' colors')}>{product.colorways.map(color=><button key={color.id} className="card-color-button" onClick={()=>showProduct(product,color.id)} title={colorName(color,lang)} aria-label={label(lang,'عرض '+colorName(color,lang),'View '+colorName(color,lang))}><ColorSwatch color={color}/></button>)}<span>{label(lang,product.colorways.length===1?'لون واحد':product.colorways.length===2?'لونان':`${product.colorways.length} ألوان`,`${product.colorways.length} ${product.colorways.length===1?'color':'colors'}`)}</span></div>}
          <button className="product-action" onClick={()=>showProduct(product)}>{product.variants.length ? label(lang,'اختاري اللون والمقاس','Choose color and size') : label(lang,'شوفي التفاصيل','View details')}{lang==='ar'?<ArrowLeft size={16}/>:<ArrowRight size={16}/>}</button>
        </article>)}</div>}
      </section>
      <section id="story" className="story"><div className="site-shell story-content"><span className="eyebrow">THE ZOKI WAY</span><h2>{label(lang,'مش مجرد لبس.','A little more')}<br/><em>{label(lang,'دي شخصيتهم.','personality.')}</em></h2><p>{label(lang,'Zoki بتختار ستايلات مختلفة للأطفال، فيها اهتمام بالتفاصيل ومساحة للراحة والحركة.','Zoki curates expressive kidswear with thoughtful details and effortless silhouettes.')}</p><a href="#collection" className="underlined-link">{label(lang,'شوفي المجموعة','Shop the edit')}</a></div></section>
      <section className="site-shell service-footer"><div><Truck size={26}/><h3>{label(lang,'التوصيل','Delivery')}</h3><p>{label(lang,'مصاريف الشحن بتظهر عند اختيار المحافظة وبتتحسب مرة واحدة للطلب كله. بنأكد إمكانية التوصيل لعنوانك قبل التجهيز.','Shipping appears when you choose your governorate and is charged once per order. Delivery coverage is confirmed before preparation.')}</p></div><div><ShoppingBag size={26}/><h3>{label(lang,'الدفع عند الاستلام','Cash on delivery')}</h3><p>{label(lang,'بتدفعي بعد تأكيد الطلب وعند الاستلام. مفيش دفع إلكتروني على الموقع.','Pay on delivery after the order has been confirmed. There is no online payment on this site.')}</p></div><div><Check size={26}/><h3>{label(lang,'طلب واضح من البداية','Clear order details')}</h3><p>{label(lang,'بنسجّل اختيارك، وبنراجع اللون والمقاس والتوفر معاكي قبل الشحن.','We record your choices and confirm the color, size and availability before dispatch.')}</p><button className="underlined-link" onClick={()=>setPolicyOpen(true)}>{label(lang,'تفاصيل الطلب والخصوصية','Orders & privacy')}</button></div></section>
    </main>
    <footer className="site-footer"><div className="site-shell footer-grid"><div><strong>ZOKI</strong><p>CONTEMPORARY KIDSWEAR</p></div><div><a href="#collection">COLLECTION</a><a href="#story">ABOUT</a><button className="footer-policy-button" onClick={()=>setPolicyOpen(true)}>{label(lang,'الطلب والخصوصية','ORDERS & PRIVACY')}</button></div><span>© {new Date().getFullYear()} ZOKI</span></div></footer>

    {menuOpen&&<div className="modal-backdrop" onMouseDown={()=>setMenuOpen(false)}><aside ref={menuDialogRef} className="drawer" role="dialog" aria-modal="true" aria-label="القائمة" onMouseDown={event=>event.stopPropagation()}><div className="drawer-header"><strong>ZOKI</strong><button className="icon-button" aria-label="إغلاق" onClick={()=>setMenuOpen(false)}><X/></button></div><a href="#collection" onClick={()=>setMenuOpen(false)} className="menu-link">المجموعة</a><a href="#story" onClick={()=>setMenuOpen(false)} className="menu-link">عن Zoki</a></aside></div>}

    {selected&&<div className="modal-backdrop" onMouseDown={()=>setSelected(null)}><div ref={productDialogRef} className="product-dialog" role="dialog" aria-modal="true" aria-label={label(lang,'تفاصيل '+selected.name,selected.name+' details')} onMouseDown={event=>event.stopPropagation()}>
      <button className="close-floating" aria-label="إغلاق" onClick={()=>setSelected(null)}><X size={21}/></button>
      <ProductGallery key={selected.id+'-'+(selectedColor?.id||'default')} images={selectedColor?.images||selected.images} productName={selected.name} colorLabel={selectedColor?colorName(selectedColor,lang):undefined} lang={lang}/>
      <div className="dialog-details"><span className="eyebrow">ZOKI / {selected.id}</span><h2>{selected.name}</h2><p>{selected.subtitle}</p>
        {!!selected.colorways?.length&&<fieldset className="color-options"><legend>{label(lang,'اللون','Color')}: <strong aria-live="polite">{selectedColor?colorName(selectedColor,lang):''}</strong></legend><div className="color-option-list">{selected.colorways.map(color=><button key={color.id} type="button" className={'color-option'+(selectedColor?.id===color.id?' is-selected':'')} aria-pressed={selectedColor?.id===color.id} onClick={()=>selectColor(color)}><ColorSwatch color={color}/><span>{colorName(color,lang)}</span>{selectedColor?.id===color.id&&<Check size={14} aria-hidden="true"/>}</button>)}</div></fieldset>}
        <strong className="dialog-price">{visibleVariants.length?formatPrice(selected.price):label(lang,'اللون ده للعرض حاليًا','This color is currently display only')}</strong><p className="dialog-copy">{selected.description}</p>{selected.material&&<p className="dialog-copy">الخامة: {selected.material}</p>}
        {chosen?.requestSize?<><label className="field-label" htmlFor="requested-size">{label(lang,'المقاس','Size')}</label><select id="requested-size" className="field" value={requestedSize} onChange={event=>setRequestedSize(event.target.value)} aria-describedby="size-help" required><option value="" disabled>{label(lang,'اختاري المقاس','Choose size')}</option>{(chosen.sizeOptions||[]).map(size=><option key={size} value={size}>{size}</option>)}</select><p id="size-help" className="fine-print">{label(lang,'هنأكد توفر المقاس اللي اخترتيه معاكي قبل تجهيز الطلب.','We will confirm availability of your selected size before preparing your order.')}</p></>:visibleVariants.length>0?<><label className="field-label" htmlFor="variant">{label(lang,'المقاس','Size')}</label><select id="variant" className="field" value={sku} onChange={event=>setSku(event.target.value)}><option value="">{label(lang,'اختاري المقاس','Choose size')}</option>{visibleVariants.map(variant=><option key={variant.sku} value={variant.sku} disabled={quantityLimit(variant.stock)===0}>{variant.size}{quantityLimit(variant.stock)===0?' (غير متاح)':''}</option>)}</select></>:selected.variants.length ? <p className="order-note">{label(lang,'اختاري لونًا متاحًا للطلب من الاختيارات فوق.','Choose an orderable color from the options above.')}</p> : null}
        {!!visibleVariants.length&&<><button className="black-action" disabled={demo||cartLocked||!selectedOrderable||Boolean(chosen?.requestSize&&!chosen.sizeOptions?.includes(requestedSize))} onClick={addSelected}><ShoppingBag size={18}/>{label(lang,'أضيفي للسلة','Add to bag')}</button><p className="fine-print">{label(lang,'السعر للطقم. اختاري المحافظة عند إتمام الطلب علشان تشوفي الشحن والإجمالي. الدفع عند الاستلام.','The price is for the set. Choose your governorate at checkout to see shipping and the total. Cash on delivery.')}</p></>}
        {cartLocked&&<p className="inline-warning">{label(lang,'عندك محاولة طلب محتاجة مراجعة. افتحي السلة وارجعي لنفس الطلب قبل تعديلها.','An order attempt is awaiting confirmation. Return to that checkout before changing the bag.')}</p>}
        {demo&&<p className="inline-warning">{label(lang,'تسجيل الطلبات غير متاح لحظيًا. جرّبي تاني بعد قليل.','Ordering is temporarily unavailable. Please try again shortly.')}</p>}
      </div>
    </div></div>}

    {cartOpen&&<div className="modal-backdrop" onMouseDown={()=>setCartOpen(false)}><aside ref={cartDialogRef} className="drawer" role="dialog" aria-modal="true" aria-label="سلة المشتريات" onMouseDown={event=>event.stopPropagation()}>
      <div className="drawer-header"><div><span className="eyebrow">YOUR BAG</span><h2>{label(lang,'سلة المشتريات','Your bag')} ({cartCount})</h2></div><button className="icon-button" onClick={()=>setCartOpen(false)} aria-label="إغلاق"><X/></button></div>
      <div className="drawer-body">{cartNotice&&<p className="inline-warning" role="status">{cartNotice}</p>}{cartLocked&&<p className="inline-warning">{label(lang,'هنكمل مراجعة نفس محاولة الطلب قبل تعديل السلة.','Finish reviewing the current order attempt before editing your bag.')}</p>}{cartLines.length===0?<div className="cart-empty"><ShoppingBag size={35}/><p>{label(lang,'السلة فاضية حاليًا','Your bag is empty')}</p><button className="underlined-link" onClick={()=>setCartOpen(false)}>{label(lang,'شوفي المجموعة','Explore the collection')}</button></div>:cartLines.map(line=><div className="cart-row" key={cartLineKey(line)}><div className="cart-thumb"><Photo src={line.product.colorways?.find(color=>color.color===line.variant.color)?.images[0]||line.product.images[0]} name={line.product.name}/></div><div className="cart-row-info"><strong>{line.product.name}</strong><p>{displayColor(line.product,line.variant.color)} / {line.requestedSize||line.variant.size}</p><span>{formatPrice(line.product.price*line.quantity)}</span><div className="quantity-stepper"><button disabled={cartLocked} onClick={()=>changeCart(line.sku,line.requestedSize,-1)} aria-label="تقليل الكمية"><Minus size={14}/></button><span>{line.quantity}</span><button disabled={cartLocked||line.quantity>=quantityLimit(line.variant.stock)} onClick={()=>changeCart(line.sku,line.requestedSize,1)} aria-label="زيادة الكمية"><Plus size={14}/></button></div></div><button className="remove-line" disabled={cartLocked} onClick={()=>changeCart(line.sku,line.requestedSize,-line.quantity)} aria-label="حذف من السلة"><Trash2 size={17}/></button></div>)}</div>
      <div className="drawer-bottom"><div className="summary-line"><span>{label(lang,'إجمالي المنتجات','Items subtotal')}</span><strong>{formatPrice(subtotal)}</strong></div><p className="fine-print">{label(lang,'الشحن بيتضاف مرة واحدة للطلب حسب المحافظة. هتشوفي تكلفته والإجمالي قبل إرسال الطلب.','Shipping is added once per order according to your governorate. You will see the fee and total before placing your order.')}</p>{demo&&<p className="inline-warning">{label(lang,'تسجيل الطلبات غير متاح لحظيًا.','Ordering is temporarily unavailable.')}</p>}<button className="black-action" disabled={(!cartLines.length&&!attempt)||demo} onClick={checkout}>{label(lang,attempt?'الرجوع لنفس الطلب':'إتمام الطلب',attempt?'Return to your order':'Continue to checkout')}{lang==='ar'?<ArrowLeft size={18}/>:<ArrowRight size={18}/>}</button><button className="continue-shopping" onClick={()=>setCartOpen(false)}>{label(lang,'كمّلي تسوق','Continue shopping')}</button></div>
    </aside></div>}

    {checkoutOpen&&<div className="modal-backdrop" onMouseDown={closeCheckout}><aside ref={checkoutDialogRef} className="drawer checkout-drawer" role="dialog" aria-modal="true" aria-label="إتمام الطلب" onMouseDown={event=>event.stopPropagation()}>
      <div className="drawer-header"><h2>{label(lang,'إتمام الطلب','Checkout')}</h2><button className="icon-button" onClick={closeCheckout} disabled={status==='submitting'} aria-label="إغلاق"><X/></button></div>
      {status==='success'&&confirmation?<div className="success-panel" role="status"><Check size={48}/><h2>{label(lang,'استلمنا طلبك','We received your order')}</h2><p>{label(lang,'رقم الطلب:','Order number:')} <strong className="order-number" dir="ltr">{confirmation.orderId}</strong></p><p>{confirmation.shipping===null?label(lang,'طلبك في انتظار التأكيد. هنتواصل معاكي لمراجعة المقاس والتوفر ومصاريف الشحن قبل التجهيز.','Your order is awaiting confirmation. We will contact you about size, availability and shipping before preparation.'):label(lang,'طلبك في انتظار التأكيد. الشحن محسوب في الإجمالي الموضح، وهنتواصل معاكي لتأكيد المقاس والتوفر وإمكانية التوصيل لعنوانك قبل التجهيز.','Your order is awaiting confirmation. The total below includes shipping. We will contact you to confirm size, availability and delivery coverage before preparation.')}</p><div className="receipt-totals"><div className="summary-line"><span>{label(lang,'المنتجات','Items')}</span><strong>{formatPrice(confirmation.subtotal)}</strong></div><div className="summary-line"><span>{label(lang,'الشحن','Shipping')}</span><strong>{confirmation.shipping===null?label(lang,'بانتظار التأكيد','To be confirmed'):formatPrice(confirmation.shipping)}</strong></div>{confirmation.total!==null&&<div className="summary-line"><span>{label(lang,'الإجمالي','Total')}</span><strong>{formatPrice(confirmation.total)}</strong></div>}</div><p className="fine-print">{label(lang,'احتفظي برقم الطلب للمتابعة. الدفع عند الاستلام.','Keep the order number for reference. Cash on delivery.')}</p><button className="black-action" onClick={closeCheckout}>{label(lang,'العودة للمجموعة','Back to collection')}</button></div>:<form className="checkout-form" onSubmit={submit} noValidate aria-busy={status==='submitting'}>
        <p className="order-note">{label(lang,'اختاري المحافظة علشان يظهر الشحن والإجمالي قبل إرسال الطلب. هنراجع المقاس والتوفر وإمكانية التوصيل لعنوانك معاكي قبل التجهيز.','Choose your governorate to see shipping and the total before placing your order. We confirm size, availability and delivery coverage before preparation.')}</p>
        <fieldset className="checkout-fields" disabled={Boolean(attempt)||status==='submitting'}><legend className="sr-only">{label(lang,'بيانات التوصيل','Delivery details')}</legend><div className="field-stack">
          <label htmlFor="customer-name">{label(lang,'الاسم بالكامل','Full name')}<input id="customer-name" className={'field'+(fieldErrors.name?' !border-red-600':'')} {...fieldA11y('name')} required minLength={3} maxLength={100} value={customer.name} onChange={event=>setCustomer({...customer,name:event.target.value})} autoComplete="name" placeholder={label(lang,'الاسم بالكامل','Full name')}/>{fieldMessage('name')}</label>
          <label htmlFor="customer-phone">{label(lang,'رقم الموبايل','Mobile number')}<input id="customer-phone" className={'field'+(fieldErrors.phone?' !border-red-600':'')} {...fieldA11y('phone')} required dir="ltr" inputMode="tel" type="tel" maxLength={25} value={customer.phone} onChange={event=>setCustomer({...customer,phone:event.target.value})} placeholder="01XXXXXXXXX" autoComplete="tel"/>{fieldMessage('phone')}</label>
          <label htmlFor="customer-governorate">{label(lang,'المحافظة','Governorate')}<select id="customer-governorate" className={'field'+(fieldErrors.governorate?' !border-red-600':'')} {...fieldA11y('governorate')} required value={customer.governorate} onChange={event=>setCustomer({...customer,governorate:event.target.value})} autoComplete="address-level1" aria-describedby={fieldErrors.governorate?'customer-governorate-error shipping-rate-help':'shipping-rate-help'}><option value="">{label(lang,'اختاري المحافظة لحساب الشحن','Choose governorate for shipping')}</option>{GOVERNORATES.map(governorate=><option value={governorate} key={governorate}>{governorate}</option>)}</select>{fieldMessage('governorate')}</label><p id="shipping-rate-help" className="fine-print" role="status" aria-live="polite">{rate===null?shippingLabel:label(lang,`الشحن إلى ${customer.governorate}: ${formatPrice(rate)} للطلب كله.`,`Shipping to ${customer.governorate}: ${formatPrice(rate)} for the whole order.`)}</p>
          <label htmlFor="customer-address">{label(lang,'العنوان بالتفصيل','Full address')}<textarea id="customer-address" className={'field'+(fieldErrors.address?' !border-red-600':'')} {...fieldA11y('address')} required minLength={10} maxLength={300} rows={3} value={customer.address} onChange={event=>setCustomer({...customer,address:event.target.value})} autoComplete="street-address" placeholder={label(lang,'المنطقة، الشارع، رقم العقار والشقة','Area, street, building and apartment')}/>{fieldMessage('address')}</label>
          <label htmlFor="customer-notes">{label(lang,'ملاحظات إضافية (اختياري)','Additional notes (optional)')}<textarea id="customer-notes" className="field" rows={2} maxLength={250} value={customer.notes} onChange={event=>setCustomer({...customer,notes:event.target.value})}/></label>
          <div className="order-honeypot" aria-hidden="true"><label htmlFor="customer-website">Website<input id="customer-website" name="website" value={website} onChange={event=>setWebsite(event.target.value)} autoComplete="off" tabIndex={-1}/></label></div>
        </div><label className="policy-check"><input id="customer-accepted" type="checkbox" {...fieldA11y('accepted')} required checked={customer.accepted} onChange={event=>setCustomer({...customer,accepted:event.target.checked})}/><span>{label(lang,'موافقة على استخدام بياناتي لتأكيد الطلب وتوصيله وعلى إجمالي الطلب الموضح، وفاهمة إن المقاس والتوفر وإمكانية التوصيل بيتأكدوا معايا قبل التجهيز.','I agree to use of my details for order confirmation and delivery and to the displayed order total. I understand that size, availability and delivery coverage are confirmed before preparation.')}</span></label>{fieldMessage('accepted')}</fieldset>
        <button className="text-button policy-link" type="button" onClick={()=>setPolicyOpen(true)} disabled={status==='submitting'}>{label(lang,'اقري تفاصيل الطلب والخصوصية','Read orders & privacy')}</button>
        <div className="checkout-summary"><h3>{label(lang,'مراجعة الطلب','Review your order')}</h3>{cartLines.map(line=><div className="checkout-item" key={cartLineKey(line)}><div><strong>{line.product.name}</strong><span>{displayColor(line.product,line.variant.color)} · {line.requestedSize||line.variant.size} · {label(lang,'الكمية','Qty')} {line.quantity}</span></div><strong>{formatPrice(line.product.price*line.quantity)}</strong></div>)}<div className="summary-line"><span>{label(lang,'إجمالي المنتجات','Items subtotal')}</span><strong>{formatPrice(subtotal)}</strong></div><div className="summary-line"><span>{label(lang,'الشحن','Shipping')}</span><strong>{shippingLabel}</strong></div><div className="summary-line summary-total"><span>{label(lang,rate===null?'الإجمالي قبل الشحن':'الإجمالي شامل الشحن',rate===null?'Subtotal before shipping':'Total including shipping')}</span><strong>{formatPrice(subtotal+(rate??0))}</strong></div>{rate!==null&&<p className="fine-print">{label(lang,'الشحن بيتحسب مرة واحدة للطلب كله. دي تسعيرة Zoki المؤقتة الحالية حسب المحافظة.','Shipping is charged once per order. These are Zoki’s current temporary rates by governorate.')}</p>}</div>
        {invalidCount>0&&<p role="alert" className="rounded border border-red-200 bg-red-50 p-3 text-sm text-red-800 leading-relaxed">{label(lang,'راجعي البيانات الموضحة باللون الأحمر قبل إرسال الطلب.','Review the highlighted details before placing your order.')}</p>}
        {error&&<p ref={errorRef} tabIndex={-1} role="alert" className="inline-warning">{error}</p>}
        {attempt&&status==='error'&&<div className="retry-note"><p>{label(lang,'إعادة المحاولة بتراجع نفس الطلب بنفس رقمه الداخلي، عشان ما يتسجلش مرتين.','Retrying checks the same order attempt so it is not recorded twice.')}</p></div>}
        <button className="black-action" type="submit" disabled={status==='submitting'||demo||(!attempt&&!cartLines.length)}>{status==='submitting'&&<Loader2 size={18} className="animate-spin" aria-hidden="true"/>}{status==='submitting'?label(lang,'جاري تسجيل الطلب...','Saving your order...'):attempt?label(lang,'إعادة المحاولة لنفس الطلب','Retry the same order'):label(lang,'إرسال الطلب — الدفع عند الاستلام','Place order — cash on delivery')}</button>
        {attempt&&status==='error'&&<details className="retry-edit"><summary>{label(lang,'محتاجة تعدّلي البيانات؟','Need to edit your details?')}</summary><p>{label(lang,'لو الاتصال اتقطع، الطلب ممكن يكون اتسجل. جرّبي إعادة المحاولة أولًا. بدء محاولة جديدة ممكن يعمل طلب إضافي، فاختاريه بس لو عايزة تبعتي طلب جديد.','If the connection dropped, the order may already be saved. Retry first. Starting a new attempt may create an additional order; use this only if you intend to submit a new request.')}</p><label className="policy-check"><input type="checkbox" checked={confirmNewAttempt} onChange={event=>setConfirmNewAttempt(event.target.checked)}/><span>{label(lang,'فاهمة إن المحاولة السابقة ممكن تكون اتسجلت، وعايزة أبدأ طلب جديد.','I understand the previous request may already be saved and I want to start a new order.')}</span></label><button className="text-button" type="button" disabled={!confirmNewAttempt} onClick={editAttempt}>{label(lang,'تعديل البيانات وبدء محاولة جديدة','Edit details and start a new attempt')}</button></details>}
        {status==='submitting'&&<p role="status" className="fine-print">{label(lang,'جاري حفظ طلبك، من فضلك ما تقفليش الصفحة.','We are saving your order. Please keep this page open.')}</p>}
        <p className="fine-print">{label(lang,'هتظهر رسالة برقم الطلب بعد حفظه. مفيش أي مبلغ بيتخصم من الموقع.','An order number appears after your request is saved. No payment is collected on this site.')}</p>
      </form>}
    </aside></div>}

    {policyOpen&&<div className="modal-backdrop policy-backdrop" onMouseDown={()=>setPolicyOpen(false)}><section ref={policyDialogRef} className="policy-dialog" role="dialog" aria-modal="true" aria-labelledby="policy-title" onMouseDown={event=>event.stopPropagation()}><div className="drawer-header"><h2 id="policy-title">{label(lang,'الطلب والخصوصية','Orders & privacy')}</h2><button className="icon-button" aria-label="إغلاق السياسة" onClick={()=>setPolicyOpen(false)}><X/></button></div><div className="policy-copy"><h3>{label(lang,'تأكيد الطلب','Order confirmation')}</h3><p>{label(lang,'إرسال الطلب بيسجل الموديل واللون والمقاس المطلوب والكمية. الطلب يفضل في انتظار التأكيد لحد ما نتواصل معاكي ونراجع التوفر والمقاس وإمكانية التوصيل لعنوانك. مفيش حجز نهائي للمخزون قبل التأكيد.','Submitting records the style, color, requested size and quantity. The request remains pending until we contact you to confirm availability, size and delivery coverage. Inventory is not reserved before confirmation.')}</p><h3>{label(lang,'السعر والدفع','Price & payment')}</h3><p>{label(lang,'الأسعار بالجنيه المصري. الشحن بيتضاف مرة واحدة للطلب حسب المحافظة، وبيظهر في الإجمالي قبل إرسال الطلب. لو تكلفة الشحن غير متاحة، هنوضح ده ونتفق معاكي عليها قبل التجهيز. الدفع عند الاستلام، ومفيش تحصيل إلكتروني على الموقع.','Prices are in Egyptian pounds. Shipping is added once per order by governorate and shown in the total before submission. If a shipping fee is unavailable, we state that clearly and agree it with you before preparation. Payment is on delivery; this website does not collect online payments.')}</p>{shippingRateGroups.length>0&&<><h3>{label(lang,'مصاريف الشحن الحالية','Current shipping fees')}</h3><p>{label(lang,'دي تسعيرة Zoki المؤقتة للعميل حسب المحافظة، وبتتحسب مرة واحدة للطلب كله. بنأكد إمكانية التوصيل للعنوان قبل التجهيز.','These are Zoki’s temporary customer shipping rates by governorate, charged once per order. Delivery coverage is confirmed before preparation.')}</p><table className="shipping-rates"><caption className="sr-only">{label(lang,'الشحن بالجنيه المصري لكل طلب','Shipping in Egyptian pounds per order')}</caption><thead><tr><th scope="col">{label(lang,'المحافظات','Governorates')}</th><th scope="col">{label(lang,'الشحن','Shipping')}</th></tr></thead><tbody>{shippingRateGroups.map(([fee,governorates])=><tr key={fee}><td>{governorates.join('، ')}</td><td>{formatPrice(fee)}</td></tr>)}</tbody></table></>}<h3>{label(lang,'بياناتك','Your information')}</h3><p>{label(lang,'بنطلب الاسم ورقم الموبايل والعنوان وبيانات القطع علشان تأكيد الطلب وتجهيزه وتوصيله. بيانات الطلب بتتحفظ بشكل خاص، وبتستخدم لمتابعة الطلب والتوصيل. تقدري تطلبي تصحيح البيانات أو إلغاء الطلب أثناء مكالمة التأكيد وقبل التجهيز.','We ask for your name, mobile number, address and item choices to confirm, prepare and deliver your order. Order details are stored privately and used for fulfillment and follow-up. You can request corrections or cancellation during confirmation, before preparation.')}</p></div></section></div>}
  </div>;
}
