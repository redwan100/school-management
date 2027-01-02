"use client";

import React, { type CSSProperties, useState } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowUpDown,
  Copy,
  GripVertical,
  Plus,
  Trash2,
} from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type {
  ContentBlockKind,
  MarksBadgeStyle,
  McqOptionLayout,
  PaperLanguage,
  QuestionItem,
  QuestionItemType,
  TextAlignMode,
  TypographyStyleConfig,
} from "../../types/paper.types";
import { computeQuestionMarks, formatMarksValue } from "../../utils/marks-calculator";
import { renderAcademicRichText } from "../../utils/math-renderer";
import {
  containsArabicScript,
  formatLocalizedDigits,
  formatOptionLabel,
  formatOptionPrefix,
} from "../../utils/numbering";
import { cn } from "@/lib/utils";

interface QuestionBlockViewProps {
  sectionId?: string;
  item: QuestionItem;
  indexInSectionItems?: number;
  displayNumber: string;
  styleConfig: TypographyStyleConfig;
  language: PaperLanguage;
  showAnswerKey: boolean;
  showQuestionMarks?: boolean;
  currentPage?: number;
  totalPages?: number;
  allSections?: Array<{ id: string; title: string }>;
  isSelected?: boolean;
  onSelectQuestion?: (questionId: string) => void;
  onMoveQuestion?: (questionId: string, dir: "up" | "down") => void;
  onMoveToPage?: (questionId: string, targetPage: number) => void;
  onMoveToAnywhere?: (
    questionId: string,
    targetSectionId: string,
    targetIndex?: number,
    targetPageNumber?: number
  ) => void;
  onAlignChange?: (questionId: string, align: TextAlignMode) => void;
  onInsertAfter?: (
    questionType: QuestionItemType,
    contentBlockKind?: ContentBlockKind
  ) => void;
  onDuplicateQuestion?: (questionId: string) => void;
  onDeleteQuestion?: (questionId: string) => void;
}

function resolveMcqGridColumns(layout: McqOptionLayout): string {
  switch (layout) {
    case "1-col":
      return "grid-cols-1";
    case "2-col":
      return "grid-cols-2";
    case "4-col":
      return "grid-cols-4";
    case "auto":
      return "grid-cols-2 sm:grid-cols-4";
  }
}

function getQuestionBoxStyle(styleConfig: TypographyStyleConfig): CSSProperties {
  const bStyle = styleConfig.questionBorderStyle || "none";
  const bColor = styleConfig.questionBorderColor || "#cbd5e1";
  const bWidth = styleConfig.questionBorderWidthPx || 1;
  const paddingMm = styleConfig.questionPaddingMm ?? 0;
  const basePadding = paddingMm > 0 ? `${paddingMm}mm` : bStyle !== "none" ? "2.5mm" : undefined;

  switch (bStyle) {
    case "full-box":
      return {
        border: `${bWidth}px solid ${bColor}`,
        borderRadius: `${styleConfig.questionBorderRadiusPx ?? 4}px`,
        padding: basePadding,
        backgroundColor: styleConfig.questionBackgroundColor || undefined,
      };
    case "dashed-box":
      return {
        border: `${bWidth}px dashed ${bColor}`,
        borderRadius: `${styleConfig.questionBorderRadiusPx ?? 4}px`,
        padding: basePadding,
        backgroundColor: styleConfig.questionBackgroundColor || undefined,
      };
    case "dotted-box":
      return {
        border: `${bWidth}px dotted ${bColor}`,
        borderRadius: `${styleConfig.questionBorderRadiusPx ?? 4}px`,
        padding: basePadding,
        backgroundColor: styleConfig.questionBackgroundColor || undefined,
      };
    case "double-box":
      return {
        border: `${Math.max(3, bWidth)}px double ${bColor}`,
        borderRadius: `${styleConfig.questionBorderRadiusPx ?? 4}px`,
        padding: basePadding,
        backgroundColor: styleConfig.questionBackgroundColor || undefined,
      };
    case "left-accent":
      return {
        borderLeft: `${Math.max(3, bWidth * 2)}px solid ${bColor}`,
        paddingLeft: paddingMm > 0 ? `${paddingMm}mm` : "3mm",
        backgroundColor: styleConfig.questionBackgroundColor || undefined,
      };
    case "bottom-rule":
      return {
        borderBottom: `${bWidth}px solid ${bColor}`,
        paddingBottom: paddingMm > 0 ? `${paddingMm}mm` : "2mm",
        backgroundColor: styleConfig.questionBackgroundColor || undefined,
      };
    case "none":
    default:
      return {
        padding: paddingMm > 0 ? `${paddingMm}mm` : undefined,
        backgroundColor: styleConfig.questionBackgroundColor || undefined,
      };
  }
}

function formatMarksBadge(
  marksText: string,
  badgeStyle: MarksBadgeStyle | undefined,
  overrideLabel?: string
): string {
  if (overrideLabel?.trim()) return overrideLabel.trim();
  switch (badgeStyle) {
    case "paren":
      return `(${marksText})`;
    case "plain":
      return marksText;
    case "pill":
    case "box":
      return marksText;
    case "bracket":
    default:
      return `[${marksText}]`;
  }
}

const QUICK_INSERT_OPTIONS: Array<{
  label: string;
  questionType: QuestionItemType;
  contentBlockKind?: ContentBlockKind;
}> = [
  { label: "MCQ", questionType: "MCQ" },
  { label: "Creative CQ", questionType: "CREATIVE" },
  { label: "Short Q", questionType: "SHORT_WRITTEN" },
  { label: "Long Q", questionType: "LONG_WRITTEN" },
  { label: "Rich Text", questionType: "CONTENT_BLOCK", contentBlockKind: "TEXT" },
  { label: "Heading", questionType: "CONTENT_BLOCK", contentBlockKind: "HEADING" },
  { label: "2-Col Block", questionType: "CONTENT_BLOCK", contentBlockKind: "TWO_COLUMN" },
  { label: "Callout Box", questionType: "CONTENT_BLOCK", contentBlockKind: "CALLOUT" },
  { label: "Divider Line", questionType: "CONTENT_BLOCK", contentBlockKind: "DIVIDER" },
  { label: "Spacer", questionType: "CONTENT_BLOCK", contentBlockKind: "SPACER" },
  { label: "Image", questionType: "CONTENT_BLOCK", contentBlockKind: "IMAGE" },
  { label: "Signatures", questionType: "CONTENT_BLOCK", contentBlockKind: "SIGNATURE_STRIP" },
  { label: "Page Break", questionType: "CONTENT_BLOCK", contentBlockKind: "PAGE_BREAK" },
];

export const QuestionBlockView = React.memo(function QuestionBlockView({
  sectionId = "",
  item,
  indexInSectionItems = 0,
  displayNumber,
  styleConfig,
  language,
  showAnswerKey,
  showQuestionMarks = true,
  currentPage = 1,
  totalPages = 1,
  allSections = [],
  isSelected,
  onSelectQuestion,
  onMoveQuestion,
  onMoveToPage,
  onMoveToAnywhere,
  onAlignChange,
  onInsertAfter,
  onDuplicateQuestion,
  onDeleteQuestion,
}: QuestionBlockViewProps) {
  const [moveMenuOpen, setMoveMenuOpen] = useState(false);
  const [insertMenuOpen, setInsertMenuOpen] = useState(false);

  const sortableId = `canvas-q:${item.id}`;
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: sortableId,
    disabled: !sectionId,
    data: {
      source: "canvas-question",
      sectionId,
      questionId: item.id,
      indexInSection: indexInSectionItems,
      pageNumber: currentPage,
    },
  });

  const isContentBlock = item.type === "CONTENT_BLOCK";
  const contentKind = item.contentBlock?.kind || "TEXT";
  const isBn = language === "BN";
  const isAr = language === "AR";
  const effectiveMarks = computeQuestionMarks(item);
  const marksDisplay = formatLocalizedDigits(
    formatMarksValue(effectiveMarks),
    language
  );
  const marksLabel = formatMarksBadge(
    marksDisplay,
    item.marksBadgeStyle,
    item.marksLabelOverride
  );
  const resolvedNumber = item.customNumberLabel?.trim() || displayNumber;

  const badgeVisualStyle: CSSProperties =
    item.marksBadgeStyle === "pill"
      ? {
          border: `1px solid ${item.marksBadgeColor || "#334155"}`,
          borderRadius: "999px",
          padding: "0 6px",
          fontSize: "0.88em",
        }
      : item.marksBadgeStyle === "box"
      ? {
          border: `1px solid ${item.marksBadgeColor || "#334155"}`,
          borderRadius: "3px",
          padding: "0 5px",
          fontSize: "0.88em",
        }
      : {
          color: item.marksBadgeColor || undefined,
        };

  const mainText =
    item.type === "CREATIVE" ? item.stemHtml || item.questionHtml : item.questionHtml;
  const resolvedDir: "rtl" | "ltr" =
    styleConfig.textDirection === "rtl"
      ? "rtl"
      : styleConfig.textDirection === "ltr"
      ? "ltr"
      : isAr || containsArabicScript(mainText)
      ? "rtl"
      : "ltr";
  const isGroupedCreativeWithoutStem =
    item.type === "CREATIVE" &&
    !mainText?.trim() &&
    Boolean(item.creative && item.creative.subQuestions.length > 0);

  const effectiveShowMarks = !isContentBlock && showQuestionMarks && item.showMarks !== false;
  const isInlineMarks =
    effectiveShowMarks && styleConfig.marksPosition === "INLINE_PARENTHESES";
  const isFirstLineMarks =
    effectiveShowMarks && styleConfig.marksPosition === "FLUSH_RIGHT_FIRST_LINE";
  const isLastLineMarks =
    effectiveShowMarks && styleConfig.marksPosition === "FLUSH_RIGHT_LAST_LINE";
  const isFixedRightCol =
    effectiveShowMarks && styleConfig.marksPosition === "FIXED_RIGHT_COLUMN";

  const boxStyle = getQuestionBoxStyle(styleConfig);

  const activeAlign =
    item.type === "CREATIVE" ? styleConfig.stemAlign : styleConfig.questionTextAlign;

  return (
    <article
      ref={setNodeRef}
      dir={resolvedDir}
      onClick={(e) => {
        e.stopPropagation();
        onSelectQuestion?.(item.id);
      }}
      style={{
        transform: CSS.Translate.toString(transform),
        transition,
        marginTop: `${styleConfig.spaceBeforeMm}mm`,
        marginBottom: `${styleConfig.spaceAfterMm}mm`,
        fontSize: `${styleConfig.fontSizePt}pt`,
        lineHeight: styleConfig.lineHeight,
        color: styleConfig.textColor || undefined,
        breakInside: item.allowBreakInside ? "auto" : "avoid",
        pageBreakInside: item.allowBreakInside ? "auto" : "avoid",
        pageBreakAfter:
          isContentBlock && contentKind === "PAGE_BREAK" ? "always" : undefined,
        position: "relative",
        ...boxStyle,
        paddingInlineEnd: isFixedRightCol
          ? "14mm"
          : (boxStyle.padding as string | undefined),
      }}
      className={cn(
        "group/q qpb-question-block transition-shadow",
        onSelectQuestion &&
          "cursor-pointer rounded hover:ring-1 hover:ring-primary/45 print:hover:ring-0",
        isSelected && "ring-2 ring-primary/70 print:ring-0",
        isDragging && "opacity-40 ring-2 ring-primary z-30"
      )}
    >
      {/* Optional Mid-Section Inline Sub-Heading (without breaking continuous Q numbering) */}
      {item.inlineSectionHeading?.trim() && (
        <div
          style={{
            textAlign: item.inlineHeadingAlign || "center",
            fontWeight: 700,
            fontSize: `${styleConfig.fontSizePt + 0.8}pt`,
            marginTop: "3mm",
            marginBottom: "2.5mm",
          }}
        >
          {item.inlineSectionHeading}
        </div>
      )}

      {/* Email-Builder Style Floating Action & Drag Handle Bar (hidden during print) */}
      {(sectionId ||
        onMoveQuestion ||
        onMoveToPage ||
        onMoveToAnywhere ||
        onDuplicateQuestion ||
        onDeleteQuestion) && (
        <div
          onClick={(e) => e.stopPropagation()}
          className={cn(
            "print:hidden transition-opacity absolute -top-3.5 right-1 z-30 flex items-center gap-0.5 rounded-md border border-slate-200 bg-white/95 px-1.5 py-0.5 shadow-sm text-slate-600",
            isSelected || moveMenuOpen
              ? "opacity-100"
              : "opacity-0 group-hover/q:opacity-100 focus-within:opacity-100"
          )}
        >
          {sectionId && (
            <button
              type="button"
              {...attributes}
              {...listeners}
              className="inline-flex items-center gap-0.5 p-0.5 hover:text-primary cursor-grab active:cursor-grabbing text-[9px] font-bold"
              title="Drag anywhere on paper (even across sections or pages)"
            >
              <GripVertical className="h-3 w-3" />
            </button>
          )}

          {onAlignChange &&
            (!isContentBlock ||
              (contentKind !== "DIVIDER" &&
                contentKind !== "SPACER" &&
                contentKind !== "PAGE_BREAK")) && (
              <div className="flex items-center border-r border-slate-200 pr-0.5 mr-0.5">
                {(
                  [
                    { val: "left", Icon: AlignLeft },
                    { val: "center", Icon: AlignCenter },
                    { val: "right", Icon: AlignRight },
                  ] as const
                ).map(({ val, Icon }) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => onAlignChange(item.id, val)}
                    className={cn(
                      "p-0.5 rounded cursor-pointer",
                      activeAlign === val
                        ? "text-primary bg-primary/10"
                        : "hover:text-slate-950"
                    )}
                    title={`Align ${val}`}
                  >
                    <Icon className="h-3 w-3" />
                  </button>
                ))}
              </div>
            )}

          {onMoveToPage && currentPage > 1 && (
            <button
              type="button"
              onClick={() => onMoveToPage(item.id, currentPage - 1)}
              className="p-0.5 hover:text-primary cursor-pointer"
              title={`Move to Page ${currentPage - 1}`}
            >
              <ArrowLeft className="h-3 w-3" />
            </button>
          )}
          {onMoveToPage && (
            <button
              type="button"
              onClick={() => onMoveToPage(item.id, currentPage + 1)}
              className="p-0.5 hover:text-primary cursor-pointer"
              title={`Move to Page ${currentPage + 1}`}
            >
              <ArrowRight className="h-3 w-3" />
            </button>
          )}
          {onMoveQuestion && (
            <>
              <button
                type="button"
                onClick={() => onMoveQuestion(item.id, "up")}
                className="p-0.5 hover:text-slate-950 cursor-pointer"
                title="Move up"
              >
                <ArrowUp className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={() => onMoveQuestion(item.id, "down")}
                className="p-0.5 hover:text-slate-950 cursor-pointer"
                title="Move down"
              >
                <ArrowDown className="h-3 w-3" />
              </button>
            </>
          )}

          {onMoveToAnywhere && (
            <Popover open={moveMenuOpen} onOpenChange={setMoveMenuOpen}>
              <PopoverTrigger
                className="inline-flex items-center gap-0.5 px-1 py-0.5 rounded hover:bg-slate-100 hover:text-primary text-[9px] font-bold cursor-pointer"
                title="Move to any section or page"
              >
                <ArrowUpDown className="h-3 w-3" />
                <span className="hidden sm:inline">Move</span>
              </PopoverTrigger>
              <PopoverContent
                align="end"
                className="w-56 p-1.5 rounded-xl space-y-1 text-xs"
              >
                {sectionId && (
                  <div className="px-1.5 py-1 space-y-0.5 border-b border-border/60">
                    <div className="text-[10px] font-bold uppercase text-muted-foreground">
                      In Current Section
                    </div>
                    <div className="grid grid-cols-2 gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          onMoveToAnywhere(item.id, sectionId, 0);
                          setMoveMenuOpen(false);
                        }}
                        className="rounded border border-border px-2 py-1 text-[10px] font-medium hover:bg-muted cursor-pointer"
                      >
                        Send to Top
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onMoveToAnywhere(item.id, sectionId, undefined);
                          setMoveMenuOpen(false);
                        }}
                        className="rounded border border-border px-2 py-1 text-[10px] font-medium hover:bg-muted cursor-pointer"
                      >
                        Send to Bottom
                      </button>
                    </div>
                  </div>
                )}

                {allSections.length > 0 && (
                  <div className="px-1.5 py-1 space-y-0.5 border-b border-border/60 max-h-36 overflow-y-auto">
                    <div className="text-[10px] font-bold uppercase text-muted-foreground">
                      Move to Section
                    </div>
                    {allSections.map((sec) => (
                      <button
                        key={sec.id}
                        type="button"
                        onClick={() => {
                          onMoveToAnywhere(item.id, sec.id);
                          setMoveMenuOpen(false);
                        }}
                        className={cn(
                          "w-full text-left px-2 py-1 rounded text-[11px] truncate hover:bg-muted cursor-pointer",
                          sec.id === sectionId && "font-bold text-primary bg-primary/10"
                        )}
                      >
                        {sec.title}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => {
                        onMoveToAnywhere(item.id, "__NEW_FREEFORM__", undefined, currentPage);
                        setMoveMenuOpen(false);
                      }}
                      className="w-full text-left px-2 py-1 rounded text-[11px] font-semibold text-sky-600 hover:bg-sky-50 cursor-pointer"
                    >
                      + New Freeform Block Area
                    </button>
                  </div>
                )}

                <div className="px-1.5 py-1 space-y-1">
                  <div className="text-[10px] font-bold uppercase text-muted-foreground">
                    Move to Page
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {Array.from({ length: Math.max(totalPages, 1) }, (_, idx) => idx + 1).map(
                      (pg) => (
                        <button
                          key={pg}
                          type="button"
                          onClick={() => {
                            onMoveToPage?.(item.id, pg);
                            setMoveMenuOpen(false);
                          }}
                          className={cn(
                            "rounded border px-2 py-0.5 text-[10px] font-semibold cursor-pointer",
                            pg === currentPage
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-border hover:bg-muted"
                          )}
                        >
                          P{pg}
                        </button>
                      )
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        onMoveToPage?.(item.id, totalPages + 1);
                        setMoveMenuOpen(false);
                      }}
                      className="rounded border border-dashed border-primary/50 px-2 py-0.5 text-[10px] font-semibold text-primary hover:bg-primary/10 cursor-pointer"
                    >
                      + Page {totalPages + 1}
                    </button>
                  </div>
                </div>
              </PopoverContent>
            </Popover>
          )}

          {onDuplicateQuestion && (
            <button
              type="button"
              onClick={() => onDuplicateQuestion(item.id)}
              className="p-0.5 hover:text-slate-950 cursor-pointer"
              title="Duplicate"
            >
              <Copy className="h-3 w-3" />
            </button>
          )}
          {onDeleteQuestion && (
            <button
              type="button"
              onClick={() => onDeleteQuestion(item.id)}
              className="p-0.5 hover:text-red-600 cursor-pointer"
              title="Delete"
            >
              <Trash2 className="h-3 w-3" />
            </button>
          )}
        </div>
      )}

      {/* Freeform Email-Builder Content Block Rendering */}
      {isContentBlock && (
        <div>
          {contentKind === "DIVIDER" && (
            <div style={{ padding: "2mm 0" }}>
              <div
                style={{
                  borderTop: `${
                    item.contentBlock?.dividerStyle === "double"
                      ? Math.max(3, item.contentBlock?.dividerThicknessPx || 3)
                      : item.contentBlock?.dividerThicknessPx || 1
                  }px ${
                    item.contentBlock?.dividerStyle === "none"
                      ? "solid"
                      : item.contentBlock?.dividerStyle || "solid"
                  } ${item.contentBlock?.dividerColor || "#94a3b8"}`,
                }}
              />
            </div>
          )}

          {contentKind === "SPACER" && (
            <div
              style={{ height: `${item.contentBlock?.spacerMm ?? 8}mm` }}
              className="flex items-center justify-center"
            >
              <span className="print:hidden opacity-0 group-hover/q:opacity-100 text-[9px] font-semibold text-slate-400 border border-dashed border-slate-300 rounded px-2 py-0.5">
                Spacer ({item.contentBlock?.spacerMm ?? 8} mm)
              </span>
            </div>
          )}

          {contentKind === "PAGE_BREAK" && (
            <div className="print:hidden my-1 border-t-2 border-dashed border-amber-400/80 flex justify-center">
              <span className="-mt-2.5 bg-amber-50 text-amber-700 border border-amber-300 rounded-full px-2.5 py-0.2 text-[9px] font-bold">
                Manual Page Break (Moves Next Content to Next Page on Print)
              </span>
            </div>
          )}

          {(contentKind === "HEADING" || contentKind === "CALLOUT") && (
            <div
              style={{
                textAlign: styleConfig.questionTextAlign,
                overflowWrap: "anywhere",
              }}
            >
              {item.contentBlock?.badgeText?.trim() && (
                <div
                  style={{
                    fontSize: "0.75em",
                    fontWeight: 700,
                    letterSpacing: "0.06em",
                    textTransform: "uppercase",
                    color: styleConfig.questionBorderColor || "#0ea5e9",
                    marginBottom: "2px",
                  }}
                >
                  {item.contentBlock.badgeText}
                </div>
              )}
              <div
                style={{ fontWeight: contentKind === "HEADING" ? 700 : 500 }}
                className="qpb-rich-html"
                dangerouslySetInnerHTML={{
                  __html: renderAcademicRichText(item.questionHtml || ""),
                }}
              />
            </div>
          )}

          {contentKind === "TEXT" && (
            <div
              style={{
                textAlign: styleConfig.questionTextAlign,
                overflowWrap: "anywhere",
              }}
              className="qpb-rich-html"
              dangerouslySetInnerHTML={{
                __html: renderAcademicRichText(item.questionHtml || ""),
              }}
            />
          )}

          {contentKind === "IMAGE" && item.questionHtml?.trim() && (
            <div
              style={{
                textAlign: styleConfig.questionTextAlign,
                fontWeight: 500,
                marginBottom: item.media.length > 0 ? "1.5mm" : 0,
              }}
              className="qpb-rich-html"
              dangerouslySetInnerHTML={{
                __html: renderAcademicRichText(item.questionHtml),
              }}
            />
          )}

          {contentKind === "TWO_COLUMN" && (
            <div
              style={{
                display: "grid",
                gridTemplateColumns: `${
                  item.contentBlock?.columnSplitPct ?? 50
                }% minmax(0, ${100 - (item.contentBlock?.columnSplitPct ?? 50)}%)`,
                gap: "5mm",
                textAlign: styleConfig.questionTextAlign,
              }}
            >
              <div
                style={{ overflowWrap: "anywhere" }}
                className="qpb-rich-html"
                dangerouslySetInnerHTML={{
                  __html: renderAcademicRichText(item.questionHtml || ""),
                }}
              />
              <div
                style={{ overflowWrap: "anywhere" }}
                className="qpb-rich-html"
                dangerouslySetInnerHTML={{
                  __html: renderAcademicRichText(item.contentBlock?.rightHtml || ""),
                }}
              />
            </div>
          )}

          {contentKind === "SIGNATURE_STRIP" && (
            <div
              style={{
                display: "grid",
                gridTemplateColumns: `${
                  item.contentBlock?.columnSplitPct ?? 50
                }% minmax(0, ${100 - (item.contentBlock?.columnSplitPct ?? 50)}%)`,
                gap: "12mm",
                paddingTop: "6mm",
              }}
            >
              <div style={{ textAlign: "center" }}>
                <div style={{ borderTop: "1px solid #334155", paddingTop: "3px", fontSize: "0.9em", fontWeight: 600 }}>
                  {item.questionHtml || "Invigilator Signature"}
                </div>
              </div>
              <div style={{ textAlign: "center" }}>
                <div style={{ borderTop: "1px solid #334155", paddingTop: "3px", fontSize: "0.9em", fontWeight: 600 }}>
                  {item.contentBlock?.rightHtml || "Head Examiner Signature"}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Question Prompt / Stem Row (Standard Exam Questions) */}
      {!isContentBlock && !isGroupedCreativeWithoutStem && (
        <div
          style={{
            display: "flex",
            alignItems: isLastLineMarks ? "flex-end" : "flex-start",
            justifyContent: "space-between",
            gap: "8px",
          }}
        >
          <div
            style={{
              flex: 1,
              minWidth: 0,
              textAlign:
                item.type === "CREATIVE"
                  ? styleConfig.stemAlign
                  : styleConfig.questionTextAlign,
              overflowWrap: "anywhere",
            }}
          >
            <span style={{ fontWeight: 700, marginInlineEnd: "5px" }}>
              {resolvedNumber}
            </span>
            <span
              className="qpb-rich-html"
              dangerouslySetInnerHTML={{
                __html: renderAcademicRichText(
                  mainText ||
                    (isAr
                      ? "سؤال بدون نص"
                      : isBn
                      ? "প্রশ্ন লিখুন"
                      : "Untitled question")
                ),
              }}
            />
            {isInlineMarks && (
              <span
                style={{
                  fontWeight: 600,
                  marginInlineStart: "6px",
                  whiteSpace: "nowrap",
                  ...badgeVisualStyle,
                }}
              >
                {marksLabel}
              </span>
            )}
          </div>

          {(isFirstLineMarks || isLastLineMarks) && (
            <span
              style={{
                fontWeight: 600,
                whiteSpace: "nowrap",
                flexShrink: 0,
                marginInlineStart: "8px",
                ...badgeVisualStyle,
              }}
            >
              {marksLabel}
            </span>
          )}
        </div>
      )}

      {isFixedRightCol && (
        <span
          style={{
            position: "absolute",
            insetInlineEnd: "2mm",
            top: 0,
            width: "11mm",
            textAlign: resolvedDir === "rtl" ? "left" : "right",
            fontWeight: 600,
          }}
        >
          {marksDisplay}
        </span>
      )}

      {/* Optional Word Bank for Fill-in-the-blanks */}
      {item.type === "FILL_IN_BLANKS" &&
        item.fillInBlanks?.showWordBank &&
        item.fillInBlanks.wordBank.length > 0 && (
          <div
            style={{
              marginTop: "2mm",
              padding: "1.5mm 3mm",
              border: "1px dashed #94a3b8",
              borderRadius: "4px",
              fontSize: "0.9em",
            }}
          >
            <strong>
              {isAr
                ? "بنك الكلمات: "
                : isBn
                ? "শব্দভাণ্ডার: "
                : "Word Bank: "}
            </strong>
            {item.fillInBlanks.wordBank.join("  •  ")}
          </div>
        )}

      {/* Attached Diagrams / Images */}
      {item.media && item.media.length > 0 && (
        <div style={{ marginTop: "2mm", marginBottom: "2mm" }}>
          {item.media.map((img) => {
            const isFloatLeft = img.align === "float-left";
            const isFloatRight = img.align === "float-right";
            const wrapperStyle: CSSProperties = isFloatLeft
              ? { float: "left", marginRight: "4mm", marginBottom: "2mm", width: `${img.widthPercent}%` }
              : isFloatRight
              ? { float: "right", marginLeft: "4mm", marginBottom: "2mm", width: `${img.widthPercent}%` }
              : {
                  width: `${img.widthPercent}%`,
                  marginLeft:
                    img.align === "center" || img.align === "right" ? "auto" : undefined,
                  marginRight:
                    img.align === "center" || img.align === "left" ? "auto" : undefined,
                  marginBottom: "2mm",
                };

            return (
              <figure key={img.id} style={wrapperStyle}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={img.url}
                  alt={img.caption || "Question diagram"}
                  style={{
                    width: "100%",
                    height: "auto",
                    display: "block",
                    borderRadius: "4px",
                    border: img.borderEnabled
                      ? `1px solid ${img.borderColor || "#cbd5e1"}`
                      : undefined,
                  }}
                />
                {img.caption && (
                  <figcaption
                    style={{
                      fontSize: "0.85em",
                      color: "#475569",
                      textAlign: "center",
                      marginTop: "1mm",
                    }}
                  >
                    {img.caption}
                  </figcaption>
                )}
              </figure>
            );
          })}
          <div style={{ clear: "both" }} />
        </div>
      )}

      {/* Attached Data Table */}
      {item.table && (
        <table
          style={{
            width: "100%",
            marginTop: "2mm",
            marginBottom: "2mm",
            borderCollapse: "collapse",
            fontSize: "0.92em",
          }}
        >
          <thead>
            <tr>
              {item.table.headers.map((head, idx) => (
                <th
                  key={`qth-${idx}`}
                  style={{
                    padding: "3px 7px",
                    textAlign: "left",
                    backgroundColor: "#f8fafc",
                    border: item.table!.bordered
                      ? `1px solid ${item.table!.borderColor || "#94a3b8"}`
                      : "none",
                  }}
                  dangerouslySetInnerHTML={{ __html: renderAcademicRichText(head) }}
                />
              ))}
            </tr>
          </thead>
          <tbody>
            {item.table.rows.map((row, rIdx) => (
              <tr key={`qtr-${rIdx}`}>
                {row.map((cell, cIdx) => (
                  <td
                    key={`qtd-${rIdx}-${cIdx}`}
                    style={{
                      padding: "3px 7px",
                      border: item.table!.bordered
                        ? `1px solid ${item.table!.borderColor || "#cbd5e1"}`
                        : "none",
                    }}
                    dangerouslySetInnerHTML={{ __html: renderAcademicRichText(cell) }}
                  />
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {/* MCQ Statements (i, ii, iii + Closing Question — e.g. NCTB বহুপদী MCQ) */}
      {item.type === "MCQ" &&
        item.mcq?.statements &&
        item.mcq.statements.length > 0 && (
          <div
            style={{
              paddingInlineStart: `${Math.max(4, styleConfig.optionIndentMm)}mm`,
              marginTop: `${Math.max(1, styleConfig.optionGapYMm)}mm`,
              marginBottom: `${Math.max(1.5, styleConfig.optionGapYMm)}mm`,
            }}
          >
            <div style={{ display: "flex", flexDirection: "column", gap: "1px" }}>
              {item.mcq.statements.map((st, sIdx) => {
                const stLabel = formatOptionLabel(
                  sIdx,
                  item.mcq!.statementLabelStyle || "ROMAN",
                  language
                );
                return (
                  <div
                    key={st.id}
                    style={{
                      display: "flex",
                      alignItems: "flex-start",
                      gap: "6px",
                    }}
                  >
                    <span
                      style={{
                        minWidth: "20px",
                        fontWeight: 500,
                        whiteSpace: "nowrap",
                      }}
                    >
                      {stLabel}.
                    </span>
                    <span
                      className="qpb-rich-html"
                      dangerouslySetInnerHTML={{
                        __html: renderAcademicRichText(st.textHtml),
                      }}
                    />
                  </div>
                );
              })}
            </div>
            {item.mcq.closingPromptHtml?.trim() && (
              <div
                style={{
                  marginTop: "2px",
                  fontWeight: 500,
                }}
                className="qpb-rich-html"
                dangerouslySetInnerHTML={{
                  __html: renderAcademicRichText(item.mcq.closingPromptHtml),
                }}
              />
            )}
          </div>
        )}

      {/* MCQ Options */}
      {item.type === "MCQ" && item.mcq && item.mcq.options.length > 0 && (
        <div
          style={{
            paddingInlineStart: `${styleConfig.optionIndentMm}mm`,
            marginTop: `${styleConfig.optionGapYMm}mm`,
            columnGap: `${styleConfig.optionGapXMm}mm`,
            rowGap: `${styleConfig.optionGapYMm}mm`,
            textAlign: styleConfig.optionTextAlign,
          }}
          className={cn(
            "grid",
            resolveMcqGridColumns(styleConfig.mcqLayout),
            styleConfig.mcqLayout === "2-col" &&
              styleConfig.mcqColumnFlow === "col" &&
              item.mcq.options.length <= 4 &&
              "grid-flow-col grid-rows-2"
          )}
        >
          {item.mcq.options.map((opt, idx) => {
            const label = formatOptionLabel(
              idx,
              styleConfig.optionLabelStyle,
              language
            );
            const highlightCorrect = showAnswerKey && opt.isCorrect;
            const isCircleBadge = styleConfig.optionPunctuation === "CIRCLE";
            return (
              <div
                key={opt.id}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "5px",
                  overflowWrap: "break-word",
                  backgroundColor: highlightCorrect ? "#dcfce7" : undefined,
                  color: highlightCorrect ? "#166534" : undefined,
                  borderRadius: highlightCorrect ? "3px" : undefined,
                  padding: highlightCorrect ? "0 4px" : undefined,
                  fontWeight: highlightCorrect ? 600 : undefined,
                }}
              >
                {isCircleBadge ? (
                  <span
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      width: "1.45em",
                      height: "1.45em",
                      borderRadius: "9999px",
                      border: "1px solid currentColor",
                      fontSize: "0.86em",
                      fontWeight: 600,
                      lineHeight: 1,
                      flexShrink: 0,
                    }}
                  >
                    {label}
                  </span>
                ) : (
                  <span style={{ fontWeight: 600, whiteSpace: "nowrap" }}>
                    {formatOptionPrefix(label, styleConfig.optionPunctuation)}
                  </span>
                )}
                <span
                  className="qpb-rich-html"
                  dangerouslySetInnerHTML={{
                    __html: renderAcademicRichText(opt.textHtml),
                  }}
                />
              </div>
            );
          })}
        </div>
      )}

      {/* CREATIVE (CQ) Sub-Questions */}
      {item.type === "CREATIVE" && item.creative && (
        <div
          style={{
            display: isGroupedCreativeWithoutStem ? "flex" : "block",
            alignItems: "flex-start",
            gap: isGroupedCreativeWithoutStem ? "6px" : undefined,
          }}
        >
          {isGroupedCreativeWithoutStem && (
            <span style={{ fontWeight: 700, whiteSpace: "nowrap", flexShrink: 0 }}>
              {resolvedNumber}
            </span>
          )}
          <div
            style={{
              flex: isGroupedCreativeWithoutStem ? 1 : undefined,
              paddingInlineStart: isGroupedCreativeWithoutStem
                ? "0mm"
                : `${styleConfig.optionIndentMm}mm`,
              marginTop: isGroupedCreativeWithoutStem
                ? "0mm"
                : `${Math.max(1.5, styleConfig.optionGapYMm)}mm`,
              columnGap: `${styleConfig.optionGapXMm}mm`,
              rowGap: `${styleConfig.optionGapYMm}mm`,
            }}
            className={
              item.creative.subLayout && item.creative.subLayout !== "1-col"
                ? `grid ${resolveMcqGridColumns(item.creative.subLayout)}`
                : "flex flex-col"
            }
          >
            {item.creative.subQuestions.map((sub, idx) => {
              const label =
                sub.label ||
                formatOptionLabel(idx, item.creative!.subLabelStyle, language);
              const subPunct = item.creative?.subPunctuation || "PAREN";
              const subMarkText = formatLocalizedDigits(
                formatMarksValue(sub.marks),
                language
              );
              return (
                <div key={sub.id}>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "flex-start",
                      justifyContent: "space-between",
                      gap: "8px",
                    }}
                  >
                    <div style={{ flex: 1, minWidth: 0, overflowWrap: "anywhere" }}>
                      <span style={{ fontWeight: 600, marginInlineEnd: "5px" }}>
                        {formatOptionPrefix(label, subPunct)}
                      </span>
                      <span
                        dangerouslySetInnerHTML={{
                          __html: renderAcademicRichText(sub.promptHtml),
                        }}
                      />
                    </div>
                    {effectiveShowMarks && sub.showMarks !== false && sub.marks > 0 && (
                      <span style={{ fontWeight: 500, whiteSpace: "nowrap" }}>
                        {subMarkText}
                      </span>
                    )}
                  </div>
                  {showAnswerKey && sub.answerHtml && (
                    <div
                      style={{
                        marginTop: "2px",
                        paddingInlineStart: "14px",
                        fontSize: "0.9em",
                        color: "#166534",
                      }}
                    >
                      <strong>
                        {isAr ? "الإجابة:" : isBn ? "উত্তর:" : "Ans:"}
                      </strong>{" "}
                      <span
                        dangerouslySetInnerHTML={{
                          __html: renderAcademicRichText(sub.answerHtml),
                        }}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* SHORT / LONG WRITTEN Answer Space */}
      {(item.type === "SHORT_WRITTEN" || item.type === "LONG_WRITTEN") &&
        item.written?.showAnswerLines && (
          <div style={{ marginTop: "3mm" }}>
            {item.written.lineStyle === "blank" ? (
              <div style={{ height: `${item.written.blankSpaceMm}mm` }} />
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "5.5mm" }}>
                {Array.from({ length: item.written.lineCount }).map((_, idx) => (
                  <div
                    key={`ln-${idx}`}
                    style={{
                      borderBottom:
                        item.written!.lineStyle === "dotted"
                          ? `1px dotted ${item.written!.lineColor || "#94a3b8"}`
                          : `1px solid ${item.written!.lineColor || "#cbd5e1"}`,
                      height: "4mm",
                    }}
                  />
                ))}
              </div>
            )}
          </div>
        )}

      {/* MATCHING 2-Column Table */}
      {item.type === "MATCHING" && item.matching && (
        <table
          style={{
            width: "100%",
            marginTop: "2.5mm",
            borderCollapse: "collapse",
            fontSize: "0.95em",
          }}
        >
          <thead>
            <tr>
              <th
                style={{
                  width: `${item.matching.leftColumnWidthPct}%`,
                  textAlign: "left",
                  padding: "4px 8px",
                  border: item.matching.showBorders
                    ? `1px solid ${item.matching.borderColor || "#94a3b8"}`
                    : "none",
                  backgroundColor: "#f8fafc",
                }}
              >
                {item.matching.leftHeader}
              </th>
              <th
                style={{
                  textAlign: "left",
                  padding: "4px 8px",
                  border: item.matching.showBorders
                    ? `1px solid ${item.matching.borderColor || "#94a3b8"}`
                    : "none",
                  backgroundColor: "#f8fafc",
                }}
              >
                {item.matching.rightHeader}
              </th>
            </tr>
          </thead>
            <tbody>
              {item.matching.pairs.map((pair, idx) => {
                const leftIdx = formatLocalizedDigits(idx + 1, language);
                const rightLabel = formatOptionPrefix(
                  formatOptionLabel(
                    idx,
                    isAr ? "ARABIC_ABJAD" : isBn ? "BANGLA_KA" : "LOWER_ALPHA",
                    language
                  ),
                  "PAREN"
                );
                return (
                  <tr key={pair.id}>
                    <td
                      style={{
                        padding: "4px 8px",
                        textAlign: resolvedDir === "rtl" ? "right" : "left",
                        border: item.matching!.showBorders
                          ? `1px solid ${item.matching!.borderColor || "#cbd5e1"}`
                          : "none",
                      }}
                    >
                      {leftIdx}.{" "}
                      <span
                        dangerouslySetInnerHTML={{
                          __html: renderAcademicRichText(pair.leftHtml),
                        }}
                      />
                    </td>
                    <td
                      style={{
                        padding: "4px 8px",
                        textAlign: resolvedDir === "rtl" ? "right" : "left",
                        border: item.matching!.showBorders
                          ? `1px solid ${item.matching!.borderColor || "#cbd5e1"}`
                          : "none",
                      }}
                    >
                      {rightLabel}{" "}
                      <span
                        dangerouslySetInnerHTML={{
                          __html: renderAcademicRichText(pair.rightHtml),
                        }}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
        </table>
      )}

      {/* Answer Key for True/False, Fill-in-blanks & Explanation */}
      {showAnswerKey && item.type === "TRUE_FALSE" && item.trueFalse && (
        <div
          style={{
            marginTop: "2px",
            paddingInlineStart: `${styleConfig.optionIndentMm}mm`,
            fontSize: "0.9em",
            color: "#166534",
            fontWeight: 600,
          }}
        >
          {isAr
            ? `الإجابة: ${item.trueFalse.correctValue ? "صحيح (✓)" : "خطأ (✗)"}`
            : isBn
            ? `উত্তর: ${item.trueFalse.correctValue ? "সত্য" : "মিথ্যা"}`
            : `Answer: ${item.trueFalse.correctValue ? "True" : "False"}`}
        </div>
      )}

      {showAnswerKey &&
        item.type === "FILL_IN_BLANKS" &&
        item.fillInBlanks &&
        item.fillInBlanks.acceptedAnswers.length > 0 && (
          <div
            style={{
              marginTop: "2px",
              paddingInlineStart: `${styleConfig.optionIndentMm}mm`,
              fontSize: "0.9em",
              color: "#166534",
              fontWeight: 600,
            }}
          >
            {isAr ? "الإجابة:" : isBn ? "উত্তর:" : "Answer:"}{" "}
            {item.fillInBlanks.acceptedAnswers.join(" / ")}
          </div>
        )}

      {showAnswerKey && item.answerExplanationHtml && (
        <div
          style={{
            marginTop: "2px",
            paddingInlineStart: `${styleConfig.optionIndentMm}mm`,
            fontSize: "0.88em",
            color: "#15803d",
          }}
        >
          <strong>{isAr ? "التوضيح:" : isBn ? "ব্যাখ্যা:" : "Explanation:"}</strong>{" "}
          <span
            dangerouslySetInnerHTML={{
              __html: renderAcademicRichText(item.answerExplanationHtml),
            }}
          />
        </div>
      )}

      {/* Email-Builder Style "+ Insert Block Below" Line (hidden on print) */}
      {onInsertAfter && (
        <div
          onClick={(e) => e.stopPropagation()}
          className={cn(
            "print:hidden transition-opacity flex items-center justify-center -mb-2 pt-0.5",
            insertMenuOpen
              ? "opacity-100"
              : "opacity-0 group-hover/q:opacity-100 focus-within:opacity-100"
          )}
        >
          <Popover open={insertMenuOpen} onOpenChange={setInsertMenuOpen}>
            <PopoverTrigger
              className="inline-flex items-center gap-1 rounded-full border border-primary/35 bg-white/95 px-2 py-0 text-[9px] font-bold text-primary shadow-2xs hover:bg-primary hover:text-white transition-colors cursor-pointer"
              title="Insert a question or block right below"
            >
              <Plus className="h-2.5 w-2.5" />
              Insert Below
            </PopoverTrigger>
            <PopoverContent align="center" className="w-64 p-2 rounded-xl space-y-1.5">
              <div className="text-[10px] font-bold uppercase text-muted-foreground px-1">
                Insert Block Below
              </div>
              <div className="grid grid-cols-2 gap-1">
                {QUICK_INSERT_OPTIONS.map((opt) => (
                  <button
                    key={`${opt.questionType}-${opt.contentBlockKind || "q"}`}
                    type="button"
                    onClick={() => {
                      onInsertAfter(opt.questionType, opt.contentBlockKind);
                      setInsertMenuOpen(false);
                    }}
                    className="rounded-lg border border-border/70 px-2 py-1 text-left text-[11px] font-medium hover:border-primary/60 hover:bg-primary/5 cursor-pointer truncate"
                  >
                    + {opt.label}
                  </button>
                ))}
              </div>
            </PopoverContent>
          </Popover>
        </div>
      )}
    </article>
  );
});
