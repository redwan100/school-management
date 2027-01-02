import type { StructuredQuestionPaper } from "@/lib/ai/education-assistant";
import {
  createBuilderId,
  createDefaultHeaderBlocks,
  createDefaultLayoutConfig,
} from "../schemas/paper.schema";
import type {
  PaperLanguage,
  PaperSection,
  QuestionDifficulty,
  QuestionItem,
  QuestionItemType,
  QuestionPaperDocument,
} from "../types/paper.types";

function mapSectionType(aiType: string): QuestionItemType {
  switch (aiType) {
    case "MCQ":
      return "MCQ";
    case "CREATIVE":
      return "CREATIVE";
    case "FILL_IN_BLANKS":
      return "FILL_IN_BLANKS";
    case "SHORT":
    default:
      return "SHORT_WRITTEN";
  }
}

export function convertAiPaperToBuilderDocument(input: {
  id?: string;
  title: string;
  topic?: string;
  language?: PaperLanguage;
  difficulty?: QuestionDifficulty;
  totalMarks: number;
  durationMinutes: number;
  classId: string;
  className: string;
  subjectId: string;
  subjectName: string;
  subjectCode?: string | null;
  schoolName?: string;
  schoolAddress?: string;
  schoolLogoUrl?: string | null;
  status?: "DRAFT" | "FINALIZED";
  instructions?: string[];
  sections: StructuredQuestionPaper["sections"];
}): QuestionPaperDocument {
  const language: PaperLanguage = input.language || "EN";
  const isBn = language === "BN";
  const isAr = language === "AR";
  const schoolName = input.schoolName || "Institution Name";

  const sections: PaperSection[] = (input.sections || []).map((sec, sIdx) => {
    const mappedType = mapSectionType(sec.questionType);
    const items: QuestionItem[] = (sec.questions || []).map((q, qIdx) => {
      const normalizedCorrect = (q.correctAnswer || "").trim().toLowerCase();
      return {
        id: createBuilderId("q"),
        order: qIdx,
        type: mappedType,
        stemHtml: mappedType === "CREATIVE" ? q.questionText : undefined,
        questionHtml: q.questionText,
        marks: Number(q.marks || sec.marksPerQuestion || 1),
        allowBreakInside: false,
        media: [],
        table: null,
        mcq:
          mappedType === "MCQ"
            ? {
                allowMultipleCorrect: false,
                shuffleOptions: true,
                options: (q.options || []).map((opt) => ({
                  id: createBuilderId("opt"),
                  textHtml: opt,
                  isCorrect: opt.trim().toLowerCase() === normalizedCorrect,
                })),
              }
            : undefined,
        creative:
          mappedType === "CREATIVE"
            ? {
                subLabelStyle: isAr
                  ? "ARABIC_ABJAD"
                  : isBn
                  ? "BANGLA_KA"
                  : "LOWER_ALPHA",
                subQuestions: (q.subQuestions || []).map((sub) => ({
                  id: createBuilderId("sub"),
                  label: sub.label,
                  promptHtml: sub.prompt,
                  marks: Number(sub.marks || 1),
                  answerHtml: sub.answer || "",
                })),
              }
            : undefined,
        written:
          mappedType === "SHORT_WRITTEN"
            ? {
                showAnswerLines: false,
                lineStyle: "ruled",
                lineCount: 3,
                blankSpaceMm: 10,
              }
            : undefined,
        fillInBlanks:
          mappedType === "FILL_IN_BLANKS"
            ? {
                acceptedAnswers: q.correctAnswer ? [q.correctAnswer] : [],
                showWordBank: false,
                wordBank: [],
              }
            : undefined,
        answerExplanationHtml: q.explanation || q.correctAnswer || "",
      };
    });

    return {
      id: createBuilderId("sec"),
      order: sIdx,
      title: sec.sectionTitle,
      subtitle: "",
      instructions: "",
      columnCount: mappedType === "MCQ" ? 2 : 1,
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

  return {
    schemaVersion: "2.0",
    status: input.status || "DRAFT",
    metadata: {
      paperId: input.id,
      title: input.title,
      schoolName,
      schoolAddress: input.schoolAddress || "",
      schoolLogoUrl: input.schoolLogoUrl || null,
      examTitle: input.title,
      classId: input.classId,
      className: input.className,
      subjectId: input.subjectId,
      subjectName: input.subjectName,
      subjectCode: input.subjectCode || "",
      chapterTag: input.topic || "",
      examDate: new Date().toISOString().slice(0, 10),
      durationMinutes: input.durationMinutes || 60,
      targetFullMarks: input.totalMarks || 50,
      passMarks: null,
      setCode: "A",
      language,
      difficulty: input.difficulty || "MIXED",
      instructions: Array.isArray(input.instructions) ? input.instructions : [],
      studentInfoFields: isBn
        ? ["নাম", "রোল নং", "রেজিঃ নং"]
        : ["Student Name", "Roll No", "Reg. No"],
    },
    layoutConfig: createDefaultLayoutConfig(language, schoolName),
    headerBlocks: createDefaultHeaderBlocks(),
    sections:
      sections.length > 0
        ? sections
        : [
            {
              id: createBuilderId("sec"),
              order: 0,
              title: isAr ? "القسم الأول" : isBn ? "ক বিভাগ" : "Section A",
              numberingMode: "RESTART_PER_SECTION",
              items: [],
            },
          ],
    updatedAtIso: new Date().toISOString(),
  };
}

export function isBuilderV2Document(value: unknown): value is QuestionPaperDocument {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const candidate = value as { schemaVersion?: unknown; sections?: unknown; metadata?: unknown };
  return (
    candidate.schemaVersion === "2.0" &&
    Array.isArray(candidate.sections) &&
    Boolean(candidate.metadata)
  );
}
