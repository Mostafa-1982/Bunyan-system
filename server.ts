import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import {
  BOQ_16_CATALOG,
  BLUEPRINT_DISCIPLINES,
  BOQ_16_ITEM_BY_CODE,
  isItemAllowedForDiscipline,
} from './src/lib/pdfTakeoffCatalog';
import {
  parsePdfExtractionJson,
  type ParsedPdfExtractionPayload,
} from './src/lib/pdfJsonParser';
import type {
  BlueprintDiscipline,
  ExtractionConfidence,
  IncomingPdfExtractionItem,
} from './src/lib/pdfTakeoffCatalog';

const PORT = Number(process.env.PORT || 3000);
const MAX_FILES_PER_BATCH = 5;
const MAX_PDF_BYTES_PER_FILE = 70 * 1024 * 1024; // 70 MB decoded limit per file

const VALID_DISCIPLINES = new Set<BlueprintDiscipline>([
  'combined',
  'architectural',
  'structural',
  'plumbing_water',
  'electrical_telecom',
  'civil_defense_hvac_gas',
]);

interface PdfFileInput {
  fileName: string;
  base64Data: string;
  discipline?: BlueprintDiscipline;
}

interface ExtractPdfRequestBody {
  projectName?: string;
  defaultSlabThicknessM?: number;
  defaultWallHeightM?: number;
  files?: PdfFileInput[];
}

function loadFirebaseWebApiKey(): string | null {
  try {
    const cfgPath = path.resolve(import.meta.dirname, 'firebase-applet-config.json');
    if (!fs.existsSync(cfgPath)) return null;
    const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as { apiKey?: string };
    return parsed.apiKey ? String(parsed.apiKey) : null;
  } catch {
    return null;
  }
}

async function verifyBearerTokenIfPresent(req: Request): Promise<{ ok: boolean; error?: string }> {
  const authHeader = req.headers.authorization;
  if (!authHeader) {
    return { ok: true };
  }
  if (!authHeader.startsWith('Bearer ')) {
    return { ok: false, error: 'تنسيق رمز التحقق غير صالح.' };
  }
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    return { ok: false, error: 'رمز التحقق فارغ.' };
  }

  const firebaseApiKey = loadFirebaseWebApiKey();
  if (!firebaseApiKey) {
    return { ok: true };
  }

  try {
    const resp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseApiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken: token }),
      }
    );
    if (!resp.ok) {
      return { ok: false, error: 'انتهت صلاحية جلسة المصادقة السحابية، يرجى إعادة تسجيل الدخول.' };
    }
    return { ok: true };
  } catch {
    // Allow network-offline local verification continuity if Google endpoint is unreachable
    return { ok: true };
  }
}

function buildCatalogPromptSection(discipline: BlueprintDiscipline): string {
  const relevantItems = BOQ_16_CATALOG.filter((item) =>
    isItemAllowedForDiscipline(item.code, discipline)
  );

  return relevantItems
    .map(
      (item) =>
        `- ${item.code} | Cat ${item.categoryNumber} | ${item.titleAr} (${item.titleEn}) | Unit: ${item.unit}`
    )
    .join('\n');
}

function buildExtractionPrompt(params: {
  fileName: string;
  discipline: BlueprintDiscipline;
  projectName: string;
  defaultSlabThicknessM: number;
  defaultWallHeightM: number;
}): string {
  const disciplineInfo = BLUEPRINT_DISCIPLINES[params.discipline];
  const catalogList = buildCatalogPromptSection(params.discipline);

  return `أنت مهندس كميات (Quantity Surveyor) خبير في كود البناء الإماراتي ومشاريع بلدية الشارقة.
قم بقراءة وتحليل ملف المخططات الهندسية المرفق (${params.fileName}) لمشروع "${params.projectName}" سواء كان ملف PDF رقمياً (Vector/Text) أو ممسوحاً ضوئياً بالصورة (Scanned/Raster Drawings).

التخصص المحدد لهذا الملف: ${disciplineInfo.labelAr} (${disciplineInfo.labelEn})

قواعد التوجيه الصارمة والالتزام بالكتالوج الهندسي:
1. استخرج البنود والكميات المطابقة فقط للكتالوج المعتمد أدناه باستخدام نفس الكود القياسي (code) بدقة:
${catalogList}

2. قواعد الحساب والدمج والتوثيق:
- إذا كان جدول الكميات أو الجدول الإنشائي (Schedule / Legend / Dimension Label) داخل اللوحة يذكر الكمية أو المساحة أو العدد صراحةً، سجّل الرقم كما ورد وضع confidence = "verified".
- إذا لم تتوفر سماكة صب للخرسانة (m3) أو ارتفاع حائط في اللوحة، احسب الحجم/المساحة اعتماداً على أبعاد المسقط مع السماكة الافتراضية للبلاطة (${params.defaultSlabThicknessM} m) وارتفاع الدور (${params.defaultWallHeightM} m)، وضع confidence = "estimated" واذكر areaBasisM2 و thicknessOrHeightM مع توضيح الحساب في notes.
- لكل بند مستخلص، يجب ذكر رقم الصفحة أو اسم اللوحة/الجدول بدقة داخل pageOrTable (مثل: "صفحة 2 - مخطط القواعد S-101" أو "Page 1 - Site Plan").
- اجعل حقل notes مختصراً جداً (بحد أقصى 12 كلمة) و sheetSummaryAr مختصراً (جملة واحدة) دون استخدام علامات تنصيص مزدوجة (") داخل النصوص.
- لا تقم بتأليف أو اختلاق بنود غير موجودة في صفحات الملف المرفق.
- إذا ظهرت بنود مشتركة مثل السور الخارجي (16.6) أو المناهيل (13.4) في صفحة الموقع العام أو الصرف، استخرجها بالكمية الظاهرة في اللوحة نفسها مع الإشارة الدقيقة لرقم الصفحة حتى يتمكن نظام المراجعة من رصد أي تعارض عبر اللوحات.
`;
}

const extractionResponseSchema = {
  type: Type.OBJECT,
  properties: {
    detectedDiscipline: { type: Type.STRING },
    sheetSummaryAr: { type: Type.STRING },
    items: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          code: { type: Type.STRING },
          quantity: { type: Type.NUMBER },
          confidence: { type: Type.STRING },
          pageOrTable: { type: Type.STRING },
          notes: { type: Type.STRING },
          areaBasisM2: { type: Type.NUMBER },
          thicknessOrHeightM: { type: Type.NUMBER },
        },
        required: ['code', 'quantity', 'confidence', 'pageOrTable'],
      },
    },
  },
  required: ['items'],
};

const PDF_EXTRACT_MODELS = [
  'gemini-3.8-flash',
  'gemini-4-hydrogen',
  'gemini-2.5-flash',
] as const;
const RETRY_DELAYS_MS = [1500, 3000] as const;

const PDF_SYSTEM_INSTRUCTION =
  'You are an expert UAE Quantity Surveyor. Always respond with strictly valid raw JSON matching the requested schema (no markdown fences, no commentary). Keep sheetSummaryAr under 140 characters and each item notes under 90 characters without unescaped double quotes so multi-page outputs remain complete.';

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getErrorDetailText(error: unknown): string {
  if (error instanceof Error) {
    return `${error.message} ${String((error as { status?: unknown }).status ?? '')}`;
  }
  if (typeof error === 'object' && error !== null) {
    try {
      return JSON.stringify(error);
    } catch {
      return String(error);
    }
  }
  return String(error ?? '');
}

function extractCleanErrorMessage(error: unknown): string {
  const rawMessage =
    error instanceof Error
      ? error.message
      : typeof error === 'string'
        ? error
        : getErrorDetailText(error);

  const tryParseJsonMessage = (candidate: string): string | null => {
    const trimmed = candidate.trim();
    const jsonStart = trimmed.indexOf('{');
    if (jsonStart < 0) return null;
    try {
      const parsed = JSON.parse(trimmed.slice(jsonStart)) as {
        message?: unknown;
        error?: { message?: unknown };
      };
      if (typeof parsed?.error?.message === 'string' && parsed.error.message.trim()) {
        return parsed.error.message.trim();
      }
      if (typeof parsed?.message === 'string' && parsed.message.trim()) {
        return parsed.message.trim();
      }
    } catch {
      // ignore non-JSON tail
    }
    return null;
  };

  if (typeof error === 'object' && error !== null && !(error instanceof Error)) {
    const obj = error as { message?: unknown; error?: { message?: unknown } };
    if (typeof obj?.error?.message === 'string' && obj.error.message.trim()) {
      return obj.error.message.trim();
    }
    if (typeof obj?.message === 'string' && obj.message.trim()) {
      return obj.message.trim();
    }
  }

  return tryParseJsonMessage(rawMessage) || rawMessage || 'حدث خطأ غير متوقع أثناء قراءة مخططات PDF.';
}

function isTransientOverloadError(error: unknown): boolean {
  const text = getErrorDetailText(error).toLowerCase();
  return (
    text.includes('503') ||
    text.includes('429') ||
    text.includes('unavailable') ||
    text.includes('high demand') ||
    text.includes('resource_exhausted')
  );
}

function isModelUnavailableError(error: unknown): boolean {
  const text = getErrorDetailText(error).toLowerCase();
  return (
    text.includes('404') ||
    text.includes('not_found') ||
    text.includes('no longer available')
  );
}

function supportsThinkingLevel(model: string): boolean {
  return model.startsWith('gemini-3') || model.startsWith('gemini-4');
}

async function generateAndParseWithRetryAndFallback(
  ai: GoogleGenAI,
  params: {
    fileName: string;
    base64Data: string;
    prompt: string;
    schema: typeof extractionResponseSchema;
  }
): Promise<ParsedPdfExtractionPayload> {
  let lastError: unknown;

  for (const model of PDF_EXTRACT_MODELS) {
    let allowThinkingConfig = supportsThinkingLevel(model);

    for (let attempt = 0; attempt <= RETRY_DELAYS_MS.length; attempt++) {
      try {
        const response = await ai.models.generateContent({
          model,
          contents: [
            {
              role: 'user',
              parts: [
                {
                  inlineData: {
                    mimeType: 'application/pdf',
                    data: params.base64Data,
                  },
                },
                { text: params.prompt },
              ],
            },
          ],
          config: {
            systemInstruction: PDF_SYSTEM_INSTRUCTION,
            responseMimeType: 'application/json',
            responseSchema: params.schema,
            ...(allowThinkingConfig
              ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
              : {}),
          },
        });

        const rawText = response.text || '';
        const finishReason = response.candidates?.[0]?.finishReason;
        const parsed = parsePdfExtractionJson(rawText);

        if (parsed) {
          if (parsed.recoveredFromTruncation) {
            console.info(
              `[extract-pdf] Model "${model}" output for "${params.fileName}" was truncated (finishReason=${String(finishReason)}), recovered ${parsed.items.length} complete items.`
            );
          }
          return parsed;
        }

        const snippet = rawText.slice(0, 180).replace(/\s+/g, ' ');
        const parseErr = new Error(
          `تعذر تحليل مخرجات JSON للملف "${params.fileName}".`
        );
        lastError = parseErr;
        console.info(
          `[extract-pdf] Model "${model}" returned unparseable JSON for "${params.fileName}" (finishReason=${String(finishReason)}, length=${rawText.length}, snippet="${snippet}"), switching/retrying...`
        );
        // Move immediately to the next fallback model rather than waiting on repeated bad output
        break;
      } catch (err) {
        lastError = err;
        const detailLower = getErrorDetailText(err).toLowerCase();

        if (allowThinkingConfig && detailLower.includes('thinking')) {
          allowThinkingConfig = false;
          continue;
        }

        const unavailable = isModelUnavailableError(err);
        const transient = isTransientOverloadError(err);

        if (unavailable) {
          console.info(
            `[extract-pdf] Model "${model}" returned 404/NOT_FOUND, switching to fallback model immediately.`
          );
          break;
        }

        if (transient && attempt < RETRY_DELAYS_MS.length) {
          const delayMs = RETRY_DELAYS_MS[attempt];
          console.info(
            `[extract-pdf] Model "${model}" temporary load error (attempt ${attempt + 1}/${RETRY_DELAYS_MS.length + 1}), retrying in ${delayMs}ms...`
          );
          await sleep(delayMs);
          continue;
        }

        if (transient) {
          console.info(
            `[extract-pdf] Model "${model}" exhausted retries on overload, switching to fallback model.`
          );
          break;
        }

        throw err;
      }
    }
  }

  throw lastError || new Error(`تعذر تحليل مخرجات JSON للملف "${params.fileName}".`);
}

async function startServer() {
  const app = express();
  app.set('etag', false);
  app.use(express.json({ limit: '100mb' }));
  app.use(express.urlencoded({ limit: '100mb', extended: true }));

  app.use('/api', (_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    res.setHeader('Surrogate-Control', 'no-store');
    next();
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, service: 'albunyan-takeoff-api' });
  });

  app.post('/api/takeoff/extract-pdf', async (req: Request, res: Response) => {
    try {
      const tokenCheck = await verifyBearerTokenIfPresent(req);
      if (!tokenCheck.ok) {
        res.status(401).json({ error: tokenCheck.error || 'غير مصرح.' });
        return;
      }

      const callerRole = String(req.headers['x-bunyan-role'] || '').trim().toLowerCase();
      if (callerRole === 'accountant') {
        res.status(403).json({ error: 'صلاحية حصر المخططات الهندسية مخصصة للمهندس أو مدير النظام.' });
        return;
      }

      const apiKey = (process.env.GEMINI_API_KEY || '').trim();
      if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
        res.status(503).json({
          error:
            'مفتاح التحليل الذكي GEMINI_API_KEY غير مهيأ على الخادم. يرجى إضافته في إعدادات البيئة (Secrets) لتشغيل قراءة مخططات PDF.',
        });
        return;
      }

      const body = (req.body || {}) as ExtractPdfRequestBody;
      const files = Array.isArray(body.files) ? body.files : [];

      if (files.length === 0 || files.length > MAX_FILES_PER_BATCH) {
        res.status(400).json({
          error: `يرجى رفع ما بين 1 إلى ${MAX_FILES_PER_BATCH} ملفات PDF في الدفعة الواحدة.`,
        });
        return;
      }

      const projectName = String(body.projectName || 'مشروع بنيان').slice(0, 180);
      const defaultSlabThicknessM = Math.min(
        3,
        Math.max(0.05, Number(body.defaultSlabThicknessM) || 0.25)
      );
      const defaultWallHeightM = Math.min(
        20,
        Math.max(0.5, Number(body.defaultWallHeightM) || 3.2)
      );

      const validatedFiles: {
        fileName: string;
        base64Data: string;
        discipline: BlueprintDiscipline;
      }[] = [];

      for (const f of files) {
        const fileName = String(f?.fileName || '').trim().slice(0, 180);
        const rawBase64 = String(f?.base64Data || '').replace(/^data:application\/pdf;base64,/i, '').trim();
        const discipline: BlueprintDiscipline =
          f?.discipline && VALID_DISCIPLINES.has(f.discipline) ? f.discipline : 'combined';

        if (!fileName || !rawBase64) {
          res.status(400).json({ error: 'أحد ملفات PDF المرفوعة فارغ أو يفتقر للاسم.' });
          return;
        }

        const decodedBytes = Buffer.from(rawBase64, 'base64');
        if (decodedBytes.byteLength === 0 || decodedBytes.byteLength > MAX_PDF_BYTES_PER_FILE) {
          res.status(400).json({
            error: `حجم الملف "${fileName}" يتجاوز الحد المسموح (70 ميجابايت) أو بياناته غير صالحة.`,
          });
          return;
        }

        const pdfHeader = decodedBytes.subarray(0, 5).toString('ascii');
        if (pdfHeader !== '%PDF-') {
          res.status(400).json({
            error: `الملف "${fileName}" ليس ملف PDF قياسي صالح (%PDF-).`,
          });
          return;
        }

        validatedFiles.push({ fileName, base64Data: rawBase64, discipline });
      }

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const results: {
        fileName: string;
        discipline: BlueprintDiscipline;
        sheetSummaryAr?: string;
        items: IncomingPdfExtractionItem[];
      }[] = [];

      for (const fileItem of validatedFiles) {
        const prompt = buildExtractionPrompt({
          fileName: fileItem.fileName,
          discipline: fileItem.discipline,
          projectName,
          defaultSlabThicknessM,
          defaultWallHeightM,
        });

        const parsed = await generateAndParseWithRetryAndFallback(ai, {
          fileName: fileItem.fileName,
          base64Data: fileItem.base64Data,
          prompt,
          schema: extractionResponseSchema,
        });

        const cleanItems: IncomingPdfExtractionItem[] = [];
        for (const row of parsed.items || []) {
          const code = String(row?.code || '').trim();
          const qty = Number(row?.quantity);
          if (!BOQ_16_ITEM_BY_CODE.has(code) || !Number.isFinite(qty) || qty < 0) {
            continue;
          }
          const confidence: ExtractionConfidence =
            row?.confidence === 'verified' ? 'verified' : 'estimated';
          cleanItems.push({
            code,
            quantity: Number(qty.toFixed(3)),
            confidence,
            pageOrTable: String(row?.pageOrTable || 'صفحة 1').slice(0, 120),
            notes: row?.notes ? String(row.notes).slice(0, 260) : undefined,
            areaBasisM2:
              Number.isFinite(Number(row?.areaBasisM2)) && Number(row?.areaBasisM2) > 0
                ? Number(row?.areaBasisM2)
                : undefined,
            thicknessOrHeightM:
              Number.isFinite(Number(row?.thicknessOrHeightM)) && Number(row?.thicknessOrHeightM) > 0
                ? Number(row?.thicknessOrHeightM)
                : undefined,
          });
        }

        results.push({
          fileName: fileItem.fileName,
          discipline: fileItem.discipline,
          sheetSummaryAr: parsed.sheetSummaryAr
            ? String(parsed.sheetSummaryAr).slice(0, 300)
            : undefined,
          items: cleanItems,
        });
      }

      res.json({ results });
    } catch (error) {
      const cleanDetail = extractCleanErrorMessage(error);
      if (isTransientOverloadError(error)) {
        console.error('[extract-pdf] Overload Error (503/429):', cleanDetail);
        res.status(503).json({
          error:
            'خوادم الذكاء الاصطناعي تواجه ضغطاً مؤقتاً حالياً. تم تجربة النماذج البديلة، يرجى إعادة المحاولة بعد بضع ثوانٍ.',
        });
        return;
      }
      if (isModelUnavailableError(error)) {
        console.error('[extract-pdf] Model Unavailable (404):', cleanDetail);
        res.status(404).json({
          error: `نموذج التحليل غير متاح حالياً (${cleanDetail}). يرجى التحقق من توافر النماذج البديلة أو إعادة المحاولة.`,
        });
        return;
      }
      const lowerDetail = cleanDetail.toLowerCase();
      if (lowerDetail.includes('api_key') || lowerDetail.includes('permission_denied')) {
        console.error('[extract-pdf] API Key / Permission Error:', cleanDetail);
        res.status(403).json({
          error:
            'تعذر التحقق من صلاحية مفتاح الذكاء الاصطناعي على الخادم. يرجى مراجعة إعدادات GEMINI_API_KEY.',
        });
        return;
      }
      console.error('[extract-pdf] Error:', cleanDetail);
      res.status(502).json({
        error: `تعذر إكمال قراءة مخطط PDF: ${cleanDetail}`,
      });
    }
  });

  app.all('/api/{*splat}', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'المسار البرمجي المطلوب غير موجود على الخادم.' });
  });

  app.use('/api', (err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const status = Number(
      (err as { status?: number; statusCode?: number })?.status ||
        (err as { statusCode?: number })?.statusCode ||
        500
    );
    if (status === 413) {
      res.status(413).json({
        error: 'حجم الطلب يتجاوز حد الخادم المسموح (100 ميجابايت). يرجى إرسال الملفات بشكل فردي.',
      });
      return;
    }
    const msg = err instanceof Error ? err.message : 'خطأ في معالجة الطلب على الخادم.';
    res.status(status >= 400 && status < 600 ? status : 500).json({ error: msg });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(import.meta.dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const httpServer = app.listen(PORT, '0.0.0.0', () => {
    console.log(`[AlBunyan Server] Running on http://0.0.0.0:${PORT}`);
  });
  httpServer.requestTimeout = 300_000;
  httpServer.headersTimeout = 65_000;
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
