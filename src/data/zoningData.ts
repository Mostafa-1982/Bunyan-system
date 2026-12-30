export interface ZoningInfo {
  isIndicative: true;
  classificationLabelAr: string;
  classificationLabelEn: string;
  sourceAr: string;
  sourceEn: string;
  sourceDocument: string | null;
  verificationStatusAr: string;
  verificationStatusEn: string;
  reviewedAt: string;
  categoryAr: string;
  categoryEn: string;
  typicalAreaAr: string;
  typicalAreaEn: string;
  heightPermitAr: string;
  heightPermitEn: string;
  setbacksAr: string;
  setbacksEn: string;
  notesAr: string;
  notesEn: string;
}

const SHARED_PROVENANCE = {
  isIndicative: true as const,
  classificationLabelAr: 'بيانات استرشادية أولية (غير معتمدة رسمياً)',
  classificationLabelEn: 'Preliminary Indicative Guidance (Not Officially Approved)',
  sourceAr: 'تقدير عام استرشادي في قاعدة بيانات التطبيق (بدون مستند تنظيمي مرفق)',
  sourceEn: 'App dataset heuristic guidance (no official regulatory document attached)',
  sourceDocument: null,
  verificationStatusAr:
    'غير معتمد كلائحة تخطيطية رسمية — يلزم استخراج خارطة واشتراطات القطعة مباشرة من دائرة التخطيط والمساحة (SDTPS).',
  verificationStatusEn:
    'Not an official planning regulation — parcel zoning, setbacks, and coverage must be verified directly with SDTPS.',
  reviewedAt: '2026-11-23',
};

export function getZoningInfo(municipality: string, community: string): ZoningInfo {
  // Industrial zones (Indicative only)
  if (
    community.includes('الصناعيات') ||
    community.includes('الصجعة') ||
    community.includes('صناعي')
  ) {
    return {
      ...SHARED_PROVENANCE,
      categoryAr: 'طابع صناعي محتمل (استرشادي: مستودعات وورش)',
      categoryEn: 'Probable Industrial Character (Indicative: Warehouses & Workshops)',
      typicalAreaAr: 'قيمة تقديرية شائعة: ~15,000 إلى 25,000 قدم² (تُراجع من السند)',
      typicalAreaEn: 'Commonly observed range: ~15,000–25,000 sq ft (verify deed)',
      heightPermitAr: 'مؤشر أولي شائع: أرضي + ميزانين (يُعتمد حسب تصريح البلدية)',
      heightPermitEn: 'Indicative baseline: G + M (subject to municipal permit)',
      setbacksAr: 'تقدير استرشادي عام: ~6م أمامي، ~3م جانبي/خلفي (غير ملزم)',
      setbacksEn: 'Indicative only: ~6m front, ~3m side/rear (not binding)',
      notesAr:
        'ملاحظة استرشادية: الأنشطة الصناعية تتطلب مراجعة اشتراطات دائرة التخطيط والمساحة وهيئة البيئة والدفاع المدني لكل قطعة على حدة.',
      notesEn:
        'Indicative notice: Actual industrial zoning, coverage, and setbacks require parcel-specific SDTPS, EPAA, and Civil Defence verification.',
    };
  }

  // Commercial / Investment zones (Indicative only)
  if (
    community.includes('المجاز') ||
    community.includes('القاسمية') ||
    community.includes('النهدة') ||
    community.includes('مويلح') ||
    community.includes('تجارية')
  ) {
    return {
      ...SHARED_PROVENANCE,
      categoryAr: 'طابع سكني/تجاري محتمل (استرشادي)',
      categoryEn: 'Probable Mixed Residential/Commercial Character (Indicative)',
      typicalAreaAr: 'قيمة تقديرية شائعة: ~5,000 إلى 12,000 قدم² (تُراجع من السند)',
      typicalAreaEn: 'Commonly observed range: ~5,000–12,000 sq ft (verify deed)',
      heightPermitAr: 'متغير حسب الشارع ومخطط القطعة (يُلزم مراجعة خريطة القطعة)',
      heightPermitEn: 'Varies by street frontage and parcel plan (verify via SDTPS)',
      setbacksAr: 'استرشادي فقط: تحددها خريطة الزوايا والأقطار الرسمية للقطعة',
      setbacksEn: 'Indicative only: governed by official parcel site plan',
      notesAr:
        'ملاحظة استرشادية: الارتفاعات المسموحة واشتراطات المواقف تختلف بين قطعة وأخرى ولا تُعد بيانات رسمية دون خارطة القطعة.',
      notesEn:
        'Indicative notice: Actual permitted floors and parking ratios vary per parcel and require official SDTPS site plan verification.',
    };
  }

  // Coastal / Eastern & Northern municipalities (Indicative only)
  if (
    municipality.includes('الحمرية') ||
    municipality.includes('دبا') ||
    municipality.includes('خورفكان') ||
    municipality.includes('كلباء') ||
    community.includes('الحمرية') ||
    community.includes('دبا') ||
    community.includes('خورفكان') ||
    community.includes('كلباء')
  ) {
    return {
      ...SHARED_PROVENANCE,
      categoryAr: 'طابع سكني/ساحلي متنوع محتمل (استرشادي)',
      categoryEn: 'Probable Residential / Coastal Mixed Character (Indicative)',
      typicalAreaAr: 'قيمة تقديرية شائعة: ~8,000 إلى 15,000 قدم² (تُراجع من السند)',
      typicalAreaEn: 'Commonly observed range: ~8,000–15,000 sq ft (verify deed)',
      heightPermitAr: 'مؤشر أولي شائع: أرضي + أول (يُراجع حسب اشتراطات القطعة)',
      heightPermitEn: 'Indicative baseline: G + 1 (verify parcel-specific permit)',
      setbacksAr: 'استرشادي فقط: تختلف حسب التصنيف التخطيطي الفعلي للقطعة',
      setbacksEn: 'Indicative only: depends on actual parcel planning zone',
      notesAr:
        'ملاحظة استرشادية: هذه القيم إرشادية عامة فقط وليست اشتراطات معتمدة من دائرة التخطيط والمساحة أو البلدية.',
      notesEn:
        'Indicative notice: These values are general guidance only and do not represent certified SDTPS or municipal regulations.',
    };
  }

  // Standard Suburban / Rural Areas (Indicative only)
  return {
    ...SHARED_PROVENANCE,
    categoryAr: 'طابع سكني محتمل (استرشادي أولي)',
    categoryEn: 'Probable Residential Character (Preliminary Indicative)',
    typicalAreaAr: 'تُؤخذ المساحة الفعلية حصراً من سند الملكية وخارطة الأرض',
    typicalAreaEn: 'Actual plot area must be taken exclusively from official deed/plan',
    heightPermitAr: 'مؤشر أولي شائع للفلل (تؤكد الارتفاعات من رخصة البناء الرسمية)',
    heightPermitEn: 'Common residential baseline (confirm exact height via official permit)',
    setbacksAr: 'استرشادي فقط: تحددها خارطة الأرض الرسمية الصادرة عن SDTPS',
    setbacksEn: 'Indicative only: defined exclusively on the official SDTPS plot plan',
    notesAr:
      'تنبيه تنظيمي: لا تتضمن قاعدة البيانات مستنداً رسمياً لاشتراطات هذه القطعة؛ جميع القيم المعروضة هنا استرشادية أولية فقط.',
    notesEn:
      'Regulatory notice: No official parcel zoning document is attached in the dataset; values shown are indicative guidance only.',
  };
}
