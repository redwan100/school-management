"use client";

import { type CSSProperties, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  FilePlus2,
  Minus,
  Plus,
  SplitSquareVertical,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { KubaiDuotonePrinter } from "@/components/icons/PrinterDuoIcon";
import type {
  DividerStyle,
  PaperSection,
  QuestionItem,
  QuestionPaperDocument,
} from "../../types/paper.types";
import { computeSectionMarks, formatMarksValue } from "../../utils/marks-calculator";
import {
  computeSectionStartIndices,
  formatLocalizedDigits,
  formatQuestionNumber,
} from "../../utils/numbering";
import { formatHeaderSubjectName } from "../../utils/localization";
import {
  getPageDimensionsMm,
  resolveEffectiveStyle,
  resolveFontFamilyCss,
} from "../../utils/style-inheritance";
import { PaperHeaderView } from "./PaperHeaderView";
import { QuestionBlockView } from "./QuestionBlockView";
import { cn } from "@/lib/utils";

export type CanvasPaperMode = "paper" | "key";

interface LivePaperCanvasProps {
  document: QuestionPaperDocument;
  paperMode: CanvasPaperMode;
  selectedQuestionId?: string | null;
  onSelectQuestion?: (questionId: string) => void;
  onSelectHeaderBlock?: (blockId: string) => void;
  onMoveQuestion?: (sectionId: string, questionId: string, dir: "up" | "down") => void;
  onMoveQuestionToPage?: (
    sectionId: string,
    questionId: string,
    targetPage: number | undefined
  ) => void;
  onDuplicateQuestion?: (sectionId: string, questionId: string) => void;
  onDeleteQuestion?: (sectionId: string, questionId: string) => void;
  onSetPageCount?: (pageCount: number) => void;
  onAutoDistributePages?: (pageCount: number) => void;
  onPrintCurrent?: () => void;
  onZoomChange: (nextZoom: number) => void;
}

interface PositionedQuestionEntry {
  item: QuestionItem;
  indexInSection: number;
  indexInPaper: number;
}

interface PageSectionChunk {
  section: PaperSection;
  showSectionHeader: boolean;
  items: PositionedQuestionEntry[];
}

interface CanvasPageSlice {
  pageNumber: number;
  chunks: PageSectionChunk[];
}

function buildCanvasPages(
  sections: PaperSection[],
  requestedPageCount: number
): CanvasPageSlice[] {
  const sectionStartIndices = computeSectionStartIndices(sections);
  const pageChunksMap = new Map<number, Map<string, PageSectionChunk>>();
  const seenSections = new Set<string>();

  let currentFlowPage = 1;
  let maxPageUsed = 1;

  sections.forEach((section, sIdx) => {
    const startIdx = sectionStartIndices[sIdx] ?? 0;

    if (section.pageNumber && section.pageNumber >= 1) {
      currentFlowPage = section.pageNumber;
    } else if (section.startOnNewPage && sIdx > 0) {
      currentFlowPage += 1;
    }

    if (section.items.length === 0) {
      const targetPg = Math.max(1, currentFlowPage);
      maxPageUsed = Math.max(maxPageUsed, targetPg);
      if (!pageChunksMap.has(targetPg)) {
        pageChunksMap.set(targetPg, new Map());
      }
      const secMap = pageChunksMap.get(targetPg)!;
      if (!secMap.has(section.id)) {
        secMap.set(section.id, {
          section,
          showSectionHeader:
            !seenSections.has(section.id) && section.showHeader !== false,
          items: [],
        });
        seenSections.add(section.id);
      }
      return;
    }

    section.items.forEach((item, qIdx) => {
      let targetPg = currentFlowPage;
      if (item.pageNumber && item.pageNumber >= 1) {
        targetPg = item.pageNumber;
        currentFlowPage = targetPg;
      } else if (item.startOnNewPage && (qIdx > 0 || !section.startOnNewPage)) {
        targetPg = currentFlowPage + 1;
        currentFlowPage = targetPg;
      }

      targetPg = Math.max(1, targetPg);
      maxPageUsed = Math.max(maxPageUsed, targetPg);

      if (!pageChunksMap.has(targetPg)) {
        pageChunksMap.set(targetPg, new Map());
      }
      const secMap = pageChunksMap.get(targetPg)!;
      if (!secMap.has(section.id)) {
        secMap.set(section.id, {
          section,
          showSectionHeader:
            !seenSections.has(section.id) && section.showHeader !== false,
          items: [],
        });
        seenSections.add(section.id);
      }

      secMap.get(section.id)!.items.push({
        item,
        indexInSection: qIdx,
        indexInPaper: startIdx + qIdx,
      });
    });
  });

  const resolvedTotal = Math.max(1, requestedPageCount, maxPageUsed);
  const pages: CanvasPageSlice[] = [];
  for (let pg = 1; pg <= resolvedTotal; pg += 1) {
    const secMap = pageChunksMap.get(pg);
    pages.push({
      pageNumber: pg,
      chunks: secMap ? Array.from(secMap.values()) : [],
    });
  }

  return pages;
}

function resolveSectionBoxStyle(section: PaperSection): CSSProperties {
  const bStyle = section.boxBorderStyle || "none";
  const bColor = section.boxBorderColor || "#cbd5e1";
  const bWidth = section.boxBorderWidthPx || 1;
  const paddingMm = section.boxPaddingMm ?? 0;
  const pad = paddingMm > 0 ? `${paddingMm}mm` : bStyle !== "none" ? "3mm" : undefined;
  const bg =
    section.boxBackgroundColor && section.boxBackgroundColor !== "transparent"
      ? section.boxBackgroundColor
      : undefined;

  switch (bStyle) {
    case "full-box":
      return {
        border: `${bWidth}px solid ${bColor}`,
        borderRadius: `${section.boxBorderRadiusPx ?? 4}px`,
        padding: pad,
        backgroundColor: bg,
      };
    case "dashed-box":
      return {
        border: `${bWidth}px dashed ${bColor}`,
        borderRadius: `${section.boxBorderRadiusPx ?? 4}px`,
        padding: pad,
        backgroundColor: bg,
      };
    case "dotted-box":
      return {
        border: `${bWidth}px dotted ${bColor}`,
        borderRadius: `${section.boxBorderRadiusPx ?? 4}px`,
        padding: pad,
        backgroundColor: bg,
      };
    case "double-box":
      return {
        border: `${Math.max(3, bWidth)}px double ${bColor}`,
        borderRadius: `${section.boxBorderRadiusPx ?? 4}px`,
        padding: pad,
        backgroundColor: bg,
      };
    case "left-accent":
      return {
        borderLeft: `${Math.max(3, bWidth * 2)}px solid ${bColor}`,
        paddingLeft: paddingMm > 0 ? `${paddingMm}mm` : "3.5mm",
        backgroundColor: bg,
      };
    case "bottom-rule":
      return {
        borderBottom: `${bWidth}px solid ${bColor}`,
        paddingBottom: paddingMm > 0 ? `${paddingMm}mm` : "2.5mm",
        backgroundColor: bg,
      };
    case "none":
    default:
      return {
        padding: paddingMm > 0 ? `${paddingMm}mm` : undefined,
        backgroundColor: bg,
      };
  }
}

function resolveBorderLineCss(
  style: DividerStyle | undefined,
  widthPx: number,
  color: string
): string | undefined {
  if (!style || style === "none") return undefined;
  const px = style === "double" ? Math.max(3, widthPx) : widthPx;
  return `${px}px ${style} ${color}`;
}

interface PageSheetProps {
  pageNumber: number;
  totalPages: number;
  chunks: PageSectionChunk[];
  widthMm: number;
  heightMm: number;
  fontFamily: string;
  footerTopRule?: string;
  document: QuestionPaperDocument;
  showAnswerKey: boolean;
  selectedQuestionId?: string | null;
  onSelectQuestion?: (questionId: string) => void;
  onSelectHeaderBlock?: (blockId: string) => void;
  onMoveQuestion?: (sectionId: string, questionId: string, dir: "up" | "down") => void;
  onMoveToPage?: (sectionId: string, questionId: string, targetPage: number) => void;
  onDuplicateQuestion?: (sectionId: string, questionId: string) => void;
  onDeleteQuestion?: (sectionId: string, questionId: string) => void;
  onAddPage?: () => void;
}

function PageSheet({
  pageNumber,
  totalPages,
  chunks,
  widthMm,
  heightMm,
  fontFamily,
  footerTopRule,
  document,
  showAnswerKey,
  selectedQuestionId,
  onSelectQuestion,
  onSelectHeaderBlock,
  onMoveQuestion,
  onMoveToPage,
  onDuplicateQuestion,
  onDeleteQuestion,
  onAddPage,
}: PageSheetProps) {
  const { layoutConfig, metadata, headerBlocks } = document;
  const isBn = metadata.language === "BN";
  const isAr = metadata.language === "AR";
  const isRtl = isAr || layoutConfig.defaults.textDirection === "rtl";
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const [fillPct, setFillPct] = useState<number>(0);

  useEffect(() => {
    const el = sheetRef.current;
    if (!el) return;

    const targetPx = heightMm * 3.7795275591;
    const measure = () => {
      if (!targetPx) return;
      const pct = Math.round((el.scrollHeight / targetPx) * 100);
      setFillPct(pct);
    };

    const raf = requestAnimationFrame(measure);
    const observer = new ResizeObserver(() => {
      measure();
    });
    observer.observe(el);

    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
    };
  }, [heightMm, document, chunks]);

  const isOverflowing = fillPct > 102;
  const pgNumStr = formatLocalizedDigits(pageNumber, metadata.language);
  const totalPgStr = formatLocalizedDigits(totalPages, metadata.language);

  return (
    <div className="flex flex-col items-center">
      {/* Preview-Only Page Bar & Fill Indicator */}
      <div
        style={{ width: `${widthMm}mm` }}
        className="print:hidden flex items-center justify-between gap-2 mb-1.5 px-1"
      >
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300">
            Page {pageNumber} of {totalPages}
          </span>
          {fillPct > 0 && (
            <Badge
              variant="outline"
              className={cn(
                "text-[10px] font-semibold px-2 py-0 h-5",
                isOverflowing
                  ? "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/40"
                  : "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30"
              )}
            >
              {isOverflowing ? (
                <span className="inline-flex items-center gap-1">
                  <AlertTriangle className="h-2.5 w-2.5" />
                  {fillPct}% — Exceeds 1 page height
                </span>
              ) : (
                `${fillPct}% page height used`
              )}
            </Badge>
          )}
        </div>

        {isOverflowing && pageNumber === totalPages && onAddPage && (
          <button
            type="button"
            onClick={onAddPage}
            className="inline-flex items-center gap-1 rounded-md bg-primary/12 text-primary hover:bg-primary/20 px-2 py-0.5 text-[10px] font-semibold cursor-pointer"
          >
            <FilePlus2 className="h-3 w-3" />
            Add Page {totalPages + 1}
          </button>
        )}
      </div>

      {/* Physical Sheet */}
      <div
        ref={sheetRef}
        dir={isRtl ? "rtl" : "ltr"}
        className="qpb-print-sheet relative shadow-xl print:shadow-none"
        style={{
          width: `${widthMm}mm`,
          minHeight: `${heightMm}mm`,
          backgroundColor: layoutConfig.paperBackground || "#ffffff",
          color: layoutConfig.inkColor || "#0f172a",
          paddingTop: `${layoutConfig.marginsMm.top}mm`,
          paddingRight: `${layoutConfig.marginsMm.right}mm`,
          paddingBottom: `${layoutConfig.marginsMm.bottom}mm`,
          paddingLeft: `${layoutConfig.marginsMm.left}mm`,
          fontFamily,
          boxSizing: "border-box",
          display: "flex",
          flexDirection: "column",
        }}
      >
        {/* Visual Standard Page Limit Guide (shown only in preview if overflowing) */}
        {isOverflowing && (
          <div
            aria-hidden="true"
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              top: `${heightMm}mm`,
              borderTop: "1.5px dashed rgba(239, 68, 68, 0.65)",
              pointerEvents: "none",
              zIndex: 30,
            }}
            className="print:hidden"
          >
            <span className="bg-red-500 text-white text-[9px] font-bold px-1.5 py-0.5 rounded-br">
              Standard {layoutConfig.pageSize} Page End ({heightMm}mm)
            </span>
          </div>
        )}

        {/* Outer Page Border Frame */}
        {layoutConfig.borderFrame.enabled && (
          <>
            <div
              aria-hidden="true"
              style={{
                position: "absolute",
                inset: `${layoutConfig.borderFrame.insetMm}mm`,
                border: `${layoutConfig.borderFrame.thicknessPx}px ${layoutConfig.borderFrame.style} ${layoutConfig.borderFrame.color}`,
                borderRadius: `${layoutConfig.borderFrame.radiusPx ?? 0}px`,
                pointerEvents: "none",
              }}
            />
            {layoutConfig.borderFrame.innerBorder && (
              <div
                aria-hidden="true"
                style={{
                  position: "absolute",
                  inset: `${layoutConfig.borderFrame.insetMm + 1.5}mm`,
                  border: `1px solid ${layoutConfig.borderFrame.color}`,
                  borderRadius: `${Math.max(
                    0,
                    (layoutConfig.borderFrame.radiusPx ?? 0) - 2
                  )}px`,
                  pointerEvents: "none",
                }}
              />
            )}
          </>
        )}

        {/* Optional Subtle Watermark (Text or School Logo) */}
        {layoutConfig.watermark.enabled && (
          <div
            aria-hidden="true"
            style={{
              position: "absolute",
              inset: 0,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              pointerEvents: "none",
              overflow: "hidden",
              zIndex: 0,
            }}
          >
            {layoutConfig.watermark.mode === "LOGO" &&
            (layoutConfig.watermark.imageUrl || metadata.schoolLogoUrl) ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={layoutConfig.watermark.imageUrl || metadata.schoolLogoUrl || ""}
                alt="Watermark"
                style={{
                  width: `${layoutConfig.watermark.logoSizePx || 220}px`,
                  height: "auto",
                  opacity: layoutConfig.watermark.opacity,
                  transform: `rotate(${layoutConfig.watermark.angleDeg}deg)`,
                  userSelect: "none",
                }}
              />
            ) : (
              <span
                style={{
                  fontSize: `${layoutConfig.watermark.fontSizePt || 42}pt`,
                  fontWeight: 800,
                  letterSpacing: "0.08em",
                  textTransform: "uppercase",
                  color: layoutConfig.watermark.color || "#0f172a",
                  opacity: layoutConfig.watermark.opacity,
                  transform: `rotate(${layoutConfig.watermark.angleDeg}deg)`,
                  userSelect: "none",
                  whiteSpace: "nowrap",
                }}
              >
                {layoutConfig.watermark.text}
              </span>
            )}
          </div>
        )}

        {/* Paper Foreground Content */}
        <div className="relative z-10 flex flex-col flex-1">
          {pageNumber === 1 && (
            <PaperHeaderView
              metadata={metadata}
              headerBlocks={headerBlocks}
              headerStyle={layoutConfig.headerStyle}
              onSelectHeaderBlock={onSelectHeaderBlock}
            />
          )}

          <div className="space-y-4 flex-1">
            {chunks.length === 0 && pageNumber > 1 && (
              <div className="print:hidden rounded-xl border-2 border-dashed border-slate-300 p-8 text-center text-xs text-slate-500">
                Page {pageNumber} is ready. Hover any question on previous pages and
                click the right arrow (→) or use Section/Question{" "}
                <strong>Page Placement</strong> to place content here.
              </div>
            )}

            {chunks.map(({ section, showSectionHeader, items }) => {
              const sectionCols = section.columnCount ?? layoutConfig.columnCount;
              const sectionGap = section.columnGapMm ?? layoutConfig.columnGapMm;
              const showDivider = section.columnDivider ?? layoutConfig.columnDivider;
              const colRuleWidth =
                section.columnDividerWidthPx ??
                layoutConfig.columnDividerWidthPx ??
                1;
              const colRuleColor =
                section.columnDividerColor ||
                layoutConfig.columnDividerColor ||
                "#cbd5e1";
              const colRuleStyle =
                section.columnDividerStyle ||
                layoutConfig.columnDividerStyle ||
                "solid";
              const resolvedColRuleWidth =
                colRuleStyle === "double" ? Math.max(3, colRuleWidth) : colRuleWidth;

              const sectionMarks = computeSectionMarks(section);
              const marksStr = formatLocalizedDigits(
                formatMarksValue(sectionMarks),
                metadata.language
              );

              const columnBodyStyle: CSSProperties = {
                ...(sectionCols > 1
                  ? {
                      columnCount: sectionCols,
                      columnGap: `${sectionGap}mm`,
                      columnRule: showDivider
                        ? `${resolvedColRuleWidth}px ${colRuleStyle} ${colRuleColor}`
                        : undefined,
                    }
                  : {}),
                marginTop:
                  section.contentMarginTopMm !== undefined
                    ? `${section.contentMarginTopMm}mm`
                    : undefined,
                marginBottom:
                  section.contentMarginBottomMm !== undefined
                    ? `${section.contentMarginBottomMm}mm`
                    : undefined,
                paddingTop:
                  section.contentPaddingTopMm !== undefined
                    ? `${section.contentPaddingTopMm}mm`
                    : undefined,
                paddingRight:
                  section.contentPaddingRightMm !== undefined
                    ? `${section.contentPaddingRightMm}mm`
                    : undefined,
                paddingBottom:
                  section.contentPaddingBottomMm !== undefined
                    ? `${section.contentPaddingBottomMm}mm`
                    : undefined,
                paddingLeft:
                  section.contentPaddingLeftMm !== undefined
                    ? `${section.contentPaddingLeftMm}mm`
                    : undefined,
              };

              const headerBorderCss = resolveBorderLineCss(
                section.headerBorderStyle || "none",
                section.headerBorderWidthPx || 1,
                section.headerBorderColor || "#cbd5e1"
              );
              const sectionBoxStyle = resolveSectionBoxStyle(section);
              const showMarks = section.showSectionMarks !== false;
              const sectionMarksText = section.sectionMarksLabel?.trim()
                ? section.sectionMarksLabel.trim()
                : isAr
                ? `الدرجة: ${marksStr}`
                : isBn
                ? `মান: ${marksStr}`
                : `Marks: ${marksStr}`;

              return (
                <section
                  key={`${pageNumber}-${section.id}`}
                  style={{
                    ...sectionBoxStyle,
                    marginTop:
                      showSectionHeader && section.marginTopMm !== undefined
                        ? `${section.marginTopMm}mm`
                        : undefined,
                    marginBottom:
                      section.marginBottomMm !== undefined
                        ? `${section.marginBottomMm}mm`
                        : undefined,
                  }}
                  className="qpb-section"
                >
                  {showSectionHeader &&
                    (section.headerLayout === "centered-stacked" ? (
                      <div
                        style={{
                          textAlign: "center",
                          borderBottom: headerBorderCss,
                          backgroundColor: section.headerBackgroundColor || undefined,
                          paddingBottom: headerBorderCss ? "3px" : undefined,
                          marginBottom: "2.5mm",
                        }}
                      >
                        <h3
                          style={{
                            fontSize: `${
                              section.titleFontSizePt ||
                              layoutConfig.defaults.fontSizePt + 1
                            }pt`,
                            fontWeight: 700,
                            color: section.titleColor || undefined,
                            margin: 0,
                          }}
                        >
                          {section.title}
                        </h3>
                        {section.subtitle && (
                          <div
                            style={{
                              fontSize: `${Math.max(
                                9,
                                layoutConfig.defaults.fontSizePt - 0.5
                              )}pt`,
                              color: section.titleColor || "#334155",
                              marginTop: "1px",
                            }}
                          >
                            {section.subtitle}
                          </div>
                        )}
                        {showMarks && (
                          <div
                            style={{
                              fontSize: `${layoutConfig.defaults.fontSizePt}pt`,
                              fontWeight: 600,
                              color: section.titleColor || "#334155",
                              marginTop: "1px",
                            }}
                          >
                            {sectionMarksText}
                          </div>
                        )}
                      </div>
                    ) : (
                      <div
                        style={{
                          display: "flex",
                          alignItems: "baseline",
                          justifyContent: "space-between",
                          borderBottom: headerBorderCss,
                          backgroundColor: section.headerBackgroundColor || undefined,
                          paddingBottom: headerBorderCss ? "2px" : undefined,
                          marginBottom: "2mm",
                        }}
                      >
                        <div>
                          <h3
                            style={{
                              fontSize: `${
                                section.titleFontSizePt ||
                                layoutConfig.defaults.fontSizePt + 1
                              }pt`,
                              fontWeight: 700,
                              color: section.titleColor || undefined,
                              margin: 0,
                            }}
                          >
                            {section.title}
                          </h3>
                          {section.subtitle && (
                            <div
                              style={{
                                fontSize: `${Math.max(
                                  8.5,
                                  layoutConfig.defaults.fontSizePt - 0.8
                                )}pt`,
                                color: section.titleColor || "#475569",
                              }}
                            >
                              {section.subtitle}
                            </div>
                          )}
                        </div>
                        {showMarks && (
                          <span
                            style={{
                              fontSize: `${layoutConfig.defaults.fontSizePt}pt`,
                              fontWeight: 600,
                              color: section.titleColor || "#334155",
                            }}
                          >
                            {sectionMarksText}
                          </span>
                        )}
                      </div>
                    ))}

                  {showSectionHeader && section.instructions && (
                    <p
                      style={{
                        fontSize: `${Math.max(
                          8.5,
                          layoutConfig.defaults.fontSizePt - 0.8
                        )}pt`,
                        fontStyle: "italic",
                        color: section.instructionsColor || "#475569",
                        marginBottom: "2.5mm",
                        textAlign: resolveEffectiveStyle(
                          layoutConfig.defaults,
                          section.styleOverrides
                        ).instructionAlign,
                      }}
                    >
                      {section.instructions}
                    </p>
                  )}

                  <div style={columnBodyStyle}>
                    {items.map(({ item, indexInSection, indexInPaper }) => {
                      const eff = resolveEffectiveStyle(
                        layoutConfig.defaults,
                        section.styleOverrides,
                        item.styleOverrides
                      );
                      const displayNumber = formatQuestionNumber(
                        indexInPaper,
                        indexInSection,
                        section,
                        eff.numberPrefix,
                        eff.numberSuffix,
                        metadata.language
                      );

                      return (
                        <QuestionBlockView
                          key={item.id}
                          item={item}
                          displayNumber={displayNumber}
                          styleConfig={eff}
                          language={metadata.language}
                          showAnswerKey={showAnswerKey}
                          showQuestionMarks={section.showQuestionMarks !== false}
                          currentPage={pageNumber}
                          isSelected={selectedQuestionId === item.id}
                          onSelectQuestion={onSelectQuestion}
                          onMoveQuestion={
                            onMoveQuestion
                              ? (qId, dir) => onMoveQuestion(section.id, qId, dir)
                              : undefined
                          }
                          onMoveToPage={
                            onMoveToPage
                              ? (qId, targetPg) =>
                                  onMoveToPage(section.id, qId, targetPg)
                              : undefined
                          }
                          onDuplicateQuestion={
                            onDuplicateQuestion
                              ? (qId) => onDuplicateQuestion(section.id, qId)
                              : undefined
                          }
                          onDeleteQuestion={
                            onDeleteQuestion
                              ? (qId) => onDeleteQuestion(section.id, qId)
                              : undefined
                          }
                        />
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>

          {/* Customizable Footer per Physical Page */}
          {layoutConfig.pageNumbering.enabled && (
            <footer
              style={{
                marginTop: "6mm",
                paddingTop: "2mm",
                borderTop: footerTopRule,
                fontSize: `${layoutConfig.pageNumbering.fontSizePt || 8.5}pt`,
                color: "#64748b",
                textAlign: layoutConfig.pageNumbering.align,
              }}
            >
              {layoutConfig.pageNumbering.customText
                ? `${layoutConfig.pageNumbering.customText} • `
                : ""}
              {metadata.examTitle} &bull;{" "}
              {formatHeaderSubjectName(metadata.subjectName, metadata.language)} &bull;{" "}
              {layoutConfig.pageNumbering.format === "PAGE_X_OF_Y"
                ? isAr
                  ? `صفحة ${pgNumStr} من ${totalPgStr}`
                  : isBn
                  ? `পৃষ্ঠা ${pgNumStr} / ${totalPgStr}`
                  : `Page ${pgNumStr} of ${totalPgStr}`
                : pgNumStr}
            </footer>
          )}
        </div>
      </div>
    </div>
  );
}

export function LivePaperCanvas({
  document,
  paperMode,
  selectedQuestionId,
  onSelectQuestion,
  onSelectHeaderBlock,
  onMoveQuestion,
  onMoveQuestionToPage,
  onDuplicateQuestion,
  onDeleteQuestion,
  onSetPageCount,
  onAutoDistributePages,
  onPrintCurrent,
  onZoomChange,
}: LivePaperCanvasProps) {
  const showAnswerKey = paperMode === "key";
  const { layoutConfig, sections } = document;
  const { widthMm, heightMm } = getPageDimensionsMm(
    layoutConfig.pageSize,
    layoutConfig.orientation,
    layoutConfig.customSizeMm
  );
  const fontFamily = resolveFontFamilyCss(layoutConfig.defaults.fontFamily);

  const footerTopRule = resolveBorderLineCss(
    layoutConfig.pageNumbering.topDivider || "none",
    layoutConfig.pageNumbering.topDividerWidthPx || 1,
    layoutConfig.pageNumbering.topDividerColor || "#cbd5e1"
  );

  const requestedPageCount = Math.max(1, layoutConfig.pageCount ?? 1);
  const pageSlices = useMemo(
    () => buildCanvasPages(sections, requestedPageCount),
    [sections, requestedPageCount]
  );
  const totalPages = pageSlices.length;

  const handleMoveQuestionToPage = (
    sectionId: string,
    questionId: string,
    targetPage: number
  ) => {
    const safePg = Math.min(30, Math.max(1, targetPage));
    if (safePg > totalPages) {
      onSetPageCount?.(safePg);
    }
    onMoveQuestionToPage?.(sectionId, questionId, safePg);
  };

  return (
    <div className="flex flex-col h-full">
      <style>{`@media print { @page { size: ${widthMm}mm ${heightMm}mm; margin: 0; } }`}</style>
      {/* Canvas Zoom & Multi-Page Toolbar (hidden during print) */}
      <div className="print:hidden flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-b border-border/70 bg-muted/30 rounded-t-xl">
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <Badge variant="outline" className="text-[10px] font-semibold">
            {layoutConfig.pageSize} &bull; {layoutConfig.orientation}
          </Badge>
          <span className="hidden sm:inline text-[11px]">
            {widthMm} × {heightMm} mm
          </span>
          {paperMode === "key" && (
            <Badge className="text-[10px] bg-emerald-600 text-white">
              Answer Key View
            </Badge>
          )}
        </div>

        {/* Multi-Page Controls + Zoom */}
        <div className="flex flex-wrap items-center gap-2">
          {onSetPageCount && (
            <div className="inline-flex items-center gap-1 rounded-lg border border-border bg-background px-1.5 py-0.5">
              <span className="text-[10px] font-semibold text-muted-foreground px-1">
                Pages
              </span>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                disabled={totalPages <= 1}
                onClick={() => onSetPageCount(Math.max(1, totalPages - 1))}
                className="h-6 w-6 cursor-pointer"
                title="Remove last page"
              >
                <Minus className="h-3 w-3" />
              </Button>
              <span className="text-xs font-bold tabular-nums w-5 text-center">
                {totalPages}
              </span>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => onSetPageCount(totalPages + 1)}
                className="h-6 w-6 cursor-pointer text-primary"
                title="Add new page"
              >
                <Plus className="h-3 w-3" />
              </Button>
              {totalPages > 1 && onAutoDistributePages && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => onAutoDistributePages(totalPages)}
                  className="h-6 px-1.5 text-[10px] font-semibold text-primary gap-1 cursor-pointer border-l border-border/60 rounded-none pl-2"
                  title="Auto-balance questions across pages"
                >
                  <SplitSquareVertical className="h-3 w-3" />
                  Balance
                </Button>
              )}
            </div>
          )}

          <div className="flex items-center gap-1">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() =>
                onZoomChange(Math.max(0.5, Number((layoutConfig.zoom - 0.1).toFixed(2))))
              }
              className="h-7 w-7 cursor-pointer"
              title="Zoom out"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </Button>
            <span className="text-xs font-semibold w-11 text-center tabular-nums">
              {Math.round(layoutConfig.zoom * 100)}%
            </span>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() =>
                onZoomChange(Math.min(1.4, Number((layoutConfig.zoom + 0.1).toFixed(2))))
              }
              className="h-7 w-7 cursor-pointer"
              title="Zoom in"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </Button>
          </div>

          {onPrintCurrent && (
            <Button
              type="button"
              size="sm"
              onClick={onPrintCurrent}
              className="h-7 px-2.5 rounded-lg text-[11px] font-semibold gap-1.5 cursor-pointer"
              title={`Print ${paperMode === "key" ? "Answer Key" : "Question Paper"}`}
            >
              <KubaiDuotonePrinter className="h-3.5 w-3.5" />
              Print
            </Button>
          )}
        </div>
      </div>

      {/* Scrollable Multi-Page WYSIWYG Preview Area */}
      <div className="flex-1 overflow-auto bg-slate-200/75 dark:bg-slate-950/70 p-4 sm:p-6 flex justify-center items-start rounded-b-xl print:p-0 print:bg-white print:overflow-visible">
        <div
          style={{
            transform: `scale(${layoutConfig.zoom})`,
            transformOrigin: "top center",
            marginBottom: `${(layoutConfig.zoom - 1) * 100}%`,
          }}
          className="print:!transform-none print:!m-0 transition-transform duration-150"
        >
          <div className="qpb-print-root flex flex-col gap-6 print:gap-0 print:block">
            {pageSlices.map((slice) => (
              <PageSheet
                key={`page-sheet-${slice.pageNumber}`}
                pageNumber={slice.pageNumber}
                totalPages={totalPages}
                chunks={slice.chunks}
                widthMm={widthMm}
                heightMm={heightMm}
                fontFamily={fontFamily}
                footerTopRule={footerTopRule}
                document={document}
                showAnswerKey={showAnswerKey}
                selectedQuestionId={selectedQuestionId}
                onSelectQuestion={onSelectQuestion}
                onSelectHeaderBlock={onSelectHeaderBlock}
                onMoveQuestion={onMoveQuestion}
                onMoveToPage={handleMoveQuestionToPage}
                onDuplicateQuestion={onDuplicateQuestion}
                onDeleteQuestion={onDeleteQuestion}
                onAddPage={
                  onSetPageCount
                    ? () => onSetPageCount(totalPages + 1)
                    : undefined
                }
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
