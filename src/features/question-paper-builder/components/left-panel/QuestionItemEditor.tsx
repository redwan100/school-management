"use client";

import { useRef, useState } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  ChevronDown,
  ChevronRight,
  Copy,
  Eye,
  EyeOff,
  GripVertical,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { ShadcnSelect } from "@/components/ui/form-field";
import { createBuilderId } from "../../schemas/paper.schema";
import type {
  ContentBlockKind,
  DividerStyle,
  MarksBadgeStyle,
  MarksPosition,
  McqOptionLayout,
  OptionLabelStyle,
  OptionPunctuation,
  PaperLanguage,
  QuestionBorderStyle,
  QuestionItem,
  TextAlignMode,
  TextDirectionMode,
} from "../../types/paper.types";
import type { PaperBuilderAction } from "../../state/paperReducer";
import { computeQuestionMarks, formatMarksValue } from "../../utils/marks-calculator";
import { hasRichMathMarkup, renderAcademicRichText } from "../../utils/math-renderer";
import { insertSymbolAtCursor } from "../../utils/math-symbols";
import { formatOptionLabel } from "../../utils/numbering";
import { AcademicRichEditor } from "./AcademicRichEditor";
import { RichContentTools } from "./RichContentTools";
import { cn } from "@/lib/utils";

interface FocusTarget {
  kind: "prompt" | "stem" | "mcq" | "sub";
  subId?: string;
  el: HTMLInputElement | HTMLTextAreaElement | null;
}

interface QuestionItemEditorProps {
  sectionId: string;
  item: QuestionItem;
  displayNumber: string;
  language: PaperLanguage;
  totalPages?: number;
  allSections?: Array<{ id: string; title: string }>;
  isSelected?: boolean;
  onSelect?: () => void;
  dispatch: React.Dispatch<PaperBuilderAction>;
}

const TYPE_LABELS: Record<QuestionItem["type"], string> = {
  MCQ: "MCQ",
  CREATIVE: "Creative (CQ)",
  SHORT_WRITTEN: "Short Written",
  LONG_WRITTEN: "Long Written",
  FILL_IN_BLANKS: "Fill Blanks",
  TRUE_FALSE: "True / False",
  MATCHING: "Matching",
  CONTENT_BLOCK: "Content Block",
};

const CONTENT_KIND_LABELS: Record<ContentBlockKind, string> = {
  TEXT: "Rich Text",
  HEADING: "Heading Banner",
  DIVIDER: "Divider Line",
  SPACER: "Vertical Spacer",
  CALLOUT: "Callout Box",
  TWO_COLUMN: "2-Col Split",
  IMAGE: "Image / Figure",
  SIGNATURE_STRIP: "Signature Strip",
  PAGE_BREAK: "Page Break",
};

export function QuestionItemEditor({
  sectionId,
  item,
  displayNumber,
  language,
  totalPages = 1,
  allSections = [],
  isSelected,
  onSelect,
  dispatch,
}: QuestionItemEditorProps) {
  const [manualOpen, setManualOpen] = useState(false);
  const [usePowerEditor, setUsePowerEditor] = useState(false);
  const [batchSubOpen, setBatchSubOpen] = useState(false);
  const [batchSubText, setBatchSubText] = useState("-2/3, 1/5, -5/3, 4/-9");
  const [activeTargetLabel, setActiveTargetLabel] = useState<string>(
    item.type === "CREATIVE" ? "Stem" : "Prompt"
  );
  const activeTargetRef = useRef<FocusTarget>({
    kind: item.type === "CREATIVE" ? "stem" : "prompt",
    el: null,
  });
  const isExpanded = Boolean(isSelected) || manualOpen;
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: item.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const effectiveMarks = computeQuestionMarks(item);
  const isBn = language === "BN";
  const isAr = language === "AR";
  const inputDir =
    item.styleOverrides?.textDirection === "rtl"
      ? "rtl"
      : item.styleOverrides?.textDirection === "ltr"
      ? "ltr"
      : isAr
      ? "rtl"
      : "auto";

  const updateItem = (patch: Partial<QuestionItem>) => {
    dispatch({
      type: "UPDATE_QUESTION",
      sectionId,
      questionId: item.id,
      patch,
    });
  };

  const updateOverride = (
    patch: NonNullable<QuestionItem["styleOverrides"]>
  ) => {
    dispatch({
      type: "UPDATE_QUESTION_STYLE_OVERRIDES",
      sectionId,
      questionId: item.id,
      patch,
    });
  };

  const handleInsertMarkup = (snippet: string) => {
    const target = activeTargetRef.current;
    const el = target.el;
    const selStart = el?.selectionStart;
    const selEnd = el?.selectionEnd;

    const restoreCursor = (nextPos: number) => {
      if (!el) return;
      requestAnimationFrame(() => {
        el.focus();
        if (typeof el.setSelectionRange === "function") {
          el.setSelectionRange(nextPos, nextPos);
        }
      });
    };

    if (target.kind === "mcq" && target.subId && item.mcq) {
      const currentOpt = item.mcq.options.find((o) => o.id === target.subId);
      if (currentOpt) {
        const { nextText, nextCursor } = insertSymbolAtCursor({
          text: currentOpt.textHtml || "",
          snippet,
          selectionStart: selStart,
          selectionEnd: selEnd,
        });
        updateItem({
          mcq: {
            ...item.mcq,
            options: item.mcq.options.map((o) =>
              o.id === currentOpt.id ? { ...o, textHtml: nextText } : o
            ),
          },
        });
        restoreCursor(nextCursor);
        return;
      }
    }

    if (target.kind === "sub" && target.subId && item.creative) {
      const currentSub = item.creative.subQuestions.find((s) => s.id === target.subId);
      if (currentSub) {
        const { nextText, nextCursor } = insertSymbolAtCursor({
          text: currentSub.promptHtml || "",
          snippet,
          selectionStart: selStart,
          selectionEnd: selEnd,
        });
        updateItem({
          creative: {
            ...item.creative,
            subQuestions: item.creative.subQuestions.map((s) =>
              s.id === currentSub.id ? { ...s, promptHtml: nextText } : s
            ),
          },
        });
        restoreCursor(nextCursor);
        return;
      }
    }

    if (item.type === "CREATIVE") {
      const { nextText, nextCursor } = insertSymbolAtCursor({
        text: item.stemHtml || "",
        snippet,
        selectionStart: target.kind === "stem" ? selStart : undefined,
        selectionEnd: target.kind === "stem" ? selEnd : undefined,
      });
      updateItem({ stemHtml: nextText });
      if (target.kind === "stem") restoreCursor(nextCursor);
      return;
    }

    const { nextText, nextCursor } = insertSymbolAtCursor({
      text: item.questionHtml || "",
      snippet,
      selectionStart: target.kind === "prompt" ? selStart : undefined,
      selectionEnd: target.kind === "prompt" ? selEnd : undefined,
    });
    updateItem({ questionHtml: nextText });
    if (target.kind === "prompt") restoreCursor(nextCursor);
  };

  const isContentBlock = item.type === "CONTENT_BLOCK";
  const contentKind: ContentBlockKind = item.contentBlock?.kind || "TEXT";
  const compactBadgeText = isContentBlock
    ? CONTENT_KIND_LABELS[contentKind]
    : TYPE_LABELS[item.type];
  const compactPreviewText = isContentBlock
    ? contentKind === "DIVIDER"
      ? `Horizontal ${item.contentBlock?.dividerStyle || "solid"} divider`
      : contentKind === "SPACER"
      ? `${item.contentBlock?.spacerMm ?? 8} mm blank gap`
      : contentKind === "PAGE_BREAK"
      ? "Starts remaining items on next page"
      : (item.questionHtml || CONTENT_KIND_LABELS[contentKind]).replace(/<[^>]+>/g, "")
    : (item.stemHtml || item.questionHtml || "Untitled Question").replace(/<[^>]+>/g, "");

  return (
    <div
      ref={setNodeRef}
      style={style}
      data-qpb-editor-id={item.id}
      className={cn(
        "rounded-xl border border-border/80 bg-card transition-shadow",
        isSelected && "ring-2 ring-primary/50 border-primary/50",
        isDragging && "shadow-lg ring-1 ring-primary/40 z-30"
      )}
    >
      {/* Compact Header Strip */}
      <div className="flex items-center gap-2 p-2.5">
        <button
          type="button"
          {...attributes}
          {...listeners}
          className="text-muted-foreground hover:text-foreground cursor-grab active:cursor-grabbing p-0.5 shrink-0"
          title="Drag to reorder item"
        >
          <GripVertical className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={() => {
            onSelect?.();
            setManualOpen((prev) => !prev);
          }}
          className="flex-1 min-w-0 flex items-center gap-2 text-left cursor-pointer"
        >
          {isExpanded ? (
            <ChevronDown className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
          ) : (
            <ChevronRight className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
          )}
          {!isContentBlock && (
            <span className="text-xs font-bold text-primary shrink-0">
              {displayNumber}
            </span>
          )}
          <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-5 shrink-0">
            {compactBadgeText}
          </Badge>
          <span className="text-xs text-foreground truncate">
            {compactPreviewText}
          </span>
        </button>

        {(item.pageNumber || item.startOnNewPage) && (
          <Badge
            variant="outline"
            className="text-[9px] font-semibold bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/30 shrink-0"
          >
            {item.pageNumber ? `P${item.pageNumber}` : "Break"}
          </Badge>
        )}

        {!isContentBlock && (
          <>
            <Badge
              variant="outline"
              className={cn(
                "text-[10px] font-semibold shrink-0",
                item.showMarks === false || effectiveMarks === 0
                  ? "bg-muted text-muted-foreground border-border"
                  : "bg-primary/10 text-primary border-primary/25"
              )}
            >
              {item.showMarks === false ? "No Mark" : `${formatMarksValue(effectiveMarks)}m`}
            </Badge>

            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() =>
                updateItem({
                  showMarks: item.showMarks === false ? true : false,
                  ...(item.showMarks === false && item.marks === 0 && item.type !== "CREATIVE"
                    ? { marks: 1 }
                    : {}),
                })
              }
              className="h-7 w-7 cursor-pointer shrink-0"
              title={
                item.showMarks === false
                  ? "Add/show mark for this question"
                  : "Remove/hide mark from this question"
              }
            >
              {item.showMarks === false ? (
                <Eye className="h-3 w-3 text-emerald-600" />
              ) : (
                <EyeOff className="h-3 w-3 text-muted-foreground" />
              )}
            </Button>
          </>
        )}

        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={() =>
            dispatch({
              type: "DUPLICATE_QUESTION",
              sectionId,
              questionId: item.id,
            })
          }
          className="h-7 w-7 cursor-pointer shrink-0"
          title="Duplicate question"
        >
          <Copy className="h-3 w-3" />
        </Button>

        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={() =>
            dispatch({
              type: "DELETE_QUESTION",
              sectionId,
              questionId: item.id,
            })
          }
          className="h-7 w-7 text-destructive cursor-pointer shrink-0"
          title="Delete question"
        >
          <Trash2 className="h-3 w-3" />
        </Button>
      </div>

      {/* Detailed Editor Body */}
      {isExpanded && (
        <div className="p-3 pt-2 border-t border-border/60 space-y-3 bg-muted/20">
          {item.type === "CONTENT_BLOCK" ? (
            <div className="space-y-2.5">
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-0.5">
                  <span className="text-[10px] text-muted-foreground">Block Kind</span>
                  <ShadcnSelect
                    value={contentKind}
                    onValueChange={(val) =>
                      updateItem({
                        contentBlock: {
                          ...(item.contentBlock || {}),
                          kind: val as ContentBlockKind,
                        },
                      })
                    }
                    options={Object.entries(CONTENT_KIND_LABELS).map(([val, label]) => ({
                      value: val,
                      label,
                    }))}
                  />
                </div>
                {(contentKind === "CALLOUT" || contentKind === "HEADING") && (
                  <div className="space-y-0.5">
                    <span className="text-[10px] text-muted-foreground">
                      Badge / Tag (Optional)
                    </span>
                    <Input
                      value={item.contentBlock?.badgeText || ""}
                      onChange={(e) =>
                        updateItem({
                          contentBlock: {
                            ...(item.contentBlock || { kind: contentKind }),
                            badgeText: e.target.value,
                          },
                        })
                      }
                      placeholder="e.g. NOTE / PART A"
                      className="h-8 text-xs"
                    />
                  </div>
                )}
              </div>

              {contentKind === "DIVIDER" && (
                <div className="grid grid-cols-3 gap-2">
                  <div className="space-y-0.5">
                    <span className="text-[10px] text-muted-foreground">Line Style</span>
                    <ShadcnSelect
                      value={item.contentBlock?.dividerStyle || "solid"}
                      onValueChange={(val) =>
                        updateItem({
                          contentBlock: {
                            ...(item.contentBlock || { kind: "DIVIDER" }),
                            dividerStyle: val as DividerStyle,
                          },
                        })
                      }
                      options={[
                        { value: "solid", label: "Solid" },
                        { value: "dashed", label: "Dashed" },
                        { value: "dotted", label: "Dotted" },
                        { value: "double", label: "Double" },
                      ]}
                    />
                  </div>
                  <div className="space-y-0.5">
                    <span className="text-[10px] text-muted-foreground">Thickness (px)</span>
                    <Input
                      type="number"
                      min={1}
                      max={12}
                      value={item.contentBlock?.dividerThicknessPx ?? 1}
                      onChange={(e) =>
                        updateItem({
                          contentBlock: {
                            ...(item.contentBlock || { kind: "DIVIDER" }),
                            dividerThicknessPx: Math.min(12, Math.max(1, Number(e.target.value) || 1)),
                          },
                        })
                      }
                      className="h-8 text-xs"
                    />
                  </div>
                  <div className="space-y-0.5">
                    <span className="text-[10px] text-muted-foreground">Line Color</span>
                    <input
                      type="color"
                      value={item.contentBlock?.dividerColor || "#94a3b8"}
                      onChange={(e) =>
                        updateItem({
                          contentBlock: {
                            ...(item.contentBlock || { kind: "DIVIDER" }),
                            dividerColor: e.target.value,
                          },
                        })
                      }
                      className="h-8 w-full rounded border border-border cursor-pointer"
                    />
                  </div>
                </div>
              )}

              {contentKind === "SPACER" && (
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-muted-foreground">Vertical Gap Height</span>
                    <span className="font-bold text-foreground">
                      {item.contentBlock?.spacerMm ?? 8} mm
                    </span>
                  </div>
                  <input
                    type="range"
                    min={2}
                    max={60}
                    step={1}
                    value={item.contentBlock?.spacerMm ?? 8}
                    onChange={(e) =>
                      updateItem({
                        contentBlock: {
                          ...(item.contentBlock || { kind: "SPACER" }),
                          spacerMm: Number(e.target.value),
                        },
                      })
                    }
                    className="w-full accent-primary cursor-pointer"
                  />
                </div>
              )}

              {contentKind !== "DIVIDER" &&
                contentKind !== "SPACER" &&
                contentKind !== "PAGE_BREAK" && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <Label className="text-[11px] font-semibold">
                        {contentKind === "TWO_COLUMN"
                          ? "Left Column Content"
                          : contentKind === "SIGNATURE_STRIP"
                          ? "Left Signature Label"
                          : "Block Content"}
                      </Label>
                      <div className="inline-flex rounded-md border border-border bg-background p-0.5">
                        <button
                          type="button"
                          onClick={() => setUsePowerEditor(false)}
                          className={cn(
                            "px-2 py-0.5 rounded text-[10px] font-semibold cursor-pointer",
                            !usePowerEditor
                              ? "bg-primary text-primary-foreground"
                              : "text-muted-foreground"
                          )}
                        >
                          Quick Text
                        </button>
                        <button
                          type="button"
                          onClick={() => setUsePowerEditor(true)}
                          className={cn(
                            "px-2 py-0.5 rounded text-[10px] font-semibold cursor-pointer",
                            usePowerEditor
                              ? "bg-primary text-primary-foreground"
                              : "text-muted-foreground"
                          )}
                        >
                          Power Editor
                        </button>
                      </div>
                    </div>

                    {usePowerEditor ? (
                      <AcademicRichEditor
                        value={item.questionHtml}
                        onChange={(html) => updateItem({ questionHtml: html })}
                        placeholder="Write formatted content, Arabic, math, bold, lists..."
                      />
                    ) : (
                      <Textarea
                        rows={contentKind === "SIGNATURE_STRIP" ? 2 : 3}
                        dir={inputDir}
                        value={item.questionHtml}
                        onFocus={(e) => {
                          activeTargetRef.current = { kind: "prompt", el: e.currentTarget };
                          setActiveTargetLabel("Block Text");
                        }}
                        onChange={(e) => updateItem({ questionHtml: e.target.value })}
                        placeholder="Write freeform text, passage, heading, or Arabic/Math..."
                        className="text-xs"
                      />
                    )}
                  </div>
                )}

              {(contentKind === "TWO_COLUMN" || contentKind === "SIGNATURE_STRIP") && (
                <div className="space-y-2 pt-1 border-t border-border/50">
                  <div className="space-y-1">
                    <Label className="text-[11px] font-semibold">
                      {contentKind === "SIGNATURE_STRIP"
                        ? "Right Signature Label"
                        : "Right Column Content"}
                    </Label>
                    <Textarea
                      rows={contentKind === "SIGNATURE_STRIP" ? 2 : 3}
                      dir={inputDir}
                      value={item.contentBlock?.rightHtml || ""}
                      onChange={(e) =>
                        updateItem({
                          contentBlock: {
                            ...(item.contentBlock || { kind: contentKind }),
                            rightHtml: e.target.value,
                          },
                        })
                      }
                      placeholder="Right side content..."
                      className="text-xs"
                    />
                  </div>
                  <div className="space-y-0.5">
                    <div className="flex items-center justify-between text-[10px] text-muted-foreground">
                      <span>Left / Right Split</span>
                      <span className="font-semibold text-foreground">
                        {item.contentBlock?.columnSplitPct ?? 50}% /{" "}
                        {100 - (item.contentBlock?.columnSplitPct ?? 50)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={25}
                      max={75}
                      step={5}
                      value={item.contentBlock?.columnSplitPct ?? 50}
                      onChange={(e) =>
                        updateItem({
                          contentBlock: {
                            ...(item.contentBlock || { kind: contentKind }),
                            columnSplitPct: Number(e.target.value),
                          },
                        })
                      }
                      className="w-full accent-primary cursor-pointer"
                    />
                  </div>
                </div>
              )}
            </div>
          ) : item.type === "CREATIVE" ? (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label className="text-[11px] font-semibold">
                  Stem / Passage (উদ্দীপক)
                </Label>
                <div className="inline-flex rounded-md border border-border bg-background p-0.5">
                  <button
                    type="button"
                    onClick={() => setUsePowerEditor(false)}
                    className={cn(
                      "px-2 py-0.5 rounded text-[10px] font-semibold cursor-pointer",
                      !usePowerEditor
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground"
                    )}
                  >
                    Quick Text
                  </button>
                  <button
                    type="button"
                    onClick={() => setUsePowerEditor(true)}
                    className={cn(
                      "px-2 py-0.5 rounded text-[10px] font-semibold cursor-pointer",
                      usePowerEditor
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground"
                    )}
                  >
                    Power Editor
                  </button>
                </div>
              </div>

              {usePowerEditor ? (
                <AcademicRichEditor
                  value={item.stemHtml || ""}
                  onChange={(html) => updateItem({ stemHtml: html })}
                  placeholder="Write formatted stem / passage, bold, lists, colors, fractions, roots..."
                />
              ) : (
                <>
                  <Textarea
                    rows={3}
                    value={item.stemHtml || ""}
                    onFocus={(e) => {
                      activeTargetRef.current = { kind: "stem", el: e.currentTarget };
                      setActiveTargetLabel("Stem");
                    }}
                    onChange={(e) => updateItem({ stemHtml: e.target.value })}
                    placeholder="Write creative scenario / passage (type -18/30, √(x+1), **bold** cleanly)..."
                    className="text-xs"
                  />
                  {hasRichMathMarkup(item.stemHtml) && (
                    <div
                      className="rounded-md border border-border/60 bg-white text-slate-900 px-2.5 py-1.5 text-xs qpb-rich-html"
                      dangerouslySetInnerHTML={{
                        __html: renderAcademicRichText(item.stemHtml),
                      }}
                    />
                  )}
                </>
              )}
            </div>
          ) : (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label className="text-[11px] font-semibold">Question Prompt</Label>
                <div className="inline-flex rounded-md border border-border bg-background p-0.5">
                  <button
                    type="button"
                    onClick={() => setUsePowerEditor(false)}
                    className={cn(
                      "px-2 py-0.5 rounded text-[10px] font-semibold cursor-pointer",
                      !usePowerEditor
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground"
                    )}
                  >
                    Quick Text
                  </button>
                  <button
                    type="button"
                    onClick={() => setUsePowerEditor(true)}
                    className={cn(
                      "px-2 py-0.5 rounded text-[10px] font-semibold cursor-pointer",
                      usePowerEditor
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground"
                    )}
                  >
                    Power Editor
                  </button>
                </div>
              </div>

              {usePowerEditor ? (
                <AcademicRichEditor
                  value={item.questionHtml}
                  onChange={(html) => updateItem({ questionHtml: html })}
                  placeholder="Write formatted question prompt, lists, bold, color, fractions, roots..."
                />
              ) : (
                <>
                  <Textarea
                    rows={2}
                    value={item.questionHtml}
                    onFocus={(e) => {
                      activeTargetRef.current = { kind: "prompt", el: e.currentTarget };
                      setActiveTargetLabel("Prompt");
                    }}
                    onChange={(e) => updateItem({ questionHtml: e.target.value })}
                    placeholder="Enter question text (type -18/30, √(x+1), **bold** directly)..."
                    className="text-xs"
                  />
                  {hasRichMathMarkup(item.questionHtml) && (
                    <div
                      className="rounded-md border border-border/60 bg-white text-slate-900 px-2.5 py-1.5 text-xs qpb-rich-html"
                      dangerouslySetInnerHTML={{
                        __html: renderAcademicRichText(item.questionHtml),
                      }}
                    />
                  )}
                </>
              )}
            </div>
          )}

          {/* Rich Content Tools: Formatting, KaTeX Math, Diagram Upload, Data Table */}
          <RichContentTools
            item={item}
            onUpdateItem={updateItem}
            onInsertMarkup={handleInsertMarkup}
            activeTargetLabel={activeTargetLabel}
          />

          {/* Type: MCQ */}
          {item.type === "MCQ" && item.mcq && (
            <div className="space-y-2 pt-2 border-t border-border/60">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Label className="text-[11px] font-semibold">MCQ Statements &amp; Options</Label>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      const hasStatements = Boolean(item.mcq!.statements?.length);
                      if (hasStatements) {
                        updateItem({
                          mcq: {
                            ...item.mcq!,
                            statements: [],
                            closingPromptHtml: "",
                          },
                        });
                      } else {
                        updateItem({
                          mcq: {
                            ...item.mcq!,
                            statementLabelStyle: "ROMAN",
                            statements: [
                              { id: createBuilderId("st"), textHtml: isBn ? "প্রথম তথ্য / উক্তি" : "Statement 1" },
                              { id: createBuilderId("st"), textHtml: isBn ? "দ্বিতীয় তথ্য / উক্তি" : "Statement 2" },
                              { id: createBuilderId("st"), textHtml: isBn ? "তৃতীয় তথ্য / উক্তি" : "Statement 3" },
                            ],
                            closingPromptHtml: isBn ? "নিচের কোনটি সঠিক?" : "Which of the following is correct?",
                          },
                        });
                      }
                    }}
                    className="h-6 px-2 text-[10px] font-semibold cursor-pointer"
                  >
                    {item.mcq.statements?.length
                      ? "Remove (i, ii, iii)"
                      : "+ Statements (i, ii, iii)"}
                  </Button>
                  <label className="flex items-center gap-1.5 text-[11px] text-muted-foreground cursor-pointer">
                    <Checkbox
                      checked={item.mcq.allowMultipleCorrect}
                      onCheckedChange={(checked) =>
                        updateItem({
                          mcq: {
                            ...item.mcq!,
                            allowMultipleCorrect: Boolean(checked),
                          },
                        })
                      }
                    />
                    Multi-select
                  </label>
                </div>
              </div>

              {/* Optional Multiple-Completion Statements (i, ii, iii + Closing Question) */}
              {item.mcq.statements && item.mcq.statements.length > 0 && (
                <div className="rounded-lg border border-primary/25 bg-primary/[0.03] p-2.5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[10px] font-bold text-primary uppercase tracking-wider">
                      Multiple-Completion Statements (বহুপদী তথ্য)
                    </span>
                    <div className="flex items-center gap-1.5">
                      <div className="w-24">
                        <ShadcnSelect
                          value={item.mcq.statementLabelStyle || "ROMAN"}
                          onValueChange={(val) =>
                            updateItem({
                              mcq: {
                                ...item.mcq!,
                                statementLabelStyle: val as OptionLabelStyle,
                              },
                            })
                          }
                          options={[
                            { value: "ROMAN", label: "i, ii, iii" },
                            { value: "LOWER_ALPHA", label: "a, b, c" },
                            { value: "BANGLA_KA", label: "ক, খ, গ" },
                            { value: "NUMERIC", label: "1, 2, 3" },
                          ]}
                        />
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          updateItem({
                            mcq: {
                              ...item.mcq!,
                              statements: [
                                ...(item.mcq!.statements || []),
                                { id: createBuilderId("st"), textHtml: "" },
                              ],
                            },
                          })
                        }
                        className="h-7 px-2 text-[10px] gap-1 cursor-pointer"
                      >
                        <Plus className="h-3 w-3" />
                        Row
                      </Button>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    {item.mcq.statements.map((st, sIdx) => (
                      <div key={st.id} className="flex items-center gap-1.5">
                        <span className="text-[11px] font-semibold w-6 text-center text-muted-foreground">
                          {formatOptionLabel(
                            sIdx,
                            item.mcq!.statementLabelStyle || "ROMAN"
                          )}
                          .
                        </span>
                        <Input
                          value={st.textHtml}
                          onChange={(e) => {
                            const nextSt = item.mcq!.statements!.map((row) =>
                              row.id === st.id
                                ? { ...row, textHtml: e.target.value }
                                : row
                            );
                            updateItem({ mcq: { ...item.mcq!, statements: nextSt } });
                          }}
                          placeholder={`Statement ${sIdx + 1}...`}
                          className="h-7 text-xs flex-1 bg-card"
                        />
                        {item.mcq!.statements!.length > 1 && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={() => {
                              const nextSt = item.mcq!.statements!.filter(
                                (row) => row.id !== st.id
                              );
                              updateItem({ mcq: { ...item.mcq!, statements: nextSt } });
                            }}
                            className="h-7 w-7 text-destructive cursor-pointer shrink-0"
                          >
                            <Trash2 className="h-3 w-3" />
                          </Button>
                        )}
                      </div>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <Input
                      value={item.mcq.closingPromptHtml || ""}
                      onChange={(e) =>
                        updateItem({
                          mcq: { ...item.mcq!, closingPromptHtml: e.target.value },
                        })
                      }
                      placeholder="Closing prompt (e.g. নিচের কোনটি সঠিক?)"
                      className="h-7 text-xs flex-1 bg-card"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        updateItem({
                          styleOverrides: {
                            ...(item.styleOverrides || {}),
                            mcqLayout: "4-col",
                            optionPunctuation: "CIRCLE",
                          },
                          mcq: {
                            ...item.mcq!,
                            options: [
                              { id: createBuilderId("opt"), textHtml: isBn ? "i ও ii" : "i & ii", isCorrect: true },
                              { id: createBuilderId("opt"), textHtml: isBn ? "i ও iii" : "i & iii", isCorrect: false },
                              { id: createBuilderId("opt"), textHtml: isBn ? "ii ও iii" : "ii & iii", isCorrect: false },
                              { id: createBuilderId("opt"), textHtml: isBn ? "i, ii ও iii" : "i, ii & iii", isCorrect: false },
                            ],
                          },
                        })
                      }
                      className="h-7 px-2 text-[10px] font-semibold text-primary border-primary/35 cursor-pointer shrink-0"
                      title="Fill standard i ও ii / i ও iii / ii ও iii / i, ii ও iii options with circled badges in 4-col row"
                    >
                      Fill Standard Combos
                    </Button>
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                {item.mcq.options.map((opt, idx) => (
                  <div key={opt.id} className="flex items-center gap-1.5">
                    <Checkbox
                      checked={opt.isCorrect}
                      onCheckedChange={(checked) => {
                        const nextOpts = item.mcq!.options.map((o) => {
                          if (o.id === opt.id) {
                            return { ...o, isCorrect: Boolean(checked) };
                          }
                          return item.mcq!.allowMultipleCorrect
                            ? o
                            : { ...o, isCorrect: false };
                        });
                        updateItem({
                          mcq: { ...item.mcq!, options: nextOpts },
                        });
                      }}
                      title="Mark as correct option"
                    />
                    <span className="text-[11px] font-semibold w-5 text-center text-muted-foreground">
                      {formatOptionLabel(
                        idx,
                        item.styleOverrides?.optionLabelStyle ||
                          (isAr
                            ? "ARABIC_ABJAD"
                            : isBn
                            ? "BANGLA_KA"
                            : "UPPER_ALPHA"),
                        language
                      )}
                    </span>
                    <Input
                      dir={inputDir}
                      value={opt.textHtml}
                      onFocus={(e) => {
                        activeTargetRef.current = {
                          kind: "mcq",
                          subId: opt.id,
                          el: e.currentTarget,
                        };
                        setActiveTargetLabel(`Option ${idx + 1}`);
                      }}
                      onChange={(e) => {
                        const nextOpts = item.mcq!.options.map((o) =>
                          o.id === opt.id ? { ...o, textHtml: e.target.value } : o
                        );
                        updateItem({
                          mcq: { ...item.mcq!, options: nextOpts },
                        });
                      }}
                      className="h-7 text-xs flex-1"
                    />
                    {item.mcq!.options.length > 2 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() =>
                          updateItem({
                            mcq: {
                              ...item.mcq!,
                              options: item.mcq!.options.filter((o) => o.id !== opt.id),
                            },
                          })
                        }
                        className="h-7 w-7 text-destructive cursor-pointer shrink-0"
                      >
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    )}
                  </div>
                ))}
              </div>

              {item.mcq.options.length < 6 && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    updateItem({
                      mcq: {
                        ...item.mcq!,
                        options: [
                          ...item.mcq!.options,
                          {
                            id: createBuilderId("opt"),
                            textHtml: `Option ${item.mcq!.options.length + 1}`,
                            isCorrect: false,
                          },
                        ],
                      },
                    })
                  }
                  className="h-7 px-2.5 text-[11px] gap-1 cursor-pointer"
                >
                  <Plus className="h-3 w-3" />
                  Add Option
                </Button>
              )}
            </div>
          )}

          {/* Type: CREATIVE (CQ / Multi-Part) */}
          {item.type === "CREATIVE" && item.creative && (
            <div className="space-y-2 pt-2 border-t border-border/60">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Label className="text-[11px] font-semibold">
                  Sub-Questions / Parts (a,b,c,d or ক,খ,গ,ঘ)
                </Label>
                <div className="flex flex-wrap items-center gap-1.5">
                  <div className="w-24">
                    <ShadcnSelect
                      value={item.creative.subLayout || "1-col"}
                      onValueChange={(val) =>
                        updateItem({
                          creative: {
                            ...item.creative!,
                            subLayout: val as McqOptionLayout,
                          },
                        })
                      }
                      options={[
                        { value: "1-col", label: "1-Col List" },
                        { value: "2-col", label: "2-Col Grid" },
                        { value: "4-col", label: "4-Col Row" },
                      ]}
                    />
                  </div>
                  <div className="w-20">
                    <ShadcnSelect
                      value={item.creative.subPunctuation || "PAREN"}
                      onValueChange={(val) =>
                        updateItem({
                          creative: {
                            ...item.creative!,
                            subPunctuation: val as OptionPunctuation,
                          },
                        })
                      }
                      options={[
                        { value: "PAREN", label: "(a)" },
                        { value: "DOT", label: "a." },
                        { value: "RIGHT_PAREN", label: "a)" },
                      ]}
                    />
                  </div>
                  <div className="w-24">
                    <ShadcnSelect
                      value={item.creative.subLabelStyle}
                      onValueChange={(val) =>
                        updateItem({
                          creative: {
                            ...item.creative!,
                            subLabelStyle: val as OptionLabelStyle,
                          },
                        })
                      }
                      options={[
                        { value: "BANGLA_KA", label: "ক, খ, গ, ঘ" },
                        { value: "ARABIC_ABJAD", label: "أ, ب, ج, د" },
                        { value: "LOWER_ALPHA", label: "a, b, c, d" },
                        { value: "UPPER_ALPHA", label: "A, B, C, D" },
                        { value: "NUMERIC", label: "1, 2, 3, 4" },
                        { value: "ROMAN", label: "i, ii, iii, iv" },
                      ]}
                    />
                  </div>
                  <Popover open={batchSubOpen} onOpenChange={setBatchSubOpen}>
                    <PopoverTrigger className="inline-flex items-center gap-1 h-8 px-2 rounded-md border border-primary/40 bg-primary/10 hover:bg-primary/20 text-primary text-[11px] font-semibold cursor-pointer">
                      Quick Fill
                    </PopoverTrigger>
                    <PopoverContent align="end" className="w-72 p-3 rounded-xl space-y-2">
                      <div className="text-xs font-bold text-foreground">
                        Quick Fill Sub-Parts (Comma or Newline)
                      </div>
                      <p className="text-[10px] text-muted-foreground">
                        Type plain items separated by comma or newline (e.g.{" "}
                        <code className="font-mono">-18/30, 44/-72, 55/22, -16/20</code>):
                      </p>
                      <Textarea
                        rows={3}
                        value={batchSubText}
                        onChange={(e) => setBatchSubText(e.target.value)}
                        placeholder="-18/30, 44/-72, 55/22, -16/20"
                        className="text-xs"
                      />
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => {
                          const entries = batchSubText
                            .split(/[\n,]+/)
                            .map((s) => s.trim())
                            .filter(Boolean);
                          if (entries.length === 0) return;
                          const nextSubs = entries.map((promptText, idx) => ({
                            id:
                              item.creative!.subQuestions[idx]?.id ||
                              createBuilderId("sub"),
                            label: formatOptionLabel(
                              idx,
                              item.creative!.subLabelStyle
                            ),
                            promptHtml: promptText,
                            marks: item.creative!.subQuestions[idx]?.marks ?? 1,
                            answerHtml:
                              item.creative!.subQuestions[idx]?.answerHtml ?? "",
                          }));
                          updateItem({
                            creative: {
                              ...item.creative!,
                              subQuestions: nextSubs,
                              subLayout:
                                entries.length >= 3
                                  ? item.creative!.subLayout || "4-col"
                                  : item.creative!.subLayout,
                            },
                          });
                          setBatchSubOpen(false);
                        }}
                        className="w-full h-7 text-xs font-semibold cursor-pointer"
                      >
                        Apply Parts Immediately
                      </Button>
                    </PopoverContent>
                  </Popover>

                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      const nextIdx = item.creative!.subQuestions.length;
                      const label = formatOptionLabel(
                        nextIdx,
                        item.creative!.subLabelStyle,
                        language
                      );
                      updateItem({
                        creative: {
                          ...item.creative!,
                          subQuestions: [
                            ...item.creative!.subQuestions,
                            {
                              id: createBuilderId("sub"),
                              label,
                              promptHtml: "",
                              marks: 1,
                              answerHtml: "",
                            },
                          ],
                        },
                      });
                    }}
                    className="h-8 px-2 text-[11px] gap-1 cursor-pointer"
                  >
                    <Plus className="h-3 w-3" />
                    Sub-Q
                  </Button>
                </div>
              </div>

              <div className="space-y-2">
                {item.creative.subQuestions.map((sub) => (
                  <div
                    key={sub.id}
                    className="rounded-lg border border-border/70 bg-card p-2 space-y-1.5"
                  >
                    <div className="flex items-center gap-1.5">
                      <Input
                        value={sub.label}
                        onChange={(e) => {
                          const next = item.creative!.subQuestions.map((s) =>
                            s.id === sub.id ? { ...s, label: e.target.value } : s
                          );
                          updateItem({ creative: { ...item.creative!, subQuestions: next } });
                        }}
                        className="h-7 w-12 text-xs text-center font-semibold"
                      />
                    <Input
                      value={sub.promptHtml}
                      onFocus={(e) => {
                        activeTargetRef.current = {
                          kind: "sub",
                          subId: sub.id,
                          el: e.currentTarget,
                        };
                        setActiveTargetLabel(`Sub (${sub.label})`);
                      }}
                      onChange={(e) => {
                        const next = item.creative!.subQuestions.map((s) =>
                          s.id === sub.id ? { ...s, promptHtml: e.target.value } : s
                        );
                        updateItem({ creative: { ...item.creative!, subQuestions: next } });
                      }}
                      placeholder="Sub-question prompt (e.g. -18/30 or √(x+1))..."
                      className="h-7 text-xs flex-1"
                    />
                  </div>
                  {hasRichMathMarkup(sub.promptHtml) && (
                    <div
                      className="rounded border border-border/50 bg-white text-slate-900 px-2 py-1 text-[11px] inline-block"
                      dangerouslySetInnerHTML={{
                        __html: renderAcademicRichText(sub.promptHtml),
                      }}
                    />
                  )}
                  <div className="flex items-center gap-1.5">
                      <Input
                        type="number"
                        step="0.5"
                        min={0}
                        max={50}
                        value={sub.marks}
                        onChange={(e) => {
                          const next = item.creative!.subQuestions.map((s) =>
                            s.id === sub.id
                              ? { ...s, marks: Number(e.target.value) || 0 }
                              : s
                          );
                          updateItem({ creative: { ...item.creative!, subQuestions: next } });
                        }}
                        className="h-7 w-14 text-xs text-center"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => {
                          const next = item.creative!.subQuestions.map((s) =>
                            s.id === sub.id
                              ? {
                                  ...s,
                                  showMarks: s.showMarks === false ? true : false,
                                }
                              : s
                          );
                          updateItem({ creative: { ...item.creative!, subQuestions: next } });
                        }}
                        className="h-7 w-7 cursor-pointer shrink-0"
                        title={
                          sub.showMarks === false
                            ? "Show sub-question mark"
                            : "Hide sub-question mark"
                        }
                      >
                        {sub.showMarks === false ? (
                          <Eye className="h-3 w-3 text-emerald-600" />
                        ) : (
                          <EyeOff className="h-3 w-3 text-muted-foreground" />
                        )}
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => {
                          const next = item.creative!.subQuestions.filter(
                            (s) => s.id !== sub.id
                          );
                          updateItem({ creative: { ...item.creative!, subQuestions: next } });
                        }}
                        className="h-7 w-7 text-destructive cursor-pointer shrink-0"
                      >
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </div>
                    <Input
                      value={sub.answerHtml}
                      onChange={(e) => {
                        const next = item.creative!.subQuestions.map((s) =>
                          s.id === sub.id ? { ...s, answerHtml: e.target.value } : s
                        );
                        updateItem({ creative: { ...item.creative!, subQuestions: next } });
                      }}
                      placeholder="Answer key / rubric note..."
                      className="h-7 text-[11px]"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Type: WRITTEN */}
          {(item.type === "SHORT_WRITTEN" || item.type === "LONG_WRITTEN") &&
            item.written && (
              <div className="rounded-lg border border-border/70 bg-card p-2.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <Label className="text-[11px] font-semibold">
                    Include Answer Writing Lines / Space
                  </Label>
                  <Switch
                    checked={item.written.showAnswerLines}
                    onCheckedChange={(checked) =>
                      updateItem({
                        written: { ...item.written!, showAnswerLines: checked },
                      })
                    }
                  />
                </div>
                {item.written.showAnswerLines && (
                  <div className="grid grid-cols-4 gap-2">
                    <div className="space-y-0.5">
                      <span className="text-[10px] text-muted-foreground">Style</span>
                      <ShadcnSelect
                        value={item.written.lineStyle}
                        onValueChange={(val) =>
                          updateItem({
                            written: {
                              ...item.written!,
                              lineStyle: val as "ruled" | "dotted" | "blank",
                            },
                          })
                        }
                        options={[
                          { value: "ruled", label: "Ruled" },
                          { value: "dotted", label: "Dotted" },
                          { value: "blank", label: "Blank" },
                        ]}
                      />
                    </div>
                    <div className="space-y-0.5">
                      <span className="text-[10px] text-muted-foreground">Lines</span>
                      <Input
                        type="number"
                        min={1}
                        max={25}
                        value={item.written.lineCount}
                        onChange={(e) =>
                          updateItem({
                            written: {
                              ...item.written!,
                              lineCount: Number(e.target.value) || 3,
                            },
                          })
                        }
                        className="h-8 text-xs"
                      />
                    </div>
                    <div className="space-y-0.5">
                      <span className="text-[10px] text-muted-foreground">Gap (mm)</span>
                      <Input
                        type="number"
                        min={0}
                        max={120}
                        value={item.written.blankSpaceMm}
                        onChange={(e) =>
                          updateItem({
                            written: {
                              ...item.written!,
                              blankSpaceMm: Number(e.target.value) || 12,
                            },
                          })
                        }
                        className="h-8 text-xs"
                      />
                    </div>
                    <div className="space-y-0.5">
                      <span className="text-[10px] text-muted-foreground">Line Color</span>
                      <input
                        type="color"
                        value={item.written.lineColor || "#cbd5e1"}
                        onChange={(e) =>
                          updateItem({
                            written: {
                              ...item.written!,
                              lineColor: e.target.value,
                            },
                          })
                        }
                        className="h-8 w-full rounded border border-border cursor-pointer"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

          {/* Type: TRUE_FALSE */}
          {item.type === "TRUE_FALSE" && item.trueFalse && (
            <div className="flex items-center justify-between rounded-lg border border-border/70 bg-card p-2.5">
              <Label className="text-[11px] font-semibold">Correct Answer</Label>
              <ShadcnSelect
                value={item.trueFalse.correctValue ? "TRUE" : "FALSE"}
                onValueChange={(val) =>
                  updateItem({
                    trueFalse: { correctValue: val === "TRUE" },
                  })
                }
                options={[
                  { value: "TRUE", label: "True" },
                  { value: "FALSE", label: "False" },
                ]}
              />
            </div>
          )}

          {/* Type: FILL_IN_BLANKS */}
          {item.type === "FILL_IN_BLANKS" && item.fillInBlanks && (
            <div className="space-y-2 rounded-lg border border-border/70 bg-card p-2.5">
              <div className="space-y-1">
                <Label className="text-[11px] font-semibold">
                  Accepted Answer(s) (comma-separated for Answer Key)
                </Label>
                <Input
                  value={item.fillInBlanks.acceptedAnswers.join(", ")}
                  onChange={(e) =>
                    updateItem({
                      fillInBlanks: {
                        ...item.fillInBlanks!,
                        acceptedAnswers: e.target.value
                          .split(",")
                          .map((s) => s.trim())
                          .filter(Boolean),
                      },
                    })
                  }
                  className="h-7 text-xs"
                />
              </div>
              <div className="flex items-center justify-between gap-2">
                <Label className="text-[11px]">Show Word Bank</Label>
                <Switch
                  checked={item.fillInBlanks.showWordBank}
                  onCheckedChange={(checked) =>
                    updateItem({
                      fillInBlanks: { ...item.fillInBlanks!, showWordBank: checked },
                    })
                  }
                />
              </div>
              {item.fillInBlanks.showWordBank && (
                <Input
                  value={item.fillInBlanks.wordBank.join(", ")}
                  onChange={(e) =>
                    updateItem({
                      fillInBlanks: {
                        ...item.fillInBlanks!,
                        wordBank: e.target.value
                          .split(",")
                          .map((s) => s.trim())
                          .filter(Boolean),
                      },
                    })
                  }
                  placeholder="Word bank choices (comma-separated)..."
                  className="h-7 text-xs"
                />
              )}
            </div>
          )}

          {/* Type: MATCHING */}
          {item.type === "MATCHING" && item.matching && (
            <div className="space-y-2 rounded-lg border border-border/70 bg-card p-2.5">
              <div className="grid grid-cols-4 gap-1.5 items-center">
                <Input
                  value={item.matching.leftHeader}
                  onChange={(e) =>
                    updateItem({
                      matching: { ...item.matching!, leftHeader: e.target.value },
                    })
                  }
                  placeholder="Left Header"
                  className="h-7 text-xs"
                />
                <Input
                  value={item.matching.rightHeader}
                  onChange={(e) =>
                    updateItem({
                      matching: { ...item.matching!, rightHeader: e.target.value },
                    })
                  }
                  placeholder="Right Header"
                  className="h-7 text-xs"
                />
                <Input
                  type="number"
                  min={25}
                  max={75}
                  value={item.matching.leftColumnWidthPct}
                  onChange={(e) =>
                    updateItem({
                      matching: {
                        ...item.matching!,
                        leftColumnWidthPct: Number(e.target.value) || 50,
                      },
                    })
                  }
                  title="Left column width %"
                  className="h-7 text-xs"
                />
                <div className="flex items-center gap-1.5 justify-end">
                  <Switch
                    checked={item.matching.showBorders}
                    onCheckedChange={(checked) =>
                      updateItem({
                        matching: { ...item.matching!, showBorders: checked },
                      })
                    }
                    title="Toggle table borders"
                  />
                  {item.matching.showBorders && (
                    <input
                      type="color"
                      value={item.matching.borderColor || "#cbd5e1"}
                      onChange={(e) =>
                        updateItem({
                          matching: {
                            ...item.matching!,
                            borderColor: e.target.value,
                          },
                        })
                      }
                      className="h-6 w-6 rounded border border-border cursor-pointer"
                    />
                  )}
                </div>
              </div>

              {item.matching.pairs.map((pair) => (
                <div key={pair.id} className="flex items-center gap-1.5">
                  <Input
                    value={pair.leftHtml}
                    onChange={(e) => {
                      const next = item.matching!.pairs.map((p) =>
                        p.id === pair.id ? { ...p, leftHtml: e.target.value } : p
                      );
                      updateItem({ matching: { ...item.matching!, pairs: next } });
                    }}
                    className="h-7 text-xs flex-1"
                  />
                  <Input
                    value={pair.rightHtml}
                    onChange={(e) => {
                      const next = item.matching!.pairs.map((p) =>
                        p.id === pair.id ? { ...p, rightHtml: e.target.value } : p
                      );
                      updateItem({ matching: { ...item.matching!, pairs: next } });
                    }}
                    className="h-7 text-xs flex-1"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => {
                      const next = item.matching!.pairs.filter((p) => p.id !== pair.id);
                      updateItem({ matching: { ...item.matching!, pairs: next } });
                    }}
                    className="h-7 w-7 text-destructive cursor-pointer shrink-0"
                  >
                    <Trash2 className="h-3 w-3" />
                  </Button>
                </div>
              ))}

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  updateItem({
                    matching: {
                      ...item.matching!,
                      pairs: [
                        ...item.matching!.pairs,
                        { id: createBuilderId("pair"), leftHtml: "", rightHtml: "" },
                      ],
                    },
                  })
                }
                className="h-7 px-2.5 text-[11px] gap-1 cursor-pointer"
              >
                <Plus className="h-3 w-3" />
                Add Pair
              </Button>
            </div>
          )}

          {/* Answer Explanation / Teacher Note */}
          <div className="space-y-1 pt-1 border-t border-border/60">
            <Label className="text-[10px] text-muted-foreground">
              Answer Explanation / Marking Rubric (shown in Answer Key mode)
            </Label>
            <Input
              value={item.answerExplanationHtml || ""}
              onChange={(e) => updateItem({ answerExplanationHtml: e.target.value })}
              placeholder="Optional explanation or marking guide..."
              className="h-7 text-xs"
            />
          </div>

          {/* Granular Marks, Alignment, Border & Spacing Overrides */}
          <div className="rounded-lg border border-border/70 bg-card p-2.5 space-y-2">
            <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              Question Alignment, Borders &amp; Spacing Overrides
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-border/50">
              <div className="flex items-center gap-2">
                <Switch
                  checked={item.showMarks !== false}
                  onCheckedChange={(checked) =>
                    updateItem({
                      showMarks: checked,
                      ...(checked && item.marks === 0 && item.type !== "CREATIVE"
                        ? { marks: 1 }
                        : {}),
                    })
                  }
                />
                <span className="text-[11px] font-medium text-foreground">
                  Show Mark on This Question
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                {item.showMarks === false ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      updateItem({
                        showMarks: true,
                        ...(item.marks === 0 && item.type !== "CREATIVE"
                          ? { marks: 1 }
                          : {}),
                      })
                    }
                    className="h-7 px-2 text-[11px] gap-1 text-emerald-600 border-emerald-500/30 cursor-pointer"
                  >
                    <Plus className="h-3 w-3" />
                    Add Mark
                  </Button>
                ) : (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      updateItem({
                        showMarks: false,
                        marksLabelOverride: "",
                      })
                    }
                    className="h-7 px-2 text-[11px] gap-1 text-destructive border-destructive/30 cursor-pointer"
                  >
                    <X className="h-3 w-3" />
                    Remove Mark
                  </Button>
                )}
              </div>
            </div>

            {/* Inline Mid-Section Heading before this question */}
            <div className="grid grid-cols-12 gap-2 items-center pt-1.5 border-t border-border/50">
              <div className="col-span-8 space-y-0.5">
                <span className="text-[10px] text-muted-foreground">
                  Inline Sub-Heading Before This Question (Optional)
                </span>
                <Input
                  value={item.inlineSectionHeading || ""}
                  onChange={(e) =>
                    updateItem({ inlineSectionHeading: e.target.value })
                  }
                  placeholder="e.g. Multiple Choice (Q.3 to Q.4)"
                  className="h-7 text-xs"
                />
              </div>
              <div className="col-span-4 space-y-0.5">
                <span className="text-[10px] text-muted-foreground">Heading Align</span>
                <ShadcnSelect
                  value={item.inlineHeadingAlign || "center"}
                  onValueChange={(val) =>
                    updateItem({ inlineHeadingAlign: val as TextAlignMode })
                  }
                  options={[
                    { value: "center", label: "Center" },
                    { value: "left", label: "Left" },
                    { value: "right", label: "Right" },
                  ]}
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {item.type !== "CREATIVE" && (
                <div className="space-y-0.5">
                  <span className="text-[10px] text-muted-foreground">Marks</span>
                  <Input
                    type="number"
                    step="0.5"
                    min={0}
                    max={200}
                    value={item.marks}
                    onChange={(e) => updateItem({ marks: Number(e.target.value) || 0 })}
                    className="h-7 text-xs"
                  />
                </div>
              )}

              <div className="space-y-0.5">
                <span className="text-[10px] text-muted-foreground">Text Align</span>
                <ShadcnSelect
                  value={item.styleOverrides?.questionTextAlign || "INHERIT"}
                  onValueChange={(val) =>
                    updateOverride({
                      questionTextAlign:
                        val === "INHERIT" ? undefined : (val as TextAlignMode),
                    })
                  }
                  options={[
                    { value: "INHERIT", label: "Inherit" },
                    { value: "left", label: "Left" },
                    { value: "center", label: "Center" },
                    { value: "right", label: "Right" },
                    { value: "justify", label: "Justify" },
                  ]}
                />
              </div>

              <div className="space-y-0.5">
                <span className="text-[10px] text-muted-foreground">Marks Align</span>
                <ShadcnSelect
                  value={item.styleOverrides?.marksPosition || "INHERIT"}
                  onValueChange={(val) =>
                    updateOverride({
                      marksPosition:
                        val === "INHERIT" ? undefined : (val as MarksPosition),
                    })
                  }
                  options={[
                    { value: "INHERIT", label: "Inherit" },
                    { value: "FLUSH_RIGHT_FIRST_LINE", label: "Top Right" },
                    { value: "FLUSH_RIGHT_LAST_LINE", label: "Bottom Right" },
                    { value: "FIXED_RIGHT_COLUMN", label: "Margin Col" },
                    { value: "INLINE_PARENTHESES", label: "Inline [m]" },
                  ]}
                />
              </div>

              {item.type === "MCQ" && (
                <>
                  <div className="space-y-0.5">
                    <span className="text-[10px] text-muted-foreground">MCQ Grid</span>
                    <ShadcnSelect
                      value={item.styleOverrides?.mcqLayout || "INHERIT"}
                      onValueChange={(val) =>
                        updateOverride({
                          mcqLayout:
                            val === "INHERIT" ? undefined : (val as McqOptionLayout),
                        })
                      }
                      options={[
                        { value: "INHERIT", label: "Inherit" },
                        { value: "1-col", label: "1-col" },
                        { value: "2-col", label: "2-col" },
                        { value: "4-col", label: "4-col" },
                        { value: "auto", label: "Auto" },
                      ]}
                    />
                  </div>
                      <div className="space-y-0.5">
                        <span className="text-[10px] text-muted-foreground">Direction</span>
                        <ShadcnSelect
                          value={item.styleOverrides?.textDirection || "INHERIT"}
                          onValueChange={(val) =>
                            updateOverride({
                              textDirection:
                                val === "INHERIT"
                                  ? undefined
                                  : (val as TextDirectionMode),
                            })
                          }
                          options={[
                            { value: "INHERIT", label: "Inherit" },
                            { value: "rtl", label: "RTL (Arabic)" },
                            { value: "ltr", label: "LTR (EN/BN)" },
                            { value: "auto", label: "Auto Script" },
                          ]}
                        />
                      </div>

                      <div className="space-y-0.5">
                        <span className="text-[10px] text-muted-foreground">Label Style</span>
                        <ShadcnSelect
                          value={item.styleOverrides?.optionLabelStyle || "INHERIT"}
                          onValueChange={(val) =>
                            updateOverride({
                              optionLabelStyle:
                                val === "INHERIT" ? undefined : (val as OptionLabelStyle),
                            })
                          }
                          options={[
                            { value: "INHERIT", label: "Inherit" },
                            { value: "UPPER_ALPHA", label: "A, B, C, D" },
                            { value: "LOWER_ALPHA", label: "a, b, c, d" },
                            { value: "NUMERIC", label: "1, 2, 3, 4" },
                            { value: "ROMAN", label: "i, ii, iii, iv" },
                            { value: "BANGLA_KA", label: "ক, খ, গ, ঘ" },
                            { value: "ARABIC_ABJAD", label: "أ, ب, ج, د (Arabic)" },
                          ]}
                        />
                      </div>
                  <div className="space-y-0.5">
                    <span className="text-[10px] text-muted-foreground">Option Badge</span>
                    <ShadcnSelect
                      value={item.styleOverrides?.optionPunctuation || "INHERIT"}
                      onValueChange={(val) =>
                        updateOverride({
                          optionPunctuation:
                            val === "INHERIT" ? undefined : (val as OptionPunctuation),
                        })
                      }
                      options={[
                        { value: "INHERIT", label: "Inherit" },
                        { value: "PAREN", label: "(ক) / (A)" },
                        { value: "DOT", label: "ক. / A." },
                        { value: "RIGHT_PAREN", label: "ক) / A)" },
                        { value: "CIRCLE", label: "ⓚ / Ⓐ Circle" },
                      ]}
                    />
                  </div>
                </>
              )}

              <div className="space-y-0.5">
                <span className="text-[10px] text-muted-foreground">Border Box</span>
                <ShadcnSelect
                  value={item.styleOverrides?.questionBorderStyle || "INHERIT"}
                  onValueChange={(val) =>
                    updateOverride({
                      questionBorderStyle:
                        val === "INHERIT" ? undefined : (val as QuestionBorderStyle),
                    })
                  }
                  options={[
                    { value: "INHERIT", label: "Inherit" },
                    { value: "none", label: "None" },
                    { value: "full-box", label: "Full Box" },
                    { value: "dashed-box", label: "Dashed Box" },
                    { value: "dotted-box", label: "Dotted Box" },
                    { value: "double-box", label: "Double Box" },
                    { value: "left-accent", label: "Left Accent" },
                    { value: "bottom-rule", label: "Bottom Rule" },
                  ]}
                />
              </div>

              <div className="space-y-0.5">
                <span className="text-[10px] text-muted-foreground">Border Width (px)</span>
                <Input
                  type="number"
                  min={1}
                  max={8}
                  value={item.styleOverrides?.questionBorderWidthPx ?? 1}
                  onChange={(e) =>
                    updateOverride({
                      questionBorderWidthPx: Math.min(8, Math.max(1, Number(e.target.value) || 1)),
                    })
                  }
                  className="h-8 text-xs"
                />
              </div>

              <div className="space-y-0.5">
                <span className="text-[10px] text-muted-foreground">Border Radius (px)</span>
                <Input
                  type="number"
                  min={0}
                  max={24}
                  value={item.styleOverrides?.questionBorderRadiusPx ?? 4}
                  onChange={(e) =>
                    updateOverride({
                      questionBorderRadiusPx: Math.min(24, Math.max(0, Number(e.target.value) || 0)),
                    })
                  }
                  className="h-8 text-xs"
                />
              </div>

              <div className="space-y-0.5">
                <span className="text-[10px] text-muted-foreground">Border Color</span>
                <input
                  type="color"
                  value={item.styleOverrides?.questionBorderColor || "#cbd5e1"}
                  onChange={(e) =>
                    updateOverride({ questionBorderColor: e.target.value })
                  }
                  className="h-8 w-full rounded border border-border cursor-pointer"
                />
              </div>

              <div className="space-y-0.5">
                <span className="text-[10px] text-muted-foreground">Padding (mm)</span>
                <Input
                  type="number"
                  step="0.5"
                  min={0}
                  max={12}
                  value={item.styleOverrides?.questionPaddingMm ?? ""}
                  onChange={(e) =>
                    updateOverride({
                      questionPaddingMm:
                        e.target.value === "" ? undefined : Number(e.target.value),
                    })
                  }
                  placeholder="Inherit"
                  className="h-8 text-xs"
                />
              </div>

              <div className="space-y-0.5">
                <span className="text-[10px] text-muted-foreground">After Gap (mm)</span>
                <Input
                  type="number"
                  step="0.5"
                  min={0}
                  max={20}
                  value={item.styleOverrides?.spaceAfterMm ?? ""}
                  onChange={(e) =>
                    updateOverride({
                      spaceAfterMm:
                        e.target.value === "" ? undefined : Number(e.target.value),
                    })
                  }
                  placeholder="Inherit"
                  className="h-8 text-xs"
                />
              </div>

              <div className="space-y-0.5">
                <span className="text-[10px] text-muted-foreground">Font (pt)</span>
                <Input
                  type="number"
                  step="0.5"
                  min={7}
                  max={20}
                  value={item.styleOverrides?.fontSizePt ?? ""}
                  onChange={(e) =>
                    updateOverride({
                      fontSizePt:
                        e.target.value === "" ? undefined : Number(e.target.value),
                    })
                  }
                  placeholder="Inherit"
                  className="h-8 text-xs"
                />
              </div>

              <div className="space-y-0.5">
                <span className="text-[10px] text-muted-foreground">Custom Q#</span>
                <Input
                  value={item.customNumberLabel || ""}
                  onChange={(e) =>
                    updateItem({ customNumberLabel: e.target.value })
                  }
                  placeholder={displayNumber}
                  className="h-8 text-xs"
                />
              </div>

              <div className="space-y-0.5">
                <span className="text-[10px] text-muted-foreground">Marks Style</span>
                <ShadcnSelect
                  value={item.marksBadgeStyle || "bracket"}
                  onValueChange={(val) =>
                    updateItem({ marksBadgeStyle: val as MarksBadgeStyle })
                  }
                  options={[
                    { value: "bracket", label: "[5]" },
                    { value: "paren", label: "(5)" },
                    { value: "plain", label: "5" },
                    { value: "pill", label: "Pill Badge" },
                    { value: "box", label: "Boxed Badge" },
                  ]}
                />
              </div>

              <div className="space-y-0.5">
                <span className="text-[10px] text-muted-foreground">Marks Label</span>
                <Input
                  value={item.marksLabelOverride || ""}
                  onChange={(e) =>
                    updateItem({ marksLabelOverride: e.target.value })
                  }
                  placeholder="Auto"
                  className="h-8 text-xs"
                />
              </div>

              <div className="space-y-0.5">
                <span className="text-[10px] text-muted-foreground">Marks Color</span>
                <input
                  type="color"
                  value={item.marksBadgeColor || "#0f172a"}
                  onChange={(e) =>
                    updateItem({ marksBadgeColor: e.target.value })
                  }
                  className="h-8 w-full rounded border border-border cursor-pointer"
                />
              </div>

              <div className="space-y-0.5">
                <span className="text-[10px] text-muted-foreground">Bg Tint</span>
                <div className="flex items-center gap-1">
                  <input
                    type="color"
                    value={
                      item.styleOverrides?.questionBackgroundColor &&
                      item.styleOverrides.questionBackgroundColor !== "transparent"
                        ? item.styleOverrides.questionBackgroundColor
                        : "#ffffff"
                    }
                    onChange={(e) =>
                      updateOverride({ questionBackgroundColor: e.target.value })
                    }
                    className="h-8 w-full rounded border border-border cursor-pointer"
                  />
                  {item.styleOverrides?.questionBackgroundColor &&
                    item.styleOverrides.questionBackgroundColor !== "transparent" && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() =>
                          updateOverride({ questionBackgroundColor: undefined })
                        }
                        className="h-7 w-7 shrink-0 cursor-pointer"
                        title="Reset background tint"
                      >
                        <X className="h-3 w-3" />
                      </Button>
                    )}
                </div>
              </div>

              <div className="space-y-0.5">
                <span className="text-[10px] text-muted-foreground">Page Placement</span>
                <ShadcnSelect
                  value={item.pageNumber ? String(item.pageNumber) : "AUTO"}
                  onValueChange={(val) =>
                    updateItem({
                      pageNumber: val === "AUTO" ? undefined : Number(val),
                    })
                  }
                  options={[
                    { value: "AUTO", label: "Auto Flow" },
                    ...Array.from(
                      { length: Math.max(totalPages, item.pageNumber || 1, 2) },
                      (_, i) => ({
                        value: String(i + 1),
                        label: `Page ${i + 1}`,
                      })
                    ),
                  ]}
                />
              </div>

              {allSections.length > 0 && (
                <div className="space-y-0.5 col-span-2">
                  <span className="text-[10px] text-muted-foreground">
                    Move Block to Another Section
                  </span>
                  <ShadcnSelect
                    value={sectionId}
                    onValueChange={(targetSecId) => {
                      if (!targetSecId || targetSecId === sectionId) return;
                      dispatch({
                        type: "MOVE_ITEM_ANYWHERE",
                        sourceSectionId: sectionId,
                        questionId: item.id,
                        targetSectionId: targetSecId,
                      });
                    }}
                    options={[
                      ...allSections.map((s) => ({
                        value: s.id,
                        label: s.title,
                      })),
                      { value: "__NEW_FREEFORM__", label: "+ New Freeform Area" },
                    ]}
                  />
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <div className="flex items-center justify-between gap-2">
                <Label className="text-[10px] text-muted-foreground">
                  Start on New Page
                </Label>
                <Switch
                  checked={Boolean(item.startOnNewPage)}
                  onCheckedChange={(checked) =>
                    updateItem({ startOnNewPage: checked })
                  }
                />
              </div>
              <div className="flex items-center justify-between gap-2">
                <Label className="text-[10px] text-muted-foreground">
                  Allow Split Across Page
                </Label>
                <Switch
                  checked={item.allowBreakInside}
                  onCheckedChange={(checked) =>
                    updateItem({ allowBreakInside: checked })
                  }
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
