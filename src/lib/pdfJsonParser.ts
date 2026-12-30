export interface ParsedPdfExtractionItemRaw {
  code?: string;
  quantity?: number;
  confidence?: string;
  pageOrTable?: string;
  notes?: string;
  areaBasisM2?: number;
  thicknessOrHeightM?: number;
}

export interface ParsedPdfExtractionPayload {
  detectedDiscipline?: string;
  sheetSummaryAr?: string;
  items: ParsedPdfExtractionItemRaw[];
  recoveredFromTruncation?: boolean;
}

function stripMarkdownFences(input: string): string {
  let text = input.replace(/^\uFEFF/, '').trim();
  // Remove leading ```json or ``` and trailing ```
  const fenceMatch = text.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  if (fenceMatch && fenceMatch[1]) {
    text = fenceMatch[1].trim();
  } else {
    text = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
  }
  return text;
}

function sanitizeJsonStringLiteralsAndCommas(jsonText: string): string {
  let out = '';
  let inString = false;
  let escaped = false;

  for (let i = 0; i < jsonText.length; i++) {
    const ch = jsonText[i];
    if (inString) {
      if (escaped) {
        out += ch;
        escaped = false;
        continue;
      }
      if (ch === '\\') {
        out += ch;
        escaped = true;
        continue;
      }
      if (ch === '"') {
        inString = false;
        out += ch;
        continue;
      }
      if (ch === '\n') {
        out += '\\n';
        continue;
      }
      if (ch === '\r') {
        out += '\\r';
        continue;
      }
      if (ch === '\t') {
        out += '\\t';
        continue;
      }
      const code = ch.charCodeAt(0);
      if (code < 0x20) {
        out += ' ';
        continue;
      }
      out += ch;
    } else {
      if (ch === '"') {
        inString = true;
      }
      out += ch;
    }
  }

  // Remove trailing commas before } or ]
  return out.replace(/,\s*([}\]])/g, '$1');
}

function tryParseJsonCandidate(candidate: string): unknown | null {
  try {
    return JSON.parse(candidate);
  } catch {
    try {
      return JSON.parse(sanitizeJsonStringLiteralsAndCommas(candidate));
    } catch {
      return null;
    }
  }
}

function normalizeParsedResult(
  raw: unknown,
  recoveredFromTruncation = false
): ParsedPdfExtractionPayload | null {
  if (Array.isArray(raw)) {
    return {
      items: raw.filter((el): el is ParsedPdfExtractionItemRaw => typeof el === 'object' && el !== null),
      recoveredFromTruncation,
    };
  }

  if (typeof raw === 'object' && raw !== null) {
    const obj = raw as {
      detectedDiscipline?: unknown;
      sheetSummaryAr?: unknown;
      items?: unknown;
    };
    if (Array.isArray(obj.items)) {
      return {
        detectedDiscipline:
          typeof obj.detectedDiscipline === 'string' ? obj.detectedDiscipline : undefined,
        sheetSummaryAr:
          typeof obj.sheetSummaryAr === 'string' ? obj.sheetSummaryAr : undefined,
        items: obj.items.filter(
          (el): el is ParsedPdfExtractionItemRaw => typeof el === 'object' && el !== null
        ),
        recoveredFromTruncation,
      };
    }
  }

  return null;
}

function extractTopLevelStringField(text: string, fieldName: string): string | undefined {
  const regex = new RegExp(`"${fieldName}"\\s*:\\s*"((?:[^"\\\\]|\\\\.)*)"`);
  const match = text.match(regex);
  if (!match || !match[1]) return undefined;
  try {
    return JSON.parse(`"${match[1]}"`) as string;
  } catch {
    return match[1];
  }
}

function recoverTruncatedItemsArray(text: string): ParsedPdfExtractionPayload | null {
  const itemsMatch = /"items"\s*:\s*\[/i.exec(text);
  const startIdx = itemsMatch
    ? itemsMatch.index + itemsMatch[0].length
    : text.trimStart().startsWith('[')
      ? text.indexOf('[') + 1
      : -1;

  if (startIdx < 0) return null;

  const recoveredItems: ParsedPdfExtractionItemRaw[] = [];
  let inString = false;
  let escaped = false;
  let braceDepth = 0;
  let objStart = -1;

  for (let i = startIdx; i < text.length; i++) {
    const ch = text[i];

    if (inString) {
      if (escaped) {
        escaped = false;
        continue;
      }
      if (ch === '\\') {
        escaped = true;
        continue;
      }
      if (ch === '"') {
        inString = false;
      }
      continue;
    }

    if (ch === '"') {
      inString = true;
      continue;
    }

    if (ch === '{') {
      if (braceDepth === 0) {
        objStart = i;
      }
      braceDepth++;
      continue;
    }

    if (ch === '}') {
      if (braceDepth > 0) {
        braceDepth--;
        if (braceDepth === 0 && objStart >= 0) {
          const objSlice = text.slice(objStart, i + 1);
          const parsedObj = tryParseJsonCandidate(objSlice);
          if (parsedObj && typeof parsedObj === 'object' && !Array.isArray(parsedObj)) {
            recoveredItems.push(parsedObj as ParsedPdfExtractionItemRaw);
          }
          objStart = -1;
        }
      }
      continue;
    }

    if (ch === ']' && braceDepth === 0) {
      break;
    }
  }

  if (recoveredItems.length === 0) {
    return null;
  }

  return {
    detectedDiscipline: extractTopLevelStringField(text, 'detectedDiscipline'),
    sheetSummaryAr: extractTopLevelStringField(text, 'sheetSummaryAr'),
    items: recoveredItems,
    recoveredFromTruncation: true,
  };
}

/**
 * Resiliently parses JSON returned by Gemini PDF extraction models, handling:
 * - Markdown fences and surrounding prose
 * - Unescaped control characters (newlines/tabs) in Arabic descriptions
 * - Trailing commas
 * - Truncated output (MAX_TOKENS) by recovering all complete item objects
 */
export function parsePdfExtractionJson(rawText: string): ParsedPdfExtractionPayload | null {
  if (!rawText || typeof rawText !== 'string') return null;

  const cleaned = stripMarkdownFences(rawText);
  if (!cleaned) return null;

  // 1. Direct or sanitized parse on cleaned text
  const direct = tryParseJsonCandidate(cleaned);
  const normalizedDirect = normalizeParsedResult(direct, false);
  if (normalizedDirect) return normalizedDirect;

  // 2. Extract outermost { ... } or [ ... ] in case commentary wrapped it
  const firstBrace = cleaned.indexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    const slicedObj = tryParseJsonCandidate(cleaned.slice(firstBrace, lastBrace + 1));
    const normalizedObj = normalizeParsedResult(slicedObj, false);
    if (normalizedObj) return normalizedObj;
  }

  const firstBracket = cleaned.indexOf('[');
  const lastBracket = cleaned.lastIndexOf(']');
  if (firstBracket >= 0 && lastBracket > firstBracket) {
    const slicedArr = tryParseJsonCandidate(cleaned.slice(firstBracket, lastBracket + 1));
    const normalizedArr = normalizeParsedResult(slicedArr, false);
    if (normalizedArr) return normalizedArr;
  }

  // 3. Recover complete items from truncated JSON (e.g. MAX_TOKENS cut off mid-object)
  return recoverTruncatedItemsArray(cleaned);
}
