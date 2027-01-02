import { NextResponse } from "next/server";
import { generateText, Output, type FilePart, type ImagePart } from "ai";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { z } from "zod";
import {
  assertTenantAiQuota,
  getErrorStatusAndMessage,
  recordAiUsageLog,
  resolveAiProvider,
  resolveEducationAiCaller,
} from "@/lib/ai/education-assistant";
import { createAuditLog } from "@/lib/audit";
import { createBuilderId } from "@/features/question-paper-builder/schemas/paper.schema";
import type {
  McqOptionLayout,
  OptionLabelStyle,
  OptionPunctuation,
  PaperLanguage,
  PaperSection,
  QuestionItem,
  QuestionItemType,
  TypographyStyleConfig,
} from "@/features/question-paper-builder/types/paper.types";

export const dynamic = "force-dynamic";

const MAX_FILES_COUNT = 6;
const MAX_FILE_SIZE_BYTES = 15 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
  "application/pdf",
]);

const GEMINI_VISION_MODELS = [
  "gemini-2.5-flash",
  "gemini-3-flash-preview",
  "gemini-3.5-flash",
  "gemini-flash-latest",
] as const;

const extractedSubQuestionSchema = z.object({
  label: z.string().min(1),
  prompt: z.string().min(1),
  marks: z.number().min(0).max(50).default(1),
  answer: z.string().default(""),
});

const extractedOptionSchema = z.object({
  text: z.string().min(1),
  isCorrect: z.boolean().default(false),
});

const extractedMatchingPairSchema = z.object({
  left: z.string().min(1),
  right: z.string().min(1),
});

const extractedQuestionSchema = z.object({
  type: z.enum([
    "MCQ",
    "CREATIVE",
    "SHORT_WRITTEN",
    "LONG_WRITTEN",
    "FILL_IN_BLANKS",
    "TRUE_FALSE",
    "MATCHING",
  ]),
  stem: z.string().optional().default(""),
  questionText: z.string().optional().default(""),
  marks: z.number().min(0).max(200).default(1),
  options: z.array(extractedOptionSchema).optional().default([]),
  subQuestions: z.array(extractedSubQuestionSchema).optional().default([]),
  acceptedAnswers: z.array(z.string()).optional().default([]),
  correctBoolean: z.boolean().optional(),
  matchingPairs: z.array(extractedMatchingPairSchema).optional().default([]),
  explanation: z.string().optional().default(""),
});

const extractedSectionSchema = z.object({
  title: z.string().min(1),
  subtitle: z.string().optional().default(""),
  instructions: z.string().optional().default(""),
  sectionMarksLabel: z.string().optional().default(""),
  headerLayout: z.enum(["split", "centered-stacked"]).default("split"),
  showQuestionMarks: z.boolean().default(true),
  recommendedColumns: z.union([z.literal(1), z.literal(2), z.literal(3)]).default(1),
  items: z.array(extractedQuestionSchema).min(1),
});

const handwritingExtractionSchema = z.object({
  detectedLanguage: z.enum(["EN", "BN", "AR"]).default("EN"),
  title: z.string().optional().default(""),
  examTitle: z.string().optional().default(""),
  paperSubtitle: z.string().optional().default(""),
  subjectName: z.string().optional().default(""),
  subjectCode: z.string().optional().default(""),
  examDate: z.string().optional().default(""),
  durationMinutes: z.number().int().min(5).max(360).optional(),
  totalMarks: z.number().min(1).max(1000).optional(),
  instructions: z.array(z.string()).optional().default([]),
  detectedNumberPrefix: z.string().max(24).optional().default(""),
  detectedNumberSuffix: z.string().max(12).optional().default("."),
  detectedOptionLabelStyle: z
    .enum([
      "UPPER_ALPHA",
      "LOWER_ALPHA",
      "NUMERIC",
      "ROMAN",
      "BANGLA_KA",
      "ARABIC_ABJAD",
    ])
    .optional(),
  detectedOptionPunctuation: z
    .enum(["PAREN", "DOT", "RIGHT_PAREN"])
    .optional()
    .default("PAREN"),
  detectedMcqLayout: z
    .enum(["1-col", "2-col", "4-col", "auto"])
    .optional()
    .default("2-col"),
  sections: z.array(extractedSectionSchema).min(1),
});

type ExtractedDocumentPayload = z.infer<typeof handwritingExtractionSchema>;

function isRetryableVisionError(err: unknown): boolean {
  const msg =
    err instanceof Error
      ? err.message.toLowerCase()
      : String(err || "").toLowerCase();
  return (
    msg.includes("high demand") ||
    msg.includes("overloaded") ||
    msg.includes("temporarily") ||
    msg.includes("unavailable") ||
    msg.includes("not found") ||
    msg.includes("503") ||
    msg.includes("429") ||
    msg.includes("no longer available")
  );
}

function normalizeExamDate(rawDate?: string): string | undefined {
  const trimmed = (rawDate || "").trim();
  if (!trimmed) return undefined;
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;

  const dmyMatch = trimmed.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/);
  if (dmyMatch) {
    const [, dd, mm, yyyy] = dmyMatch;
    const month = Number(mm);
    const day = Number(dd);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return `${yyyy}-${mm.padStart(2, "0")}-${dd.padStart(2, "0")}`;
    }
  }
  return undefined;
}

function mapExtractedToBuilderSections(
  extracted: ExtractedDocumentPayload
): PaperSection[] {
  const lang: PaperLanguage = extracted.detectedLanguage || "EN";
  const isBn = lang === "BN";
  const isAr = lang === "AR";

  return extracted.sections.map((sec, sIdx) => {
    const items: QuestionItem[] = sec.items.map((raw, qIdx) => {
      const qType = raw.type as QuestionItemType;
      const computedCqMarks =
        qType === "CREATIVE" && raw.subQuestions.length > 0
          ? raw.subQuestions.reduce((sum, s) => sum + (Number(s.marks) || 0), 0) ||
            Number(raw.marks) ||
            1
          : Number(raw.marks) || 1;

      const resolvedQuestionText = (raw.questionText || "").trim();
      const resolvedStem = (raw.stem || "").trim();

      const base: QuestionItem = {
        id: createBuilderId("q"),
        order: qIdx,
        type: qType,
        stemHtml: resolvedStem || undefined,
        questionHtml:
          qType === "CREATIVE"
            ? resolvedQuestionText
            : resolvedQuestionText ||
              resolvedStem ||
              (isAr ? "سؤال" : isBn ? "প্রশ্ন" : "Question"),
        marks: computedCqMarks,
        allowBreakInside: false,
        media: [],
        table: null,
        answerExplanationHtml: raw.explanation || undefined,
      };

      if (qType === "MCQ") {
        const opts =
          raw.options.length >= 2
            ? raw.options
            : [
                {
                  text: isAr ? "الخيار أ" : isBn ? "বিকল্প ক" : "Option A",
                  isCorrect: true,
                },
                {
                  text: isAr ? "الخيار ب" : isBn ? "বিকল্প খ" : "Option B",
                  isCorrect: false,
                },
                {
                  text: isAr ? "الخيار ج" : isBn ? "বিকল্প গ" : "Option C",
                  isCorrect: false,
                },
                {
                  text: isAr ? "الخيار د" : isBn ? "বিকল্প ঘ" : "Option D",
                  isCorrect: false,
                },
              ];
        base.mcq = {
          allowMultipleCorrect: opts.filter((o) => o.isCorrect).length > 1,
          shuffleOptions: true,
          options: opts.map((opt) => ({
            id: createBuilderId("opt"),
            textHtml: opt.text,
            isCorrect: Boolean(opt.isCorrect),
          })),
        };
      } else if (qType === "CREATIVE") {
        const subQs = raw.subQuestions;
        const hasBanglaLabels = subQs.some((sub) =>
          /[\u0980-\u09FF]/.test(sub.label)
        );
        const hasArabicLabels = subQs.some((sub) =>
          /[\u0600-\u06FF]/.test(sub.label)
        );
        base.stemHtml = resolvedStem || undefined;
        base.questionHtml = resolvedQuestionText;
        base.creative = {
          subLabelStyle: hasArabicLabels
            ? "ARABIC_ABJAD"
            : hasBanglaLabels
            ? "BANGLA_KA"
            : isAr
            ? "ARABIC_ABJAD"
            : isBn
            ? "BANGLA_KA"
            : "LOWER_ALPHA",
          subQuestions:
            subQs.length > 0
              ? subQs.map((sub) => ({
                  id: createBuilderId("sub"),
                  label: sub.label,
                  promptHtml: sub.prompt,
                  marks: Number(sub.marks) >= 0 ? Number(sub.marks) : 1,
                  answerHtml: sub.answer || "",
                }))
              : [
                  {
                    id: createBuilderId("sub"),
                    label: isAr ? "أ" : isBn ? "ক" : "a",
                    promptHtml: resolvedQuestionText || resolvedStem,
                    marks: computedCqMarks,
                    answerHtml: "",
                  },
                ],
        };
      } else if (qType === "SHORT_WRITTEN" || qType === "LONG_WRITTEN") {
        base.written = {
          showAnswerLines: false,
          lineStyle: "ruled",
          lineCount: qType === "LONG_WRITTEN" ? 6 : 3,
          blankSpaceMm: qType === "LONG_WRITTEN" ? 20 : 10,
          lineColor: "#cbd5e1",
        };
      } else if (qType === "FILL_IN_BLANKS") {
        base.fillInBlanks = {
          acceptedAnswers: raw.acceptedAnswers || [],
          showWordBank: false,
          wordBank: [],
        };
      } else if (qType === "TRUE_FALSE") {
        base.trueFalse = {
          correctValue: raw.correctBoolean ?? true,
        };
      } else if (qType === "MATCHING") {
        base.matching = {
          leftHeader: isBn ? "কলাম ক" : "Column A",
          rightHeader: isBn ? "কলাম খ" : "Column B",
          leftColumnWidthPct: 48,
          showBorders: true,
          borderColor: "#cbd5e1",
          shuffleRightColumn: true,
          pairs: raw.matchingPairs.map((pair) => ({
            id: createBuilderId("pair"),
            leftHtml: pair.left,
            rightHtml: pair.right,
          })),
        };
      }

      return base;
    });

    return {
      id: createBuilderId("sec"),
      order: sIdx,
      title: sec.title,
      subtitle: sec.subtitle || "",
      instructions: sec.instructions || "",
      sectionMarksLabel: sec.sectionMarksLabel || undefined,
      headerLayout: sec.headerLayout || "split",
      showQuestionMarks: sec.showQuestionMarks !== false,
      columnCount: sec.recommendedColumns || 1,
      columnGapMm: 7,
      columnDivider: false,
      columnDividerWidthPx: 1,
      columnDividerColor: "#cbd5e1",
      columnDividerStyle: "solid",
      headerBorderStyle: "none",
      headerBorderColor: "#cbd5e1",
      headerBorderWidthPx: 1,
      numberingMode: "RESTART_PER_SECTION",
      items,
    };
  });
}

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const tenantParam = formData.get("tenantId");
    const languageHint = String(formData.get("languageHint") || "AUTO").toUpperCase();
    const rawNotes = String(formData.get("rawNotes") || "").trim();

    const multiFiles = formData
      .getAll("files")
      .filter((entry): entry is File => entry instanceof File && entry.size > 0);
    const singleFile = formData.get("file");
    const uploadedFiles =
      multiFiles.length > 0
        ? multiFiles
        : singleFile instanceof File && singleFile.size > 0
        ? [singleFile]
        : [];

    const caller = await resolveEducationAiCaller(
      request,
      typeof tenantParam === "string" ? tenantParam : null
    );
    await assertTenantAiQuota(caller.tenantId);

    if (uploadedFiles.length === 0 && !rawNotes) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Please upload a handwritten or printed question paper image/PDF or paste question text.",
        },
        { status: 400 }
      );
    }

    if (uploadedFiles.length > MAX_FILES_COUNT) {
      return NextResponse.json(
        {
          success: false,
          message: `You can upload up to ${MAX_FILES_COUNT} pages/files at once.`,
        },
        { status: 400 }
      );
    }

    const attachmentParts: Array<ImagePart | FilePart> = [];
    const fileNames: string[] = [];

    for (const file of uploadedFiles) {
      if (file.size > MAX_FILE_SIZE_BYTES) {
        return NextResponse.json(
          {
            success: false,
            message: `File "${file.name}" exceeds the 15 MB upload limit.`,
          },
          { status: 400 }
        );
      }

      const mime = (file.type || "").toLowerCase();
      if (!ALLOWED_MIME_TYPES.has(mime)) {
        return NextResponse.json(
          {
            success: false,
            message:
              "Unsupported file type. Upload PNG, JPG, WebP images or PDF documents.",
          },
          { status: 400 }
        );
      }

      const name = file.name || "paper-page";
      fileNames.push(name);
      const fileBuffer = Buffer.from(await file.arrayBuffer());

      if (mime === "application/pdf") {
        attachmentParts.push({
          type: "file",
          data: fileBuffer,
          mediaType: "application/pdf",
          filename: name,
        });
      } else {
        attachmentParts.push({
          type: "image",
          image: fileBuffer,
          mediaType: mime,
        });
      }
    }

    const sourceFileName =
      fileNames.length > 0 ? fileNames.join(", ") : "pasted-text";

    const { provider, apiKey, model } = resolveAiProvider();
    if (provider !== "GEMINI") {
      return NextResponse.json(
        {
          success: false,
          message:
            "Paper OCR import requires GOOGLE_GENERATIVE_AI_API_KEY in .env.",
        },
        { status: 400 }
      );
    }

    const languageDirective =
      languageHint === "BN"
        ? "Primary script is Bangla (বাংলা). Preserve exact Bengali Unicode spelling and conjuncts (যুক্তবর্ণ). If English translations follow Bangla questions (bilingual exam), preserve both lines separated by \\n."
        : languageHint === "AR"
        ? "Primary script is Arabic (العربية). Preserve exact Arabic Unicode script including harakat/tashkeel (التشكيل) where present. Set detectedLanguage='AR' and detectedOptionLabelStyle='ARABIC_ABJAD' for أ/ب/ج/د options."
        : languageHint === "EN"
        ? "Primary script is English."
        : "Auto-detect whether the paper is Bangla (বাংলা), Arabic (العربية), English, or bilingual. Transcribe accurately in the original scripts; preserve harakat for Arabic and conjuncts for Bangla.";

    const systemPrompt = [
      "You are an expert OCR and Academic Question Paper Structuring AI.",
      "Read the attached exam paper image(s)/PDF(s) (handwritten or printed) carefully from top to bottom across all pages and extract EVERY header detail, instruction, section, question, option, sub-question, equation, and mark.",
      languageDirective,
      "Metadata extraction rules:",
      "- Extract `subjectName`, `subjectCode` (if shown, e.g. '211501'), `examTitle`, `paperSubtitle` (e.g. parenthesized course/paper name like '(স্বাধীন বাংলাদেশের অভ্যুদয়ের ইতিহাস)'), `examDate` (YYYY-MM-DD if visible), `durationMinutes` (convert hours like '1 Hour' -> 60 or '৪ ঘণ্টা' -> 240), `totalMarks` (e.g. 'Max. Marks: 40' -> 40, 'পূর্ণমান—৮০' -> 80), and `instructions[]`.",
      "- Detect numbering & option formatting from the paper: e.g. 'Q.1)' => detectedNumberPrefix='Q.', detectedNumberSuffix=')'; '১।' => detectedNumberPrefix='', detectedNumberSuffix='।'; options 'A. ... B. ...' => detectedOptionLabelStyle='UPPER_ALPHA', detectedOptionPunctuation='DOT', detectedMcqLayout='2-col'; '(ক)...' => detectedOptionLabelStyle='BANGLA_KA', detectedOptionPunctuation='PAREN'.",
      "Section & classification rules:",
      "- Extract section headers cleanly: `title` (e.g. 'SECTION A' or 'ক বিভাগ'), `subtitle` (e.g. '(যে কোনো দশটি প্রশ্নের উত্তর দাও)'), `sectionMarksLabel` (exact marks text like '[15 MARKS]' or 'মান—১×১০=১০'), `headerLayout` ('centered-stacked' if section title/subtitle/marks are centered vertically, else 'split'), and `showQuestionMarks` (false if marks are only declared at the section header and not beside each individual item/sub-question).",
      "- Multiple choice with options -> MCQ (put option body WITHOUT leading 'A.' / '(ক)' prefix inside option.text; set isCorrect=true only if marked, else false).",
      "- Grouped questions like '১। (ক) ... (খ) ... (গ) ...' OR Creative CQ stem + (a/b/c/d or ক/খ/গ/ঘ) sub-questions -> CREATIVE. If there is NO stem paragraph before (ক)..(ঠ), leave stem='' and questionText='' and place all lettered sub-items (ক, খ, গ, ...) inside subQuestions[] with exact label ('ক', 'খ', etc.) and prompt!",
      "- Standalone short written questions without MCQ options or sub-parts (e.g. 'What should be added to -7/3 to get 3/7?') -> SHORT_WRITTEN (or LONG_WRITTEN if 5+ marks).",
      "- Blank sentences -> FILL_IN_BLANKS; True/False -> TRUE_FALSE; 2-column match tables -> MATCHING.",
      "- Set recommendedColumns=1 for full-width MCQ lists (their options already use a 2x2 grid via detectedMcqLayout) or grouped/written sections; only use 2 if questions sit side-by-side in two newspaper columns.",
      "- Convert mathematical expressions cleanly when needed or preserve clean readable math notation ($...$ for inline KaTeX formulas/fractions/roots).",
      "Return ONLY structured JSON matching the schema.",
    ].join("\n");

    const promptText = [
      "Extract and structure the complete exam question paper across all attached page(s) into structured header metadata, sections, and questions.",
      rawNotes ? `Additional teacher notes/text:\n${rawNotes}` : "",
    ]
      .filter(Boolean)
      .join("\n\n");

    const contentParts: Array<{ type: "text"; text: string } | ImagePart | FilePart> = [
      { type: "text", text: promptText },
      ...attachmentParts,
    ];

    const googleProvider = createGoogleGenerativeAI({ apiKey });
    const candidateModels = Array.from(new Set([model, ...GEMINI_VISION_MODELS]));
    let extracted: ExtractedDocumentPayload | null = null;
    let usedModel = model;
    let usageStats = { promptTokens: 0, completionTokens: 0, totalTokens: 0 };
    let lastError: unknown = null;

    for (const candidateModel of candidateModels) {
      try {
        const res = await generateText({
          model: googleProvider(candidateModel),
          output: Output.object({ schema: handwritingExtractionSchema }),
          system: systemPrompt,
          messages: [{ role: "user", content: contentParts }],
          temperature: 0.15,
          maxRetries: 0,
        });

        extracted = res.output;
        usedModel = candidateModel;
        const promptTokens = Number(res.usage?.inputTokens || 0);
        const completionTokens = Number(res.usage?.outputTokens || 0);
        usageStats = {
          promptTokens,
          completionTokens,
          totalTokens: Number(res.usage?.totalTokens || promptTokens + completionTokens),
        };
        break;
      } catch (err) {
        lastError = err;
        if (!isRetryableVisionError(err)) {
          throw err;
        }
      }
    }

    if (!extracted) {
      throw lastError || new Error("Failed to extract question paper.");
    }

    const sections = mapExtractedToBuilderSections(extracted);
    const totalExtractedQuestions = sections.reduce(
      (sum, sec) => sum + sec.items.length,
      0
    );
    const computedMarks = sections.reduce(
      (sum, sec) =>
        sum + sec.items.reduce((sSum, item) => sSum + (Number(item.marks) || 0), 0),
      0
    );

    const normalizedDate = normalizeExamDate(extracted.examDate);

    const stylePatch: Partial<TypographyStyleConfig> = {
      ...(extracted.detectedNumberPrefix !== undefined
        ? { numberPrefix: extracted.detectedNumberPrefix }
        : {}),
      ...(extracted.detectedNumberSuffix !== undefined
        ? { numberSuffix: extracted.detectedNumberSuffix }
        : {}),
      ...(extracted.detectedOptionLabelStyle
        ? { optionLabelStyle: extracted.detectedOptionLabelStyle as OptionLabelStyle }
        : {}),
      ...(extracted.detectedOptionPunctuation
        ? { optionPunctuation: extracted.detectedOptionPunctuation as OptionPunctuation }
        : {}),
      ...(extracted.detectedMcqLayout
        ? { mcqLayout: extracted.detectedMcqLayout as McqOptionLayout }
        : {}),
    };

    await recordAiUsageLog({
      tenantId: caller.tenantId,
      userId: caller.userId,
      feature: "QUESTION_PAPER",
      model: usedModel,
      promptTokens: usageStats.promptTokens,
      completionTokens: usageStats.completionTokens,
      totalTokens: usageStats.totalTokens,
    });

    await createAuditLog({
      tenantId: caller.tenantId,
      actorId: caller.userId,
      actorName: caller.userName,
      actorRole: caller.role,
      action: "CREATE",
      module: "ACADEMICS",
      entityType: "QuestionPaperImport",
      severity: "INFO",
      summary: `Imported question paper (${sourceFileName}): ${sections.length} section(s), ${totalExtractedQuestions} question(s)`,
      newValues: {
        sourceFileName,
        pagesCount: uploadedFiles.length,
        detectedLanguage: extracted.detectedLanguage,
        sectionsCount: sections.length,
        questionCount: totalExtractedQuestions,
        totalMarks: extracted.totalMarks || computedMarks,
        model: usedModel,
      },
      request,
    });

    return NextResponse.json({
      success: true,
      message: `Extracted ${totalExtractedQuestions} question block(s) across ${sections.length} section(s)!`,
      data: {
        detectedLanguage: extracted.detectedLanguage,
        metadataPatch: {
          ...(extracted.title ? { title: extracted.title } : {}),
          ...(extracted.examTitle ? { examTitle: extracted.examTitle } : {}),
          ...(extracted.paperSubtitle !== undefined
            ? { paperSubtitle: extracted.paperSubtitle }
            : {}),
          ...(extracted.subjectName ? { subjectName: extracted.subjectName } : {}),
          ...(extracted.subjectCode ? { subjectCode: extracted.subjectCode } : {}),
          ...(normalizedDate ? { examDate: normalizedDate } : {}),
          ...(extracted.durationMinutes
            ? { durationMinutes: extracted.durationMinutes }
            : {}),
          targetFullMarks: extracted.totalMarks || computedMarks || 10,
          language: extracted.detectedLanguage,
          ...(extracted.instructions.length > 0
            ? { instructions: extracted.instructions }
            : {}),
        },
        stylePatch,
        sections,
        stats: {
          sectionsCount: sections.length,
          questionCount: totalExtractedQuestions,
          computedMarks,
        },
      },
    });
  } catch (error) {
    const err = getErrorStatusAndMessage(error);
    return NextResponse.json(
      { success: false, message: err.message },
      { status: err.status }
    );
  }
}
