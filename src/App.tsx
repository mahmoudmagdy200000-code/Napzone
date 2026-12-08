import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Menu, Minus, Plus, ShoppingBag, Trash2, Truck, X } from 'lucide-react';
import type { CartLine, Catalog, ConfirmedOrder, Product, ProductColorway } from './types';
import { GOVERNORATES, formatPrice } from './types';
import { fetchCatalog, resolveCart } from './lib/catalog';
import ProductGallery from './components/ProductGallery';
import { heroImage } from './data/productPresentation';

type Language = 'ar' | 'en';
type Customer = {name:string; phone:string; governorate:string; address:string; notes:string; accepted:boolean};
type Status = 'idle' | 'submitting' | 'success' | 'error';
const initialCustomer: Customer = {name:'',phone:'',governorate:'',address:'',notes:'',accepted:false};
const validPhone = (value:string) => /^01[0125]\d{8}$/.test(value.replace(/[\s-]/g,''));
const label = (lang:Language, ar:string, en:string) => lang === 'ar' ? ar : en;

const colorName = (color:ProductColorway, lang:Language) => lang === 'ar' ? color.labelAr : color.labelEn;
const ColorSwatch = ({color}:{color:ProductColorway}) => <span className="color-swatch" aria-hidden="true"
  style={{background:color.swatches.length>1
    ? `linear-gradient(135deg, ${color.swatches[0]} 50%, ${color.swatches[1]} 50%)`
    : color.swatches[0]}}/>;

function Photo({src,name,className='',placeholder='THE ZOKI EDIT'}:{src?:string;name:string;className?:string;placeholder?:string}) {
  const [failed,setFailed] = useState(false);
  useEffect(()=>setFailed(false),[src]);
  return src&&!failed ?
    <img src={src} alt={name} className={'w-full h-full object-cover '+className} loading="lazy" onError={()=>setFailed(true)}/> :
    <div className={'photo-fallback w-full h-full flex flex-col items-center justify-center text-center '+className} role="img" aria-label={'صورة ' + name + ' لم تُرفع بعد'}>
      <span className="fallback-top">{placeholder}</span>
      <span className="fallback-name">{name}</span>
      <span className="fallback-bottom">PRODUCT IMAGE / COMING SOON</span>
    </div>;
}
const Logo = () => (
  <a href="#top" className="logo-slot" aria-label="Zoki — الصفحة الرئيسية">
    <img src="/zoki-logo.svg" alt="ZOKI KIDS" />
  </a>
);

export default function App() {
  const [lang,setLang] = useState<Language>('ar');
  // Keep the first-drop preview active until the owner authorizes opening orders.
  const comingSoon = true;
  const [catalog,setCatalog] = useState<Catalog>({products:[],shipping:{}});
  const [demo,setDemo] = useState(true);
  const [loading,setLoading] = useState(true);
  const [selected,setSelected] = useState<Product|null>(null);
  const [sku,setSku] = useState('');
  const [selectedColorId,setSelectedColorId] = useState('');
  const productDialogRef = useRef<HTMLDivElement>(null);
  const productTriggerRef = useRef<HTMLElement|null>(null);
  const [cart,setCart] = useState<CartLine[]>([]);
  const [cartOpen,setCartOpen] = useState(false);
  const [checkoutOpen,setCheckoutOpen] = useState(false);
  const [customer,setCustomer] = useState<Customer>(initialCustomer);
  const [status,setStatus] = useState<Status>('idle');
  const [confirmation,setConfirmation] = useState<ConfirmedOrder|null>(null);
  const [error,setError] = useState('');
  const [menuOpen,setMenuOpen] = useState(false);
  const [checkoutKey,setCheckoutKey] = useState('');

  const refresh = async () => {
    setLoading(true);
    const result = await fetchCatalog(comingSoon);
    setCatalog(result.catalog);setDemo(result.demo);setLoading(false);
  };
  useEffect(()=>{void refresh();},[]);
  useEffect(()=>{
    const escape=(e:KeyboardEvent)=>{
      if(e.key==='Escape'){setSelected(null);setCartOpen(false);setCheckoutOpen(false);setMenuOpen(false);}
    };
    document.addEventListener('keydown',escape);
    return ()=>document.removeEventListener('keydown',escape);
  },[]);
  useEffect(()=>{
    document.body.style.overflow=(selected||cartOpen||checkoutOpen||menuOpen)?'hidden':'';
    return ()=>{document.body.style.overflow='';};
  },[selected,cartOpen,checkoutOpen,menuOpen]);

  useEffect(()=>{
    if(!selected)return;
    const dialog=productDialogRef.current;
    const first=dialog?.querySelector<HTMLButtonElement>('button');
    first?.focus({preventScroll:true});
    const trapFocus=(event:KeyboardEvent)=>{
      if(event.key!=='Tab'||!dialog)return;
      const controls=Array.from(dialog.querySelectorAll<HTMLElement>('button:not([disabled]), a[href], select:not([disabled]), [tabindex="0"]'))
        .filter(element=>element.getClientRects().length>0);
      const start=controls[0], end=controls[controls.length-1];
      if(event.shiftKey&&document.activeElement===start){event.preventDefault();end?.focus();}
      else if(!event.shiftKey&&document.activeElement===end){event.preventDefault();start?.focus();}
    };
    dialog?.addEventListener('keydown',trapFocus);
    return ()=>{dialog?.removeEventListener('keydown',trapFocus);productTriggerRef.current?.focus({preventScroll:true});};
  },[selected]);

  const products = useMemo(()=>catalog.products.filter(p=>p.variants.length>0||(comingSoon&&p.images.length>0)),[catalog,comingSoon]);
  const cartLines = useMemo(()=>resolveCart(cart,products),[cart,products]);
  const cartCount = cart.reduce((n,line)=>n+line.quantity,0);
  const subtotal = cartLines.reduce((n,line)=>n+line.product.price*line.quantity,0);
  const rate = customer.governorate && typeof catalog.shipping[customer.governorate]==='number'
    ? catalog.shipping[customer.governorate] : null;
  const selectedColor = selected?.colorways?.find(color=>color.id===selectedColorId) || selected?.colorways?.[0];
  const visibleVariants = selected?.variants.filter(variant=>!selectedColor||variant.color===selectedColor.color) || [];
  const chosen = visibleVariants.find(v=>v.sku===sku);
  const changeCart=(value:string,delta:number)=>{
    const variant=products.flatMap(p=>p.variants).find(v=>v.sku===value);
    if(!variant)return;
    setCart(previous=>{
      const existing=previous.find(line=>line.sku===value)?.quantity||0;
      const next=Math.max(0,Math.min(variant.stock,existing+delta));
      return next===0 ? previous.filter(line=>line.sku!==value) :
        existing===0?[...previous,{sku:value,quantity:next}]:
          previous.map(line=>line.sku===value?{...line,quantity:next}:line);
    });
  };
  const showProduct=(product:Product,colorId?:string)=>{
    productTriggerRef.current=document.activeElement instanceof HTMLElement?document.activeElement:null;
    setSelected(product);setSelectedColorId(colorId||product.colorways?.[0]?.id||'');setSku('');
  };
  const selectColor=(color:ProductColorway)=>{
    setSelectedColorId(color.id);
    // Keep a size only when the newly selected color has that exact size in stock.
    setSku(selected?.variants.find(v=>v.color===color.color&&v.size===chosen?.size&&v.stock>0)?.sku||'');
  };
  const checkout=()=>{
    if(comingSoon||demo||!cartLines.length)return;
    setCartOpen(false);setCheckoutOpen(true);setStatus('idle');setError('');
    setCheckoutKey(crypto.randomUUID());
  };
  const submit=async(e:React.FormEvent)=>{
    e.preventDefault();
    if(status==='submitting'||comingSoon||demo)return;
    if(customer.name.trim().length<3){setError('برجاء كتابة الاسم بالكامل.');return;}
    if(!validPhone(customer.phone)){setError('برجاء كتابة رقم موبايل مصري صحيح.');return;}
    if(!customer.governorate || customer.address.trim().length<10){setError('برجاء إدخال المحافظة والعنوان بالتفصيل.');return;}
    if(rate===null){setError('مصاريف الشحن لهذه المحافظة لم تُحدد بعد.');return;}
    if(!customer.accepted){setError('برجاء الموافقة على سياسة الطلب والخصوصية.');return;}
    setError('');setStatus('submitting');
    try{
      const response=await fetch('/api/order',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({idempotencyKey:checkoutKey,
          customer:{name:customer.name.trim(),phone:customer.phone.replace(/[\s-]/g,''),governorate:customer.governorate,address:customer.address.trim(),notes:customer.notes.trim()},
          lines:cart.map(line=>({sku:line.sku,quantity:line.quantity}))})});
      const result:unknown=await response.json();
      if(!response.ok || !result || typeof result!=='object' || !('orderId' in result) || typeof result.orderId!=='string')
        throw new Error(result && typeof result==='object' && 'error' in result && typeof result.error==='string'?result.error:'تعذر تسجيل الطلب. برجاء المحاولة مرة أخرى.');
      setConfirmation(result as ConfirmedOrder);setCart([]);setStatus('success');
      void refresh();
    }catch(e){setError(e instanceof Error?e.message:'تعذر تسجيل الطلب.');setStatus('error');}
  };

  return <div id="top" dir={lang==='ar'?'rtl':'ltr'} lang={lang} className="min-h-screen bg-[#faf9f6] text-[#191919]">
    <div className="announcement" role="status">
      <span className="announce-signal" aria-hidden="true"></span>
      <span>ZOKI KIDS</span>
      <span className="announce-divider" aria-hidden="true">/</span>
      <span>{comingSoon ? label(lang,'قريبًا — الإطلاق خلال الأسبوع ده','COMING SOON — LAUNCHING THIS WEEK') : label(lang,'تفاصيل صغيرة، حضور مختلف','SMALL DETAILS, BOLD PERSONALITY')}</span>
    </div>
    <header className="top-header">
      <div className="site-shell nav-grid">
        <div className="nav-start">
          <button className="icon-button md:hidden" aria-label="القائمة" onClick={()=>setMenuOpen(true)}><Menu size={21}/></button>
          <nav className="hidden md:flex nav-links"><a href="#collection">{label(lang,'المجموعة','Collection')}</a><a href="#story">{label(lang,'عن البراند','Our story')}</a></nav>
        </div>
        <Logo/>
        <div className="nav-end">
          <button className="language-button" onClick={()=>setLang(lang==='ar'?'en':'ar')}>{lang==='ar'?'EN':'عربي'}</button>
          {!comingSoon && <button className="icon-button cart-icon" onClick={()=>setCartOpen(true)} aria-label="سلة المشتريات"><ShoppingBag size={22}/>{cartCount>0&&<span className="cart-bubble">{cartCount}</span>}</button>}
        </div>
      </div>
    </header>
    {comingSoon ? <div className="preview-warning prelaunch-notice" role="status">{label(lang,'Zoki لسه بيجهّز أول مجموعة — تقدر تشوف الموديلات، والطلبات هتفتح مع الإطلاق.','The first Zoki collection is nearly here — explore the styles ahead of launch. Orders open when we launch.')}</div> : demo && <div className="preview-warning" role="status">{label(lang,'وضع المعاينة — استقبال الطلبات غير مفعّل.','Preview only — checkout is not active.')}</div>}
    <main>
      <section className="site-shell hero">
        <div className="hero-text">
          {comingSoon && <div className="launch-flag"><span className="launch-signal" aria-hidden="true"></span><span>COMING SOON</span><span className="launch-flag-divider">/</span><span>{label(lang,'الإطلاق الأسبوع ده','LAUNCHING THIS WEEK')}</span></div>}
          <span className="eyebrow">{comingSoon ? 'ZOKI KIDS / THE FIRST DROP' : 'THE ZOKI EDIT / 01'}</span>
          <h1>{label(lang,'ستايل صغير،','Little looks,')}<br/><em>{label(lang,'شخصية كبيرة.','big character.')}</em></h1>
          <p>{comingSoon ? label(lang,'استعدّوا لأول مجموعة من Zoki. تصميمات مختلفة، تفاصيل مميزة، وإطلاقنا خلال الأسبوع ده. اكتشفوا الموديلات قبل فتح الطلبات.','The first Zoki Kids collection is almost here. Discover expressive styles and standout details before we launch this week.') : label(lang,'مجموعة ملابس أطفال بتفاصيل مختلفة، وخطوط عصرية، وحركة مريحة لكل يوم.','Contemporary kidswear with beautiful details and room to move.')}</p>
          <a href="#collection" className="primary-link">{comingSoon ? label(lang,'شوف الموديلات قبل الإطلاق','Preview the collection') : label(lang,'اكتشف المجموعة','Explore collection')}{lang==='ar'?<ArrowLeft size={18}/>:<ArrowRight size={18}/>}</a>
          <span className="hero-caption">{comingSoon ? 'ZOKI / FIRST DROP / LAUNCHING THIS WEEK' : 'NEW COLLECTION — ZOKI KIDSWEAR'}</span>
        </div>
        <div className="hero-image"><Photo name="ZOKI" placeholder="KIDSWEAR / THE FIRST EDIT" src={heroImage}/><span className="hero-image-caption">ZOKI / 2026</span>{comingSoon&&<div className="hero-photo-stamp"><span>THE FIRST DROP</span><strong>COMING SOON</strong></div>}</div>
      </section>
      {comingSoon ? <div className="launch-strip"><div className="site-shell launch-strip-inner"><span>01 / THE FIRST DROP</span><strong>{label(lang,'أول مجموعة من Zoki بتنزل الأسبوع ده','THE FIRST COLLECTION DROPS THIS WEEK')}</strong><span>COMING SOON</span></div></div> :
      <div className="service-band"><div className="site-shell service-items">
        <span><Truck size={17}/>{label(lang,'توصيل للمحافظات المتاحة','Delivery to supported areas')}</span>
        <span><Check size={17}/>{label(lang,'مقاسات متعددة','Multiple sizes')}</span>
        <span><ShoppingBag size={17}/>{label(lang,'موديلات متعددة في أوردر واحد','Multiple styles in one order')}</span>
      </div></div>}
      <section className="site-shell collection" id="collection">
        <div className="section-heading"><div><span className="eyebrow">{comingSoon ? 'THE FIRST DROP / PREVIEW' : 'THE COLLECTION'}</span><h2>{comingSoon ? label(lang,'لمحة من أول مجموعة','A first look') : label(lang,'مختارات Zoki','The Zoki edit')}</h2></div><span className="collection-meta">{String(products.length).padStart(2,'0')} / STYLES</span></div>
        {loading?<p className="empty">جاري تحميل المجموعة...</p>:products.length===0?<p className="empty">لا توجد موديلات متاحة حاليًا.</p>:
          <div className="product-grid">{products.map((product,index)=><article className="product" key={product.id} id={'product-'+product.id}>
            <button className="product-image" onClick={()=>showProduct(product)} aria-label={'تفاصيل '+product.name}>
              <Photo src={product.images[0]} name={product.name}/>
              <span className="image-index">{String(index+1).padStart(2,'0')}</span>
              {comingSoon && <span className="product-soon-stamp">COMING SOON</span>}
              <span className="quick-action">{label(lang,'عرض الموديل','VIEW STYLE')}</span>
            </button>
            <div className="product-meta"><div><h3>{product.name}</h3><p>{product.subtitle}</p></div>{comingSoon?<span className="product-teaser-price">{label(lang,'قريبًا','COMING SOON')}</span>:<strong>{formatPrice(product.price)}</strong>}</div>
            {!!product.colorways?.length&&<div className="card-color-options" role="group" aria-label={label(lang,'ألوان '+product.name,product.name+' colors')}>
              {product.colorways.map(color=><button key={color.id} className="card-color-button" onClick={()=>showProduct(product,color.id)}
                title={colorName(color,lang)} aria-label={label(lang,'عرض '+colorName(color,lang),'View '+colorName(color,lang))}>
                <ColorSwatch color={color}/>
              </button>)}
              <span>{label(lang,product.colorways.length===1?'لون واحد':product.colorways.length===2?'لونان':`${product.colorways.length} ألوان`,`${product.colorways.length} ${product.colorways.length===1?'color':'colors'}`)}</span>
            </div>}
            <button className="product-action" onClick={()=>showProduct(product)}>{comingSoon ? label(lang,'استكشف تفاصيل الموديل','Explore the look') : label(lang,'اختار المقاس','Choose size')}{lang==='ar'?<ArrowLeft size={16}/>:<ArrowRight size={16}/>}</button>
          </article>)}</div>}
      </section>
      <section id="story" className="story"><div className="site-shell story-content">
        <span className="eyebrow">THE ZOKI WAY</span>
        <h2>{label(lang,'مش مجرد لبس.','A little more')}<br/><em>{label(lang,'دي شخصيتهم.','personality.')}</em></h2>
        <p>{label(lang,'Zoki بتختار ستايلات مختلفة للأطفال، فيها اهتمام بالتفاصيل ومساحة للراحة والحركة.','Zoki curates expressive kidswear with thoughtful details and effortless silhouettes.')}</p>
        <a href="#collection" className="underlined-link">{label(lang,'شوف المجموعة','Shop the edit')}</a>
      </div></section>
      {comingSoon ? <section className="launch-footer"><div className="site-shell launch-footer-inner"><span className="eyebrow">ZOKI / COMING SOON</span><h2>{label(lang,'خليكم قريبين.','Stay close.')}</h2><p>{label(lang,'أول مجموعة بتوصل الأسبوع ده. تابعوا إطلاق Zoki Kids وكونوا أول ناس تشوف التشكيلة كاملة.','The first Zoki Kids collection launches this week. Get ready for the first drop.')}</p><a className="underlined-link" href="#collection">{label(lang,'شوف أول مجموعة','Preview the first drop')}</a></div></section> :
      <section className="site-shell service-footer"><div><Truck size={26}/><h3>{label(lang,'التوصيل','Shipping')}</h3><p>{label(lang,'مصاريف الشحن بتظهر بعد اختيار المحافظة في السلة.','Shipping is calculated at checkout.')}</p></div>
        <div><ShoppingBag size={26}/><h3>{label(lang,'الدفع عند الاستلام','Cash on delivery')}</h3><p>{label(lang,'هنراجع توافر الطلب ونتواصل معاك لتأكيده.','We contact you to confirm availability and delivery.')}</p></div>
        <div><Check size={26}/><h3>{label(lang,'الاستبدال والاسترجاع','Returns and exchanges')}</h3><p>{label(lang,'تطبق سياسة الاستبدال والاسترجاع وحقوق المستهلك المصرية.','Returns are handled under the published policy and applicable law.')}</p></div>
      </section>}
    </main>
    <footer className="site-footer"><div className="site-shell footer-grid"><div><strong>ZOKI</strong><p>CONTEMPORARY KIDSWEAR</p></div><div><a href="#collection">COLLECTION</a><a href="#story">ABOUT</a></div><span>© {new Date().getFullYear()} ZOKI</span></div></footer>

    {menuOpen&&<div className="modal-backdrop" onMouseDown={()=>setMenuOpen(false)}><aside className="drawer" role="dialog" aria-modal="true" aria-label="القائمة" onMouseDown={e=>e.stopPropagation()}>
      <div className="drawer-header"><strong>ZOKI</strong><button className="icon-button" onClick={()=>setMenuOpen(false)}><X/></button></div>
      <a href="#collection" onClick={()=>setMenuOpen(false)} className="menu-link">المجموعة</a><a href="#story" onClick={()=>setMenuOpen(false)} className="menu-link">عن Zoki</a>
    </aside></div>}

    {selected&&<div className="modal-backdrop" onMouseDown={()=>setSelected(null)}>
      <div ref={productDialogRef} className="product-dialog" role="dialog" aria-modal="true" aria-label={label(lang,'تفاصيل '+selected.name,selected.name+' details')} onMouseDown={e=>e.stopPropagation()}>
        <button className="close-floating" aria-label="إغلاق" onClick={()=>setSelected(null)}><X size={21}/></button>
        <ProductGallery key={selected.id+'-'+(selectedColor?.id||'default')}
          images={selectedColor?.images||selected.images} productName={selected.name}
          colorLabel={selectedColor?colorName(selectedColor,lang):undefined} lang={lang}/>
        <div className="dialog-details">
          <span className="eyebrow">ZOKI / {selected.id}</span><h2>{selected.name}</h2><p>{selected.subtitle}</p>
          {!!selected.colorways?.length&&<fieldset className="color-options">
            <legend>{label(lang,'اللون','Color')}: <strong aria-live="polite">{selectedColor?colorName(selectedColor,lang):''}</strong></legend>
            <div className="color-option-list">{selected.colorways.map(color=><button key={color.id} type="button"
              className={'color-option'+(selectedColor?.id===color.id?' is-selected':'')}
              aria-pressed={selectedColor?.id===color.id} onClick={()=>selectColor(color)}>
              <ColorSwatch color={color}/><span>{colorName(color,lang)}</span>
              {selectedColor?.id===color.id&&<Check size={14} aria-hidden="true"/>}
            </button>)}</div>
          </fieldset>}
          {comingSoon ? <strong className="dialog-price">COMING SOON</strong> : <strong className="dialog-price">{formatPrice(selected.price)}</strong>}
          <p className="dialog-copy">{selected.description}</p>
          {selected.material&&<p className="dialog-copy">الخامة: {selected.material}</p>}
          {comingSoon ? <div className="prelaunch-product-note"><span>FIRST DROP / THIS WEEK</span><p>{label(lang,'الموديل ده من أول مجموعة Zoki. المقاسات والطلب هيبقوا متاحين مع الإطلاق خلال الأسبوع ده.','This style is part of the first Zoki drop. Sizes and ordering become available when the collection launches this week.')}</p></div> : <>
          <label className="field-label" htmlFor="variant">{selectedColor?label(lang,'المقاس','Size'):label(lang,'اللون والمقاس','Color and size')}</label>
          <select id="variant" className="field" value={sku} onChange={e=>setSku(e.target.value)}>
            <option value="">{selectedColor?label(lang,'اختار المقاس','Choose a size'):label(lang,'اختار اللون والمقاس','Choose color and size')}</option>
            {visibleVariants.map(v=><option key={v.sku} value={v.sku} disabled={v.stock<=0}>{selectedColor?v.size:`${v.color} — ${v.size}`}{v.stock<=0?' (غير متاح)':''}</option>)}
          </select>
          <button className="black-action" disabled={!chosen||chosen.stock<=0} onClick={()=>{if(sku){changeCart(sku,1);setSelected(null);setCartOpen(true);}}}>
            <ShoppingBag size={18}/>{label(lang,'أضف للسلة','Add to bag')}
          </button>
          <p className="fine-print">المقاسات المتاحة تُحدَّث من بيانات المخزون عند تفعيل الربط.</p>
          </>}
        </div>
      </div>
    </div>}

    {cartOpen&&<div className="modal-backdrop" onMouseDown={()=>setCartOpen(false)}><aside className="drawer" role="dialog" aria-modal="true" aria-label="سلة المشتريات" onMouseDown={e=>e.stopPropagation()}>
      <div className="drawer-header"><div><span className="eyebrow">YOUR BAG</span><h2>{label(lang,'سلة المشتريات','Your bag')} ({cartCount})</h2></div><button className="icon-button" onClick={()=>setCartOpen(false)} aria-label="إغلاق"><X/></button></div>
      <div className="drawer-body">{cartLines.length===0?<div className="cart-empty"><ShoppingBag size={35}/><p>السلة فاضية حاليًا</p><button className="underlined-link" onClick={()=>setCartOpen(false)}>شوف المجموعة</button></div>:
        cartLines.map(line=><div className="cart-row" key={line.sku}><div className="cart-thumb"><Photo src={line.product.colorways?.find(color=>color.color===line.variant.color)?.images[0]||line.product.images[0]} name={line.product.name}/></div>
          <div className="cart-row-info"><strong>{line.product.name}</strong><p>{line.variant.color} / {line.variant.size}</p><span>{formatPrice(line.product.price*line.quantity)}</span>
            <div className="quantity-stepper"><button onClick={()=>changeCart(line.sku,-1)} aria-label="تقليل"><Minus size={14}/></button><span>{line.quantity}</span><button onClick={()=>changeCart(line.sku,1)} disabled={line.quantity>=line.variant.stock} aria-label="زيادة"><Plus size={14}/></button></div>
          </div><button className="remove-line" onClick={()=>changeCart(line.sku,-line.quantity)} aria-label="حذف"><Trash2 size={17}/></button>
        </div>)}</div>
      <div className="drawer-bottom"><div className="summary-line"><span>الإجمالي قبل الشحن</span><strong>{formatPrice(subtotal)}</strong></div><p className="fine-print">الشحن يُحسب حسب المحافظة قبل تأكيد الطلب.</p>
        {demo&&<p className="inline-warning">الطلبات غير مفعّلة في النسخة التجريبية.</p>}
        <button className="black-action" disabled={!cartLines.length||demo} onClick={checkout}>إتمام الطلب <ArrowLeft size={18}/></button>
      </div>
    </aside></div>}

    {checkoutOpen&&<div className="modal-backdrop" onMouseDown={()=>status==='submitting'?null:setCheckoutOpen(false)}><aside className="drawer checkout-drawer" role="dialog" aria-modal="true" aria-label="إتمام الطلب" onMouseDown={e=>e.stopPropagation()}>
      <div className="drawer-header"><h2>إتمام الطلب</h2><button className="icon-button" onClick={()=>setCheckoutOpen(false)} disabled={status==='submitting'} aria-label="إغلاق"><X/></button></div>
      {status==='success'&&confirmation?<div className="success-panel"><Check size={48}/><h2>تم تسجيل الطلب بنجاح</h2><p>رقم الطلب: <strong>{confirmation.orderId}</strong></p><p>طلبك في انتظار التأكيد. هنراجع المقاسات ونتواصل معاك.</p><button className="black-action" onClick={()=>{setCheckoutOpen(false);setCustomer(initialCustomer);}}>العودة للمجموعة</button></div>:
      <form className="checkout-form" onSubmit={submit}>
        <div className="field-stack"><label>الاسم بالكامل<input className="field" required minLength={3} value={customer.name} onChange={e=>setCustomer({...customer,name:e.target.value})} autoComplete="name"/></label>
          <label>رقم الموبايل<input className="field" required dir="ltr" inputMode="tel" type="tel" value={customer.phone} onChange={e=>setCustomer({...customer,phone:e.target.value})} placeholder="01XXXXXXXXX" autoComplete="tel"/></label>
          <label>المحافظة<select className="field" required value={customer.governorate} onChange={e=>setCustomer({...customer,governorate:e.target.value})}><option value="">اختر المحافظة</option>{GOVERNORATES.map(g=><option value={g} key={g}>{g}</option>)}</select></label>
          <label>العنوان بالتفصيل<textarea className="field" required minLength={10} rows={3} value={customer.address} onChange={e=>setCustomer({...customer,address:e.target.value})}/></label>
          <label>ملاحظات إضافية (اختياري)<textarea className="field" rows={2} maxLength={250} value={customer.notes} onChange={e=>setCustomer({...customer,notes:e.target.value})}/></label></div>
        <div className="checkout-summary"><div className="summary-line"><span>المنتجات</span><strong>{formatPrice(subtotal)}</strong></div>
          <div className="summary-line"><span>الشحن</span><strong>{rate===null?'يُحدد بعد اختيار المحافظة':formatPrice(rate)}</strong></div>
          <div className="summary-line summary-total"><span>الإجمالي</span><strong>{rate===null?'—':formatPrice(subtotal+rate)}</strong></div></div>
        <label className="policy-check"><input type="checkbox" checked={customer.accepted} onChange={e=>setCustomer({...customer,accepted:e.target.checked})}/><span>أوافق على استخدام بياناتي لتأكيد الطلب والتوصيل، وعلى سياسة الاستبدال والاسترجاع المعروضة قبل الإطلاق.</span></label>
        {error&&<p role="alert" className="inline-warning">{error}</p>}
        <button className="black-action" type="submit" disabled={status==='submitting'||rate===null}>{status==='submitting'?'جاري تسجيل الطلب...':'تأكيد الطلب — الدفع عند الاستلام'}</button>
        <p className="fine-print">لا يظهر تأكيد نجاح إلا بعد تسجيل الطلب في النظام.</p>
      </form>}
    </aside></div>}
  </div>;
}
