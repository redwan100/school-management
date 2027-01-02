"use client";

import {
  type CSSProperties,
  type ReactNode,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useDroppable } from "@dnd-kit/core";
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Copy,
  Eye,
  EyeOff,
  FilePlus2,
  GripVertical,
  Minus,
  Plus,
  SplitSquareVertical,
  Trash2,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { KubaiDuotonePrinter } from "@/components/icons/PrinterDuoIcon";
import type {
  ColumnCount,
  ContentBlockKind,
  DividerStyle,
  HeaderBlock,
  HeaderBlockType,
  PaperSection,
  QuestionItem,
  QuestionItemType,
  QuestionPaperDocument,
  TextAlignMode,
} from "../../types/paper.types";
import { computeSectionMarks, formatMarksValue } from "../../utils/marks-calculator";
import {
  computeQuestionIndexMap,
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
  highlightedBlockId?: string | null;
  onSelectQuestion?: (questionId: string) => void;
  onSelectHeaderBlock?: (blockId: string) => void;
  onUpdateHeaderBlock?: (blockId: string, patch: Partial<HeaderBlock>) => void;
  onMoveHeaderBlock?: (blockId: string, direction: "up" | "down") => void;
  onAddHeaderBlock?: (blockType: HeaderBlockType) => void;
  onDuplicateHeaderBlock?: (blockId: string) => void;
  onDeleteHeaderBlock?: (blockId: string) => void;
  onMoveQuestion?: (sectionId: string, questionId: string, dir: "up" | "down") => void;
  onMoveQuestionToPage?: (
    sectionId: string,
    questionId: string,
    targetPage: number | undefined
  ) => void;
  onMoveItemAnywhere?: (
    sourceSectionId: string,
    questionId: string,
    targetSectionId: string,
    targetIndex?: number,
    targetPageNumber?: number
  ) => void;
  onInsertItemAnywhere?: (
    questionType: QuestionItemType,
    contentBlockKind?: ContentBlockKind,
    targetSectionId?: string,
    targetIndex?: number,
    targetPageNumber?: number
  ) => void;
  onAlignQuestion?: (
    sectionId: string,
    questionId: string,
    align: TextAlignMode
  ) => void;
  onDuplicateQuestion?: (sectionId: string, questionId: string) => void;
  onDeleteQuestion?: (sectionId: string, questionId: string) => void;
  onUpdateSection?: (sectionId: string, patch: Partial<PaperSection>) => void;
  onMoveSectionStep?: (sectionId: string, direction: "up" | "down") => void;
  onMoveSectionToPage?: (sectionId: string, targetPage?: number) => void;
  onDuplicateSection?: (sectionId: string) => void;
  onDeleteSection?: (sectionId: string) => void;
  onSetPageCount?: (pageCount: number) => void;
  onAutoDistributePages?: (pageCount: number) => void;
  onPrintCurrent?: () => void;
  onZoomChange: (nextZoom: number) => void;
}

interface PositionedQuestionEntry {
  item: QuestionItem;
  indexInSection: number;
  indexInPaper: number;
  indexInSectionItems: number;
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
  const indexMap = computeQuestionIndexMap(sections);
  const pageChunksMap = new Map<number, Map<string, PageSectionChunk>>();
  const seenSections = new Set<string>();

  let currentFlowPage = 1;
  let maxPageUsed = 1;

  sections.forEach((section, sIdx) => {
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

      const numPos = indexMap[item.id] ?? { indexInSection: 0, indexInPaper: 0 };
      secMap.get(section.id)!.items.push({
        item,
        indexInSection: numPos.indexInSection,
        indexInPaper: numPos.indexInPaper,
        indexInSectionItems: qIdx,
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

const SECTION_QUICK_ADDS: Array<{
  label: string;
  questionType: QuestionItemType;
  contentBlockKind?: ContentBlockKind;
}> = [
  { label: "+ MCQ", questionType: "MCQ" },
  { label: "+ CQ", questionType: "CREATIVE" },
  { label: "+ Short", questionType: "SHORT_WRITTEN" },
  { label: "+ Text", questionType: "CONTENT_BLOCK", contentBlockKind: "TEXT" },
  { label: "+ 2-Col", questionType: "CONTENT_BLOCK", contentBlockKind: "TWO_COLUMN" },
  { label: "+ Line", questionType: "CONTENT_BLOCK", contentBlockKind: "DIVIDER" },
  { label: "+ Spacer", questionType: "CONTENT_BLOCK", contentBlockKind: "SPACER" },
  { label: "+ Sign", questionType: "CONTENT_BLOCK", contentBlockKind: "SIGNATURE_STRIP" },
];

function InteractiveSectionContainer({
  section,
  pageNumber,
  totalPages,
  showSectionHeader,
  style,
  children,
  onUpdateSection,
  onMoveSectionStep,
  onMoveSectionToPage,
  onDuplicateSection,
  onDeleteSection,
  onInsertIntoSection,
}: {
  section: PaperSection;
  pageNumber: number;
  totalPages: number;
  showSectionHeader: boolean;
  style: CSSProperties;
  children: ReactNode;
  onUpdateSection?: (sectionId: string, patch: Partial<PaperSection>) => void;
  onMoveSectionStep?: (sectionId: string, direction: "up" | "down") => void;
  onMoveSectionToPage?: (sectionId: string, targetPage?: number) => void;
  onDuplicateSection?: (sectionId: string) => void;
  onDeleteSection?: (sectionId: string) => void;
  onInsertIntoSection?: (
    sectionId: string,
    questionType: QuestionItemType,
    contentBlockKind?: ContentBlockKind
  ) => void;
}) {
  const [secPageMenuOpen, setSecPageMenuOpen] = useState(false);

  const {
    attributes,
    listeners,
    setNodeRef: setSortableRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: `canvas-sec:${section.id}`,
    data: {
      source: "canvas-section",
      sectionId: section.id,
      pageNumber,
    },
  });

  const { setNodeRef: setDropRef, isOver } = useDroppable({
    id: `drop-sec:${section.id}:p${pageNumber}`,
    data: {
      targetType: "section",
      sectionId: section.id,
      pageNumber,
    },
  });

  const setMergedRef = (el: HTMLElement | null) => {
    setSortableRef(el);
    setDropRef(el);
  };

  return (
    <section
      ref={setMergedRef}
      style={{
        ...style,
        transform: CSS.Translate.toString(transform),
        transition,
      }}
      className={cn(
        "group/sec qpb-section relative rounded transition-all",
        "hover:ring-1 hover:ring-sky-500/35 print:hover:ring-0",
        isOver && "ring-2 ring-primary/70 bg-primary/5 print:ring-0 print:bg-transparent",
        isDragging && "opacity-45 ring-2 ring-primary z-20"
      )}
    >
      {/* Email-Builder Floating Section Control Strip (hidden during print) */}
      <div
        onClick={(e) => e.stopPropagation()}
        className={cn(
          "print:hidden transition-opacity absolute -top-3.5 left-1 z-20 flex flex-wrap items-center gap-0.5 rounded-md border border-sky-200 bg-white/95 px-1.5 py-0.5 shadow-sm text-slate-600",
          secPageMenuOpen
            ? "opacity-100"
            : "opacity-0 group-hover/sec:opacity-100 focus-within:opacity-100"
        )}
      >
        <button
          type="button"
          {...attributes}
          {...listeners}
          className="inline-flex items-center gap-1 pr-1 text-[9px] font-bold text-sky-700 hover:text-sky-900 cursor-grab active:cursor-grabbing"
          title="Drag section to reorder"
        >
          <GripVertical className="h-3 w-3" />
          <span className="max-w-[90px] truncate">
            {section.showHeader === false ? "Freeform Block" : section.title}
          </span>
        </button>

        {onUpdateSection && (
          <div className="flex items-center border-x border-slate-200 px-1 gap-0.5">
            {([1, 2, 3] as ColumnCount[]).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => onUpdateSection(section.id, { columnCount: c })}
                className={cn(
                  "px-1 rounded text-[9px] font-bold cursor-pointer",
                  (section.columnCount || 1) === c
                    ? "bg-sky-600 text-white"
                    : "hover:bg-slate-100"
                )}
                title={`${c} Column Layout`}
              >
                {c}C
              </button>
            ))}
            <button
              type="button"
              onClick={() =>
                onUpdateSection(section.id, { showHeader: !showSectionHeader })
              }
              className="p-0.5 hover:text-sky-700 cursor-pointer ml-0.5"
              title={showSectionHeader ? "Hide section header" : "Show section header"}
            >
              {showSectionHeader ? (
                <Eye className="h-3 w-3" />
              ) : (
                <EyeOff className="h-3 w-3 text-amber-600" />
              )}
            </button>
          </div>
        )}

        {onMoveSectionStep && (
          <>
            <button
              type="button"
              onClick={() => onMoveSectionStep(section.id, "up")}
              className="p-0.5 hover:text-slate-950 cursor-pointer"
              title="Move section up"
            >
              <ArrowUp className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={() => onMoveSectionStep(section.id, "down")}
              className="p-0.5 hover:text-slate-950 cursor-pointer"
              title="Move section down"
            >
              <ArrowDown className="h-3 w-3" />
            </button>
          </>
        )}

        {onMoveSectionToPage && (
          <Popover open={secPageMenuOpen} onOpenChange={setSecPageMenuOpen}>
            <PopoverTrigger
              className="px-1 py-0.5 rounded hover:bg-slate-100 text-[9px] font-bold text-slate-700 cursor-pointer"
              title="Move entire section to another page"
            >
              P{pageNumber}
            </PopoverTrigger>
            <PopoverContent align="start" className="w-44 p-1.5 rounded-xl space-y-1">
              <div className="text-[10px] font-bold uppercase text-muted-foreground px-1">
                Move Section to Page
              </div>
              <div className="flex flex-wrap gap-1 px-1">
                <button
                  type="button"
                  onClick={() => {
                    onMoveSectionToPage(section.id, undefined);
                    setSecPageMenuOpen(false);
                  }}
                  className="rounded border border-border px-2 py-0.5 text-[10px] font-medium hover:bg-muted cursor-pointer"
                >
                  Auto
                </button>
                {Array.from({ length: Math.max(totalPages, 1) }, (_, idx) => idx + 1).map(
                  (pg) => (
                    <button
                      key={pg}
                      type="button"
                      onClick={() => {
                        onMoveSectionToPage(section.id, pg);
                        setSecPageMenuOpen(false);
                      }}
                      className={cn(
                        "rounded border px-2 py-0.5 text-[10px] font-semibold cursor-pointer",
                        pg === pageNumber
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
                    onMoveSectionToPage(section.id, totalPages + 1);
                    setSecPageMenuOpen(false);
                  }}
                  className="rounded border border-dashed border-primary/50 px-2 py-0.5 text-[10px] font-semibold text-primary hover:bg-primary/10 cursor-pointer"
                >
                  + Page {totalPages + 1}
                </button>
              </div>
            </PopoverContent>
          </Popover>
        )}

        {onDuplicateSection && (
          <button
            type="button"
            onClick={() => onDuplicateSection(section.id)}
            className="p-0.5 hover:text-slate-950 cursor-pointer"
            title="Duplicate section"
          >
            <Copy className="h-3 w-3" />
          </button>
        )}
        {onDeleteSection && (
          <button
            type="button"
            onClick={() => onDeleteSection(section.id)}
            className="p-0.5 hover:text-red-600 cursor-pointer"
            title="Delete section"
          >
            <Trash2 className="h-3 w-3" />
          </button>
        )}
      </div>

      {children}

      {/* Section Inline Quick Add Strip (hidden on print) */}
      {onInsertIntoSection && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="print:hidden opacity-0 group-hover/sec:opacity-100 focus-within:opacity-100 transition-opacity flex flex-wrap items-center justify-center gap-1 pt-1.5 mt-1 border-t border-dashed border-sky-200/80"
        >
          {SECTION_QUICK_ADDS.map((quick) => (
            <button
              key={`${section.id}-qa-${quick.label}`}
              type="button"
              onClick={() =>
                onInsertIntoSection(
                  section.id,
                  quick.questionType,
                  quick.contentBlockKind
                )
              }
              className="rounded-full border border-slate-200 bg-white/90 px-2 py-0.5 text-[9px] font-semibold text-slate-600 hover:border-primary/50 hover:text-primary cursor-pointer"
            >
              {quick.label}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

interface PageSheetProps {
  pageNumber: number;
  totalPages: number;
  chunks: PageSectionChunk[];
  allSections: Array<{ id: string; title: string }>;
  widthMm: number;
  heightMm: number;
  fontFamily: string;
  footerTopRule?: string;
  document: QuestionPaperDocument;
  showAnswerKey: boolean;
  selectedQuestionId?: string | null;
  highlightedBlockId?: string | null;
  onSelectQuestion?: (questionId: string) => void;
  onSelectHeaderBlock?: (blockId: string) => void;
  onUpdateHeaderBlock?: (blockId: string, patch: Partial<HeaderBlock>) => void;
  onMoveHeaderBlock?: (blockId: string, direction: "up" | "down") => void;
  onAddHeaderBlock?: (blockType: HeaderBlockType) => void;
  onDuplicateHeaderBlock?: (blockId: string) => void;
  onDeleteHeaderBlock?: (blockId: string) => void;
  onMoveQuestion?: (sectionId: string, questionId: string, dir: "up" | "down") => void;
  onMoveToPage?: (sectionId: string, questionId: string, targetPage: number) => void;
  onMoveItemAnywhere?: (
    sourceSectionId: string,
    questionId: string,
    targetSectionId: string,
    targetIndex?: number,
    targetPageNumber?: number
  ) => void;
  onInsertItemAnywhere?: (
    questionType: QuestionItemType,
    contentBlockKind?: ContentBlockKind,
    targetSectionId?: string,
    targetIndex?: number,
    targetPageNumber?: number
  ) => void;
  onAlignQuestion?: (
    sectionId: string,
    questionId: string,
    align: TextAlignMode
  ) => void;
  onDuplicateQuestion?: (sectionId: string, questionId: string) => void;
  onDeleteQuestion?: (sectionId: string, questionId: string) => void;
  onUpdateSection?: (sectionId: string, patch: Partial<PaperSection>) => void;
  onMoveSectionStep?: (sectionId: string, direction: "up" | "down") => void;
  onMoveSectionToPage?: (sectionId: string, targetPage?: number) => void;
  onDuplicateSection?: (sectionId: string) => void;
  onDeleteSection?: (sectionId: string) => void;
  onAddPage?: () => void;
}

function PageSheet({
  pageNumber,
  totalPages,
  chunks,
  allSections,
  widthMm,
  heightMm,
  fontFamily,
  footerTopRule,
  document,
  showAnswerKey,
  selectedQuestionId,
  highlightedBlockId,
  onSelectQuestion,
  onSelectHeaderBlock,
  onUpdateHeaderBlock,
  onMoveHeaderBlock,
  onAddHeaderBlock,
  onDuplicateHeaderBlock,
  onDeleteHeaderBlock,
  onMoveQuestion,
  onMoveToPage,
  onMoveItemAnywhere,
  onInsertItemAnywhere,
  onAlignQuestion,
  onDuplicateQuestion,
  onDeleteQuestion,
  onUpdateSection,
  onMoveSectionStep,
  onMoveSectionToPage,
  onDuplicateSection,
  onDeleteSection,
  onAddPage,
}: PageSheetProps) {
  const { layoutConfig, metadata, headerBlocks } = document;
  const isBn = metadata.language === "BN";
  const isAr = metadata.language === "AR";
  const isRtl = isAr || layoutConfig.defaults.textDirection === "rtl";
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const [fillPct, setFillPct] = useState<number>(0);

  const { setNodeRef: setPageDropRef, isOver: isPageOver } = useDroppable({
    id: `drop-page:${pageNumber}`,
    data: {
      targetType: "page",
      pageNumber,
    },
  });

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
        ref={(el) => {
          sheetRef.current = el;
          setPageDropRef(el);
        }}
        dir={isRtl ? "rtl" : "ltr"}
        className={cn(
          "qpb-print-sheet relative shadow-xl print:shadow-none transition-shadow",
          isPageOver && "ring-4 ring-primary/45 print:ring-0"
        )}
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
              highlightedBlockId={highlightedBlockId}
              onSelectHeaderBlock={onSelectHeaderBlock}
              onUpdateHeaderBlock={onUpdateHeaderBlock}
              onMoveHeaderBlock={onMoveHeaderBlock}
              onAddHeaderBlock={onAddHeaderBlock}
              onDuplicateHeaderBlock={onDuplicateHeaderBlock}
              onDeleteHeaderBlock={onDeleteHeaderBlock}
            />
          )}

          <div className="space-y-4 flex-1">
            {chunks.length === 0 && (
              <div
                className={cn(
                  "print:hidden rounded-xl border-2 border-dashed p-6 text-center space-y-2.5 transition-colors",
                  isPageOver
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-slate-300 text-slate-500"
                )}
              >
                <p className="text-xs font-semibold">
                  {pageNumber === 1
                    ? "Drop any Block or Question from the left Blocks Palette here — or add below:"
                    : `Page ${pageNumber} Drop Zone — drag any question/block here or add below:`}
                </p>
                {onInsertItemAnywhere && (
                  <div className="flex flex-wrap justify-center gap-1.5">
                    {SECTION_QUICK_ADDS.map((quick) => (
                      <button
                        key={`empty-p${pageNumber}-${quick.label}`}
                        type="button"
                        onClick={() =>
                          onInsertItemAnywhere(
                            quick.questionType,
                            quick.contentBlockKind,
                            "__NEW_FREEFORM__",
                            undefined,
                            pageNumber > 1 ? pageNumber : undefined
                          )
                        }
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-primary hover:text-primary cursor-pointer"
                      >
                        {quick.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            <SortableContext
              items={chunks.map((c) => `canvas-sec:${c.section.id}`)}
              strategy={verticalListSortingStrategy}
            >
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
                const showMarks =
                  section.showSectionMarks !== false && sectionMarks > 0;
                const sectionMarksText = section.sectionMarksLabel?.trim()
                  ? section.sectionMarksLabel.trim()
                  : isAr
                  ? `الدرجة: ${marksStr}`
                  : isBn
                  ? `মান: ${marksStr}`
                  : `Marks: ${marksStr}`;

                return (
                  <InteractiveSectionContainer
                    key={`${pageNumber}-${section.id}`}
                    section={section}
                    pageNumber={pageNumber}
                    totalPages={totalPages}
                    showSectionHeader={showSectionHeader}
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
                    onUpdateSection={onUpdateSection}
                    onMoveSectionStep={onMoveSectionStep}
                    onMoveSectionToPage={onMoveSectionToPage}
                    onDuplicateSection={onDuplicateSection}
                    onDeleteSection={onDeleteSection}
                    onInsertIntoSection={
                      onInsertItemAnywhere
                        ? (secId, qType, blkKind) =>
                            onInsertItemAnywhere(
                              qType,
                              blkKind,
                              secId,
                              undefined,
                              pageNumber > 1 ? pageNumber : undefined
                            )
                        : undefined
                    }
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

                    <SortableContext
                      items={items.map((entry) => `canvas-q:${entry.item.id}`)}
                      strategy={verticalListSortingStrategy}
                    >
                      <div style={columnBodyStyle}>
                        {items.map(
                          ({
                            item,
                            indexInSection,
                            indexInPaper,
                            indexInSectionItems,
                          }) => {
                            const eff = resolveEffectiveStyle(
                              layoutConfig.defaults,
                              section.styleOverrides,
                              item.styleOverrides
                            );
                            const displayNumber =
                              item.type === "CONTENT_BLOCK"
                                ? ""
                                : formatQuestionNumber(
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
                                sectionId={section.id}
                                item={item}
                                indexInSectionItems={indexInSectionItems}
                                displayNumber={displayNumber}
                                styleConfig={eff}
                                language={metadata.language}
                                showAnswerKey={showAnswerKey}
                                showQuestionMarks={section.showQuestionMarks !== false}
                                currentPage={pageNumber}
                                totalPages={totalPages}
                                allSections={allSections}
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
                                onMoveToAnywhere={
                                  onMoveItemAnywhere
                                    ? (qId, targetSecId, targetIdx, targetPg) =>
                                        onMoveItemAnywhere(
                                          section.id,
                                          qId,
                                          targetSecId,
                                          targetIdx,
                                          targetPg
                                        )
                                    : undefined
                                }
                                onAlignChange={
                                  onAlignQuestion
                                    ? (qId, align) =>
                                        onAlignQuestion(section.id, qId, align)
                                    : undefined
                                }
                                onInsertAfter={
                                  onInsertItemAnywhere
                                    ? (qType, blkKind) =>
                                        onInsertItemAnywhere(
                                          qType,
                                          blkKind,
                                          section.id,
                                          indexInSectionItems + 1,
                                          pageNumber > 1 ? pageNumber : undefined
                                        )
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
                          }
                        )}
                      </div>
                    </SortableContext>
                  </InteractiveSectionContainer>
                );
              })}
            </SortableContext>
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
  highlightedBlockId,
  onSelectQuestion,
  onSelectHeaderBlock,
  onUpdateHeaderBlock,
  onMoveHeaderBlock,
  onAddHeaderBlock,
  onDuplicateHeaderBlock,
  onDeleteHeaderBlock,
  onMoveQuestion,
  onMoveQuestionToPage,
  onMoveItemAnywhere,
  onInsertItemAnywhere,
  onAlignQuestion,
  onDuplicateQuestion,
  onDeleteQuestion,
  onUpdateSection,
  onMoveSectionStep,
  onMoveSectionToPage,
  onDuplicateSection,
  onDeleteSection,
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
  const allSectionsSummary = useMemo(
    () => sections.map((s) => ({ id: s.id, title: s.title })),
    [sections]
  );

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
                allSections={allSectionsSummary}
                widthMm={widthMm}
                heightMm={heightMm}
                fontFamily={fontFamily}
                footerTopRule={footerTopRule}
                document={document}
                showAnswerKey={showAnswerKey}
                selectedQuestionId={selectedQuestionId}
                highlightedBlockId={highlightedBlockId}
                onSelectQuestion={onSelectQuestion}
                onSelectHeaderBlock={onSelectHeaderBlock}
                onUpdateHeaderBlock={onUpdateHeaderBlock}
                onMoveHeaderBlock={onMoveHeaderBlock}
                onAddHeaderBlock={onAddHeaderBlock}
                onDuplicateHeaderBlock={onDuplicateHeaderBlock}
                onDeleteHeaderBlock={onDeleteHeaderBlock}
                onMoveQuestion={onMoveQuestion}
                onMoveToPage={handleMoveQuestionToPage}
                onMoveItemAnywhere={onMoveItemAnywhere}
                onInsertItemAnywhere={onInsertItemAnywhere}
                onAlignQuestion={onAlignQuestion}
                onDuplicateQuestion={onDuplicateQuestion}
                onDeleteQuestion={onDeleteQuestion}
                onUpdateSection={onUpdateSection}
                onMoveSectionStep={onMoveSectionStep}
                onMoveSectionToPage={onMoveSectionToPage}
                onDuplicateSection={onDuplicateSection}
                onDeleteSection={onDeleteSection}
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
