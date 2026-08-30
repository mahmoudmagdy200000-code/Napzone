import React, { useState } from 'react';
import { ShoppingBag, CheckCircle2, Loader2, User, Phone, MapPin, Building, ShieldCheck, Tag } from 'lucide-react';

interface FormData {
  fullName: string;
  phone: string;
  governorate: string;
  address: string;
  quantity: string;
}

export const OrderForm: React.FC = () => {
  const [formData, setFormData] = useState<FormData>({
    fullName: '',
    phone: '',
    governorate: 'القاهرة',
    address: '',
    quantity: 'قطعة واحدة بـ 490 ج.م',
  });

  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [submittedData, setSubmittedData] = useState<FormData | null>(null);
  const [errors, setErrors] = useState<Partial<FormData>>({});

  const governorates = [
    'القاهرة',
    'الجيزة',
    'الإسكندرية',
    'باقي المحافظات',
  ];

  const quantityOptions = [
    {
      value: 'قطعة واحدة بـ 490 ج.م',
      label: 'قطعة واحدة بـ 490 ج.م',
      badge: 'العرض الأساسي',
      price: '490 ج.م',
    },
    {
      value: 'قطعتين بـ 850 ج.م',
      label: 'قطعتين بـ 850 ج.م',
      badge: 'الأكثر توفيراً (وفر 130 ج.م إضافية)',
      price: '850 ج.م',
    },
  ];

  const validate = (): boolean => {
    const newErrors: Partial<FormData> = {};

    if (!formData.fullName.trim()) {
      newErrors.fullName = 'يرجى كتابة الاسم بالكامل';
    }

    if (!formData.phone.trim()) {
      newErrors.phone = 'يرجى كتابة رقم الهاتف';
    } else if (formData.phone.trim().length < 10) {
      newErrors.phone = 'يرجى إدخال رقم هاتف صحيح (مثال: 01012345678)';
    }

    if (!formData.address.trim()) {
      newErrors.address = 'يرجى كتابة العنوان بالتفصيل لسرعة التوصيل';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
    if (errors[name as keyof FormData]) {
      setErrors((prev) => ({
        ...prev,
        [name]: undefined,
      }));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!validate()) {
      return;
    }

    setIsLoading(true);

    // Simulate API webhook call with 1.5s delay
    setTimeout(() => {
      setIsLoading(false);
      setIsSuccess(true);
      setSubmittedData({ ...formData });
      // Reset form fields
      setFormData({
        fullName: '',
        phone: '',
        governorate: 'القاهرة',
        address: '',
        quantity: 'قطعة واحدة بـ 490 ج.م',
      });
    }, 1500);
  };

  const handleReset = () => {
    setIsSuccess(false);
    setSubmittedData(null);
  };

  return (
    <section id="order-form" className="py-16 px-4 sm:px-6 lg:px-8 max-w-2xl mx-auto scroll-mt-20">
      <div className="bg-white rounded-3xl p-6 sm:p-10 shadow-[0_10px_40px_rgba(0,0,0,0.06)] border border-slate-200/80 relative overflow-hidden">
        {/* Subtle Luxury Top Accent */}
        <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-amber-500 via-blue-600 to-indigo-600" />

        {isSuccess ? (
          /* Success State View */
          <div className="text-center py-6">
            <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-sm">
              <CheckCircle2 className="w-10 h-10 stroke-[2.5]" />
            </div>

            <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-6 mb-6">
              <h3 className="text-xl sm:text-2xl font-black text-emerald-800 mb-2">
                🎉 تم تسجيل طلبك بنجاح!
              </h3>
              <p className="text-emerald-700 text-sm sm:text-base font-medium leading-relaxed">
                سيتواصل معك فريقنا عبر الواتساب لتأكيد الشحن وتحديد موعد التسليم.
              </p>
            </div>

            {submittedData && (
              <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-5 text-right mb-6 text-sm text-slate-700 space-y-2.5">
                <div className="flex justify-between border-b border-slate-200 pb-2.5 font-bold text-slate-900">
                  <span>ملخص الطلب:</span>
                  <span className="text-blue-600">{submittedData.quantity}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">اسم العميل:</span>
                  <span className="font-semibold text-slate-900">{submittedData.fullName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">رقم الهاتف:</span>
                  <span className="font-semibold font-mono text-slate-900" dir="ltr">{submittedData.phone}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">المحافظة:</span>
                  <span className="font-semibold text-slate-900">{submittedData.governorate}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">العنوان:</span>
                  <span className="font-semibold text-slate-900">{submittedData.address}</span>
                </div>
                <div className="flex justify-between pt-2.5 border-t border-slate-200 font-bold text-slate-900">
                  <span>طريقة الدفع:</span>
                  <span className="text-emerald-600">الدفع عند الاستلام بعد المعاينة</span>
                </div>
              </div>
            )}

            <button
              onClick={handleReset}
              className="inline-flex items-center gap-2 px-8 py-3.5 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl shadow-md transition-all cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>تسجيل طلب آخر</span>
            </button>
          </div>
        ) : (
          /* Form View */
          <div>
            {/* Form Header */}
            <div className="text-center mb-8">
              <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-blue-50 text-blue-700 text-xs sm:text-sm font-bold mb-2.5 border border-blue-100">
                <ShoppingBag className="w-4 h-4 text-blue-600" />
                <span>نموذج حجز المنتج</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                أدخل بياناتك للتوصيل السريع
              </h2>
              <p className="text-slate-500 text-xs sm:text-sm mt-1.5">
                الدفع عند الاستلام بعد المعاينة • شحن آمن وسريع
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5" noValidate>
              {/* Full Name */}
              <div>
                <label
                  htmlFor="fullName"
                  className="block text-sm font-bold text-slate-800 mb-1.5"
                >
                  الاسم بالكامل <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 right-0 pr-3.5 flex items-center pointer-events-none text-slate-400">
                    <User className="w-5 h-5" />
                  </div>
                  <input
                    type="text"
                    id="fullName"
                    name="fullName"
                    value={formData.fullName}
                    onChange={handleChange}
                    placeholder="مثال: أحمد محمد علي"
                    className={`w-full pr-11 pl-4 py-3.5 bg-slate-50 rounded-xl border ${
                      errors.fullName ? 'border-red-400 bg-red-50/30' : 'border-slate-200'
                    } text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white transition-all`}
                  />
                </div>
                {errors.fullName && (
                  <p className="text-red-500 text-xs mt-1 font-medium">{errors.fullName}</p>
                )}
              </div>

              {/* Phone Number (RTL Layout with LTR input) */}
              <div>
                <label
                  htmlFor="phone"
                  className="block text-sm font-bold text-slate-800 mb-1.5"
                >
                  رقم الهاتف (للتواصل عبر الواتساب والمندوب) <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 right-0 pr-3.5 flex items-center pointer-events-none text-slate-400">
                    <Phone className="w-5 h-5" />
                  </div>
                  <input
                    type="tel"
                    id="phone"
                    name="phone"
                    value={formData.phone}
                    onChange={handleChange}
                    placeholder="01012345678"
                    dir="ltr"
                    className={`w-full pr-11 pl-4 py-3.5 bg-slate-50 rounded-xl border text-right ${
                      errors.phone ? 'border-red-400 bg-red-50/30' : 'border-slate-200'
                    } text-slate-900 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white transition-all`}
                  />
                </div>
                {errors.phone && (
                  <p className="text-red-500 text-xs mt-1 font-medium">{errors.phone}</p>
                )}
              </div>

              {/* Governorate Selector */}
              <div>
                <label
                  htmlFor="governorate"
                  className="block text-sm font-bold text-slate-800 mb-1.5"
                >
                  المحافظة <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 right-0 pr-3.5 flex items-center pointer-events-none text-slate-400">
                    <Building className="w-5 h-5" />
                  </div>
                  <select
                    id="governorate"
                    name="governorate"
                    value={formData.governorate}
                    onChange={handleChange}
                    className="w-full pr-11 pl-4 py-3.5 bg-slate-50 rounded-xl border border-slate-200 text-slate-900 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white transition-all appearance-none cursor-pointer"
                  >
                    {governorates.map((gov) => (
                      <option key={gov} value={gov}>
                        {gov}
                      </option>
                    ))}
                  </select>
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                    ▼
                  </div>
                </div>
              </div>

              {/* Detailed Address */}
              <div>
                <label
                  htmlFor="address"
                  className="block text-sm font-bold text-slate-800 mb-1.5"
                >
                  العنوان بالتفصيل (المنطقة، الشارع، رقم العمارة والشقة) <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <div className="absolute top-4 right-0 pr-3.5 flex items-center pointer-events-none text-slate-400">
                    <MapPin className="w-5 h-5" />
                  </div>
                  <input
                    type="text"
                    id="address"
                    name="address"
                    value={formData.address}
                    onChange={handleChange}
                    placeholder="مثال: مدينة نصر، شارع عباس العقاد، عمارة 15، شقة 4"
                    className={`w-full pr-11 pl-4 py-3.5 bg-slate-50 rounded-xl border ${
                      errors.address ? 'border-red-400 bg-red-50/30' : 'border-slate-200'
                    } text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white transition-all`}
                  />
                </div>
                {errors.address && (
                  <p className="text-red-500 text-xs mt-1 font-medium">{errors.address}</p>
                )}
              </div>

              {/* Quantity Selection */}
              <div>
                <label
                  htmlFor="quantity"
                  className="block text-sm font-bold text-slate-800 mb-2"
                >
                  اختر الكمية والعرض المناسب <span className="text-red-500">*</span>
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {quantityOptions.map((opt) => {
                    const isSelected = formData.quantity === opt.value;
                    return (
                      <label
                        key={opt.value}
                        className={`relative flex flex-col p-4 rounded-2xl border-2 cursor-pointer transition-all duration-200 ${
                          isSelected
                            ? 'border-blue-600 bg-blue-50/60 shadow-sm'
                            : 'border-slate-200 bg-slate-50 hover:bg-slate-100/80'
                        }`}
                      >
                        <input
                          type="radio"
                          name="quantity"
                          value={opt.value}
                          checked={isSelected}
                          onChange={handleChange}
                          className="sr-only"
                        />
                        <div className="flex items-center justify-between mb-1.5">
                          <span className="font-bold text-sm text-slate-900">{opt.label}</span>
                          <span
                            className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                              isSelected ? 'border-blue-600 bg-blue-600' : 'border-slate-300'
                            }`}
                          >
                            {isSelected && <span className="w-1.5 h-1.5 bg-white rounded-full" />}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 mt-auto">
                          <Tag className="w-3.5 h-3.5 text-blue-600" />
                          <span className="text-xs font-semibold text-blue-700">{opt.badge}</span>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Submit Button with Luxury CTA Glow-Up */}
              <div className="pt-3">
                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 disabled:opacity-60 text-slate-950 font-black text-lg py-4 px-6 rounded-2xl shadow-[0_0_20px_rgba(245,158,11,0.3)] hover:shadow-[0_0_25px_rgba(245,158,11,0.6)] transition-all duration-300 transform hover:-translate-y-1 active:translate-y-0 flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed"
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" />
                      <span>جاري تسجيل الطلب...</span>
                    </>
                  ) : (
                    <>
                      <span>تأكيد الطلب الآن ⚡</span>
                    </>
                  )}
                </button>
              </div>

              {/* Assurance under submit */}
              <div className="flex items-center justify-center gap-2 text-center text-xs text-slate-500 pt-1 font-medium">
                <ShieldCheck className="w-4 h-4 text-emerald-600 inline" />
                <span>بياناتك في أمان تام • لا يتم دفع أي مبالغ إلا بعد استلام المنتج ومعاينته</span>
              </div>
            </form>
          </div>
        )}
      </div>
    </section>
  );
};

export default OrderForm;
