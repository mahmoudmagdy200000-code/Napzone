import React from 'react';
import { Flame, Sparkles } from 'lucide-react';

export const UrgencyBar: React.FC = () => {
  return (
    <div className="sticky top-0 z-50 bg-gradient-to-r from-blue-700 via-blue-600 to-indigo-700 text-white shadow-md border-b border-blue-500/30">
      <div className="max-w-4xl mx-auto px-4 py-2.5 flex items-center justify-center text-center text-xs sm:text-sm md:text-base font-bold tracking-wide">
        <div className="flex items-center gap-2 flex-wrap justify-center">
          <span className="inline-flex items-center justify-center p-1 bg-amber-500 text-slate-900 rounded-full shadow-sm">
            <Flame className="w-3.5 h-3.5 fill-current animate-pulse text-slate-950" />
          </span>
          <span>
            عرض الإطلاق: <span className="text-amber-300 font-black">خصم 35%</span> + شحن سريع لجميع المحافظات والدفع عند الاستلام
          </span>
          <span className="hidden sm:inline-flex items-center text-amber-300">
            <Sparkles className="w-3.5 h-3.5" />
          </span>
        </div>
      </div>
    </div>
  );
};

export default UrgencyBar;
