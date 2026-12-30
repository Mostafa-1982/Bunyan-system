import React from 'react';
import { useAppStore } from '../store/useAppStore';
import { ShieldCheck, MapPin, AlertTriangle, Info, CheckCircle2, Award } from 'lucide-react';

export const PrecisionInfoSection: React.FC = () => {
  const { language } = useAppStore();
  const isAr = language === 'ar';

  const classifications = [
    {
      id: 'cadastral_plot',
      title: isAr ? 'مرجع إحداثي للقطعة (Plot Reference)' : 'Plot Coordinate Reference',
      badge: isAr ? 'مرجع مقدّم للقطعة' : 'User-Provided Reference',
      code: 'cadastral_plot',
      badgeColor: 'bg-amber-50 dark:bg-amber-950/60 text-amber-900 dark:text-amber-200 border-amber-300 dark:border-amber-800',
      icon: ShieldCheck,
      iconColor: 'text-[#D97706]',
      description: isAr
        ? 'مرجع إحداثي خاص بالقطعة مقدّم من المستخدم (مثل القطعة 783 بالمعاشي). غير متحقق منه بشكل مستقل مقابل مستند مساحي رسمي، ولا يُعد إثباتاً مستقلاً لحدود القطعة أو موقعها المعتمد.'
        : 'User-provided coordinate reference for a specific plot (such as Plot 783 in Al Ma\'ashi). Not independently verified against an official cadastral document and does not constitute certified boundary demarcation.',
      statusNote: isAr ? 'غير متحقق بشكل مستقل' : 'Not Independently Verified',
    },
    {
      id: 'community_centroid',
      title: isAr ? 'مركز ضاحية استرشادي (Community Centroid)' : 'Community Centroid Reference',
      badge: isAr ? 'مرجع استرشادي عام' : 'Guidance Centroid',
      code: 'community_centroid',
      badgeColor: 'bg-blue-50 dark:bg-blue-950/60 text-blue-900 dark:text-blue-200 border-blue-200 dark:border-blue-800',
      icon: MapPin,
      iconColor: 'text-blue-600 dark:text-blue-400',
      description: isAr
        ? 'يمثل مركز المنطقة أو الضاحية فقط، ولا يعني موقع قطعة الأرض الفعلي. يُعرض للمساعدة في الوصول العام للمنطقة، مع التنبيه الصريح للمقاول بعدم اعتماده كموقع هندسي للحدود.'
        : 'Represents the community centroid only, and does NOT indicate the specific plot boundary. Displayed strictly as a general location guide.',
      statusNote: isAr ? 'استرشادي فقط' : 'Guidance Only',
    },
    {
      id: 'search_failure',
      title: isAr ? 'غير متوفر (Search Failure)' : 'Unavailable Reference',
      badge: isAr ? 'حماية من التزييف' : 'Zero Fabrication',
      code: 'search_failure',
      badgeColor: 'bg-rose-50 dark:bg-rose-950/60 text-rose-900 dark:text-rose-200 border-rose-200 dark:border-rose-800',
      icon: AlertTriangle,
      iconColor: 'text-rose-600 dark:text-rose-400',
      description: isAr
        ? 'لا يوجد مرجع جغرافي صالح للنتيجة. يمتنع النظام تماماً عن توليد أو اختلاق أي إحداثيات وهمية أو تقديرية، ويطلب مراجعة مخططات البلدية الرسمية.'
        : 'No valid verified geographic reference exists. The system strictly avoids fabricating estimated coordinates, requiring review of official municipality records.',
      statusNote: isAr ? 'حجب كامل للإحداثيات' : 'Strict Suppression',
    },
  ];

  return (
    <section id="precision-section" className="py-6 sm:py-8 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-slate-200 dark:border-cyan-500/20 pb-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#002B49] dark:text-[#38BDF8] mb-1">
            <Award className="w-3.5 h-3.5 text-[#D97706] dark:text-[#F59E0B]" />
            <span>{isAr ? 'النزاهة المساحية والموثوقية' : 'Cadastral Provenance Standards'}</span>
          </div>
          <h3 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-slate-50">
            {isAr ? 'معايير تصنيف الدقة ومصادر الإحداثيات' : 'Coordinate Provenance & Reliability Matrix'}
          </h3>
        </div>
        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-md">
          {isAr
            ? 'تصنيفات الدقة الهندسية المعتمدة في نتائج البحث وفق معايير الأمان المساحي لضمان الشفافية المطلقة.'
            : 'Authoritative engineering accuracy classifications enforced across search results to prevent spatial misrepresentation.'}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        {classifications.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.id}
              className="p-4 sm:p-5 rounded-xl border border-slate-200/90 dark:border-cyan-500/20 bg-white dark:bg-[#081226]/80 dark:backdrop-blur-xl shadow-xs flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-[#050C1B] border border-transparent dark:border-cyan-500/20 flex items-center justify-center">
                    <Icon className={`w-4 h-4 ${item.iconColor}`} />
                  </div>
                  <span
                    className={`font-mono text-[10px] font-bold px-2 py-0.5 rounded border ${item.badgeColor}`}
                  >
                    {item.code}
                  </span>
                </div>

                <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100 mb-2">
                  {item.title}
                </h4>

                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {item.description}
                </p>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 dark:border-cyan-500/15 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                <span className="flex items-center gap-1 font-semibold">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                  <span>{item.statusNote}</span>
                </span>
                <span className="font-mono text-[10px] text-slate-400 dark:text-cyan-400/70">ENFORCED</span>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
