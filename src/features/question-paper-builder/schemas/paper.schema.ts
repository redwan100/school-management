import { z } from "zod";
import type {
  ContentBlockKind,
  HandwritingExportConfig,
  HeaderBlock,
  PaperLanguage,
  PaperLayoutConfig,
  PaperSection,
  QuestionItem,
  QuestionItemType,
  QuestionPaperDocument,
  TypographyStyleConfig,
} from "../types/paper.types";

const dividerStyleEnum = z.enum(["none", "solid", "dashed", "double", "dotted"]);

export const typographyStyleConfigSchema = z.object({
  fontFamily: z.enum([
    "geist",
    "noto-bengali",
    "hind-siliguri",
    "amiri",
    "amiri-quran",
    "scheherazade",
    "noto-arabic",
    "serif",
    "times",
  ]),
  fontSizePt: z.number().min(7).max(24),
  lineHeight: z.number().min(1).max(2.6),
  spaceBeforeMm: z.number().min(0).max(25),
  spaceAfterMm: z.number().min(0).max(25),
  optionIndentMm: z.number().min(0).max(25),
  optionGapXMm: z.number().min(0).max(20),
  optionGapYMm: z.number().min(0).max(20),
  stemAlign: z.enum(["left", "center", "right", "justify"]),
  questionTextAlign: z.enum(["left", "center", "right", "justify"]),
  optionTextAlign: z.enum(["left", "center", "right", "justify"]),
  instructionAlign: z.enum(["left", "center", "right", "justify"]),
  textDirection: z.enum(["auto", "ltr", "rtl"]).optional(),
  marksPosition: z.enum([
    "FLUSH_RIGHT_FIRST_LINE",
    "FLUSH_RIGHT_LAST_LINE",
    "FIXED_RIGHT_COLUMN",
    "INLINE_PARENTHESES",
  ]),
  mcqLayout: z.enum(["1-col", "2-col", "4-col", "auto"]),
  mcqColumnFlow: z.enum(["row", "col"]).optional(),
  optionLabelStyle: z.enum([
    "UPPER_ALPHA",
    "LOWER_ALPHA",
    "NUMERIC",
    "ROMAN",
    "BANGLA_KA",
    "ARABIC_ABJAD",
  ]),
  optionPunctuation: z.enum(["PAREN", "DOT", "RIGHT_PAREN", "CIRCLE"]).optional(),
  numberPrefix: z.string().max(24),
  numberSuffix: z.string().max(12),
  textColor: z.string().max(40).optional(),
  questionBorderStyle: z
    .enum(["none", "full-box", "dashed-box", "dotted-box", "double-box", "left-accent", "bottom-rule"])
    .optional(),
  questionBorderColor: z.string().max(40).optional(),
  questionBorderWidthPx: z.number().min(1).max(8).optional(),
  questionBorderRadiusPx: z.number().min(0).max(24).optional(),
  questionBackgroundColor: z.string().max(40).optional(),
  questionPaddingMm: z.number().min(0).max(16).optional(),
});

export const questionStyleOverrideSchema = typographyStyleConfigSchema.partial();

export const paperLayoutConfigSchema = z.object({
  pageSize: z.enum(["A4", "LEGAL", "LETTER", "CUSTOM"]),
  customSizeMm: z
    .object({
      width: z.number().min(100).max(600),
      height: z.number().min(100).max(600),
    })
    .optional(),
  orientation: z.enum(["portrait", "landscape"]),
  marginsMm: z.object({
    top: z.number().min(4).max(50),
    right: z.number().min(4).max(50),
    bottom: z.number().min(4).max(50),
    left: z.number().min(4).max(50),
  }),
  pageCount: z.number().int().min(1).max(30).optional(),
  zoom: z.number().min(0.4).max(1.8),
  paperBackground: z.string().max(40).optional(),
  inkColor: z.string().max(40).optional(),
  columnCount: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  columnGapMm: z.number().min(2).max(25),
  columnDivider: z.boolean(),
  columnDividerWidthPx: z.number().min(1).max(8).optional(),
  columnDividerColor: z.string().max(40).optional(),
  columnDividerStyle: z.enum(["solid", "dashed", "dotted", "double"]).optional(),
  borderFrame: z.object({
    enabled: z.boolean(),
    style: z.enum(["solid", "double", "dashed", "dotted"]),
    thicknessPx: z.number().min(1).max(8),
    color: z.string().min(1).max(40),
    insetMm: z.number().min(2).max(25),
    radiusPx: z.number().min(0).max(24).optional(),
    innerBorder: z.boolean().optional(),
  }),
  pageNumbering: z.object({
    enabled: z.boolean(),
    format: z.enum(["PAGE_X_OF_Y", "PAGE_X"]),
    align: z.enum(["left", "center", "right"]),
    customText: z.string().max(240).optional(),
    fontSizePt: z.number().min(7).max(16).optional(),
    topDivider: dividerStyleEnum.optional(),
    topDividerWidthPx: z.number().min(1).max(8).optional(),
    topDividerColor: z.string().max(40).optional(),
  }),
  watermark: z.object({
    enabled: z.boolean(),
    mode: z.enum(["TEXT", "LOGO"]),
    text: z.string().max(120),
    imageUrl: z.string().nullable().optional(),
    opacity: z.number().min(0.02).max(0.45),
    angleDeg: z.number().min(-90).max(90),
    fontSizePt: z.number().min(16).max(96).optional(),
    color: z.string().max(40).optional(),
    logoSizePx: z.number().min(60).max(480).optional(),
  }),
  defaults: typographyStyleConfigSchema,
  headerStyle: z
    .object({
      marginTopMm: z.number().min(0).max(40).optional(),
      marginBottomMm: z.number().min(0).max(40).optional(),
      paddingTopMm: z.number().min(0).max(30).optional(),
      paddingRightMm: z.number().min(0).max(30).optional(),
      paddingBottomMm: z.number().min(0).max(30).optional(),
      paddingLeftMm: z.number().min(0).max(30).optional(),
      backgroundColor: z.string().max(40).optional(),
      borderStyle: dividerStyleEnum.optional(),
      borderColor: z.string().max(40).optional(),
      borderWidthPx: z.number().min(1).max(8).optional(),
      borderRadiusPx: z.number().min(0).max(24).optional(),
    })
    .optional(),
  handwritingConfig: z
    .object({
      lineStyle: z.enum(["ruled", "dotted", "notebook", "blank"]),
      lineSpacingMm: z.number().min(5).max(16),
      lineColor: z.string().max(40),
      showMarginLine: z.boolean(),
      showQuestionPrompt: z.boolean(),
      showGradingBoxes: z.boolean(),
      linesPerMark: z.number().min(1).max(6),
      includeTeacherSummaryBox: z.boolean(),
    })
    .optional(),
});

export const headerBlockSchema = z.object({
  id: z.string().min(1),
  type: z.enum([
    "SCHOOL_LOGO",
    "SCHOOL_NAME",
    "SCHOOL_ADDRESS",
    "EXAM_TITLE",
    "CLASS_META",
    "SUBJECT_META",
    "CLASS_SUBJECT_META",
    "TIME_MARKS_STRIP",
    "SET_CODE_BADGE",
    "STUDENT_INFO_STRIP",
    "GENERAL_INSTRUCTIONS",
    "CUSTOM_NOTE",
    "HEADER_DIVIDER",
  ]),
  visible: z.boolean(),
  order: z.number().int().min(0),
  align: z.enum(["left", "center", "right"]),
  fontSizePt: z.number().min(7).max(32),
  fontWeight: z.enum(["normal", "medium", "semibold", "bold"]),
  marginTopMm: z.number().min(0).max(20).optional(),
  marginBottomMm: z.number().min(0).max(20),
  bottomDivider: dividerStyleEnum,
  dividerColor: z.string().max(40).optional(),
  dividerThicknessPx: z.number().min(1).max(8).optional(),
  textColor: z.string().max(40).optional(),
  backgroundColor: z.string().max(40).optional(),
  borderBox: z.boolean().optional(),
  borderStyle: z.enum(["solid", "dashed", "dotted", "double"]).optional(),
  borderWidthPx: z.number().min(1).max(8).optional(),
  borderColor: z.string().max(40).optional(),
  paddingMm: z.number().min(0).max(12).optional(),
  paddingXMm: z.number().min(0).max(16).optional(),
  layoutCols: z.enum(["inline", "1", "2", "3"]).optional(),
  customText: z.string().max(400).optional(),
});

export const questionItemSchema = z.object({
  id: z.string().min(1),
  order: z.number().int().min(0),
  type: z.enum([
    "MCQ",
    "CREATIVE",
    "SHORT_WRITTEN",
    "LONG_WRITTEN",
    "FILL_IN_BLANKS",
    "TRUE_FALSE",
    "MATCHING",
    "CONTENT_BLOCK",
  ]),
  stemHtml: z.string().optional(),
  questionHtml: z.string(),
  marks: z.number().min(0).max(200),
  difficulty: z.enum(["EASY", "MEDIUM", "HARD", "MIXED"]).optional(),
  chapter: z.string().max(200).optional(),
  allowBreakInside: z.boolean().default(false),
  lockShuffleOrder: z.boolean().optional(),
  media: z
    .array(
      z.object({
        id: z.string().min(1),
        url: z.string().min(1),
        widthPercent: z.number().min(10).max(100),
        aspectLocked: z.boolean(),
        caption: z.string().max(200).optional(),
        align: z.enum(["left", "center", "right", "float-left", "float-right"]),
        borderEnabled: z.boolean().optional(),
        borderColor: z.string().max(40).optional(),
      })
    )
    .default([]),
  table: z
    .object({
      headers: z.array(z.string()),
      rows: z.array(z.array(z.string())),
      bordered: z.boolean(),
      borderColor: z.string().max(40).optional(),
    })
    .nullable()
    .optional(),
  mcq: z
    .object({
      allowMultipleCorrect: z.boolean(),
      shuffleOptions: z.boolean(),
      statements: z
        .array(
          z.object({
            id: z.string().min(1),
            textHtml: z.string(),
          })
        )
        .optional(),
      statementLabelStyle: z
        .enum([
          "UPPER_ALPHA",
          "LOWER_ALPHA",
          "NUMERIC",
          "ROMAN",
          "BANGLA_KA",
          "ARABIC_ABJAD",
        ])
        .optional(),
      closingPromptHtml: z.string().optional(),
      options: z.array(
        z.object({
          id: z.string().min(1),
          textHtml: z.string(),
          isCorrect: z.boolean(),
        })
      ),
    })
    .optional(),
  creative: z
    .object({
      subLabelStyle: z.enum([
        "UPPER_ALPHA",
        "LOWER_ALPHA",
        "NUMERIC",
        "ROMAN",
        "BANGLA_KA",
        "ARABIC_ABJAD",
      ]),
      subLayout: z.enum(["1-col", "2-col", "4-col", "auto"]).optional(),
      subPunctuation: z.enum(["PAREN", "DOT", "RIGHT_PAREN"]).optional(),
      subQuestions: z.array(
        z.object({
          id: z.string().min(1),
          label: z.string().min(1),
          promptHtml: z.string(),
          marks: z.number().min(0).max(100),
          showMarks: z.boolean().optional(),
          answerHtml: z.string(),
          markingRubric: z.string().optional(),
        })
      ),
    })
    .optional(),
  written: z
    .object({
      showAnswerLines: z.boolean(),
      lineStyle: z.enum(["ruled", "dotted", "blank"]),
      lineCount: z.number().int().min(1).max(30),
      blankSpaceMm: z.number().min(0).max(180),
      lineColor: z.string().max(40).optional(),
    })
    .optional(),
  fillInBlanks: z
    .object({
      acceptedAnswers: z.array(z.string()),
      showWordBank: z.boolean(),
      wordBank: z.array(z.string()),
    })
    .optional(),
  trueFalse: z
    .object({
      correctValue: z.boolean(),
    })
    .optional(),
  matching: z
    .object({
      leftHeader: z.string(),
      rightHeader: z.string(),
      leftColumnWidthPct: z.number().min(20).max(80),
      showBorders: z.boolean(),
      borderColor: z.string().max(40).optional(),
      shuffleRightColumn: z.boolean(),
      pairs: z.array(
        z.object({
          id: z.string().min(1),
          leftHtml: z.string(),
          rightHtml: z.string(),
        })
      ),
    })
    .optional(),
  contentBlock: z
    .object({
      kind: z.enum([
        "TEXT",
        "HEADING",
        "DIVIDER",
        "SPACER",
        "CALLOUT",
        "TWO_COLUMN",
        "IMAGE",
        "SIGNATURE_STRIP",
        "PAGE_BREAK",
      ]),
      rightHtml: z.string().optional(),
      dividerStyle: dividerStyleEnum.optional(),
      dividerColor: z.string().max(40).optional(),
      dividerThicknessPx: z.number().min(1).max(12).optional(),
      spacerMm: z.number().min(1).max(120).optional(),
      columnSplitPct: z.number().min(20).max(80).optional(),
      badgeText: z.string().max(80).optional(),
    })
    .optional(),
  answerExplanationHtml: z.string().optional(),
  showMarks: z.boolean().optional(),
  inlineSectionHeading: z.string().max(240).optional(),
  inlineHeadingAlign: z.enum(["left", "center", "right", "justify"]).optional(),
  pageNumber: z.number().int().min(1).max(30).optional(),
  startOnNewPage: z.boolean().optional(),
  customNumberLabel: z.string().max(32).optional(),
  marksLabelOverride: z.string().max(40).optional(),
  marksBadgeStyle: z
    .enum(["bracket", "paren", "plain", "pill", "box"])
    .optional(),
  marksBadgeColor: z.string().max(40).optional(),
  handwritingLinesOverride: z.number().int().min(1).max(40).optional(),
  styleOverrides: questionStyleOverrideSchema.optional(),
  sourceBankId: z.string().nullable().optional(),
});

export const paperSectionSchema = z.object({
  id: z.string().min(1),
  order: z.number().int().min(0),
  title: z.string().min(1).max(240),
  subtitle: z.string().max(300).optional(),
  instructions: z.string().max(600).optional(),
  instructionsColor: z.string().max(40).optional(),
  columnCount: z.union([z.literal(1), z.literal(2), z.literal(3)]).optional(),
  columnGapMm: z.number().min(2).max(25).optional(),
  columnDivider: z.boolean().optional(),
  columnDividerWidthPx: z.number().min(1).max(8).optional(),
  columnDividerColor: z.string().max(40).optional(),
  columnDividerStyle: z.enum(["solid", "dashed", "dotted", "double"]).optional(),
  headerBorderStyle: dividerStyleEnum.optional(),
  headerBorderColor: z.string().max(40).optional(),
  headerBorderWidthPx: z.number().min(1).max(8).optional(),
  headerBackgroundColor: z.string().max(40).optional(),
  titleFontSizePt: z.number().min(8).max(24).optional(),
  titleColor: z.string().max(40).optional(),
  showSectionMarks: z.boolean().optional(),
  sectionMarksLabel: z.string().max(40).optional(),
  showHeader: z.boolean().optional(),
  headerLayout: z.enum(["split", "centered-stacked"]).optional(),
  showQuestionMarks: z.boolean().optional(),
  boxBorderStyle: z
    .enum(["none", "full-box", "dashed-box", "dotted-box", "double-box", "left-accent", "bottom-rule"])
    .optional(),
  boxBorderColor: z.string().max(40).optional(),
  boxBorderWidthPx: z.number().min(1).max(8).optional(),
  boxBorderRadiusPx: z.number().min(0).max(24).optional(),
  boxPaddingMm: z.number().min(0).max(16).optional(),
  boxBackgroundColor: z.string().max(40).optional(),
  marginTopMm: z.number().min(0).max(30).optional(),
  marginBottomMm: z.number().min(0).max(25).optional(),
  contentMarginTopMm: z.number().min(0).max(25).optional(),
  contentMarginBottomMm: z.number().min(0).max(25).optional(),
  contentPaddingTopMm: z.number().min(0).max(20).optional(),
  contentPaddingRightMm: z.number().min(0).max(20).optional(),
  contentPaddingBottomMm: z.number().min(0).max(20).optional(),
  contentPaddingLeftMm: z.number().min(0).max(20).optional(),
  pageNumber: z.number().int().min(1).max(30).optional(),
  startOnNewPage: z.boolean().optional(),
  numberingMode: z.enum(["CONTINUOUS", "RESTART_PER_SECTION"]),
  styleOverrides: questionStyleOverrideSchema.optional(),
  items: z.array(questionItemSchema),
});

export const questionPaperDocumentSchema = z.object({
  schemaVersion: z.literal("2.0"),
  status: z.enum(["DRAFT", "FINALIZED"]),
  metadata: z.object({
    paperId: z.string().optional(),
    title: z.string().trim().min(1, "Paper title is required").max(200),
    schoolName: z.string().trim().min(1).max(200),
    schoolAddress: z.string().max(300),
    schoolLogoUrl: z.string().nullable().optional(),
    examTitle: z.string().trim().min(1).max(200),
    paperSubtitle: z.string().max(240).optional(),
    examTermId: z.string().nullable().optional(),
    classId: z.string().min(1, "Class is required"),
    className: z.string().min(1),
    sectionName: z.string().max(100).optional(),
    subjectId: z.string().min(1, "Subject is required"),
    subjectName: z.string().min(1),
    subjectCode: z.string().nullable().optional(),
    chapterTag: z.string().max(300).optional(),
    examDate: z.string(),
    durationMinutes: z.number().int().min(5).max(360),
    targetFullMarks: z.number().min(1).max(1000),
    passMarks: z.number().min(0).max(1000).nullable().optional(),
    setCode: z.enum(["A", "B", "C", "D"]),
    showSetCode: z.boolean().optional(),
    language: z.enum(["EN", "BN", "AR"]),
    difficulty: z.enum(["EASY", "MEDIUM", "HARD", "MIXED"]),
    instructions: z.array(z.string()),
    studentInfoFields: z.array(z.string()),
  }),
  layoutConfig: paperLayoutConfigSchema,
  headerBlocks: z.array(headerBlockSchema),
  sections: z.array(paperSectionSchema),
  updatedAtIso: z.string(),
});

export function createBuilderId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

export function createDefaultTypography(language: PaperLanguage = "EN"): TypographyStyleConfig {
  const isAr = language === "AR";
  const isBn = language === "BN";
  return {
    fontFamily: isAr ? "amiri" : isBn ? "noto-bengali" : "geist",
    fontSizePt: isAr ? 12 : 10.5,
    lineHeight: isAr ? 1.7 : 1.5,
    spaceBeforeMm: 1,
    spaceAfterMm: 3,
    optionIndentMm: 5,
    optionGapXMm: 4,
    optionGapYMm: 1.5,
    stemAlign: isAr ? "right" : "left",
    questionTextAlign: isAr ? "right" : "left",
    optionTextAlign: isAr ? "right" : "left",
    instructionAlign: isAr ? "right" : "left",
    textDirection: isAr ? "rtl" : "ltr",
    marksPosition: "FLUSH_RIGHT_FIRST_LINE",
    mcqLayout: "2-col",
    optionLabelStyle: isAr ? "ARABIC_ABJAD" : isBn ? "BANGLA_KA" : "UPPER_ALPHA",
    optionPunctuation: "PAREN",
    numberPrefix: "",
    numberSuffix: isBn ? "।" : ".",
    textColor: "#0f172a",
    questionBorderStyle: "none",
    questionBorderColor: "#cbd5e1",
    questionBorderWidthPx: 1,
    questionBorderRadiusPx: 4,
    questionBackgroundColor: "transparent",
    questionPaddingMm: 0,
  };
}

export const DEFAULT_HANDWRITING_CONFIG: HandwritingExportConfig = {
  lineStyle: "notebook",
  lineSpacingMm: 7.5,
  lineColor: "#cbd5e1",
  showMarginLine: true,
  showQuestionPrompt: true,
  showGradingBoxes: true,
  linesPerMark: 2,
  includeTeacherSummaryBox: true,
};

export function createDefaultLayoutConfig(
  language: PaperLanguage = "EN",
  schoolName = "",
  schoolLogoUrl?: string | null
): PaperLayoutConfig {
  return {
    pageSize: "A4",
    customSizeMm: { width: 210, height: 297 },
    orientation: "portrait",
    marginsMm: { top: 14, right: 14, bottom: 14, left: 14 },
    pageCount: 1,
    zoom: 0.85,
    paperBackground: "#ffffff",
    inkColor: "#0f172a",
    columnCount: 1,
    columnGapMm: 7,
    columnDivider: false,
    columnDividerWidthPx: 1,
    columnDividerColor: "#cbd5e1",
    columnDividerStyle: "solid",
    borderFrame: {
      enabled: false,
      style: "solid",
      thicknessPx: 2,
      color: "#0f172a",
      insetMm: 8,
      radiusPx: 0,
      innerBorder: false,
    },
    pageNumbering: {
      enabled: true,
      format: "PAGE_X_OF_Y",
      align: "right",
      customText: "",
      fontSizePt: 8.5,
      topDivider: "none",
      topDividerWidthPx: 1,
      topDividerColor: "#cbd5e1",
    },
    watermark: {
      enabled: false,
      mode: "TEXT",
      text: schoolName || "CONFIDENTIAL EXAM",
      imageUrl: schoolLogoUrl || null,
      opacity: 0.08,
      angleDeg: -35,
      fontSizePt: 42,
      color: "#0f172a",
      logoSizePx: 220,
    },
    defaults: createDefaultTypography(language),
    handwritingConfig: { ...DEFAULT_HANDWRITING_CONFIG },
  };
}

export function createDefaultHeaderBlocks(): HeaderBlock[] {
  return [
    {
      id: "hb_logo",
      type: "SCHOOL_LOGO",
      visible: false,
      order: 0,
      align: "center",
      fontSizePt: 11,
      fontWeight: "bold",
      marginBottomMm: 1.5,
      bottomDivider: "none",
      dividerColor: "#0f172a",
      dividerThicknessPx: 1,
    },
    {
      id: "hb_school_name",
      type: "SCHOOL_NAME",
      visible: true,
      order: 1,
      align: "center",
      fontSizePt: 16,
      fontWeight: "bold",
      marginBottomMm: 0.5,
      bottomDivider: "none",
      dividerColor: "#0f172a",
      dividerThicknessPx: 1,
    },
    {
      id: "hb_school_addr",
      type: "SCHOOL_ADDRESS",
      visible: true,
      order: 2,
      align: "center",
      fontSizePt: 9.5,
      fontWeight: "normal",
      marginBottomMm: 1.5,
      bottomDivider: "none",
      dividerColor: "#64748b",
      dividerThicknessPx: 1,
    },
    {
      id: "hb_exam_title",
      type: "EXAM_TITLE",
      visible: true,
      order: 3,
      align: "center",
      fontSizePt: 12.5,
      fontWeight: "semibold",
      marginBottomMm: 2,
      bottomDivider: "none",
      dividerColor: "#0f172a",
      dividerThicknessPx: 1,
    },
    {
      id: "hb_set_badge",
      type: "SET_CODE_BADGE",
      visible: true,
      order: 4,
      align: "right",
      fontSizePt: 9.5,
      fontWeight: "bold",
      marginBottomMm: 1.5,
      bottomDivider: "none",
      borderColor: "#0f172a",
    },
    {
      id: "hb_class_meta",
      type: "CLASS_META",
      visible: true,
      order: 5,
      align: "center",
      fontSizePt: 10.5,
      fontWeight: "semibold",
      marginBottomMm: 1,
      bottomDivider: "none",
      dividerColor: "#0f172a",
      dividerThicknessPx: 1,
    },
    {
      id: "hb_subject_meta",
      type: "SUBJECT_META",
      visible: true,
      order: 6,
      align: "center",
      fontSizePt: 10.5,
      fontWeight: "semibold",
      marginBottomMm: 1.5,
      bottomDivider: "none",
      dividerColor: "#0f172a",
      dividerThicknessPx: 1,
    },
    {
      id: "hb_class_subject",
      type: "CLASS_SUBJECT_META",
      visible: false,
      order: 7,
      align: "center",
      fontSizePt: 10.5,
      fontWeight: "semibold",
      marginBottomMm: 1.5,
      bottomDivider: "none",
      dividerColor: "#0f172a",
      dividerThicknessPx: 1,
    },
    {
      id: "hb_time_marks",
      type: "TIME_MARKS_STRIP",
      visible: true,
      order: 8,
      align: "center",
      fontSizePt: 10,
      fontWeight: "medium",
      marginBottomMm: 2,
      bottomDivider: "none",
      dividerColor: "#0f172a",
      dividerThicknessPx: 1,
    },
    {
      id: "hb_student_info",
      type: "STUDENT_INFO_STRIP",
      visible: false,
      order: 9,
      align: "left",
      fontSizePt: 9.5,
      fontWeight: "normal",
      marginBottomMm: 2.5,
      bottomDivider: "none",
      dividerColor: "#64748b",
      dividerThicknessPx: 1,
    },
    {
      id: "hb_instructions",
      type: "GENERAL_INSTRUCTIONS",
      visible: false,
      order: 10,
      align: "left",
      fontSizePt: 9.5,
      fontWeight: "normal",
      marginBottomMm: 3,
      bottomDivider: "none",
      dividerColor: "#0f172a",
      dividerThicknessPx: 1,
    },
    {
      id: "hb_custom_note",
      type: "CUSTOM_NOTE",
      visible: false,
      order: 11,
      align: "center",
      fontSizePt: 9.5,
      fontWeight: "medium",
      marginBottomMm: 2,
      bottomDivider: "none",
      dividerColor: "#0f172a",
      dividerThicknessPx: 1,
      customText: "Calculators are allowed unless prohibited.",
    },
  ];
}

export function createQuestionItem(
  type: QuestionItemType,
  order: number,
  language: PaperLanguage = "EN"
): QuestionItem {
  const isBn = language === "BN";
  const isAr = language === "AR";
  const base: QuestionItem = {
    id: createBuilderId("q"),
    order,
    type,
    questionHtml: "",
    marks: 1,
    allowBreakInside: false,
    media: [],
    table: null,
  };

  switch (type) {
    case "MCQ":
      return {
        ...base,
        questionHtml: isAr
          ? "اختر الإجابة الصحيحة مما يأتي:"
          : isBn
          ? "নিচের কোনটি সঠিক উত্তর?"
          : "Which of the following is the correct answer?",
        marks: 1,
        mcq: {
          allowMultipleCorrect: false,
          shuffleOptions: true,
          options: [
            {
              id: createBuilderId("opt"),
              textHtml: isAr ? "الخيار الأول" : isBn ? "বিকল্প ১" : "Option A",
              isCorrect: true,
            },
            {
              id: createBuilderId("opt"),
              textHtml: isAr ? "الخيار الثاني" : isBn ? "বিকল্প ২" : "Option B",
              isCorrect: false,
            },
            {
              id: createBuilderId("opt"),
              textHtml: isAr ? "الخيار الثالث" : isBn ? "বিকল্প ৩" : "Option C",
              isCorrect: false,
            },
            {
              id: createBuilderId("opt"),
              textHtml: isAr ? "الخيار الرابع" : isBn ? "বিকল্প ৪" : "Option D",
              isCorrect: false,
            },
          ],
        },
      };
    case "CREATIVE":
      return {
        ...base,
        stemHtml: isAr
          ? "اقرأ النص الآتي بعناية ثم أجب عن الأسئلة:"
          : isBn
          ? "উদ্দীপকটি মনোযোগ সহকারে পড়ো এবং নিচের প্রশ্নগুলোর উত্তর দাও।"
          : "Read the scenario carefully and answer the following structured questions.",
        questionHtml: isAr ? "السؤال الإنشائي" : isBn ? "সৃজনশীল প্রশ্ন" : "Structured Creative Prompt",
        marks: 10,
        creative: {
          subLabelStyle: isAr ? "ARABIC_ABJAD" : isBn ? "BANGLA_KA" : "LOWER_ALPHA",
          subQuestions: [
            {
              id: createBuilderId("sub"),
              label: isAr ? "أ" : isBn ? "ক" : "a",
              promptHtml: isAr
                ? "عرّف المفهوم الأساسي."
                : isBn
                ? "সংজ্ঞা লেখো।"
                : "Define the primary concept.",
              marks: 1,
              answerHtml: "",
            },
            {
              id: createBuilderId("sub"),
              label: isAr ? "ب" : isBn ? "খ" : "b",
              promptHtml: isAr
                ? "اشرح السبب الرئيسي."
                : isBn
                ? "মূল কারণ ব্যাখ্যা করো।"
                : "Explain why this occurs.",
              marks: 2,
              answerHtml: "",
            },
            {
              id: createBuilderId("sub"),
              label: isAr ? "ج" : isBn ? "গ" : "c",
              promptHtml: isAr
                ? "طبّق القاعدة على النص."
                : isBn
                ? "উদ্দীপকের আলোকে প্রয়োগ দেখাও।"
                : "Apply the principle to the stem.",
              marks: 3,
              answerHtml: "",
            },
            {
              id: createBuilderId("sub"),
              label: isAr ? "د" : isBn ? "ঘ" : "d",
              promptHtml: isAr
                ? "حلّل وأبدِ رأيك مع الدليل."
                : isBn
                ? "বিশ্লেষণপূর্বক মতামত দাও।"
                : "Evaluate and justify your conclusion.",
              marks: 4,
              answerHtml: "",
            },
          ],
        },
      };
    case "SHORT_WRITTEN":
      return {
        ...base,
        questionHtml: isAr
          ? "أجب عن السؤال الآتي باختصار:"
          : isBn
          ? "সংক্ষেপে উত্তর দাও।"
          : "Write a concise answer for the question below.",
        marks: 2,
        written: {
          showAnswerLines: false,
          lineStyle: "ruled",
          lineCount: 3,
          blankSpaceMm: 12,
          lineColor: "#cbd5e1",
        },
      };
    case "LONG_WRITTEN":
      return {
        ...base,
        questionHtml: isAr
          ? "اشرح بالتفصيل مع الأمثلة المناسبة:"
          : isBn
          ? "বিস্তারিত বর্ণনা দাও।"
          : "Explain in detail with relevant examples.",
        marks: 5,
        written: {
          showAnswerLines: false,
          lineStyle: "ruled",
          lineCount: 6,
          blankSpaceMm: 22,
          lineColor: "#cbd5e1",
        },
      };
    case "FILL_IN_BLANKS":
      return {
        ...base,
        questionHtml: isAr
          ? "املأ الفراغ بالكلمة المناسبة: الصدق ________ والكَذِب مَهْلَكة."
          : isBn
          ? "শূন্যস্থান পূরণ করো: বাংলাদেশের রাজধানী হলো ________।"
          : "Fill in the blank: Water boils at ________ degrees Celsius.",
        marks: 1,
        fillInBlanks: {
          acceptedAnswers: [isAr ? "منجاة" : isBn ? "ঢাকা" : "100"],
          showWordBank: false,
          wordBank: [],
        },
      };
    case "TRUE_FALSE":
      return {
        ...base,
        questionHtml: isAr
          ? "ضع علامة صح (✓) أو خطأ (✗): طلب العلم فريضة على كل مسلم."
          : isBn
          ? "সত্য অথবা মিথ্যা নির্ণয় করো: সূর্য পূর্ব দিকে উদিত হয়।"
          : "State whether the statement is True or False.",
        marks: 1,
        trueFalse: {
          correctValue: true,
        },
      };
    case "MATCHING":
      return {
        ...base,
        questionHtml: isAr
          ? "صِل العمود (أ) بما يناسبه في العمود (ب):"
          : isBn
          ? "বাম পাশের অংশের সাথে ডান পাশের অংশ মিলাও:"
          : "Match the items in Column A with their counterparts in Column B:",
        marks: 4,
        matching: {
          leftHeader: isAr ? "العمود (أ)" : isBn ? "কলাম ক" : "Column A",
          rightHeader: isAr ? "العمود (ب)" : isBn ? "কলাম খ" : "Column B",
          leftColumnWidthPct: 48,
          showBorders: true,
          borderColor: "#cbd5e1",
          shuffleRightColumn: true,
          pairs: [
            {
              id: createBuilderId("pair"),
              leftHtml: isAr ? "الكلمة ١" : isBn ? "অংশ ১" : "Item 1",
              rightHtml: isAr ? "المعنى ١" : isBn ? "মিল ১" : "Match 1",
            },
            {
              id: createBuilderId("pair"),
              leftHtml: isAr ? "الكلمة ٢" : isBn ? "অংশ ২" : "Item 2",
              rightHtml: isAr ? "المعنى ٢" : isBn ? "মিল ২" : "Match 2",
            },
          ],
        },
      };
    case "CONTENT_BLOCK":
      return createContentBlockItem("TEXT", order, language);
  }
}

export function createContentBlockItem(
  kind: ContentBlockKind,
  order: number,
  language: PaperLanguage = "EN"
): QuestionItem {
  const isBn = language === "BN";
  const isAr = language === "AR";
  const base: QuestionItem = {
    id: createBuilderId("blk"),
    order,
    type: "CONTENT_BLOCK",
    questionHtml: "",
    marks: 0,
    showMarks: false,
    allowBreakInside: false,
    media: [],
    table: null,
    contentBlock: { kind },
  };

  switch (kind) {
    case "HEADING":
      return {
        ...base,
        questionHtml: isAr
          ? "عنوان فرعي أو مجموعة أسئلة"
          : isBn
          ? "নতুন শিরোনাম / অংশ"
          : "Section Banner / Group Heading",
        styleOverrides: {
          questionTextAlign: isAr ? "right" : "center",
          fontSizePt: isAr ? 13 : 11.5,
          questionBorderStyle: "bottom-rule",
          questionBorderColor: "#0f172a",
          questionBorderWidthPx: 1,
          questionPaddingMm: 1.5,
        },
        contentBlock: {
          kind: "HEADING",
          badgeText: "",
        },
      };
    case "DIVIDER":
      return {
        ...base,
        contentBlock: {
          kind: "DIVIDER",
          dividerStyle: "solid",
          dividerColor: "#94a3b8",
          dividerThicknessPx: 1,
        },
      };
    case "SPACER":
      return {
        ...base,
        contentBlock: {
          kind: "SPACER",
          spacerMm: 8,
        },
      };
    case "CALLOUT":
      return {
        ...base,
        questionHtml: isAr
          ? "ملاحظة هامة للطلاب: اقرأ التعليمات بعناية قبل البدء."
          : isBn
          ? "বিশেষ নির্দেশনা: সকল প্রশ্নের উত্তর পরিষ্কারভাবে লিখতে হবে।"
          : "Important Note: Read every question carefully before answering.",
        styleOverrides: {
          questionBorderStyle: "left-accent",
          questionBorderColor: "#0ea5e9",
          questionBorderWidthPx: 2,
          questionBackgroundColor: "#f8fafc",
          questionPaddingMm: 2.5,
        },
        contentBlock: {
          kind: "CALLOUT",
          badgeText: isAr ? "تنبيه" : isBn ? "নির্দেশনা" : "NOTE",
        },
      };
    case "TWO_COLUMN":
      return {
        ...base,
        questionHtml: isAr
          ? "العمود الأيمن: اكتب النص أو البيانات هنا..."
          : isBn
          ? "বাম পাশের অংশ: এখানে অনুচ্ছেদ, তথ্য বা প্রশ্ন লিখুন..."
          : "Left Column: Add passage, instructions, or column content here...",
        styleOverrides: {
          questionBorderStyle: "dashed-box",
          questionBorderColor: "#cbd5e1",
          questionBorderWidthPx: 1,
          questionPaddingMm: 2.5,
        },
        contentBlock: {
          kind: "TWO_COLUMN",
          rightHtml: isAr
            ? "العمود الأيسر: اكتب المحتوى المقابل هنا..."
            : isBn
            ? "ডান পাশের অংশ: এখানে পরিপূরক তথ্য বা ছবি/টেক্সট যোগ করুন..."
            : "Right Column: Add paired notes, hints, or formulas here...",
          columnSplitPct: 50,
        },
      };
    case "IMAGE":
      return {
        ...base,
        questionHtml: isAr ? "توضيح الشكل:" : isBn ? "চিত্র / ডায়াগ্রাম:" : "Diagram / Figure:",
        contentBlock: { kind: "IMAGE" },
      };
    case "SIGNATURE_STRIP":
      return {
        ...base,
        questionHtml: isAr
          ? "توقيع المراقب"
          : isBn
          ? "পরিদর্শকের স্বাক্ষর"
          : "Invigilator Signature",
        contentBlock: {
          kind: "SIGNATURE_STRIP",
          rightHtml: isAr
            ? "توقيع رئيس القسم / المدير"
            : isBn
            ? "প্রধান পরীক্ষক / অধ্যক্ষের স্বাক্ষর"
            : "Head Examiner / Principal Signature",
          columnSplitPct: 50,
        },
      };
    case "PAGE_BREAK":
      return {
        ...base,
        startOnNewPage: true,
        contentBlock: { kind: "PAGE_BREAK" },
      };
    case "TEXT":
    default:
      return {
        ...base,
        questionHtml: isAr
          ? "اكتب فقرة نصية أو قسماً إضافياً هنا..."
          : isBn
          ? "এখানে যেকোনো অনুচ্ছেদ, উদ্দীপক বা সাধারণ লেখা যোগ করুন..."
          : "Add any freeform paragraph, reading passage, or custom note here...",
        contentBlock: { kind: "TEXT" },
      };
  }
}

export function createPaperSection(
  order: number,
  title?: string,
  language: PaperLanguage = "EN",
  initialType: QuestionItemType = "SHORT_WRITTEN",
  empty = false
): PaperSection {
  const isBn = language === "BN";
  const isAr = language === "AR";
  return {
    id: createBuilderId("sec"),
    order,
    title:
      title ||
      (isAr
        ? `القسم ${["الأول", "الثاني", "الثالث", "الرابع"][order] || order + 1}`
        : isBn
        ? `বিভাগ ${["ক", "খ", "গ", "ঘ"][order] || order + 1}`
        : `Section ${String.fromCharCode(65 + order)}`),
    subtitle: "",
    instructions: isAr
      ? "أجب عن جميع الأسئلة الآتية:"
      : isBn
      ? "সকল প্রশ্নের উত্তর দাও।"
      : "Answer all questions from this section.",
    columnCount: initialType === "MCQ" ? 2 : 1,
    columnGapMm: 6,
    columnDivider: false,
    columnDividerWidthPx: 1,
    columnDividerColor: "#cbd5e1",
    columnDividerStyle: "solid",
    headerBorderStyle: "none",
    headerBorderColor: "#cbd5e1",
    headerBorderWidthPx: 1,
    headerBackgroundColor: "transparent",
    numberingMode: "RESTART_PER_SECTION",
    items: empty ? [] : [createQuestionItem(initialType, 0, language)],
  };
}

export function createDefaultQuestionPaperDocument(options?: {
  schoolName?: string;
  schoolAddress?: string;
  schoolLogoUrl?: string | null;
  classId?: string;
  className?: string;
  sectionName?: string;
  subjectId?: string;
  subjectName?: string;
  subjectCode?: string | null;
  language?: PaperLanguage;
}): QuestionPaperDocument {
  const language: PaperLanguage = options?.language || "EN";
  const isBn = language === "BN";
  const isAr = language === "AR";
  const schoolName = options?.schoolName || "Institution Name";

  return {
    schemaVersion: "2.0",
    status: "DRAFT",
    metadata: {
      title: isAr
        ? "امتحان منتصف الفصل الدراسي — ٢٠٢٧"
        : isBn
        ? "অর্ধবার্ষিক পরীক্ষা প্রশ্নপত্র ২০২৭"
        : "Midterm Examination Paper 2027",
      schoolName,
      schoolAddress:
        options?.schoolAddress ||
        (isAr ? "عنوان المؤسسة" : isBn ? "ক্যাম্পাসের ঠিকানা" : "Campus Address"),
      schoolLogoUrl: options?.schoolLogoUrl || null,
      examTitle: isAr
        ? "امتحان منتصف الفصل الدراسي — ٢٠٢٧"
        : isBn
        ? "অর্ধবার্ষিক পরীক্ষা — ২০২৭"
        : "Midterm Examination — 2027",
      classId: options?.classId || "",
      className: options?.className || (isAr ? "الصف العاشر" : isBn ? "১০ম শ্রেণি" : "Class 10"),
      sectionName: options?.sectionName || "",
      subjectId: options?.subjectId || "",
      subjectName:
        options?.subjectName ||
        (isAr ? "اللغة العربية" : isBn ? "বাংলা" : "General Science"),
      subjectCode: options?.subjectCode || "",
      chapterTag: "",
      examDate: "",
      durationMinutes: 90,
      targetFullMarks: 30,
      passMarks: 10,
      setCode: "A",
      showSetCode: true,
      language,
      difficulty: "MIXED",
      instructions: isAr
        ? [
            "الأرقام الموجودة على الهامش تدل على الدرجة الكاملة.",
            "أجب عن جميع الأسئلة بخط واضح ومرتب.",
          ]
        : isBn
        ? [
            "প্রশ্নের ডানপাশে উল্লেখিত সংখ্যা প্রশ্নের পূর্ণমান নির্দেশ করে।",
            "সকল প্রশ্নের উত্তর স্পষ্টাক্ষরে লিখতে হবে।",
          ]
        : [
            "Figures in the right margin indicate full marks.",
            "Answer all questions neatly and sequentially.",
          ],
      studentInfoFields: isAr
        ? ["الاسم", "رقم الجلوس", "رقم التسجيل"]
        : isBn
        ? ["নাম", "রোল নং", "রেজিঃ নং"]
        : ["Student Name", "Roll No", "Reg. No"],
    },
    layoutConfig: createDefaultLayoutConfig(language, schoolName, options?.schoolLogoUrl),
    headerBlocks: createDefaultHeaderBlocks().map((block) =>
      isAr && (block.type === "STUDENT_INFO_STRIP" || block.type === "GENERAL_INSTRUCTIONS")
        ? { ...block, align: "right" }
        : block
    ),
    sections: [],
    updatedAtIso: new Date().toISOString(),
  };
}
