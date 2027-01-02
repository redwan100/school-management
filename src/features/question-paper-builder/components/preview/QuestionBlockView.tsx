"use client";

import React, { type CSSProperties } from "react";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Copy, Trash2 } from "lucide-react";
import type {
  MarksBadgeStyle,
  McqOptionLayout,
  PaperLanguage,
  QuestionItem,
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
  item: QuestionItem;
  displayNumber: string;
  styleConfig: TypographyStyleConfig;
  language: PaperLanguage;
  showAnswerKey: boolean;
  showQuestionMarks?: boolean;
  currentPage?: number;
  isSelected?: boolean;
  onSelectQuestion?: (questionId: string) => void;
  onMoveQuestion?: (questionId: string, dir: "up" | "down") => void;
  onMoveToPage?: (questionId: string, targetPage: number) => void;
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

export const QuestionBlockView = React.memo(function QuestionBlockView({
  item,
  displayNumber,
  styleConfig,
  language,
  showAnswerKey,
  showQuestionMarks = true,
  currentPage = 1,
  isSelected,
  onSelectQuestion,
  onMoveQuestion,
  onMoveToPage,
  onDuplicateQuestion,
  onDeleteQuestion,
}: QuestionBlockViewProps) {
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

  const effectiveShowMarks = showQuestionMarks && item.showMarks !== false;
  const isInlineMarks =
    effectiveShowMarks && styleConfig.marksPosition === "INLINE_PARENTHESES";
  const isFirstLineMarks =
    effectiveShowMarks && styleConfig.marksPosition === "FLUSH_RIGHT_FIRST_LINE";
  const isLastLineMarks =
    effectiveShowMarks && styleConfig.marksPosition === "FLUSH_RIGHT_LAST_LINE";
  const isFixedRightCol =
    effectiveShowMarks && styleConfig.marksPosition === "FIXED_RIGHT_COLUMN";

  const boxStyle = getQuestionBoxStyle(styleConfig);

  return (
    <article
      dir={resolvedDir}
      onClick={() => onSelectQuestion?.(item.id)}
      style={{
        marginTop: `${styleConfig.spaceBeforeMm}mm`,
        marginBottom: `${styleConfig.spaceAfterMm}mm`,
        fontSize: `${styleConfig.fontSizePt}pt`,
        lineHeight: styleConfig.lineHeight,
        color: styleConfig.textColor || undefined,
        breakInside: item.allowBreakInside ? "auto" : "avoid",
        pageBreakInside: item.allowBreakInside ? "auto" : "avoid",
        position: "relative",
        ...boxStyle,
        paddingInlineEnd: isFixedRightCol
          ? "14mm"
          : (boxStyle.padding as string | undefined),
      }}
      className={cn(
        "group/q qpb-question-block transition-shadow",
        onSelectQuestion &&
          "cursor-pointer rounded hover:ring-1 hover:ring-primary/40 print:hover:ring-0",
        isSelected && "ring-2 ring-primary/60 print:ring-0"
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

      {/* Floating Handle Bar on Hover (hidden during print) */}
      {(onMoveQuestion || onMoveToPage || onDuplicateQuestion || onDeleteQuestion) && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="print:hidden opacity-0 group-hover/q:opacity-100 focus-within:opacity-100 transition-opacity absolute -top-3 right-1 z-20 flex items-center gap-0.5 rounded-md border border-slate-200 bg-white/95 px-1 py-0.5 shadow-sm text-slate-600"
        >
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
                title="Move question up"
              >
                <ArrowUp className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={() => onMoveQuestion(item.id, "down")}
                className="p-0.5 hover:text-slate-950 cursor-pointer"
                title="Move question down"
              >
                <ArrowDown className="h-3 w-3" />
              </button>
            </>
          )}
          {onDuplicateQuestion && (
            <button
              type="button"
              onClick={() => onDuplicateQuestion(item.id)}
              className="p-0.5 hover:text-slate-950 cursor-pointer"
              title="Duplicate question"
            >
              <Copy className="h-3 w-3" />
            </button>
          )}
          {onDeleteQuestion && (
            <button
              type="button"
              onClick={() => onDeleteQuestion(item.id)}
              className="p-0.5 hover:text-red-600 cursor-pointer"
              title="Delete question"
            >
              <Trash2 className="h-3 w-3" />
            </button>
          )}
        </div>
      )}

      {/* Question Prompt / Stem Row */}
      {!isGroupedCreativeWithoutStem && (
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
    </article>
  );
});
