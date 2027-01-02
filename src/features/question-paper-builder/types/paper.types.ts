export type PaperSchemaVersion = "2.0";
export type PaperLanguage = "EN" | "BN" | "AR";
export type TextDirectionMode = "auto" | "ltr" | "rtl";
export type QuestionDifficulty = "EASY" | "MEDIUM" | "HARD" | "MIXED";
export type TextAlignMode = "left" | "center" | "right" | "justify";
export type ColumnCount = 1 | 2 | 3;

export type PageSizePreset = "A4" | "LEGAL" | "LETTER" | "CUSTOM";
export type PageOrientation = "portrait" | "landscape";

export type MarksPosition =
  | "FLUSH_RIGHT_FIRST_LINE"
  | "FLUSH_RIGHT_LAST_LINE"
  | "FIXED_RIGHT_COLUMN"
  | "INLINE_PARENTHESES";

export type McqOptionLayout = "1-col" | "2-col" | "4-col" | "auto";
export type OptionLabelStyle =
  | "UPPER_ALPHA"
  | "LOWER_ALPHA"
  | "NUMERIC"
  | "ROMAN"
  | "BANGLA_KA"
  | "ARABIC_ABJAD";
export type OptionPunctuation = "PAREN" | "DOT" | "RIGHT_PAREN" | "CIRCLE";
export type NumberingMode = "CONTINUOUS" | "RESTART_PER_SECTION";
export type DividerStyle = "none" | "solid" | "dashed" | "double" | "dotted";

export type QuestionBorderStyle =
  | "none"
  | "full-box"
  | "dashed-box"
  | "dotted-box"
  | "double-box"
  | "left-accent"
  | "bottom-rule";

export type MarksBadgeStyle = "bracket" | "paren" | "plain" | "pill" | "box";

export interface HandwritingExportConfig {
  lineStyle: "ruled" | "dotted" | "notebook" | "blank";
  lineSpacingMm: number;
  lineColor: string;
  showMarginLine: boolean;
  showQuestionPrompt: boolean;
  showGradingBoxes: boolean;
  linesPerMark: number;
  includeTeacherSummaryBox: boolean;
}

export type ContentBlockKind =
  | "TEXT"
  | "HEADING"
  | "DIVIDER"
  | "SPACER"
  | "CALLOUT"
  | "TWO_COLUMN"
  | "IMAGE"
  | "SIGNATURE_STRIP"
  | "PAGE_BREAK";

export interface ContentBlockConfig {
  kind: ContentBlockKind;
  rightHtml?: string;
  dividerStyle?: DividerStyle;
  dividerColor?: string;
  dividerThicknessPx?: number;
  spacerMm?: number;
  columnSplitPct?: number;
  badgeText?: string;
}

export type QuestionItemType =
  | "MCQ"
  | "CREATIVE"
  | "SHORT_WRITTEN"
  | "LONG_WRITTEN"
  | "FILL_IN_BLANKS"
  | "TRUE_FALSE"
  | "MATCHING"
  | "CONTENT_BLOCK";

export type FontFamilyPreset =
  | "geist"
  | "noto-bengali"
  | "hind-siliguri"
  | "amiri"
  | "amiri-quran"
  | "scheherazade"
  | "noto-arabic"
  | "serif"
  | "times";

export interface MarginConfigMm {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface TypographyStyleConfig {
  fontFamily: FontFamilyPreset;
  fontSizePt: number;
  lineHeight: number;
  spaceBeforeMm: number;
  spaceAfterMm: number;
  optionIndentMm: number;
  optionGapXMm: number;
  optionGapYMm: number;
  stemAlign: TextAlignMode;
  questionTextAlign: TextAlignMode;
  optionTextAlign: TextAlignMode;
  instructionAlign: TextAlignMode;
  textDirection?: TextDirectionMode;
  marksPosition: MarksPosition;
  mcqLayout: McqOptionLayout;
  mcqColumnFlow?: "row" | "col";
  optionLabelStyle: OptionLabelStyle;
  optionPunctuation?: OptionPunctuation;
  numberPrefix: string;
  numberSuffix: string;
  textColor?: string;
  questionBorderStyle?: QuestionBorderStyle;
  questionBorderColor?: string;
  questionBorderWidthPx?: number;
  questionBorderRadiusPx?: number;
  questionBackgroundColor?: string;
  questionPaddingMm?: number;
}

export type QuestionStyleOverride = Partial<TypographyStyleConfig>;

export interface PaperLayoutConfig {
  pageSize: PageSizePreset;
  customSizeMm?: { width: number; height: number };
  orientation: PageOrientation;
  marginsMm: MarginConfigMm;
  pageCount?: number;
  zoom: number;
  paperBackground?: string;
  inkColor?: string;
  columnCount: ColumnCount;
  columnGapMm: number;
  columnDivider: boolean;
  columnDividerWidthPx?: number;
  columnDividerColor?: string;
  columnDividerStyle?: "solid" | "dashed" | "dotted" | "double";
  borderFrame: {
    enabled: boolean;
    style: "solid" | "double" | "dashed" | "dotted";
    thicknessPx: number;
    color: string;
    insetMm: number;
    radiusPx?: number;
    innerBorder?: boolean;
  };
  pageNumbering: {
    enabled: boolean;
    format: "PAGE_X_OF_Y" | "PAGE_X";
    align: "left" | "center" | "right";
    customText?: string;
    fontSizePt?: number;
    topDivider?: DividerStyle;
    topDividerWidthPx?: number;
    topDividerColor?: string;
  };
  watermark: {
    enabled: boolean;
    mode: "TEXT" | "LOGO";
    text: string;
    imageUrl?: string | null;
    opacity: number;
    angleDeg: number;
    fontSizePt?: number;
    color?: string;
    logoSizePx?: number;
  };
  defaults: TypographyStyleConfig;
  headerStyle?: {
    marginTopMm?: number;
    marginBottomMm?: number;
    paddingTopMm?: number;
    paddingRightMm?: number;
    paddingBottomMm?: number;
    paddingLeftMm?: number;
    backgroundColor?: string;
    borderStyle?: DividerStyle;
    borderColor?: string;
    borderWidthPx?: number;
    borderRadiusPx?: number;
  };
  handwritingConfig?: HandwritingExportConfig;
}

export type HeaderBlockType =
  | "SCHOOL_LOGO"
  | "SCHOOL_NAME"
  | "SCHOOL_ADDRESS"
  | "EXAM_TITLE"
  | "CLASS_META"
  | "SUBJECT_META"
  | "CLASS_SUBJECT_META"
  | "TIME_MARKS_STRIP"
  | "SET_CODE_BADGE"
  | "STUDENT_INFO_STRIP"
  | "GENERAL_INSTRUCTIONS"
  | "CUSTOM_NOTE"
  | "HEADER_DIVIDER";

export interface HeaderBlock {
  id: string;
  type: HeaderBlockType;
  visible: boolean;
  order: number;
  align: "left" | "center" | "right";
  fontSizePt: number;
  fontWeight: "normal" | "medium" | "semibold" | "bold";
  marginTopMm?: number;
  marginBottomMm: number;
  bottomDivider: DividerStyle;
  dividerColor?: string;
  dividerThicknessPx?: number;
  textColor?: string;
  backgroundColor?: string;
  borderBox?: boolean;
  borderStyle?: Exclude<DividerStyle, "none">;
  borderWidthPx?: number;
  borderColor?: string;
  paddingMm?: number;
  paddingXMm?: number;
  layoutCols?: "inline" | "1" | "2" | "3";
  customText?: string;
}

export interface PaperMetadata {
  paperId?: string;
  title: string;
  schoolName: string;
  schoolAddress: string;
  schoolLogoUrl?: string | null;
  examTitle: string;
  paperSubtitle?: string;
  examTermId?: string | null;
  classId: string;
  className: string;
  sectionName?: string;
  subjectId: string;
  subjectName: string;
  subjectCode?: string | null;
  chapterTag?: string;
  examDate: string;
  durationMinutes: number;
  targetFullMarks: number;
  passMarks?: number | null;
  setCode: "A" | "B" | "C" | "D";
  showSetCode?: boolean;
  language: PaperLanguage;
  difficulty: QuestionDifficulty;
  instructions: string[];
  studentInfoFields: string[];
}

export interface QuestionMediaAttachment {
  id: string;
  url: string;
  widthPercent: number;
  aspectLocked: boolean;
  caption?: string;
  align: "left" | "center" | "right" | "float-left" | "float-right";
  borderEnabled?: boolean;
  borderColor?: string;
}

export interface QuestionTableData {
  headers: string[];
  rows: string[][];
  bordered: boolean;
  borderColor?: string;
}

export interface McqOption {
  id: string;
  textHtml: string;
  isCorrect: boolean;
}

export interface CreativeSubQuestion {
  id: string;
  label: string;
  promptHtml: string;
  marks: number;
  showMarks?: boolean;
  answerHtml: string;
  markingRubric?: string;
}

export interface MatchingPair {
  id: string;
  leftHtml: string;
  rightHtml: string;
}

export interface QuestionItem {
  id: string;
  order: number;
  type: QuestionItemType;
  stemHtml?: string;
  questionHtml: string;
  marks: number;
  difficulty?: QuestionDifficulty;
  chapter?: string;
  allowBreakInside: boolean;
  lockShuffleOrder?: boolean;
  media: QuestionMediaAttachment[];
  table?: QuestionTableData | null;

  mcq?: {
    allowMultipleCorrect: boolean;
    shuffleOptions: boolean;
    statements?: Array<{ id: string; textHtml: string }>;
    statementLabelStyle?: OptionLabelStyle;
    closingPromptHtml?: string;
    options: McqOption[];
  };
  creative?: {
    subLabelStyle: OptionLabelStyle;
    subLayout?: McqOptionLayout;
    subPunctuation?: OptionPunctuation;
    subQuestions: CreativeSubQuestion[];
  };
  written?: {
    showAnswerLines: boolean;
    lineStyle: "ruled" | "dotted" | "blank";
    lineCount: number;
    blankSpaceMm: number;
    lineColor?: string;
  };
  fillInBlanks?: {
    acceptedAnswers: string[];
    showWordBank: boolean;
    wordBank: string[];
  };
  trueFalse?: {
    correctValue: boolean;
  };
  matching?: {
    leftHeader: string;
    rightHeader: string;
    leftColumnWidthPct: number;
    showBorders: boolean;
    borderColor?: string;
    shuffleRightColumn: boolean;
    pairs: MatchingPair[];
  };
  contentBlock?: ContentBlockConfig;

  answerExplanationHtml?: string;
  showMarks?: boolean;
  inlineSectionHeading?: string;
  inlineHeadingAlign?: TextAlignMode;
  pageNumber?: number;
  startOnNewPage?: boolean;
  customNumberLabel?: string;
  marksLabelOverride?: string;
  marksBadgeStyle?: MarksBadgeStyle;
  marksBadgeColor?: string;
  handwritingLinesOverride?: number;
  styleOverrides?: QuestionStyleOverride;
  sourceBankId?: string | null;
}

export interface PaperSection {
  id: string;
  order: number;
  title: string;
  subtitle?: string;
  instructions?: string;
  instructionsColor?: string;
  columnCount?: ColumnCount;
  columnGapMm?: number;
  columnDivider?: boolean;
  columnDividerWidthPx?: number;
  columnDividerColor?: string;
  columnDividerStyle?: "solid" | "dashed" | "dotted" | "double";
  headerBorderStyle?: DividerStyle;
  headerBorderColor?: string;
  headerBorderWidthPx?: number;
  headerBackgroundColor?: string;
  titleFontSizePt?: number;
  titleColor?: string;
  showSectionMarks?: boolean;
  sectionMarksLabel?: string;
  showHeader?: boolean;
  headerLayout?: "split" | "centered-stacked";
  showQuestionMarks?: boolean;
  boxBorderStyle?: QuestionBorderStyle;
  boxBorderColor?: string;
  boxBorderWidthPx?: number;
  boxBorderRadiusPx?: number;
  boxPaddingMm?: number;
  boxBackgroundColor?: string;
  marginTopMm?: number;
  marginBottomMm?: number;
  contentMarginTopMm?: number;
  contentMarginBottomMm?: number;
  contentPaddingTopMm?: number;
  contentPaddingRightMm?: number;
  contentPaddingBottomMm?: number;
  contentPaddingLeftMm?: number;
  pageNumber?: number;
  startOnNewPage?: boolean;
  numberingMode: NumberingMode;
  styleOverrides?: QuestionStyleOverride;
  items: QuestionItem[];
}

export interface QuestionPaperDocument {
  schemaVersion: PaperSchemaVersion;
  status: "DRAFT" | "FINALIZED";
  metadata: PaperMetadata;
  layoutConfig: PaperLayoutConfig;
  headerBlocks: HeaderBlock[];
  sections: PaperSection[];
  updatedAtIso: string;
}

export interface BuilderPaperRecord {
  id: string;
  tenantId: string;
  createdById: string;
  classId: string;
  subjectId: string;
  title: string;
  topic: string;
  language: PaperLanguage;
  difficulty: QuestionDifficulty;
  totalMarks: number;
  durationMinutes: number;
  status: "DRAFT" | "FINALIZED";
  createdAt: string;
  updatedAt: string;
  gradeLevel?: { id: string; name: string };
  subject?: { id: string; name: string; code: string | null };
  createdBy?: { id: string; name: string; email: string; role: string };
  document: QuestionPaperDocument;
}
