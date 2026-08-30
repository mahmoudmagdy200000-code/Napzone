import React from 'react';
import { Moon, Activity, Wind, Sparkles } from 'lucide-react';

interface FeatureItem {
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  description: string;
  badge: string;
  badgeColor: string;
}

export const FeaturesSection: React.FC = () => {
  const features: FeatureItem[] = [
    {
      icon: <Moon className="w-7 h-7 text-indigo-600" />,
      title: "هودي واسع (Oversized)",
      subtitle: "عزل كامل عن المحيط الخارجي",
      description: "يحجب الضوء 100% ويمنحك خصوصية تامة واسترخاء فوري أثناء السفر في الطائرة أو القطار أو أثناء أخذ قيلولة سريعة.",
      badge: "تعتيم 100%",
      badgeColor: "bg-indigo-50 text-indigo-700 border-indigo-200",
    },
    {
      icon: <Activity className="w-7 h-7 text-blue-600" />,
      title: "ميموري فوم طبي 50D",
      subtitle: "كثافة علاجية متوازنة",
      description: "يدعم عظام الفك والفقرات العنقية بدون ألم، ويتكيف مع منحنيات رقبتك لتوزيع الضغط بالتساوي ومنع التشنجات.",
      badge: "دعم طبي 360°",
      badgeColor: "bg-blue-50 text-blue-700 border-blue-200",
    },
    {
      icon: <Wind className="w-7 h-7 text-teal-600" />,
      title: "قماش شبكي مسامي",
      subtitle: "تهوية طبيعية وملمس بارد",
      description: "يسمح بتدفق الهواء بحرية ويمنع التعرق وتراكم الحرارة، مع غطاء خارجي ناعم ومضاد للبكتيريا وقابل للغسيل.",
      badge: "مقاوم للتعرق",
      badgeColor: "bg-teal-50 text-teal-700 border-teal-200",
    },
  ];

  return (
    <section className="py-12 px-4 sm:px-6 lg:px-8 max-w-4xl mx-auto">
      {/* Section Header */}
      <div className="text-center mb-10">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-xs sm:text-sm font-bold mb-3">
          <Sparkles className="w-4 h-4 text-blue-600" />
          <span>لماذا يفضل الآلاف وسادة NapZone؟</span>
        </div>
        <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
          مميزات فريدة مصممة لراحتك القصوى
        </h2>
        <p className="mt-2 text-slate-600 text-sm sm:text-base max-w-xl mx-auto">
          تم تصميم كل تفصيلة في وسادة NapZone بعناية طبية لتوفر لك تجربة نوم هادئة وعميقة بدون أي إزعاج.
        </p>
      </div>

      {/* Feature Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {features.map((feature, idx) => (
          <div
            key={idx}
            className="bg-white rounded-2xl p-6 shadow-sm hover:shadow-md border border-slate-100 hover:border-blue-200 transition-all duration-300 flex flex-col justify-between group"
          >
            <div>
              {/* Header with Icon and Badge */}
              <div className="flex items-start justify-between mb-4">
                <div className="p-3 bg-slate-50 rounded-xl group-hover:bg-blue-50 transition-colors duration-200 shadow-inner">
                  {feature.icon}
                </div>
                <span
                  className={`text-xs font-bold px-2.5 py-1 rounded-full border ${feature.badgeColor}`}
                >
                  {feature.badge}
                </span>
              </div>

              {/* Title & Subtitle */}
              <h3 className="text-lg font-bold text-slate-900 mb-1 group-hover:text-blue-600 transition-colors">
                {feature.title}
              </h3>
              <p className="text-xs font-semibold text-slate-500 mb-3">
                {feature.subtitle}
              </p>

              {/* Description */}
              <p className="text-sm text-slate-600 leading-relaxed font-normal">
                {feature.description}
              </p>
            </div>

            {/* Bottom accent */}
            <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-400 font-medium">
              <span>جودة أصلية مضمونة</span>
              <span className="text-blue-500 font-bold">#0{idx + 1}</span>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};

export default FeaturesSection;
