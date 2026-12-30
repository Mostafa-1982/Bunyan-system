import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import '@fontsource/cairo/400.css';
import '@fontsource/cairo/600.css';
import '@fontsource/cairo/700.css';
import '@fontsource/tajawal/400.css';
import '@fontsource/tajawal/700.css';

export const sharjahResources = {
  ar: {
    translation: {
      moduleTitle: 'منظومة إحداثيات الشارقة والتوأم الرقمي',
      moduleSubtitle: '9 بلديات · 112 ضاحية ومنطقة · إسقاط WGS84 / UTM Zone 40N',
      tabs: {
        search: 'الاستعلام والبحث المساحي',
        map: 'خريطة الأقمار التفاعلية',
        editor: 'محرر الإحداثيات والتدقيق',
        digitalTwin: 'التوأم الرقمي BIM',
        statement: 'البيان المساحي المطبوع',
      },
      municipality: 'البلدية',
      community: 'الضاحية / المنطقة',
      plotNumber: 'رقم القطعة',
      resolveBtn: 'بحث واستعلام مساحي',
      saveBtn: 'حفظ ومزامنة السجل',
      exportPdfBtn: 'تصدير بيان مساحي PDF',
      cadastralBadge: 'مرجع قطعة أرض',
      centroidBadge: 'مركز ضاحية استرشادي',
      failureBadge: 'تعذر التحديد',
    },
  },
  en: {
    translation: {
      moduleTitle: 'Sharjah Coordinates & Digital Twin',
      moduleSubtitle: '9 Municipalities · 112 Communities · WGS84 / UTM Zone 40N',
      tabs: {
        search: 'Cadastral Search',
        map: 'Satellite Map',
        editor: 'Coordinate Editor & Audit',
        digitalTwin: 'Digital Twin BIM',
        statement: 'Cadastral Statement',
      },
      municipality: 'Municipality',
      community: 'Community / District',
      plotNumber: 'Plot Number',
      resolveBtn: 'Resolve Plot Coordinates',
      saveBtn: 'Save & Sync Plot',
      exportPdfBtn: 'Export Cadastral Statement PDF',
      cadastralBadge: 'Plot Reference',
      centroidBadge: 'Indicative Community Centroid',
      failureBadge: 'Resolution Failed',
    },
  },
};

if (!i18n.isInitialized) {
  i18n.use(initReactI18next).init({
    resources: sharjahResources,
    lng: 'ar',
    fallbackLng: 'ar',
    interpolation: { escapeValue: false },
  });
}

export default i18n;
