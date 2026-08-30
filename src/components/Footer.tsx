import React from 'react';
import { ShieldCheck, RotateCcw, Truck, Headphones } from 'lucide-react';

export const Footer: React.FC = () => {
  const badges = [
    {
      icon: <ShieldCheck className="w-6 h-6 text-emerald-600" />,
      title: "معاينة قبل الاستلام",
      desc: "افحص المنتج بنفسك قبل دفع أي قرش للمندوب",
    },
    {
      icon: <RotateCcw className="w-6 h-6 text-blue-600" />,
      title: "ضمان استرجاع 14 يوم",
      desc: "استبدال أو استرجاع سهل وسريع بدون تعقيد",
    },
    {
      icon: <Truck className="w-6 h-6 text-amber-600" />,
      title: "شحن سريع لجميع المحافظات",
      desc: "توصيل آمن وبأسرع وقت لباب بيتك",
    },
    {
      icon: <Headphones className="w-6 h-6 text-indigo-600" />,
      title: "خدمة عملاء عبر الواتساب",
      desc: "فريق متخصص لمساعدتك ومتابعة طلبك خطوة بخطوة",
    },
  ];

  return (
    <footer className="bg-slate-900 text-slate-300 pt-12 pb-8 px-4 sm:px-6 lg:px-8 mt-12 border-t border-slate-800">
      <div className="max-w-4xl mx-auto">
        {/* Trust Badges Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-6 pb-10 border-b border-slate-800">
          {badges.map((badge, idx) => (
            <div
              key={idx}
              className="bg-slate-800/60 backdrop-blur-sm p-4 rounded-2xl border border-slate-700/60 flex flex-col items-center text-center hover:border-slate-600 transition-colors"
            >
              <div className="p-3 bg-slate-900/80 rounded-xl mb-3 shadow-inner">
                {badge.icon}
              </div>
              <h4 className="font-bold text-sm text-white mb-1">{badge.title}</h4>
              <p className="text-xs text-slate-400 leading-relaxed font-normal">{badge.desc}</p>
            </div>
          ))}
        </div>

        {/* Brand & Rights */}
        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-right">
          <div className="flex items-center gap-3">
            <img
              src="/logo.png"
              alt="NapZone Logo"
              className="h-8 w-auto brightness-0 invert opacity-90"
            />
            <span className="text-xs text-slate-400 font-medium">
              العلامة التجارية الأولى لراحة واسترخاء المسافرين
            </span>
          </div>

          <div className="text-xs text-slate-500 font-medium">
            جميع الحقوق محفوظة © {new Date().getFullYear()} NapZone.
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
