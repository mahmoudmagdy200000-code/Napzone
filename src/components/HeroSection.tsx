import React from 'react';
import { Star, ShieldCheck, Truck, Zap } from 'lucide-react';

interface HeroSectionProps {
  onOrderClick?: () => void;
}

export const HeroSection: React.FC<HeroSectionProps> = ({ onOrderClick }) => {
  const scrollToOrder = () => {
    if (onOrderClick) {
      onOrderClick();
    } else {
      const orderForm = document.getElementById('order-form');
      if (orderForm) {
        orderForm.scrollIntoView({ behavior: 'smooth' });
      }
    }
  };

  return (
    <section className="pt-6 pb-12 px-4 sm:px-6 lg:px-8 max-w-4xl mx-auto">
      <div className="flex flex-col items-center text-center">
        {/* Brand Logo */}
        <div className="flex justify-center items-center">
          <img
            src="/logo.png"
            alt="NapZone Logo"
            className="h-10 w-auto mb-4 object-contain drop-shadow-sm hover:scale-105 transition-transform duration-300"
          />
        </div>

        {/* Social Proof Rating */}
        <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-50 border border-amber-200 text-amber-900 text-xs sm:text-sm font-semibold mb-4 shadow-sm">
          <div className="flex text-amber-500">
            {[...Array(5)].map((_, i) => (
              <Star key={i} className="w-4 h-4 fill-amber-400 text-amber-400" />
            ))}
          </div>
          <span>تقييم 4.9/5 من أكثر من 1,200+ عميل</span>
        </div>

        {/* Product Title */}
        <h1 className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-slate-900 leading-snug mb-4 tracking-tight">
          وسادة الرقبة الطبية الميموري فوم <br className="hidden sm:inline" />
          <span className="text-blue-600">مع هودي حجب الضوء</span>
        </h1>

        {/* Product Short Description */}
        <p className="text-base sm:text-lg text-slate-600 max-w-2xl leading-relaxed mb-6 font-medium">
          الحل الطبي المتكامل لآلام الرقبة أثناء السفر، العمل، أو الاسترخاء في المنزل. دعم 360 درجة للفقرات العنقية مع هودي واسع يعزلك عن الإضاءة والضوضاء لنوم عميق في أي مكان.
        </p>

        {/* Hero Image Container */}
        <div className="w-full max-w-md mx-auto mb-8 relative group">
          <div className="absolute -inset-1.5 bg-gradient-to-r from-blue-600 to-amber-500 rounded-3xl blur opacity-25 group-hover:opacity-40 transition duration-500"></div>
          <div className="relative overflow-hidden rounded-2xl shadow-xl border border-slate-100 bg-white">
            <img
              src="/images/hero-placeholder.jpg"
              alt="NapZone Hero"
              className="aspect-square object-cover rounded-2xl bg-slate-200 w-full"
            />
            {/* Overlay Badges */}
            <div className="absolute top-3 right-3 bg-red-600 text-white font-bold text-xs sm:text-sm px-3 py-1 rounded-full shadow-lg flex items-center gap-1 animate-pulse">
              <span>خصم 35%</span>
            </div>
            <div className="absolute bottom-3 left-3 bg-slate-900/80 backdrop-blur-sm text-white text-xs px-3 py-1.5 rounded-lg flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <span>ميموري فوم طبي 100%</span>
            </div>
          </div>
        </div>

        {/* Pricing Block */}
        <div className="w-full max-w-md bg-white p-5 rounded-2xl border-2 border-blue-100 shadow-sm mb-6">
          <div className="flex items-center justify-between gap-4">
            <div className="text-right">
              <span className="text-xs sm:text-sm text-slate-500 block font-medium">السعر الحالي الخاص:</span>
              <div className="flex items-baseline gap-2">
                <span className="text-3xl sm:text-4xl font-black text-blue-600">490</span>
                <span className="text-base sm:text-lg font-bold text-slate-700">ج.م</span>
              </div>
            </div>

            <div className="text-left border-r-2 border-slate-100 pr-4">
              <span className="text-xs text-slate-400 block font-medium">بدلاً من</span>
              <span className="text-lg sm:text-xl font-bold text-slate-400 line-through">
                750 ج.م
              </span>
              <span className="block text-xs font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded mt-0.5">
                وفر 260 ج.م
              </span>
            </div>
          </div>
        </div>

        {/* Primary CTA Button */}
        <div className="w-full max-w-md space-y-3">
          <button
            onClick={scrollToOrder}
            className="w-full bg-amber-500 hover:bg-amber-600 text-slate-950 font-black text-lg sm:text-xl py-4 px-8 rounded-2xl shadow-lg shadow-amber-500/30 hover:shadow-xl hover:shadow-amber-500/40 hover:-translate-y-0.5 active:translate-y-0 transition-all duration-200 flex items-center justify-center gap-2 group cursor-pointer"
          >
            <span>اطلب الآن</span>
            <span className="text-2xl group-hover:scale-125 transition-transform duration-200">⚡</span>
          </button>

          {/* Micro Trust Indicators */}
          <div className="flex items-center justify-center gap-4 text-xs sm:text-sm text-slate-500 pt-1 font-semibold">
            <span className="flex items-center gap-1">
              <Truck className="w-4 h-4 text-blue-600" />
              <span>شحن سريع</span>
            </span>
            <span>•</span>
            <span className="flex items-center gap-1">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <span>معاينة قبل الدفع</span>
            </span>
            <span>•</span>
            <span className="flex items-center gap-1">
              <Zap className="w-4 h-4 text-amber-600" />
              <span>دفع عند الاستلام</span>
            </span>
          </div>
        </div>
      </div>
    </section>
  );
};

export default HeroSection;
