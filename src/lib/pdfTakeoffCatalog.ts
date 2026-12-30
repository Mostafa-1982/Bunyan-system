import {
  RateLibraryItem,
  TakeoffCategory,
  TakeoffMeasurement,
  TakeoffToolType,
} from '../types/takeoff';
import { Role } from '../types';

export type BlueprintDiscipline =
  | 'combined'
  | 'architectural'
  | 'structural'
  | 'plumbing_water'
  | 'electrical_telecom'
  | 'civil_defense_hvac_gas';

export type ExtractionConfidence = 'verified' | 'estimated';

export type DraftFilterMode =
  | 'all'
  | 'needs_review'
  | 'estimated'
  | 'by_owner'
  | 'priced';

export interface DisciplineMeta {
  id: BlueprintDiscipline;
  labelAr: string;
  labelEn: string;
  allowedCategories: string[];
  allowedExtraCodes: string[];
}

export const BLUEPRINT_DISCIPLINES: Record<BlueprintDiscipline, DisciplineMeta> = {
  combined: {
    id: 'combined',
    labelAr: 'ملف شامل (كل التخصصات)',
    labelEn: 'Combined Multi-Discipline Set',
    allowedCategories: [
      '01', '02', '03', '04', '05', '06', '07', '08',
      '09', '10', '11', '12', '13', '14', '15', '16',
    ],
    allowedExtraCodes: [],
  },
  architectural: {
    id: 'architectural',
    labelAr: 'معماري وموقع عام',
    labelEn: 'Architectural & Site Plan',
    allowedCategories: ['06', '07', '08', '09', '10', '16'],
    allowedExtraCodes: [],
  },
  structural: {
    id: 'structural',
    labelAr: 'إنشائي وخرسانات',
    labelEn: 'Structural & Concrete',
    allowedCategories: ['02', '04', '05'],
    allowedExtraCodes: ['6.4'],
  },
  plumbing_water: {
    id: 'plumbing_water',
    labelAr: 'صحي ومياه',
    labelEn: 'Plumbing & Drainage',
    allowedCategories: ['13'],
    allowedExtraCodes: [],
  },
  electrical_telecom: {
    id: 'electrical_telecom',
    labelAr: 'كهرباء واتصالات',
    labelEn: 'Electrical & Telecom',
    allowedCategories: ['11', '12'],
    allowedExtraCodes: [],
  },
  civil_defense_hvac_gas: {
    id: 'civil_defense_hvac_gas',
    labelAr: 'دفاع مدني وتكييف وغاز',
    labelEn: 'Civil Defense, HVAC & Gas',
    allowedCategories: ['14', '15'],
    allowedExtraCodes: ['16.3'],
  },
};

export interface Boq16CategoryMeta {
  number: string; // '01' .. '16'
  titleAr: string;
  titleEn: string;
  takeoffCategory: TakeoffCategory;
  primaryDiscipline: BlueprintDiscipline;
}

export const BOQ_16_CATEGORIES: Boq16CategoryMeta[] = [
  { number: '01', titleAr: 'الأعمال التمهيدية', titleEn: 'Preliminaries', takeoffCategory: 'excavation', primaryDiscipline: 'combined' },
  { number: '02', titleAr: 'أعمال الحفر والردم', titleEn: 'Excavation & Backfilling', takeoffCategory: 'excavation', primaryDiscipline: 'structural' },
  { number: '03', titleAr: 'أعمال التدعيم ونزح المياه', titleEn: 'Shoring & Dewatering', takeoffCategory: 'excavation', primaryDiscipline: 'structural' },
  { number: '04', titleAr: 'الخرسانة أسفل الدور الأرضي (RCC Substructure)', titleEn: 'RCC Substructure', takeoffCategory: 'concrete', primaryDiscipline: 'structural' },
  { number: '05', titleAr: 'الخرسانة المسلحة فوق الأرضي (RCC Superstructure)', titleEn: 'RCC Superstructure', takeoffCategory: 'concrete', primaryDiscipline: 'structural' },
  { number: '06', titleAr: 'أعمال الطابوق', titleEn: 'Blockwork & Masonry', takeoffCategory: 'masonry', primaryDiscipline: 'architectural' },
  { number: '07', titleAr: 'أعمال التشطيبات', titleEn: 'Finishes, Plaster, Paint & Tiling', takeoffCategory: 'flooring', primaryDiscipline: 'architectural' },
  { number: '08', titleAr: 'أعمال العزل', titleEn: 'Waterproofing & Roof Combo', takeoffCategory: 'waterproofing', primaryDiscipline: 'architectural' },
  { number: '09', titleAr: 'أعمال الألمنيوم', titleEn: 'Aluminum & Glazing', takeoffCategory: 'doors_windows', primaryDiscipline: 'architectural' },
  { number: '10', titleAr: 'الأبواب والخزائن', titleEn: 'Doors & Joinery', takeoffCategory: 'doors_windows', primaryDiscipline: 'architectural' },
  { number: '11', titleAr: 'أعمال الكهرباء', titleEn: 'Electrical Works', takeoffCategory: 'electrical', primaryDiscipline: 'electrical_telecom' },
  { number: '12', titleAr: 'أعمال الاتصالات', titleEn: 'Telecom & ELV', takeoffCategory: 'electrical', primaryDiscipline: 'electrical_telecom' },
  { number: '13', titleAr: 'أعمال الصرف والتمديدات الصحية', titleEn: 'Plumbing & Water Supply', takeoffCategory: 'plumbing_hvac', primaryDiscipline: 'plumbing_water' },
  { number: '14', titleAr: 'أعمال الغاز', titleEn: 'Central Gas Works', takeoffCategory: 'plumbing_hvac', primaryDiscipline: 'civil_defense_hvac_gas' },
  { number: '15', titleAr: 'أعمال التكييف', titleEn: 'HVAC Works', takeoffCategory: 'plumbing_hvac', primaryDiscipline: 'civil_defense_hvac_gas' },
  { number: '16', titleAr: 'الأعمال الخارجية والسور', titleEn: 'External Works & Boundary Wall', takeoffCategory: 'masonry', primaryDiscipline: 'architectural' },
];

export interface Boq16CatalogItem {
  code: string;
  categoryNumber: string; // '01' .. '16'
  titleAr: string;
  titleEn: string;
  unit: 'LS' | 'Item' | 'm3' | 'm2' | 'LM' | 'No' | 'RM';
  defaultQty: number;
  defaultRate: number; // AED (0 when By Owner default)
  psAllowance?: number; // AED optional PS/PC reference price
  defaultByOwner?: boolean;
  discipline: BlueprintDiscipline;
  takeoffCategory: TakeoffCategory;
  needsConcreteHelper?: boolean;
}

export const BOQ_16_CATALOG: Boq16CatalogItem[] = [
  // 01 Preliminaries
  { code: '1.1', categoryNumber: '01', titleAr: 'تجهيز الموقع والتعبئة والمكتب المؤقت واللافتة', titleEn: 'Site Mobilization & Preliminaries', unit: 'LS', defaultQty: 1, defaultRate: 30000, discipline: 'combined', takeoffCategory: 'excavation' },
  { code: '1.2', categoryNumber: '01', titleAr: 'أعمال تمهيدية أخرى', titleEn: 'Other Preliminaries', unit: 'Item', defaultQty: 0, defaultRate: 0, discipline: 'combined', takeoffCategory: 'excavation' },

  // 02 Excavation & Earthworks (Structural)
  { code: '2.1', categoryNumber: '02', titleAr: 'أعمال الحفريات للأساسات وترحيل الفائض', titleEn: 'Foundation Excavation & Disposal', unit: 'm3', defaultQty: 0, defaultRate: 11, discipline: 'structural', takeoffCategory: 'excavation' },
  { code: '2.2', categoryNumber: '02', titleAr: 'الردم الإحلالي المستورد المعتمد', titleEn: 'Imported Approved Backfilling', unit: 'm3', defaultQty: 0, defaultRate: 0, discipline: 'structural', takeoffCategory: 'excavation' },
  { code: '2.3', categoryNumber: '02', titleAr: 'الردم من ناتج الحفر على طبقات مع الدك', titleEn: 'Backfilling from Excavated Soil', unit: 'm3', defaultQty: 0, defaultRate: 10, discipline: 'structural', takeoffCategory: 'excavation' },
  { code: '2.4', categoryNumber: '02', titleAr: 'طبقة الأساس الحصوي (الرود بيز)', titleEn: 'Road Base Layer', unit: 'm3', defaultQty: 0, defaultRate: 75, discipline: 'structural', takeoffCategory: 'excavation' },

  // 03 Shoring & Dewatering
  { code: '3.1', categoryNumber: '03', titleAr: 'أعمال التدعيم لجوانب الحفر', titleEn: 'Shoring Works', unit: 'RM', defaultQty: 0, defaultRate: 0, defaultByOwner: true, discipline: 'structural', takeoffCategory: 'excavation' },
  { code: '3.2', categoryNumber: '03', titleAr: 'أعمال نزح المياه الجوفية', titleEn: 'Dewatering Works', unit: 'LS', defaultQty: 0, defaultRate: 0, defaultByOwner: true, discipline: 'structural', takeoffCategory: 'excavation' },
  { code: '3.3', categoryNumber: '03', titleAr: 'أعمال تدعيم ونزح إضافية', titleEn: 'Other Shoring / Dewatering', unit: 'Item', defaultQty: 1, defaultRate: 1500, discipline: 'structural', takeoffCategory: 'excavation' },

  // 04 RCC Substructure (Structural)
  { code: '4.1', categoryNumber: '04', titleAr: 'فرشة نايلون 1000 جيج أسفل الأساسات', titleEn: 'Polythene Sheet 1000 Gauge', unit: 'Item', defaultQty: 1, defaultRate: 1500, discipline: 'structural', takeoffCategory: 'concrete' },
  { code: '4.2', categoryNumber: '04', titleAr: 'خرسانة عادية تحت القواعد والشدات (PCC)', titleEn: 'Plain Concrete Under Footings & Shuttering', unit: 'm3', defaultQty: 0, defaultRate: 900, discipline: 'structural', takeoffCategory: 'concrete', needsConcreteHelper: true },
  { code: '4.3', categoryNumber: '04', titleAr: 'خرسانة مسلحة للقواعد (RCC Footings)', titleEn: 'RCC Footings', unit: 'm3', defaultQty: 0, defaultRate: 1200, discipline: 'structural', takeoffCategory: 'concrete', needsConcreteHelper: true },
  { code: '4.4', categoryNumber: '04', titleAr: 'بناء بلوك مصمت 20 سم تحت الميد', titleEn: '200mm Solid Blockwork Below DPC', unit: 'm2', defaultQty: 0, defaultRate: 120, discipline: 'structural', takeoffCategory: 'masonry' },
  { code: '4.5', categoryNumber: '04', titleAr: 'خرسانة مسلحة لرقاب الأعمدة', titleEn: 'RCC Column Necks', unit: 'm3', defaultQty: 0, defaultRate: 1200, discipline: 'structural', takeoffCategory: 'concrete', needsConcreteHelper: true },
  { code: '4.6', categoryNumber: '04', titleAr: 'خرسانة مسلحة للجسور الأرضية (الميد)', titleEn: 'RCC Ground Tie-Beams', unit: 'm3', defaultQty: 0, defaultRate: 1200, discipline: 'structural', takeoffCategory: 'concrete', needsConcreteHelper: true },
  { code: '4.7', categoryNumber: '04', titleAr: 'عزل الأساسات والرقاب والبلوك المصمت', titleEn: 'Substructure Waterproofing (Bitumen)', unit: 'Item', defaultQty: 1, defaultRate: 3500, discipline: 'structural', takeoffCategory: 'waterproofing' },
  { code: '4.8', categoryNumber: '04', titleAr: 'مكافحة النمل الأبيض (الرمة)', titleEn: 'Anti-Termite Treatment', unit: 'Item', defaultQty: 1, defaultRate: 4500, discipline: 'structural', takeoffCategory: 'waterproofing' },
  { code: '4.9', categoryNumber: '04', titleAr: 'صبية الأرضية 100مم مع شبكة حديد BRC', titleEn: '100mm Floor Slab on Grade with BRC Mesh', unit: 'm3', defaultQty: 0, defaultRate: 900, discipline: 'structural', takeoffCategory: 'concrete', needsConcreteHelper: true },

  // 05 RCC Superstructure (Structural)
  { code: '5.1', categoryNumber: '05', titleAr: 'خرسانة مسلحة للأعمدة فوق الأرضي', titleEn: 'RCC Superstructure Columns', unit: 'm3', defaultQty: 0, defaultRate: 1300, discipline: 'structural', takeoffCategory: 'concrete', needsConcreteHelper: true },
  { code: '5.2', categoryNumber: '05', titleAr: 'خرسانة مسلحة للجسور والكمرات', titleEn: 'RCC Superstructure Beams', unit: 'm3', defaultQty: 0, defaultRate: 1200, discipline: 'structural', takeoffCategory: 'concrete', needsConcreteHelper: true },
  { code: '5.3', categoryNumber: '05', titleAr: 'خرسانة مسلحة للأسقف والدرج', titleEn: 'RCC Slabs & Staircase', unit: 'm3', defaultQty: 0, defaultRate: 1100, discipline: 'structural', takeoffCategory: 'concrete', needsConcreteHelper: true },
  { code: '5.4', categoryNumber: '05', titleAr: 'خرسانة مسلحة للدروة (البارابيت)', titleEn: 'RCC Parapet Walls', unit: 'm3', defaultQty: 0, defaultRate: 1200, discipline: 'structural', takeoffCategory: 'concrete', needsConcreteHelper: true },

  // 06 Blockwork (Architectural except 6.4 Structural)
  { code: '6.1', categoryNumber: '06', titleAr: 'بلوك معزول حرارياً 20 سم للجدران الخارجية', titleEn: '200mm Thermal Insulated Blockwork', unit: 'm2', defaultQty: 0, defaultRate: 115, discipline: 'architectural', takeoffCategory: 'masonry' },
  { code: '6.2', categoryNumber: '06', titleAr: 'بلوك مفرغ 20 سم للجدران', titleEn: '200mm Hollow Concrete Blockwork', unit: 'm2', defaultQty: 0, defaultRate: 105, discipline: 'architectural', takeoffCategory: 'masonry' },
  { code: '6.3', categoryNumber: '06', titleAr: 'بلوك مفرغ 10 سم للقواطع الداخلية', titleEn: '100mm Hollow Concrete Blockwork', unit: 'm2', defaultQty: 0, defaultRate: 95, discipline: 'architectural', takeoffCategory: 'masonry' },
  { code: '6.4', categoryNumber: '06', titleAr: 'الأعتاب الخرسانية للفتحات والأبواب', titleEn: 'Precast Concrete Lintels', unit: 'Item', defaultQty: 1, defaultRate: 11300, discipline: 'structural', takeoffCategory: 'concrete' },

  // 07 Finishes (Architectural)
  { code: '7.1.1', categoryNumber: '07', titleAr: 'بلاستر (لياسة) داخلي', titleEn: 'Internal Cement Plastering', unit: 'm2', defaultQty: 0, defaultRate: 30, discipline: 'architectural', takeoffCategory: 'plastering' },
  { code: '7.1.2', categoryNumber: '07', titleAr: 'بلاستر (لياسة) خارجي', titleEn: 'External Cement Plastering', unit: 'm2', defaultQty: 0, defaultRate: 35, discipline: 'architectural', takeoffCategory: 'plastering' },
  { code: '7.1.3', categoryNumber: '07', titleAr: 'أصباغ ودهانات داخلية', titleEn: 'Internal Painting', unit: 'm2', defaultQty: 0, defaultRate: 32, discipline: 'architectural', takeoffCategory: 'painting' },
  { code: '7.1.4', categoryNumber: '07', titleAr: 'أصباغ ودهانات خارجية', titleEn: 'External Painting', unit: 'm2', defaultQty: 0, defaultRate: 37, discipline: 'architectural', takeoffCategory: 'painting' },
  { code: '7.2.1', categoryNumber: '07', titleAr: 'رخام درج خارجي', titleEn: 'External Staircase Marble', unit: 'm2', defaultQty: 0, psAllowance: 150, defaultRate: 160, discipline: 'architectural', takeoffCategory: 'flooring' },
  { code: '7.2.2', categoryNumber: '07', titleAr: 'رخام درجات السلم الداخلي', titleEn: 'Internal Staircase Marble Treads/Risers', unit: 'LM', defaultQty: 0, psAllowance: 150, defaultRate: 160, discipline: 'architectural', takeoffCategory: 'flooring' },
  { code: '7.2.3', categoryNumber: '07', titleAr: 'وزرات رخام الدرج', titleEn: 'Staircase Marble Skirting', unit: 'LM', defaultQty: 0, psAllowance: 30, defaultRate: 25, discipline: 'architectural', takeoffCategory: 'flooring' },
  { code: '7.2.4', categoryNumber: '07', titleAr: 'سيراميك / بورسلين الأرضيات الرئيسية', titleEn: 'Main Porcelain / Ceramic Flooring', unit: 'm2', defaultQty: 0, psAllowance: 45, defaultRate: 70, discipline: 'architectural', takeoffCategory: 'flooring' },
  { code: '7.2.5', categoryNumber: '07', titleAr: 'سيراميك أرضيات المطبخ والحمامات', titleEn: 'Kitchen & Bathrooms Floor Ceramic', unit: 'm2', defaultQty: 0, psAllowance: 30, defaultRate: 70, discipline: 'architectural', takeoffCategory: 'flooring' },
  { code: '7.2.6', categoryNumber: '07', titleAr: 'سيراميك حوائط المطبخ والحمامات', titleEn: 'Kitchen & Bathrooms Wall Ceramic', unit: 'm2', defaultQty: 0, psAllowance: 30, defaultRate: 70, discipline: 'architectural', takeoffCategory: 'flooring' },
  { code: '7.2.7', categoryNumber: '07', titleAr: 'براطيش رخام للأبواب والنوافذ', titleEn: 'Marble Thresholds & Sills', unit: 'm2', defaultQty: 0, psAllowance: 70, defaultRate: 100, discipline: 'architectural', takeoffCategory: 'flooring' },
  { code: '7.2.8', categoryNumber: '07', titleAr: 'وزرات سيراميك / بورسلين', titleEn: 'Ceramic / Porcelain Skirting', unit: 'LM', defaultQty: 0, psAllowance: 15, defaultRate: 25, discipline: 'architectural', takeoffCategory: 'flooring' },
  { code: '7.3.1', categoryNumber: '07', titleAr: 'أعمال الجبس والديكور', titleEn: 'Gypsum & Decorative Ceiling Works', unit: 'Item', defaultQty: 0, defaultRate: 0, defaultByOwner: true, discipline: 'architectural', takeoffCategory: 'ceilings' },
  { code: '7.3.2', categoryNumber: '07', titleAr: 'أسقف مستعارة 60×60 للحمامات', titleEn: '60x60 False Ceiling for Bathrooms', unit: 'm2', defaultQty: 0, psAllowance: 45, defaultRate: 50, discipline: 'architectural', takeoffCategory: 'ceilings' },

  // 08 Waterproofing (Architectural)
  { code: '8.1', categoryNumber: '08', titleAr: 'عزل الحمامات والمناطق الرطبة', titleEn: 'Bathrooms & Wet Areas Waterproofing', unit: 'Item', defaultQty: 1, defaultRate: 5000, discipline: 'architectural', takeoffCategory: 'waterproofing' },
  { code: '8.2', categoryNumber: '08', titleAr: 'عزل السطح نظام كومبو المعتمد', titleEn: 'Combo Roof Waterproofing & Insulation', unit: 'm2', defaultQty: 0, defaultRate: 100, discipline: 'architectural', takeoffCategory: 'waterproofing' },

  // 09 Aluminum (Architectural)
  { code: '9.1', categoryNumber: '09', titleAr: 'درابزين خارجي ألمنيوم وزجاج', titleEn: 'External Aluminum & Glass Balustrade', unit: 'm2', defaultQty: 0, psAllowance: 800, defaultRate: 550, discipline: 'architectural', takeoffCategory: 'doors_windows' },
  { code: '9.2', categoryNumber: '09', titleAr: 'أبواب ونوافذ ألمنيوم الغرير 12 سم', titleEn: 'Al Ghurair 12cm Aluminum Windows & Doors', unit: 'm2', defaultQty: 0, psAllowance: 800, defaultRate: 680, discipline: 'architectural', takeoffCategory: 'doors_windows' },

  // 10 Doors & Cabinets (Architectural)
  { code: '10.1', categoryNumber: '10', titleAr: 'الباب الرئيسي للمدخل', titleEn: 'Main Entrance Door', unit: 'No', defaultQty: 0, psAllowance: 8000, defaultRate: 8000, discipline: 'architectural', takeoffCategory: 'doors_windows' },
  { code: '10.2', categoryNumber: '10', titleAr: 'أبواب المجلس والصالات', titleEn: 'Majlis Doors', unit: 'No', defaultQty: 0, psAllowance: 5000, defaultRate: 5000, discipline: 'architectural', takeoffCategory: 'doors_windows' },
  { code: '10.3', categoryNumber: '10', titleAr: 'أبواب الحمامات', titleEn: 'Bathroom Doors', unit: 'No', defaultQty: 0, psAllowance: 1200, defaultRate: 1200, discipline: 'architectural', takeoffCategory: 'doors_windows' },
  { code: '10.4', categoryNumber: '10', titleAr: 'أبواب الغرف الخشبية', titleEn: 'Bedroom Wooden Doors', unit: 'No', defaultQty: 0, psAllowance: 1600, defaultRate: 1600, discipline: 'architectural', takeoffCategory: 'doors_windows' },
  { code: '10.5', categoryNumber: '10', titleAr: 'خزائن الملابس والمطابخ وغرف الغسيل', titleEn: 'Wardrobes, Kitchens & Laundry Joinery', unit: 'Item', defaultQty: 0, defaultRate: 0, defaultByOwner: true, discipline: 'architectural', takeoffCategory: 'doors_windows' },

  // 11 Electrical (Electrical & Telecom)
  { code: '11.1', categoryNumber: '11', titleAr: 'التمديدات الكهربائية والاعتماد وتوصيل الاتحاد', titleEn: 'Electrical Wiring, Approval & Authority Connection', unit: 'Item', defaultQty: 1, defaultRate: 120000, discipline: 'electrical_telecom', takeoffCategory: 'electrical' },
  { code: '11.2', categoryNumber: '11', titleAr: 'تركيب المعلقات والإنارة (التوريد على المالك)', titleEn: 'Chandeliers & Light Fixtures Installation (Supply By Owner)', unit: 'Item', defaultQty: 1, defaultRate: 35000, discipline: 'electrical_telecom', takeoffCategory: 'electrical' },

  // 12 Telecom (Electrical & Telecom)
  { code: '12.1', categoryNumber: '12', titleAr: 'أعمال الاتصالات والإنترنت والإنتركوم', titleEn: 'Telecom, Data & Intercom Systems', unit: 'Item', defaultQty: 0, defaultRate: 0, defaultByOwner: true, discipline: 'electrical_telecom', takeoffCategory: 'electrical' },

  // 13 Plumbing & Drainage (Plumbing & Water)
  { code: '13.1', categoryNumber: '13', titleAr: 'تمديدات الصرف الصحي وتغذية المياه', titleEn: 'Drainage & Water Supply Piping', unit: 'Item', defaultQty: 1, defaultRate: 112000, discipline: 'plumbing_water', takeoffCategory: 'plumbing_hvac' },
  { code: '13.2', categoryNumber: '13', titleAr: 'خزانات صرف صحي (2 سبتك + 2 بيارة)', titleEn: 'Septic Tanks (2 Septic + 2 Soakaway)', unit: 'Item', defaultQty: 1, defaultRate: 24000, discipline: 'plumbing_water', takeoffCategory: 'plumbing_hvac' },
  { code: '13.3', categoryNumber: '13', titleAr: 'خزان أرضي 1500 جالون + 2 مضخة جراندفوس + 2 خزان 400 جالون', titleEn: '1500G Ground Tank + 2 Grundfos Pumps + 2x400G Tanks', unit: 'Item', defaultQty: 1, defaultRate: 36000, discipline: 'plumbing_water', takeoffCategory: 'plumbing_hvac' },
  { code: '13.4', categoryNumber: '13', titleAr: 'غرف التفتيش (مناهيل الصرف)', titleEn: 'Inspection Manholes', unit: 'No', defaultQty: 0, defaultRate: 500, discipline: 'plumbing_water', takeoffCategory: 'plumbing_hvac' },
  { code: '13.5', categoryNumber: '13', titleAr: 'سخانات المياه', titleEn: 'Water Heaters', unit: 'Item', defaultQty: 0, defaultRate: 0, defaultByOwner: true, discipline: 'plumbing_water', takeoffCategory: 'plumbing_hvac' },
  { code: '13.6', categoryNumber: '13', titleAr: 'أطقم حمامات الجناح الرئيسي', titleEn: 'Master Bathroom Sanitaryware', unit: 'Item', defaultQty: 0, defaultRate: 0, defaultByOwner: true, discipline: 'plumbing_water', takeoffCategory: 'plumbing_hvac' },
  { code: '13.7', categoryNumber: '13', titleAr: 'أطقم حمامات غرف النوم والخادمة', titleEn: 'Bedrooms & Maid Sanitaryware', unit: 'Item', defaultQty: 0, defaultRate: 0, defaultByOwner: true, discipline: 'plumbing_water', takeoffCategory: 'plumbing_hvac' },
  { code: '13.8', categoryNumber: '13', titleAr: 'المغاسل والإكسسوارات الصحية', titleEn: 'Washbasins & Bathroom Accessories', unit: 'Item', defaultQty: 0, defaultRate: 0, defaultByOwner: true, discipline: 'plumbing_water', takeoffCategory: 'plumbing_hvac' },
  { code: '13.9', categoryNumber: '13', titleAr: 'مراوح شفط KDK للحمامات والمطابخ', titleEn: 'KDK Exhaust Fans', unit: 'Item', defaultQty: 0, defaultRate: 0, defaultByOwner: true, discipline: 'plumbing_water', takeoffCategory: 'plumbing_hvac' },

  // 14 Gas (Civil Defense, HVAC & Gas)
  { code: '14.1', categoryNumber: '14', titleAr: 'أعمال وتمديدات الغاز المركزي', titleEn: 'Gas Piping & System Works', unit: 'Item', defaultQty: 0, defaultRate: 0, defaultByOwner: true, discipline: 'civil_defense_hvac_gas', takeoffCategory: 'plumbing_hvac' },

  // 15 HVAC (Civil Defense, HVAC & Gas)
  { code: '15.1', categoryNumber: '15', titleAr: 'توريد وتركيب أجهزة التكييف', titleEn: 'AC Equipment & Installation', unit: 'Item', defaultQty: 0, defaultRate: 0, defaultByOwner: true, discipline: 'civil_defense_hvac_gas', takeoffCategory: 'plumbing_hvac' },
  { code: '15.2', categoryNumber: '15', titleAr: 'الأعمال المدنية للتكييف (قواعد وفتحات وتأسيس)', titleEn: 'HVAC Civil Works & Sleeves', unit: 'Item', defaultQty: 1, defaultRate: 15000, discipline: 'civil_defense_hvac_gas', takeoffCategory: 'plumbing_hvac' },

  // 16 External Works & Boundary Wall (Architectural except 16.3 Civil Defense)
  { code: '16.1', categoryNumber: '16', titleAr: 'بلاط انترلوك خارجي 6 سم', titleEn: '60mm External Interlock Paving', unit: 'm2', defaultQty: 0, psAllowance: 25, defaultRate: 0, defaultByOwner: true, discipline: 'architectural', takeoffCategory: 'flooring' },
  { code: '16.2', categoryNumber: '16', titleAr: 'أحجار الرصيف (كيربستون)', titleEn: 'Precast Concrete Kerbstone', unit: 'LM', defaultQty: 0, psAllowance: 18, defaultRate: 0, defaultByOwner: true, discipline: 'architectural', takeoffCategory: 'flooring' },
  { code: '16.3', categoryNumber: '16', titleAr: 'نظام حصنتك للدفاع المدني (HASANTAK)', titleEn: 'HASANTAK Fire & Civil Defense System', unit: 'Item', defaultQty: 0, defaultRate: 0, defaultByOwner: true, discipline: 'civil_defense_hvac_gas', takeoffCategory: 'electrical' },
  { code: '16.4', categoryNumber: '16', titleAr: 'سلم حلزوني خارجي للفيلا', titleEn: 'Spiral Staircase for Villa', unit: 'No', defaultQty: 0, defaultRate: 7000, discipline: 'architectural', takeoffCategory: 'steel' },
  { code: '16.5', categoryNumber: '16', titleAr: 'سلم عمودي للملاحق', titleEn: 'Vertical Steel Ladder for Annex', unit: 'No', defaultQty: 0, defaultRate: 3000, discipline: 'architectural', takeoffCategory: 'steel' },
  { code: '16.6', categoryNumber: '16', titleAr: 'السور الخارجي 4 جهات شاملاً القواعد والطابوق والتشطيب', titleEn: 'Boundary Wall (4 Sides Complete)', unit: 'LM', defaultQty: 0, defaultRate: 576, discipline: 'architectural', takeoffCategory: 'masonry' },
  { code: '16.7', categoryNumber: '16', titleAr: 'بوابة المشاة الخارجية', titleEn: 'Pedestrian Steel/Aluminum Gate', unit: 'Item', defaultQty: 1, psAllowance: 2000, defaultRate: 3000, discipline: 'architectural', takeoffCategory: 'doors_windows' },
  { code: '16.8', categoryNumber: '16', titleAr: 'البوابة الرئيسية للسيارات', titleEn: 'Main Automated Car Gate', unit: 'Item', defaultQty: 1, psAllowance: 9000, defaultRate: 10000, discipline: 'architectural', takeoffCategory: 'doors_windows' },
];

export const BOQ_16_ITEM_BY_CODE = new Map<string, Boq16CatalogItem>(
  BOQ_16_CATALOG.map((item) => [item.code, item])
);

export interface ExtractionOccurrence {
  id: string;
  fileName: string;
  pageOrTable: string;
  discipline: BlueprintDiscipline;
  quantity: number;
  confidence: ExtractionConfidence;
  notes?: string;
  extractedAt: string;
}

export interface PdfDraftRow extends Boq16CatalogItem {
  quantity: number;
  unitRate: number;
  isByOwner: boolean;
  confidence: ExtractionConfidence | 'manual' | 'none';
  sourceFile?: string;
  sourceLocation?: string;
  extractionNotes?: string;
  needsReview: boolean;
  hasConflict: boolean;
  conflictReason?: string;
  occurrences: ExtractionOccurrence[];
  areaBasisM2?: number;
  thicknessOrHeightM?: number;
}

export interface IncomingPdfExtractionItem {
  code: string;
  quantity: number;
  confidence: ExtractionConfidence;
  pageOrTable: string;
  notes?: string;
  areaBasisM2?: number;
  thicknessOrHeightM?: number;
}

export interface UploadedPdfSourceSummary {
  id: string;
  fileName: string;
  discipline: BlueprintDiscipline;
  pageCountHint?: number;
  extractedCount: number;
  conflictCount: number;
  sheetSummaryAr?: string;
  uploadedAt: string;
}

export interface PdfBoqDraftState {
  projectId: string;
  customProjectName?: string;
  rows: PdfDraftRow[];
  uploadedFiles: UploadedPdfSourceSummary[];
  defaultSlabThicknessM: number;
  defaultWallHeightM: number;
  updatedAt: string;
}

export interface FourTakeoffKpis {
  totalExtractedCost: number;
  reviewAndSupplyCount: number;
  subtotalBeforeVat: number;
  vatAmount: number;
  grandTotalWithVat: number;
}

export function isItemAllowedForDiscipline(
  code: string,
  discipline: BlueprintDiscipline
): boolean {
  const item = BOQ_16_ITEM_BY_CODE.get(code);
  if (!item) return false;
  if (discipline === 'combined') return true;
  if (discipline === 'architectural' && (code === '6.4' || code === '16.3')) {
    return false;
  }
  const meta = BLUEPRINT_DISCIPLINES[discipline];
  return (
    meta.allowedCategories.includes(item.categoryNumber) ||
    meta.allowedExtraCodes.includes(item.code)
  );
}

export function createInitialPdfDraftState(
  projectId: string,
  rateLibrary: RateLibraryItem[] = []
): PdfBoqDraftState {
  const rateByCode = new Map<string, RateLibraryItem>(
    rateLibrary.map((r) => [r.code.trim(), r])
  );

  const rows: PdfDraftRow[] = BOQ_16_CATALOG.map((item) => {
    const customRate = rateByCode.get(item.code);
    const isByOwner = Boolean(item.defaultByOwner);
    const baseRate = isByOwner
      ? 0
      : customRate
        ? Math.max(0, Number(customRate.totalUnitRate) || 0)
        : item.defaultRate;

    return {
      ...item,
      quantity: item.defaultQty,
      unitRate: baseRate,
      isByOwner,
      confidence: 'none',
      needsReview: false,
      hasConflict: false,
      occurrences: [],
    };
  });

  return {
    projectId,
    rows,
    uploadedFiles: [],
    defaultSlabThicknessM: 0.25,
    defaultWallHeightM: 3.2,
    updatedAt: new Date().toISOString(),
  };
}

export function createZeroedPdfDraftState(
  projectId: string,
  rateLibrary: RateLibraryItem[] = [],
  customProjectName?: string
): PdfBoqDraftState {
  const initial = createInitialPdfDraftState(projectId, rateLibrary);
  return {
    ...initial,
    customProjectName: customProjectName?.trim() || undefined,
    rows: initial.rows.map((row) => ({
      ...row,
      quantity: 0,
      confidence: 'none',
      sourceFile: undefined,
      sourceLocation: undefined,
      extractionNotes: undefined,
      needsReview: false,
      hasConflict: false,
      conflictReason: undefined,
      occurrences: [],
      areaBasisM2: undefined,
      thicknessOrHeightM: undefined,
    })),
    uploadedFiles: [],
    updatedAt: new Date().toISOString(),
  };
}

export function map16CatUnitToTakeoffUnit(
  unit: Boq16CatalogItem['unit']
): TakeoffMeasurement['unit'] {
  switch (unit) {
    case 'm3':
      return 'm3';
    case 'm2':
      return 'm2';
    case 'LM':
    case 'RM':
      return 'm';
    case 'No':
    case 'LS':
    case 'Item':
    default:
      return 'units';
  }
}

export function map16CatUnitToToolType(
  unit: Boq16CatalogItem['unit']
): TakeoffToolType {
  switch (unit) {
    case 'm3':
      return 'volume';
    case 'm2':
      return 'area';
    case 'LM':
    case 'RM':
      return 'linear';
    default:
      return 'count';
  }
}

export function mergeExtractedPdfFindings(
  existingDraft: PdfBoqDraftState,
  incoming: {
    fileName: string;
    discipline: BlueprintDiscipline;
    items: IncomingPdfExtractionItem[];
    incrementalAppend: boolean;
    sheetSummaryAr?: string;
    rateLibrary?: RateLibraryItem[];
  }
): PdfBoqDraftState {
  const baseDraft = incoming.incrementalAppend
    ? existingDraft
    : createInitialPdfDraftState(existingDraft.projectId, incoming.rateLibrary || []);

  const timestamp = new Date().toISOString();
  const nextRows = baseDraft.rows.map((r) => ({
    ...r,
    occurrences: [...r.occurrences],
  }));
  const rowIndexByCode = new Map<string, number>(
    nextRows.map((r, idx) => [r.code, idx])
  );

  let extractedCount = 0;
  let conflictCount = 0;

  // Deduplicate exact same code within a single uploaded batch
  const seenInCurrentFile = new Map<string, IncomingPdfExtractionItem>();
  for (const rawItem of incoming.items) {
    const code = (rawItem.code || '').trim();
    const qty = Number(rawItem.quantity);
    if (!BOQ_16_ITEM_BY_CODE.has(code) || !Number.isFinite(qty) || qty < 0) {
      continue;
    }

    const prevSame = seenInCurrentFile.get(code);
    if (!prevSame || rawItem.confidence === 'verified' || qty > prevSame.quantity) {
      seenInCurrentFile.set(code, { ...rawItem, code, quantity: Number(qty.toFixed(3)) });
    }
  }

  for (const finding of seenInCurrentFile.values()) {
    const rowIdx = rowIndexByCode.get(finding.code);
    if (rowIdx === undefined) continue;

    const currentRow = nextRows[rowIdx];
    const allowedByTaggedDiscipline = isItemAllowedForDiscipline(
      finding.code,
      incoming.discipline
    );

    const occ: ExtractionOccurrence = {
      id: `occ-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      fileName: incoming.fileName,
      pageOrTable: finding.pageOrTable || 'صفحة غير محددة',
      discipline: incoming.discipline,
      quantity: finding.quantity,
      confidence: finding.confidence,
      notes: finding.notes,
      extractedAt: timestamp,
    };

    currentRow.occurrences.push(occ);
    extractedCount += 1;

    // Cross-sheet or cross-discipline conflict check:
    // If another uploaded source already populated a non-zero quantity for this code,
    // NEVER blindly sum or double-count — flag conflict for manual engineer decision.
    const priorRealOccurrences = currentRow.occurrences.slice(0, -1).filter((o) => o.quantity > 0);
    const isCrossSourceDuplicate =
      priorRealOccurrences.length > 0 && finding.quantity > 0;

    if (isCrossSourceDuplicate) {
      const priorSummary = priorRealOccurrences
        .map((o) => `${o.fileName} (${o.pageOrTable}): ${o.quantity} ${currentRow.unit}`)
        .join(' | ');
      currentRow.hasConflict = true;
      currentRow.needsReview = true;
      currentRow.conflictReason = `تعارض تكرار البند بين أكثر من لوحة — السابق [${priorSummary}] والجديد [${incoming.fileName} (${occ.pageOrTable}): ${finding.quantity} ${currentRow.unit}]. اختر المصدر المعتمد يدوياً دون جمع مزدوج.`;
      conflictCount += 1;
      continue;
    }

    // Also warn if an item outside tagged discipline was detected in combined/mixed sheet
    if (!allowedByTaggedDiscipline && finding.quantity > 0) {
      currentRow.needsReview = true;
      currentRow.extractionNotes = [
        finding.notes,
        `تم رصده ضمن ملف ${BLUEPRINT_DISCIPLINES[incoming.discipline].labelAr} (التخصص الأصلي للبند: ${BLUEPRINT_DISCIPLINES[currentRow.discipline].labelAr})`,
      ]
        .filter(Boolean)
        .join(' — ');
    } else if (finding.notes) {
      currentRow.extractionNotes = finding.notes;
    }

    if (finding.quantity > 0 || currentRow.confidence === 'none') {
      currentRow.quantity = finding.quantity;
      currentRow.confidence = finding.confidence;
      currentRow.sourceFile = incoming.fileName;
      currentRow.sourceLocation = occ.pageOrTable;
      currentRow.areaBasisM2 = finding.areaBasisM2;
      currentRow.thicknessOrHeightM = finding.thicknessOrHeightM;
      if (finding.confidence === 'estimated') {
        currentRow.needsReview = true;
      }
    }
  }

  const fileSummary: UploadedPdfSourceSummary = {
    id: `pdf-src-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    fileName: incoming.fileName,
    discipline: incoming.discipline,
    extractedCount,
    conflictCount,
    sheetSummaryAr: incoming.sheetSummaryAr?.trim() || undefined,
    uploadedAt: timestamp,
  };

  return {
    ...baseDraft,
    rows: nextRows,
    uploadedFiles: incoming.incrementalAppend
      ? [...baseDraft.uploadedFiles, fileSummary]
      : [fileSummary],
    updatedAt: timestamp,
  };
}

export function resolveRowConflictWithOccurrence(
  row: PdfDraftRow,
  occurrenceId: string
): PdfDraftRow {
  const chosen = row.occurrences.find((o) => o.id === occurrenceId);
  if (!chosen) return row;
  return {
    ...row,
    quantity: chosen.quantity,
    confidence: chosen.confidence,
    sourceFile: chosen.fileName,
    sourceLocation: chosen.pageOrTable,
    extractionNotes: chosen.notes || row.extractionNotes,
    hasConflict: false,
    conflictReason: undefined,
    needsReview: chosen.confidence === 'estimated',
  };
}

export function applyConcreteDimensionsToRow(
  row: PdfDraftRow,
  areaM2: number,
  thicknessOrHeightM: number
): PdfDraftRow {
  if (row.unit !== 'm3') return row;
  const safeArea = Math.max(0, Number(areaM2) || 0);
  const safeThickness = Math.max(0, Number(thicknessOrHeightM) || 0);
  const volume = Number((safeArea * safeThickness).toFixed(3));
  return {
    ...row,
    areaBasisM2: safeArea,
    thicknessOrHeightM: safeThickness,
    quantity: volume,
    confidence: row.confidence === 'none' ? 'estimated' : row.confidence,
    needsReview: true,
    extractionNotes: `محسوب من مساحة ${safeArea} م² × سماكة/ارتفاع ${safeThickness} م`,
  };
}

export function computeRowTotalAed(row: Pick<PdfDraftRow, 'quantity' | 'unitRate' | 'isByOwner'>): number {
  if (row.isByOwner) return 0;
  const qty = Math.max(0, Number(row.quantity) || 0);
  const rate = Math.max(0, Number(row.unitRate) || 0);
  return Number((qty * rate).toFixed(2));
}

export function computeFourTakeoffKpis(
  rows: PdfDraftRow[],
  vatPct = 5
): FourTakeoffKpis {
  let subtotalBeforeVat = 0;
  let reviewAndSupplyCount = 0;

  for (const row of rows) {
    subtotalBeforeVat += computeRowTotalAed(row);
    const hasQtyOrSource = row.quantity > 0 || row.occurrences.length > 0;
    if (
      row.hasConflict ||
      row.needsReview ||
      row.confidence === 'estimated' ||
      (hasQtyOrSource && row.psAllowance && row.psAllowance > 0)
    ) {
      reviewAndSupplyCount += 1;
    }
  }

  subtotalBeforeVat = Number(subtotalBeforeVat.toFixed(2));
  const vatAmount = Number(((subtotalBeforeVat * vatPct) / 100).toFixed(2));
  const grandTotalWithVat = Number((subtotalBeforeVat + vatAmount).toFixed(2));

  return {
    totalExtractedCost: subtotalBeforeVat,
    reviewAndSupplyCount,
    subtotalBeforeVat,
    vatAmount,
    grandTotalWithVat,
  };
}

export function filterDraftRows(
  rows: PdfDraftRow[],
  filter: DraftFilterMode,
  searchQuery = ''
): PdfDraftRow[] {
  const q = searchQuery.trim().toLowerCase();
  return rows.filter((row) => {
    if (q) {
      const hay = `${row.code} ${row.titleAr} ${row.titleEn} ${row.sourceFile || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    switch (filter) {
      case 'needs_review':
        return row.needsReview || row.hasConflict;
      case 'estimated':
        return row.confidence === 'estimated';
      case 'by_owner':
        return row.isByOwner;
      case 'priced':
        return !row.isByOwner && row.unitRate > 0 && row.quantity > 0;
      case 'all':
      default:
        return true;
    }
  });
}

export function canPromoteExtractedTakeoff(role?: Role | null): boolean {
  return role === 'admin' || role === 'engineer';
}

export interface PromoteDraftResult {
  measurements: TakeoffMeasurement[];
  syncedRates: RateLibraryItem[];
}

export function promoteDraftRowsToTakeoff(params: {
  draft: PdfBoqDraftState;
  projectId: string;
  sheetId: string;
  userRole?: Role | null;
  existingRates: RateLibraryItem[];
}): PromoteDraftResult {
  if (!canPromoteExtractedTakeoff(params.userRole)) {
    throw new Error('صلاحية الترحيل محصورة على المهندس أو مدير النظام فقط.');
  }

  const now = new Date().toISOString();
  const catColors: Record<TakeoffCategory, string> = {
    excavation: '#d97706',
    concrete: '#0284c7',
    steel: '#475569',
    masonry: '#ea580c',
    plastering: '#ca8a04',
    waterproofing: '#2563eb',
    flooring: '#0d9488',
    painting: '#16a34a',
    ceilings: '#8b5cf6',
    doors_windows: '#db2777',
    electrical: '#eab308',
    plumbing_hvac: '#06b6d4',
  };

  const eligibleRows = params.draft.rows.filter(
    (r) => r.quantity > 0 && (!r.isByOwner || r.occurrences.length > 0)
  );

  const measurements: TakeoffMeasurement[] = eligibleRows.map((row) => {
    const effectiveRate = row.isByOwner ? 0 : Math.max(0, Number(row.unitRate) || 0);
    const totalCost = Number((row.quantity * effectiveRate).toFixed(2));
    const sourceText = row.sourceFile
      ? `${row.sourceFile}${row.sourceLocation ? ` · ${row.sourceLocation}` : ''}`
      : 'مقايسة PDF 16 فئة';
    const psTag = row.psAllowance ? ` | PS/PC: ${row.psAllowance} AED` : '';
    const ownerTag = row.isByOwner ? ' | By Owner (توريد المالك)' : '';

    return {
      id: `m-pdf16-${params.projectId}-${row.code.replace(/\./g, '_')}-${Date.now()}`,
      sheetId: params.sheetId,
      projectId: params.projectId,
      name: `[${row.code}] ${row.titleAr} (${row.unit})${row.isByOwner ? ' - على المالك' : ''}`,
      category: row.takeoffCategory,
      toolType: map16CatUnitToToolType(row.unit),
      points: [{ x: 100, y: 100 }],
      color: catColors[row.takeoffCategory] || '#0284c7',
      opacity: 0.75,
      lineWidth: 2,
      quantity: Number(row.quantity.toFixed(3)),
      unit: map16CatUnitToTakeoffUnit(row.unit),
      heightOrDepth: row.thicknessOrHeightM,
      multiplier: 1,
      materialRate: effectiveRate,
      laborRate: 0,
      totalUnitRate: effectiveRate,
      totalCost,
      sourceEngine: 'pdf_viewer',
      isDemo: false,
      isUncalibrated: false,
      notes: `${sourceText}${psTag}${ownerTag}${row.extractionNotes ? ` — ${row.extractionNotes}` : ''}`,
      createdAt: now,
      updatedAt: now,
    };
  });

  // Sync updated rates back into RateLibrary cleanly by catalog code
  const ratesMap = new Map<string, RateLibraryItem>(
    params.existingRates.map((r) => [r.code.trim(), r])
  );

  for (const row of params.draft.rows) {
    if (row.isByOwner || row.unitRate <= 0) continue;
    const existing = ratesMap.get(row.code);
    if (existing) {
      ratesMap.set(row.code, {
        ...existing,
        totalUnitRate: row.unitRate,
        materialRate: row.unitRate,
        laborRate: 0,
        equipmentRate: 0,
      });
    } else {
      ratesMap.set(row.code, {
        id: `RL-CAT16-${row.code.replace(/\./g, '_')}`,
        category: row.takeoffCategory,
        code: row.code,
        descriptionAr: row.titleAr,
        descriptionEn: row.titleEn,
        unit: row.unit,
        materialRate: row.unitRate,
        laborRate: 0,
        equipmentRate: 0,
        totalUnitRate: row.unitRate,
        notes: row.psAllowance ? `PS/PC Ref: ${row.psAllowance} AED` : undefined,
      });
    }
  }

  return {
    measurements,
    syncedRates: Array.from(ratesMap.values()),
  };
}
