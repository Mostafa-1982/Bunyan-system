export interface MunicipalityData {
  nameAr: string;
  nameEn: string;
  key: string;
  communities: { ar: string; en: string }[];
}

// Hardcoded exact lists of the 9 municipalities and their communities
export const MUNICIPALITIES_DATA: Record<string, string[]> = {
  "الشارقة (Sharjah City)": [
    "ضاحية الحيرة", "ضاحية الرويضات", "ضاحية مهذب", "حي الغرب",
    "ضاحية الخالدية", "تجارية مويلح", "الصناعيات (1-18)", "جزيرة ابو موسى",
    "ضاحية مويلح", "ضاحية واسط", "ضاحية مغيدر", "الرقعة الحمراء",
    "حي الشرق", "ضاحية حلوان", "جزيرة صير بو نعير", "حي المجاز",
    "حي القاسمية", "الند (القاسمية)", "ضاحية السيوح", "ضاحية البديع",
    "حي النهدة", "ضاحية الزبير", "الصجعة الصناعية", "ميناء خالد",
    "ضاحية الرقة", "المدينة الجامعية", "ضاحية الرحمانية"
  ],
  "الذيد (Al Dhaid)": [
    "وشاح", "الذيد", "البردي", "مرقبات", "سيح المهب", "تل الزعفران",
    "زبيدة", "سهيلة", "اليفر", "ضاحية البستان"
  ],
  "المدام (Al Madam)": [
    "الفاو", "رفادة", "فلي", "الدفين", "الثقيبة", "البحائص الشمالية",
    "الند", "سيح الغريف", "المعاشي", "الحصون", "طوي محمد", "النهدة",
    "طويلع", "الخوالد", "البداير", "البحائص الجنوبية", "اليفر",
    "تجارية المدام", "الثميد", "نزوى"
  ],
  "البطائح (Al Bataeh)": [
    "طوي السامان", "حي هديبة", "المنتثر", "ابن رشيد", "تاهل",
    "ضاحية قطاه", "البرير", "السعدية", "ضاحية المتسند", "محافز",
    "الحوية", "الوحوش", "ضاحية بليدة", "الرفيعة", "الكهيف", "حي السديرة"
  ],
  "مليحة (Mleiha)": [
    "إخضير", "حمده", "لمدينه", "مليحة المركزية", "خضيرة"
  ],
  "الحمرية (Al Hamriyah)": [
    "صرفانة", "الحمرية المركزية", "ضاحية عرقوب"
  ],
  "كلباء (Kalba)": [
    "ضاحية السور", "ضاحية الدحيات", "ضاحية خور كلباء", "الحفية",
    "ضاحية وادي المضيق", "ضاحية الساف", "ضاحية الغيل", "ضاحية المنزفة",
    "مدينة كلباء", "ضاحية سيله", "ضاحية القليعي", "ضاحية الكتاب",
    "ضاحية الفريش"
  ],
  "خورفكان (Khorfakkan)": [
    "سيح الوساط", "وادي وشي", "الجرادية", "ضاحية الصبيحية", "حي الشرق",
    "العوينات", "ضاحية الحوامي", "ضاحية سيح الخور", "ضاحية العوين",
    "النحوة", "شيص", "حي الغرب"
  ],
  "دبا الحصن (Dibba Al Hisn)": [
    "حي الدوب", "حي السيح", "حي الشمالي", "جزيرة الحصن", "حي الغربي", "حي المهلب"
  ]
};

// Aliases and query cleaner for geocoding
export function cleanSearchQuery(community: string, municipality: string): string[] {
  // Try precise name first, then variations removing prefixes like 'ضاحية' / 'حي'
  const queries: string[] = [];
  
  // Clean community text
  const cleanCommunity = community.replace(/\s*\([^)]*\)/g, '').trim();
  const strippedCommunity = cleanCommunity.replace(/^(ضاحية|حي|منطقة|تجارية)\s+/, '').trim();
  const cleanMun = municipality.split('(')[0].trim();

  queries.push(`${cleanCommunity}, ${cleanMun}, Sharjah, United Arab Emirates`);
  queries.push(`${cleanCommunity}, Sharjah, United Arab Emirates`);
  
  if (strippedCommunity !== cleanCommunity) {
    queries.push(`${strippedCommunity}, ${cleanMun}, Sharjah, United Arab Emirates`);
    queries.push(`${strippedCommunity}, Sharjah, United Arab Emirates`);
  }

  queries.push(`${cleanCommunity}, Sharjah`);
  return queries;
}
