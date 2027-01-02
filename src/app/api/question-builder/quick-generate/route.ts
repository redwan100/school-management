import { NextResponse } from "next/server";
import { z } from "zod";
import {
  assertTenantAiQuota,
  generateStructuredObject,
  getErrorStatusAndMessage,
  getTenantAiUsageSnapshot,
  recordAiUsageLog,
  resolveEducationAiCaller,
} from "@/lib/ai/education-assistant";
import { createAuditLog } from "@/lib/audit";
import { createBuilderId } from "@/features/question-paper-builder/schemas/paper.schema";
import type {
  PaperLanguage,
  PaperSection,
  QuestionDifficulty,
  QuestionItem,
  QuestionItemType,
} from "@/features/question-paper-builder/types/paper.types";
import { estimateRecommendedPages } from "@/features/question-paper-builder/utils/quick-blueprints";

export const dynamic = "force-dynamic";

const quickCountsSchema = z
  .object({
    mcq: z.number().int().min(0).max(50).default(0),
    short: z.number().int().min(0).max(30).default(0),
    long: z.number().int().min(0).max(15).default(0),
    creative: z.number().int().min(0).max(15).default(0),
    fillInBlanks: z.number().int().min(0).max(30).default(0),
    trueFalse: z.number().int().min(0).max(30).default(0),
    matching: z.number().int().min(0).max(10).default(0),
  })
  .refine(
    (c) =>
      c.mcq +
        c.short +
        c.long +
        c.creative +
        c.fillInBlanks +
        c.trueFalse +
        c.matching >
      0,
    { message: "Select at least one question to generate." }
  );

const quickMarksSchema = z.object({
  mcq: z.number().min(0.5).max(10).default(1),
  short: z.number().min(0.5).max(20).default(2),
  long: z.number().min(1).max(30).default(5),
  creative: z.number().min(1).max(30).default(10),
  fillInBlanks: z.number().min(0.5).max(10).default(1),
  trueFalse: z.number().min(0.5).max(10).default(1),
  matching: z.number().min(1).max(20).default(4),
});

const quickGenerateInputSchema = z.object({
  tenantId: z.string().optional().nullable(),
  className: z.string().trim().min(1, "Class name is required").max(80),
  gradeNumber: z.number().int().min(0).max(12).optional(),
  subjectName: z.string().trim().min(1, "Subject name is required").max(120),
  examTitle: z.string().trim().max(200).optional(),
  topic: z.string().trim().min(2, "Syllabus or topic is required").max(400),
  language: z.enum(["EN", "BN", "AR"]).default("EN"),
  difficulty: z.enum(["EASY", "MEDIUM", "HARD", "MIXED"]).default("MEDIUM"),
  durationMinutes: z.number().int().min(10).max(360).default(60),
  includeAnswerLines: z.boolean().default(false),
  counts: quickCountsSchema,
  marksPerType: quickMarksSchema.optional(),
  additionalNotes: z.string().trim().max(500).optional(),
});

const quickGeneratedOutputSchema = z.object({
  paperTitle: z.string().min(1),
  examHeading: z.string().min(1),
  instructions: z.array(z.string().min(1)).min(1).max(6),
  sections: z
    .array(
      z.object({
        title: z.string().min(1),
        subtitle: z.string().optional().default(""),
        instructions: z.string().optional().default(""),
        questionType: z.enum([
          "MCQ",
          "CREATIVE",
          "SHORT_WRITTEN",
          "LONG_WRITTEN",
          "FILL_IN_BLANKS",
          "TRUE_FALSE",
          "MATCHING",
        ]),
        items: z
          .array(
            z.object({
              stem: z.string().optional().default(""),
              questionText: z.string().min(1),
              marks: z.number().min(0.5).max(100),
              options: z
                .array(
                  z.object({
                    text: z.string().min(1),
                    isCorrect: z.boolean().default(false),
                  })
                )
                .optional()
                .default([]),
              subQuestions: z
                .array(
                  z.object({
                    label: z.string().min(1),
                    prompt: z.string().min(1),
                    marks: z.number().min(0.5).max(50),
                    answer: z.string().default(""),
                  })
                )
                .optional()
                .default([]),
              acceptedAnswers: z.array(z.string()).optional().default([]),
              correctBoolean: z.boolean().optional(),
              matchingPairs: z
                .array(
                  z.object({
                    left: z.string().min(1),
                    right: z.string().min(1),
                  })
                )
                .optional()
                .default([]),
              explanation: z.string().optional().default(""),
            })
          )
          .min(1),
      })
    )
    .min(1),
});

function resolveGradeCalibration(gradeNumber: number | undefined, className: string): string {
  const lower = className.toLowerCase();
  let inferred = gradeNumber;
  if (inferred === undefined) {
    const match = lower.match(/\b(1[0-2]|[1-9])\b/);
    if (match) inferred = Number(match[1]);
    else if (lower.includes("nursery") || lower.includes("kg") || lower.includes("play")) {
      inferred = 0;
    }
  }

  if (inferred !== undefined && inferred <= 2) {
    return "Grade Calibration (Early / Class 1–2): Use very short, joyful, child-friendly sentences, everyday familiar objects (fruits, animals, numbers, simple words), basic phonics, and 1-step arithmetic. Zero jargon.";
  }
  if (inferred !== undefined && inferred <= 5) {
    return "Grade Calibration (Primary Class 3–5): Use clear age-appropriate primary-school vocabulary, concrete concepts, practical short problems, clear fill-in-the-blanks, and approachable matching exercises.";
  }
  if (inferred !== undefined && inferred <= 8) {
    return "Grade Calibration (Junior High Class 6–8): Use standard middle-school academic depth, balanced conceptual and application MCQs, and structured creative scenarios where requested.";
  }
  return "Grade Calibration (Secondary / Higher Secondary Class 9–12): Use board-examination rigor, analytical multi-step problems, proper technical terminology, and clean KaTeX math notation ($...$) where appropriate.";
}

export async function POST(request: Request) {
  try {
    const rawBody = await request.json();
    const input = quickGenerateInputSchema.parse(rawBody);
    const caller = await resolveEducationAiCaller(request, input.tenantId);

    await assertTenantAiQuota(caller.tenantId);

    const marksPerType = {
      mcq: input.marksPerType?.mcq ?? 1,
      short: input.marksPerType?.short ?? 2,
      long: input.marksPerType?.long ?? 5,
      creative: input.marksPerType?.creative ?? 10,
      fillInBlanks: input.marksPerType?.fillInBlanks ?? 1,
      trueFalse: input.marksPerType?.trueFalse ?? 1,
      matching: input.marksPerType?.matching ?? 4,
    };

    const totalMarks =
      input.counts.mcq * marksPerType.mcq +
      input.counts.short * marksPerType.short +
      input.counts.long * marksPerType.long +
      input.counts.creative * marksPerType.creative +
      input.counts.fillInBlanks * marksPerType.fillInBlanks +
      input.counts.trueFalse * marksPerType.trueFalse +
      input.counts.matching * marksPerType.matching;

    const isBn = input.language === "BN";
    const isAr = input.language === "AR";
    const langDirective = isAr
      ? "Write ALL headings, instructions, stems, questions, options, matching pairs, and answers in accurate, clear academic Arabic (العربية) with helpful harakat/tashkeel where appropriate."
      : isBn
      ? "Write ALL headings, instructions, stems, questions, options, matching pairs, and answers in natural, accurate academic Bangla (বাংলা)."
      : "Write ALL headings, instructions, stems, questions, options, matching pairs, and answers in clear, formal academic English.";

    const sectionSpecs: string[] = [];
    if (input.counts.mcq > 0) {
      sectionSpecs.push(
        `- questionType "MCQ": Exactly ${input.counts.mcq} items, ${marksPerType.mcq} marks each. Each MCQ MUST have 4 distinct options[] with exactly 1 isCorrect=true and brief explanation.`
      );
    }
    if (input.counts.fillInBlanks > 0) {
      sectionSpecs.push(
        `- questionType "FILL_IN_BLANKS": Exactly ${input.counts.fillInBlanks} items, ${marksPerType.fillInBlanks} marks each. Put _____ in questionText and acceptedAnswers[].`
      );
    }
    if (input.counts.trueFalse > 0) {
      sectionSpecs.push(
        `- questionType "TRUE_FALSE": Exactly ${input.counts.trueFalse} items, ${marksPerType.trueFalse} marks each. Set correctBoolean true/false cleanly.`
      );
    }
    if (input.counts.matching > 0) {
      sectionSpecs.push(
        `- questionType "MATCHING": Exactly ${input.counts.matching} item(s), ${marksPerType.matching} marks each. Each item MUST have 4 to 5 matchingPairs[] ({left, right}).`
      );
    }
    if (input.counts.short > 0) {
      sectionSpecs.push(
        `- questionType "SHORT_WRITTEN": Exactly ${input.counts.short} items, ${marksPerType.short} marks each. Concise age-appropriate short questions + expected answer in explanation.`
      );
    }
    if (input.counts.creative > 0) {
      sectionSpecs.push(
        `- questionType "CREATIVE": Exactly ${input.counts.creative} items, ${marksPerType.creative} marks each. Put rich stem/scenario in stem, and subQuestions[] labeled ${
          isAr ? "أ, ب, ج, د" : isBn ? "ক, খ, গ, ঘ" : "a, b, c, d"
        } whose sub-marks sum to ${marksPerType.creative}.`
      );
    }
    if (input.counts.long > 0) {
      sectionSpecs.push(
        `- questionType "LONG_WRITTEN": Exactly ${input.counts.long} items, ${marksPerType.long} marks each. Thorough essay/descriptive questions.`
      );
    }

    const systemPrompt = [
      "You are an expert Curriculum Designer & Examination Paper Builder for Classes 1 through 12.",
      resolveGradeCalibration(input.gradeNumber, input.className),
      langDirective,
      `Difficulty Level: ${input.difficulty}.`,
      "Use clean KaTeX math ($...$) ONLY when writing algebraic/fractional/scientific formulas; keep simple primary arithmetic readable directly.",
      "Ensure the exact counts and marks match the blueprint requested.",
      "Return ONLY valid structured JSON matching the schema.",
    ].join("\n");

    const userPrompt = [
      `Class / Grade: ${input.className}`,
      `Subject: ${input.subjectName}`,
      input.examTitle ? `Exam Title: ${input.examTitle}` : "",
      `Syllabus / Chapter / Topic: ${input.topic}`,
      `Duration: ${input.durationMinutes} minutes`,
      `Target Total Marks: ${totalMarks}`,
      input.additionalNotes ? `Teacher Notes: ${input.additionalNotes}` : "",
      "",
      "Required Sections & Exact Counts:",
      ...sectionSpecs,
    ]
      .filter(Boolean)
      .join("\n");

    const result = await generateStructuredObject({
      schema: quickGeneratedOutputSchema,
      schemaName: "express_question_paper",
      systemPrompt,
      userPrompt,
    });

    await recordAiUsageLog({
      tenantId: caller.tenantId,
      userId: caller.userId,
      feature: "QUESTION_PAPER",
      model: result.model,
      promptTokens: result.promptTokens,
      completionTokens: result.completionTokens,
      totalTokens: result.totalTokens,
    });

    const lang: PaperLanguage = input.language;
    const sections: PaperSection[] = result.object.sections.map((sec, sIdx) => {
      const items: QuestionItem[] = sec.items.map((raw, qIdx) => {
        const qType = sec.questionType as QuestionItemType;
        const cqMarks =
          qType === "CREATIVE" && raw.subQuestions.length > 0
            ? raw.subQuestions.reduce((sum, s) => sum + (Number(s.marks) || 0), 0)
            : Number(raw.marks) || 1;

        const base: QuestionItem = {
          id: createBuilderId("q"),
          order: qIdx,
          type: qType,
          stemHtml: qType === "CREATIVE" ? raw.stem || raw.questionText : undefined,
          questionHtml: raw.questionText,
          marks: cqMarks,
          difficulty: input.difficulty as QuestionDifficulty,
          chapter: input.topic,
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
                  { text: isAr ? "أ" : isBn ? "ক" : "Option A", isCorrect: true },
                  { text: isAr ? "ب" : isBn ? "খ" : "Option B", isCorrect: false },
                  { text: isAr ? "ج" : isBn ? "গ" : "Option C", isCorrect: false },
                  { text: isAr ? "د" : isBn ? "ঘ" : "Option D", isCorrect: false },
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
          base.creative = {
            subLabelStyle: isAr
              ? "ARABIC_ABJAD"
              : isBn
              ? "BANGLA_KA"
              : "LOWER_ALPHA",
            subQuestions: raw.subQuestions.map((sub) => ({
              id: createBuilderId("sub"),
              label: sub.label,
              promptHtml: sub.prompt,
              marks: Number(sub.marks) || 1,
              answerHtml: sub.answer || "",
            })),
          };
        } else if (qType === "SHORT_WRITTEN" || qType === "LONG_WRITTEN") {
          base.written = {
            showAnswerLines: input.includeAnswerLines,
            lineStyle: "ruled",
            lineCount: qType === "LONG_WRITTEN" ? 5 : 3,
            blankSpaceMm: qType === "LONG_WRITTEN" ? 18 : 10,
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
            pairs: raw.matchingPairs.map((p) => ({
              id: createBuilderId("pair"),
              leftHtml: p.left,
              rightHtml: p.right,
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
        columnCount: 1,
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

    const totalQuestions = sections.reduce((sum, s) => sum + s.items.length, 0);
    const recommendedPages = estimateRecommendedPages(input.counts);

    await createAuditLog({
      tenantId: caller.tenantId,
      actorId: caller.userId,
      actorName: caller.userName,
      actorRole: caller.role,
      action: "CREATE",
      module: "ACADEMICS",
      entityType: "QuickExamPaper",
      severity: "INFO",
      summary: `Express-generated ${input.className} ${input.subjectName} exam (${totalQuestions} questions, ${totalMarks} marks)`,
      newValues: {
        className: input.className,
        subjectName: input.subjectName,
        topic: input.topic,
        language: lang,
        totalMarks,
        model: result.model,
      },
      request,
    });

    const quota = await getTenantAiUsageSnapshot(caller.tenantId);

    return NextResponse.json({
      success: true,
      message: `Generated ${totalQuestions} ${input.className} questions across ${sections.length} section(s)!`,
      data: {
        metadataPatch: {
          title: result.object.paperTitle,
          examTitle: input.examTitle || result.object.examHeading,
          className: input.className,
          subjectName: input.subjectName,
          chapterTag: input.topic,
          durationMinutes: input.durationMinutes,
          targetFullMarks: totalMarks,
          language: lang,
          difficulty: input.difficulty as QuestionDifficulty,
          instructions: result.object.instructions,
        },
        sections,
        recommendedPages,
        quota,
      },
    });
  } catch (error) {
    const err = getErrorStatusAndMessage(error);
    return NextResponse.json(
      { success: false, message: err.message, ...(err.details || {}) },
      { status: err.status }
    );
  }
}
