/**
 * Plot Search Normalizer - Sharjah Cadastral Intelligence
 * 
 * Accurately standardizes user-entered plot numbers across:
 * - Eastern Arabic digits (٠١٢٣٤٥٦٧٨٩) [U+0660 - U+0669]
 * - Persian/Urdu digits (۰۱۲۳۴۵۶۷۸۹) [U+06F0 - U+06F9]
 * - Standard Latin digits (0123456789)
 * 
 * Strict Preservation Rules:
 * 1. Preserves leading zeros (e.g. "0045" remains "0045").
 * 2. Preserves slashes, dashes, dots, and alphanumeric sub-parcel suffixes (e.g. "783/A", "120-B", "54/1").
 * 3. Strips only non-printable, control, zero-width characters, and redundant whitespace.
 * 4. Backward-compatible with all legacy search inputs and stored database IDs.
 */

// Digit mapping tables
const ARABIC_INDIC_DIGITS: Record<string, string> = {
  '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4',
  '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9',
};

const EXTENDED_ARABIC_INDIC_DIGITS: Record<string, string> = {
  '۰': '0', '۱': '1', '۲': '2', '۳': '3', '۴': '4',
  '۵': '5', '۶': '6', '۷': '7', '۸': '8', '۹': '9',
};

/**
 * Normalizes a raw plot number string without loss of cadastral identifiers.
 * 
 * @param raw - Raw user input string
 * @returns Cleaned and normalized plot number string
 */
export function normalizePlotNumber(raw: string | null | undefined): string {
  if (raw === null || raw === undefined) {
    return '';
  }

  let text = String(raw);

  // 1. Remove non-printable, control characters, and zero-width spaces
  // U+0000-U+001F, U+007F-U+009F, U+200B-U+200D (zero-width), U+FEFF (BOM)
  text = text.replace(/[\u0000-\u001F\u007F-\u009F\u200B-\u200D\uFEFF]/g, '');

  // 2. Replace Arabic-Indic digits (٠-٩) with Latin digits (0-9)
  text = text.replace(/[\u0660-\u0669]/g, (ch) => ARABIC_INDIC_DIGITS[ch] ?? ch);

  // 3. Replace Extended Arabic-Indic / Persian digits (۰-۹) with Latin digits (0-9)
  text = text.replace(/[\u06F0-\u06F9]/g, (ch) => EXTENDED_ARABIC_INDIC_DIGITS[ch] ?? ch);

  // 4. Normalize various typographic dashes to standard hyphen-minus (-)
  // U+2010 (hyphen), U+2011 (non-breaking), U+2012 (figure dash), U+2013 (en-dash), U+2014 (em-dash)
  text = text.replace(/[\u2010-\u2015\u2212]/g, '-');

  // 5. Normalize full-width slashes and backslashes to standard forward slash (/)
  text = text.replace(/\uFF0F/g, '/');
  text = text.replace(/\\/g, '/');

  // 6. Trim leading/trailing whitespace and collapse interior consecutive spaces
  text = text.trim().replace(/\s+/g, ' ');

  return text;
}

/**
 * Validates if a normalized plot input has valid format to represent a plot identifier.
 * Accepts digits, letters, hyphens, slashes, and dots.
 */
export function isValidPlotInput(normalized: string): boolean {
  if (!normalized || typeof normalized !== 'string') {
    return false;
  }
  const trimmed = normalized.trim();
  // Length bounds
  if (trimmed.length === 0 || trimmed.length > 64) {
    return false;
  }
  // Must contain at least one digit
  if (!/[0-9]/.test(trimmed)) {
    return false;
  }
  // Must contain only valid parcel characters: digits, letters (Arabic/English), slash, hyphen, dot, space
  return /^[0-9A-Za-z\u0600-\u06FF\/\-.\s]+$/.test(trimmed);
}

/**
 * Parses a normalized plot number into base number and optional sub-plot or division code.
 * E.g. "783/A" -> { baseNumber: "783", subCode: "A" }
 * E.g. "120-B" -> { baseNumber: "120", subCode: "B" }
 * E.g. "0045"  -> { baseNumber: "0045" }
 */
export function parsePlotNumberParts(normalized: string): {
  baseNumber: string;
  subCode?: string;
  delimiter?: string;
} {
  const norm = normalizePlotNumber(normalized);
  const match = norm.match(/^([0-9]+)([\/\-.])([A-Za-z0-9\u0600-\u06FF]+)$/);
  if (match) {
    return {
      baseNumber: match[1],
      delimiter: match[2],
      subCode: match[3],
    };
  }
  return { baseNumber: norm };
}
