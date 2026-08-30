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
    <section className="bg-gradient-to-b from-slate-50 to-slate-100 pt-8 pb-16 px-4 sm:px-6 lg:px-8 border-b border-slate-200/60">
      <div className="max-w-4xl mx-auto flex flex-col items-center text-center">
        {/* Social Proof Rating */}
        <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-amber-50/80 border border-amber-200/80 text-amber-950 text-xs sm:text-sm font-semibold mb-5 shadow-sm backdrop-blur-xs">
          <div className="flex text-amber-500">
            {[...Array(5)].map((_, i) => (
              <Star key={i} className="w-3.5 h-3.5 sm:w-4 sm:h-4 fill-amber-400 text-amber-400" />
            ))}
          </div>
          <span>تقييم 4.9/5 من أكثر من 1,200+ عميل</span>
        </div>

        {/* Product Title - Tighter and more elegant */}
        <h1 className="text-3xl sm:text-4xl md:text-5xl font-black text-slate-900 tracking-tight leading-snug mb-4 max-w-3xl">
          وسادة الرقبة الطبية الميموري فوم <br className="hidden sm:inline" />
          <span className="text-blue-600">مع هودي حجب الضوء</span>
        </h1>

        {/* Product Short Description */}
        <p className="text-base sm:text-lg text-slate-600 max-w-2xl leading-relaxed mb-8 font-medium">
          الحل الطبي المتكامل لآلام الرقبة أثناء السفر، العمل، أو الاسترخاء في المنزل. دعم 360 درجة للفقرات العنقية مع هودي واسع يعزلك عن الإضاءة والضوضاء لنوم عميق في أي مكان.
        </p>

        {/* Hero Image Container with Sleek Luxury Frame */}
        <div className="w-full max-w-md mx-auto mb-8 relative group">
          <div className="absolute -inset-2 bg-gradient-to-r from-blue-600/30 to-amber-500/30 rounded-[2.2rem] blur-xl opacity-30 group-hover:opacity-50 transition duration-500"></div>
          <div className="relative overflow-hidden rounded-[2rem] shadow-2xl border border-slate-800/80 bg-slate-950">
            <img
              src="/images/hero-placeholder.jpg"
              alt="وسادة الرقبة الطبية الميموري فوم مع هودي حجب الضوء - NapZone"
              className="aspect-[3/4] object-cover rounded-[2rem] bg-slate-950 w-full transform group-hover:scale-105 transition-transform duration-700"
            />
            {/* Overlay Badges */}
            <div className="absolute top-4 right-4 bg-red-600 text-white font-black text-xs sm:text-sm px-3.5 py-1 rounded-full shadow-lg flex items-center gap-1 animate-pulse">
              <span>خصم 35%</span>
            </div>
            <div className="absolute bottom-4 left-4 bg-slate-950/85 backdrop-blur-md text-white text-xs px-3.5 py-2 rounded-xl flex items-center gap-2 border border-slate-700/50 shadow-md">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <span className="font-semibold">ميموري فوم طبي 100%</span>
            </div>
          </div>
        </div>

        {/* High-Contrast "Luxury" Pricing Box */}
        <div className="w-full max-w-md bg-slate-900 text-white rounded-2xl p-6 shadow-xl border border-slate-800 mb-6">
          <div className="flex items-center justify-between gap-4">
            <div className="text-right">
              <span className="text-xs sm:text-sm text-slate-400 block font-medium mb-1">السعر الحالي الخاص:</span>
              <div className="flex items-baseline gap-2">
                <span className="text-3xl sm:text-4xl font-black text-amber-400">490</span>
                <span className="text-base sm:text-lg font-bold text-slate-300">ج.م</span>
              </div>
            </div>

            <div className="text-left border-r border-slate-700/80 pr-5">
              <span className="text-xs text-slate-400 block font-medium mb-0.5">بدلاً من</span>
              <span className="text-lg sm:text-xl font-bold text-slate-500 line-through">
                750 ج.م
              </span>
              <span className="inline-block text-xs font-bold text-emerald-400 bg-emerald-950/70 border border-emerald-500/30 px-2.5 py-0.5 rounded-md mt-1">
                وفر 260 ج.م
              </span>
            </div>
          </div>
        </div>

        {/* CTA Button "Glow-up" */}
        <div className="w-full max-w-md space-y-3">
          <button
            onClick={scrollToOrder}
            className="w-full bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-slate-950 font-black text-lg sm:text-xl py-4 px-8 rounded-2xl shadow-[0_0_20px_rgba(245,158,11,0.3)] hover:shadow-[0_0_25px_rgba(245,158,11,0.6)] transition-all duration-300 transform hover:-translate-y-1 active:translate-y-0 flex items-center justify-center gap-2 group cursor-pointer"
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
