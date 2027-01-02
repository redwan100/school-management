"use client";

import { useState } from "react";
import {
  DndContext,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Eye, EyeOff, GripVertical, Plus, SlidersHorizontal, Sparkles, Trash2, X } from "lucide-react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";
import { ShadcnSelect } from "@/components/ui/form-field";
import { createBuilderId } from "../../schemas/paper.schema";
import type {
  ColumnCount,
  DividerStyle,
  MarksPosition,
  McqOptionLayout,
  NumberingMode,
  PaperLanguage,
  PaperSection,
  QuestionBorderStyle,
  QuestionItem,
  QuestionItemType,
  TextDirectionMode,
  TypographyStyleConfig,
} from "../../types/paper.types";
import type { PaperBuilderAction } from "../../state/paperReducer";
import { computeSectionMarks, formatMarksValue } from "../../utils/marks-calculator";
import {
  computeQuestionIndexMap,
  formatQuestionNumber,
  type QuestionIndexPosition,
} from "../../utils/numbering";
import { resolveEffectiveStyle } from "../../utils/style-inheritance";
import { QuestionItemEditor } from "./QuestionItemEditor";
import { cn } from "@/lib/utils";

interface SectionEditorProps {
  sections: PaperSection[];
  globalDefaults: TypographyStyleConfig;
  language: PaperLanguage;
  totalPages?: number;
  selectedQuestionId?: string | null;
  onSelectQuestion?: (questionId: string | null) => void;
  dispatch: React.Dispatch<PaperBuilderAction>;
}

const QUESTION_TYPE_BUTTONS: Array<{ type: QuestionItemType; label: string }> = [
  { type: "MCQ", label: "+ MCQ" },
  { type: "CREATIVE", label: "+ CQ" },
  { type: "SHORT_WRITTEN", label: "+ Short" },
  { type: "LONG_WRITTEN", label: "+ Long" },
  { type: "FILL_IN_BLANKS", label: "+ Blanks" },
  { type: "TRUE_FALSE", label: "+ T/F" },
  { type: "MATCHING", label: "+ Match" },
];

function buildUseCasePresetItem(
  presetKey:
    | "bahupadi-mcq"
    | "math-roots-mcq"
    | "math-trig-cq"
    | "stats-table-cq"
    | "calculus-integral"
    | "science-rxn-cq",
  order: number,
  language: PaperLanguage
): QuestionItem {
  const isBn = language === "BN";
  switch (presetKey) {
    case "bahupadi-mcq":
      return {
        id: createBuilderId("q"),
        order,
        type: "MCQ",
        questionHtml: isBn
          ? "কন্যার রূপ-গুণের বর্ণনায় বিনুদাদা বলেছিলেন—"
          : "Based on the passage above, evaluate the statements—",
        marks: 1,
        allowBreakInside: false,
        media: [],
        table: null,
        styleOverrides: {
          mcqLayout: "4-col",
          optionLabelStyle: isBn ? "BANGLA_KA" : "UPPER_ALPHA",
          optionPunctuation: "CIRCLE",
        },
        mcq: {
          allowMultipleCorrect: false,
          shuffleOptions: false,
          statementLabelStyle: "ROMAN",
          statements: [
            { id: createBuilderId("st1"), textHtml: isBn ? "মন্দ নয় হে!" : "Statement one is true" },
            { id: createBuilderId("st2"), textHtml: isBn ? "খাঁটি সোনা বটে!" : "Statement two is true" },
            { id: createBuilderId("st3"), textHtml: isBn ? "খাঁটি সোনা হে!" : "Statement three is false" },
          ],
          closingPromptHtml: isBn ? "নিচের কোনটি সঠিক?" : "Which of the following is correct?",
          options: [
            { id: createBuilderId("o1"), textHtml: isBn ? "i ও ii" : "i & ii", isCorrect: false },
            { id: createBuilderId("o2"), textHtml: isBn ? "i ও iii" : "i & iii", isCorrect: true },
            { id: createBuilderId("o3"), textHtml: isBn ? "ii ও iii" : "ii & iii", isCorrect: false },
            { id: createBuilderId("o4"), textHtml: isBn ? "i, ii ও iii" : "i, ii & iii", isCorrect: false },
          ],
        },
      };
    case "math-roots-mcq":
      return {
        id: createBuilderId("q"),
        order,
        type: "MCQ",
        questionHtml: isBn
          ? "যদি $x = \\sqrt{3} + \\sqrt{2}$ হয়, তবে $\\frac{1}{x}$ এর মান কত?"
          : "If $x = \\sqrt{3} + \\sqrt{2}$, what is the value of $\\frac{1}{x}$?",
        marks: 1,
        allowBreakInside: false,
        media: [],
        table: null,
        mcq: {
          allowMultipleCorrect: false,
          shuffleOptions: true,
          options: [
            { id: createBuilderId("opt"), textHtml: "$\\sqrt{3} - \\sqrt{2}$", isCorrect: true },
            { id: createBuilderId("opt"), textHtml: "$\\sqrt{3} + \\sqrt{2}$", isCorrect: false },
            { id: createBuilderId("opt"), textHtml: "$\\frac{\\sqrt{3}}{2}$", isCorrect: false },
            { id: createBuilderId("opt"), textHtml: "$\\sqrt{6}$", isCorrect: false },
          ],
        },
        answerExplanationHtml: "$\\frac{1}{\\sqrt{3}+\\sqrt{2}} = \\sqrt{3}-\\sqrt{2}$",
      };
    case "math-trig-cq":
      return {
        id: createBuilderId("q"),
        order,
        type: "CREATIVE",
        stemHtml: isBn
          ? "একটি সমকোণী ত্রিভুজ $\\triangle ABC$ এ $\\angle B = 90^{\\circ}$ এবং $\\tan \\theta = \\frac{3}{4}$ যেখানে $\\theta = \\angle C$।"
          : "In right-angled $\\triangle ABC$, $\\angle B = 90^{\\circ}$ and $\\tan \\theta = \\frac{3}{4}$ where $\\theta = \\angle C$.",
        questionHtml: "",
        marks: 10,
        allowBreakInside: false,
        media: [],
        table: null,
        creative: {
          subLabelStyle: isBn ? "BANGLA_KA" : "LOWER_ALPHA",
          subQuestions: [
            {
              id: createBuilderId("sub"),
              label: isBn ? "ক" : "a",
              promptHtml: isBn ? "$\\sin \\theta$ ও $\\cos \\theta$ এর মান নির্ণয় করো।" : "Find the values of $\\sin \\theta$ and $\\cos \\theta$.",
              marks: 2,
              answerHtml: "$\\sin\\theta = \\frac{3}{5},\\; \\cos\\theta = \\frac{4}{5}$",
            },
            {
              id: createBuilderId("sub"),
              label: isBn ? "খ" : "b",
              promptHtml: isBn ? "প্রমাণ করো যে, $\\sin^2\\theta + \\cos^2\\theta = 1$।" : "Prove that $\\sin^2\\theta + \\cos^2\\theta = 1$.",
              marks: 4,
              answerHtml: "",
            },
            {
              id: createBuilderId("sub"),
              label: isBn ? "গ" : "c",
              promptHtml: isBn ? "বৃত্তের ব্যাসার্ধ $r = 7\\text{ cm}$ হলে পরিধি $2\\pi r$ ও ক্ষেত্রফল $\\pi r^2$ নির্ণয় করো।" : "If radius $r = 7\\text{ cm}$, calculate circumference $2\\pi r$ and area $\\pi r^2$.",
              marks: 4,
              answerHtml: "",
            },
          ],
        },
      };
    case "stats-table-cq":
      return {
        id: createBuilderId("q"),
        order,
        type: "CREATIVE",
        stemHtml: isBn
          ? "নিচের গণসংখ্যা নিবেশন সারণিটি লক্ষ্য করো:"
          : "Observe the frequency distribution table of marks obtained by 45 students:",
        questionHtml: "",
        marks: 10,
        allowBreakInside: false,
        media: [],
        table: {
          headers: [
            isBn ? "শ্রেণি ব্যাপ্তি" : "Interval",
            "31-40",
            "41-50",
            "51-60",
            "61-70",
            "71-80",
          ],
          rows: [[isBn ? "গণসংখ্যা ($f_i$)" : "Freq ($f_i$)", "6", "8", "13", "10", "8"]],
          bordered: true,
          borderColor: "#334155",
        },
        creative: {
          subLabelStyle: isBn ? "BANGLA_KA" : "LOWER_ALPHA",
          subQuestions: [
            {
              id: createBuilderId("sub"),
              label: isBn ? "ক" : "a",
              promptHtml: isBn ? "মধ্যক শ্রেণির নিম্নসীমা $L$ নির্ণয় করো।" : "Find the lower limit $L$ of the median class.",
              marks: 2,
              answerHtml: "51",
            },
            {
              id: createBuilderId("sub"),
              label: isBn ? "খ" : "b",
              promptHtml: isBn ? "সংক্ষিপ্ত পদ্ধতিতে গড় $\\bar{x} = a + \\frac{\\sum f_i u_i}{N} \\times h$ নির্ণয় করো।" : "Calculate the arithmetic mean using shortcut formula.",
              marks: 4,
              answerHtml: "",
            },
            {
              id: createBuilderId("sub"),
              label: isBn ? "গ" : "c",
              promptHtml: isBn ? "প্রদত্ত উপাত্তের অজিভ রেখা অঙ্কন করো।" : "Draw the cumulative frequency (ogive) curve.",
              marks: 4,
              answerHtml: "",
            },
          ],
        },
      };
    case "calculus-integral":
      return {
        id: createBuilderId("q"),
        order,
        type: "SHORT_WRITTEN",
        questionHtml: isBn
          ? "মান নির্ণয় করো: $\\int_{0}^{\\pi/2} \\sin^2 x\\,dx$ অথবা $\\lim_{x \\to 0} \\frac{\\sin x}{x}$ নির্ণয় করো।"
          : "Evaluate $\\int_{0}^{\\pi/2} \\sin^2 x\\,dx$ and find $\\frac{dy}{dx}$ if $y = e^{x}\\sqrt{x}$.",
        marks: 4,
        allowBreakInside: false,
        media: [],
        table: null,
        written: {
          showAnswerLines: false,
          lineStyle: "ruled",
          lineCount: 4,
          blankSpaceMm: 14,
          lineColor: "#cbd5e1",
        },
        answerExplanationHtml: "$\\frac{\\pi}{4}$",
      };
    case "science-rxn-cq":
    default:
      return {
        id: createBuilderId("q"),
        order,
        type: "CREATIVE",
        stemHtml: isBn
          ? "$\\text{H}_2\\text{SO}_4 + 2\\text{NaOH} \\longrightarrow \\text{Na}_2\\text{SO}_4 + 2\\text{H}_2\\text{O}$ ($\Delta H = -57.3\\text{ kJ}$)"
          : "$\\text{H}_2\\text{SO}_4 + 2\\text{NaOH} \\longrightarrow \\text{Na}_2\\text{SO}_4 + 2\\text{H}_2\\text{O}$ ($\\Delta H = -57.3\\text{ kJ}$)",
        questionHtml: "",
        marks: 10,
        allowBreakInside: false,
        media: [],
        table: null,
        creative: {
          subLabelStyle: isBn ? "BANGLA_KA" : "LOWER_ALPHA",
          subQuestions: [
            {
              id: createBuilderId("sub"),
              label: isBn ? "ক" : "a",
              promptHtml: isBn ? "প্রশমন তাপ কাকে বলে?" : "Define enthalpy of neutralization.",
              marks: 1,
              answerHtml: "",
            },
            {
              id: createBuilderId("sub"),
              label: isBn ? "খ" : "b",
              promptHtml: isBn ? "বিক্রিয়াটি তাপোৎপাদী কেন? ব্যাখ্যা করো।" : "Why is this reaction exothermic? Explain.",
              marks: 2,
              answerHtml: "",
            },
            {
              id: createBuilderId("sub"),
              label: isBn ? "গ" : "c",
              promptHtml: isBn ? "$20\\text{ g}$ $\\text{NaOH}$ থেকে কত মোল লবণ পাওয়া যাবে?" : "How many moles of salt are produced from $20\\text{ g}$ $\\text{NaOH}$?",
              marks: 3,
              answerHtml: "",
            },
            {
              id: createBuilderId("sub"),
              label: isBn ? "ঘ" : "d",
              promptHtml: isBn ? "তাপমাত্রা বৃদ্ধিতে সাম্যাবস্থার ওপর লা-শাতেলিয়ার নীতি বিশ্লেষণ করো।" : "Analyze the effect of temperature using Le Chatelier's principle.",
              marks: 4,
              answerHtml: "",
            },
          ],
        },
      };
  }
}

function SortableSectionCard({
  section,
  questionIndexMap,
  allSections,
  canDeleteSection,
  globalDefaults,
  language,
  totalPages = 1,
  selectedQuestionId,
  onSelectQuestion,
  dispatch,
}: {
  section: PaperSection;
  questionIndexMap: Record<string, QuestionIndexPosition>;
  allSections: Array<{ id: string; title: string }>;
  canDeleteSection: boolean;
  globalDefaults: TypographyStyleConfig;
  language: PaperLanguage;
  totalPages?: number;
  selectedQuestionId?: string | null;
  onSelectQuestion?: (questionId: string | null) => void;
  dispatch: React.Dispatch<PaperBuilderAction>;
}) {
  const [showSectionStyle, setShowSectionStyle] = useState(false);
  const [presetMenuOpen, setPresetMenuOpen] = useState(false);
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: section.id });
  const qSensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } })
  );

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const sectionMarks = computeSectionMarks(section);

  const handleQuestionDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      dispatch({
        type: "REORDER_QUESTIONS",
        sectionId: section.id,
        activeId: String(active.id),
        overId: String(over.id),
      });
    }
  };

  return (
    <Card
      ref={setNodeRef}
      style={style}
      className={cn(
        "rounded-xl border border-border/80 bg-card shadow-none overflow-hidden",
        isDragging && "shadow-lg ring-1 ring-primary/40 z-20"
      )}
    >
      <CardHeader className="p-3 bg-muted/35 border-b border-border/60 space-y-2.5">
        <div className="flex items-center gap-2">
          <button
            type="button"
            {...attributes}
            {...listeners}
            className="text-muted-foreground hover:text-foreground cursor-grab active:cursor-grabbing p-0.5 shrink-0"
            title="Drag to reorder section"
          >
            <GripVertical className="h-4 w-4" />
          </button>

          <Input
            value={section.title}
            onChange={(e) =>
              dispatch({
                type: "UPDATE_SECTION",
                sectionId: section.id,
                patch: { title: e.target.value },
              })
            }
            className="h-8 text-xs font-semibold flex-1 bg-card"
          />

          <Badge
            variant="outline"
            className="text-[10px] font-bold bg-primary/10 text-primary border-primary/25 shrink-0"
          >
            {formatMarksValue(sectionMarks)} Marks
          </Badge>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() =>
              dispatch({
                type: "UPDATE_SECTION",
                sectionId: section.id,
                patch: { showSectionMarks: section.showSectionMarks === false },
              })
            }
            className="h-7 px-2 text-[10px] font-semibold gap-1 cursor-pointer shrink-0"
            title={
              section.showSectionMarks === false
                ? "Add/show section mark on paper"
                : "Remove/hide section mark on paper"
            }
          >
            {section.showSectionMarks === false ? (
              <>
                <Eye className="h-3 w-3 text-emerald-600" />
                Add Mark
              </>
            ) : (
              <>
                <EyeOff className="h-3 w-3 text-muted-foreground" />
                Hide Mark
              </>
            )}
          </Button>

          <Button
            type="button"
            variant={showSectionStyle ? "default" : "ghost"}
            size="icon"
            onClick={() => setShowSectionStyle((prev) => !prev)}
            className="h-8 w-8 cursor-pointer shrink-0"
            title="Customize section borders, spacing & overrides"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
          </Button>

          {canDeleteSection && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() =>
                dispatch({ type: "DELETE_SECTION", sectionId: section.id })
              }
              className="h-8 w-8 text-destructive cursor-pointer shrink-0"
              title="Delete section"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end">
          <div className="sm:col-span-5 space-y-0.5">
            <Label className="text-[10px] text-muted-foreground">Instructions</Label>
            <Input
              value={section.instructions || ""}
              onChange={(e) =>
                dispatch({
                  type: "UPDATE_SECTION",
                  sectionId: section.id,
                  patch: { instructions: e.target.value },
                })
              }
              placeholder="Section instructions..."
              className="h-7 text-xs bg-card"
            />
          </div>

          <div className="sm:col-span-3 space-y-0.5">
            <Label className="text-[10px] text-muted-foreground">Columns</Label>
            <ShadcnSelect
              value={section.columnCount ? String(section.columnCount) : "INHERIT"}
              onValueChange={(val) =>
                dispatch({
                  type: "UPDATE_SECTION",
                  sectionId: section.id,
                  patch: {
                    columnCount:
                      val === "INHERIT" ? undefined : (Number(val) as ColumnCount),
                  },
                })
              }
              options={[
                { value: "INHERIT", label: "Global" },
                { value: "1", label: "1 Col" },
                { value: "2", label: "2 Cols" },
                { value: "3", label: "3 Cols" },
              ]}
            />
          </div>

          <div className="sm:col-span-3 space-y-0.5">
            <Label className="text-[10px] text-muted-foreground">Numbering</Label>
            <ShadcnSelect
              value={section.numberingMode}
              onValueChange={(val) =>
                dispatch({
                  type: "UPDATE_SECTION",
                  sectionId: section.id,
                  patch: { numberingMode: val as NumberingMode },
                })
              }
              options={[
                { value: "RESTART_PER_SECTION", label: "Restart" },
                { value: "CONTINUOUS", label: "Continuous" },
              ]}
            />
          </div>

          <div className="sm:col-span-1 flex justify-end pb-1">
            <Switch
              checked={Boolean(section.columnDivider)}
              onCheckedChange={(checked) =>
                dispatch({
                  type: "UPDATE_SECTION",
                  sectionId: section.id,
                  patch: { columnDivider: checked },
                })
              }
              title="Toggle vertical column divider"
            />
          </div>
        </div>

        {/* Section-Level Border & Style Overrides */}
        {showSectionStyle && (
          <div className="rounded-lg border border-border/70 bg-card p-2.5 space-y-2.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              Section Outer Box, Header Border &amp; Marks Control
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="space-y-0.5">
                <span className="text-[10px] text-muted-foreground">Section Box Border</span>
                <ShadcnSelect
                  value={section.boxBorderStyle || "none"}
                  onValueChange={(val) =>
                    dispatch({
                      type: "UPDATE_SECTION",
                      sectionId: section.id,
                      patch: { boxBorderStyle: val as QuestionBorderStyle },
                    })
                  }
                  options={[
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
                <span className="text-[10px] text-muted-foreground">Box Border Width</span>
                <Input
                  type="number"
                  min={1}
                  max={8}
                  value={section.boxBorderWidthPx ?? 1}
                  onChange={(e) =>
                    dispatch({
                      type: "UPDATE_SECTION",
                      sectionId: section.id,
                      patch: {
                        boxBorderWidthPx: Math.min(8, Math.max(1, Number(e.target.value) || 1)),
                      },
                    })
                  }
                  className="h-8 text-xs"
                />
              </div>

              <div className="space-y-0.5">
                <span className="text-[10px] text-muted-foreground">Box Color</span>
                <input
                  type="color"
                  value={section.boxBorderColor || "#cbd5e1"}
                  onChange={(e) =>
                    dispatch({
                      type: "UPDATE_SECTION",
                      sectionId: section.id,
                      patch: { boxBorderColor: e.target.value },
                    })
                  }
                  className="h-8 w-full rounded border border-border cursor-pointer"
                />
              </div>

              <div className="space-y-0.5">
                <span className="text-[10px] text-muted-foreground">Box Radius (px)</span>
                <Input
                  type="number"
                  min={0}
                  max={24}
                  value={section.boxBorderRadiusPx ?? 4}
                  onChange={(e) =>
                    dispatch({
                      type: "UPDATE_SECTION",
                      sectionId: section.id,
                      patch: { boxBorderRadiusPx: Number(e.target.value) || 0 },
                    })
                  }
                  className="h-8 text-xs"
                />
              </div>

              <div className="space-y-0.5">
                <span className="text-[10px] text-muted-foreground">Box Padding (mm)</span>
                <Input
                  type="number"
                  step="0.5"
                  min={0}
                  max={16}
                  value={section.boxPaddingMm ?? 0}
                  onChange={(e) =>
                    dispatch({
                      type: "UPDATE_SECTION",
                      sectionId: section.id,
                      patch: { boxPaddingMm: Number(e.target.value) || 0 },
                    })
                  }
                  className="h-8 text-xs"
                />
              </div>

              <div className="space-y-0.5">
                <span className="text-[10px] text-muted-foreground">Box Tint Color</span>
                <input
                  type="color"
                  value={
                    section.boxBackgroundColor &&
                    section.boxBackgroundColor !== "transparent"
                      ? section.boxBackgroundColor
                      : "#ffffff"
                  }
                  onChange={(e) =>
                    dispatch({
                      type: "UPDATE_SECTION",
                      sectionId: section.id,
                      patch: { boxBackgroundColor: e.target.value },
                    })
                  }
                  className="h-8 w-full rounded border border-border cursor-pointer"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 pt-1.5 border-t border-border/50">
              <div className="space-y-0.5">
                <span className="text-[10px] text-muted-foreground">Header Rule</span>
                <ShadcnSelect
                  value={section.headerBorderStyle || "none"}
                  onValueChange={(val) =>
                    dispatch({
                      type: "UPDATE_SECTION",
                      sectionId: section.id,
                      patch: { headerBorderStyle: val as DividerStyle },
                    })
                  }
                  options={[
                    { value: "none", label: "None" },
                    { value: "solid", label: "Solid" },
                    { value: "dashed", label: "Dashed" },
                    { value: "dotted", label: "Dotted" },
                    { value: "double", label: "Double" },
                  ]}
                />
              </div>

              <div className="space-y-0.5">
                <span className="text-[10px] text-muted-foreground">Header Width (px)</span>
                <Input
                  type="number"
                  min={1}
                  max={8}
                  value={section.headerBorderWidthPx ?? 1}
                  onChange={(e) =>
                    dispatch({
                      type: "UPDATE_SECTION",
                      sectionId: section.id,
                      patch: {
                        headerBorderWidthPx: Math.min(8, Math.max(1, Number(e.target.value) || 1)),
                      },
                    })
                  }
                  className="h-8 text-xs"
                />
              </div>

              <div className="space-y-0.5">
                <span className="text-[10px] text-muted-foreground">Header Rule Color</span>
                <input
                  type="color"
                  value={section.headerBorderColor || "#cbd5e1"}
                  onChange={(e) =>
                    dispatch({
                      type: "UPDATE_SECTION",
                      sectionId: section.id,
                      patch: { headerBorderColor: e.target.value },
                    })
                  }
                  className="h-8 w-full rounded border border-border cursor-pointer"
                />
              </div>

              <div className="space-y-0.5">
                <span className="text-[10px] text-muted-foreground">Vertical Line Style</span>
                <ShadcnSelect
                  value={section.columnDividerStyle || "solid"}
                  onValueChange={(val) =>
                    dispatch({
                      type: "UPDATE_SECTION",
                      sectionId: section.id,
                      patch: {
                        columnDividerStyle: val as
                          | "solid"
                          | "dashed"
                          | "dotted"
                          | "double",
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
                <span className="text-[10px] text-muted-foreground">Vertical Width (px)</span>
                <Input
                  type="number"
                  min={1}
                  max={8}
                  value={section.columnDividerWidthPx ?? 1}
                  onChange={(e) =>
                    dispatch({
                      type: "UPDATE_SECTION",
                      sectionId: section.id,
                      patch: {
                        columnDividerWidthPx: Math.min(8, Math.max(1, Number(e.target.value) || 1)),
                      },
                    })
                  }
                  className="h-8 text-xs"
                />
              </div>

              <div className="space-y-0.5">
                <span className="text-[10px] text-muted-foreground">Vertical Line Color</span>
                <input
                  type="color"
                  value={section.columnDividerColor || "#cbd5e1"}
                  onChange={(e) =>
                    dispatch({
                      type: "UPDATE_SECTION",
                      sectionId: section.id,
                      patch: { columnDividerColor: e.target.value },
                    })
                  }
                  className="h-8 w-full rounded border border-border cursor-pointer"
                />
              </div>

              <div className="space-y-0.5">
                <span className="text-[10px] text-muted-foreground">Title Size (pt)</span>
                <Input
                  type="number"
                  step="0.5"
                  min={8}
                  max={22}
                  value={section.titleFontSizePt ?? ""}
                  onChange={(e) =>
                    dispatch({
                      type: "UPDATE_SECTION",
                      sectionId: section.id,
                      patch: {
                        titleFontSizePt:
                          e.target.value === "" ? undefined : Number(e.target.value),
                      },
                    })
                  }
                  placeholder="Auto"
                  className="h-8 text-xs"
                />
              </div>

              <div className="space-y-0.5">
                <span className="text-[10px] text-muted-foreground">Title Color</span>
                <input
                  type="color"
                  value={section.titleColor || "#0f172a"}
                  onChange={(e) =>
                    dispatch({
                      type: "UPDATE_SECTION",
                      sectionId: section.id,
                      patch: { titleColor: e.target.value },
                    })
                  }
                  className="h-8 w-full rounded border border-border cursor-pointer"
                />
              </div>

              <div className="space-y-0.5">
                <span className="text-[10px] text-muted-foreground">Section Marks</span>
                <ShadcnSelect
                  value={section.styleOverrides?.marksPosition || "INHERIT"}
                  onValueChange={(val) =>
                    dispatch({
                      type: "UPDATE_SECTION_STYLE_OVERRIDES",
                      sectionId: section.id,
                      patch: {
                        marksPosition:
                          val === "INHERIT" ? undefined : (val as MarksPosition),
                      },
                    })
                  }
                  options={[
                    { value: "INHERIT", label: "Global" },
                    { value: "FLUSH_RIGHT_FIRST_LINE", label: "Top Right" },
                    { value: "FLUSH_RIGHT_LAST_LINE", label: "Bottom Right" },
                    { value: "FIXED_RIGHT_COLUMN", label: "Margin Col" },
                    { value: "INLINE_PARENTHESES", label: "Inline [m]" },
                  ]}
                />
              </div>

              <div className="space-y-0.5">
                <span className="text-[10px] text-muted-foreground">Section MCQ Grid</span>
                <ShadcnSelect
                  value={section.styleOverrides?.mcqLayout || "INHERIT"}
                  onValueChange={(val) =>
                    dispatch({
                      type: "UPDATE_SECTION_STYLE_OVERRIDES",
                      sectionId: section.id,
                      patch: {
                        mcqLayout:
                          val === "INHERIT" ? undefined : (val as McqOptionLayout),
                      },
                    })
                  }
                  options={[
                    { value: "INHERIT", label: "Global" },
                    { value: "1-col", label: "1-col" },
                    { value: "2-col", label: "2-col" },
                    { value: "4-col", label: "4-col" },
                    { value: "auto", label: "Auto" },
                  ]}
                />
              </div>

              <div className="space-y-0.5">
                <span className="text-[10px] text-muted-foreground">Section Direction</span>
                <ShadcnSelect
                  value={section.styleOverrides?.textDirection || "INHERIT"}
                  onValueChange={(val) =>
                    dispatch({
                      type: "UPDATE_SECTION_STYLE_OVERRIDES",
                      sectionId: section.id,
                      patch: {
                        textDirection:
                          val === "INHERIT" ? undefined : (val as TextDirectionMode),
                      },
                    })
                  }
                  options={[
                    { value: "INHERIT", label: "Global" },
                    { value: "rtl", label: "RTL (Arabic)" },
                    { value: "ltr", label: "LTR (EN/BN)" },
                    { value: "auto", label: "Auto Script" },
                  ]}
                />
              </div>

              <div className="space-y-0.5">
                <span className="text-[10px] text-muted-foreground">Col Gap (mm)</span>
                <Input
                  type="number"
                  min={2}
                  max={25}
                  value={section.columnGapMm ?? 7}
                  onChange={(e) =>
                    dispatch({
                      type: "UPDATE_SECTION",
                      sectionId: section.id,
                      patch: { columnGapMm: Number(e.target.value) || 7 },
                    })
                  }
                  className="h-8 text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-12 gap-2 items-center pt-1 border-t border-border/50">
              <div className="col-span-5 flex items-center gap-1.5">
                <Switch
                  checked={section.showSectionMarks !== false}
                  onCheckedChange={(checked) =>
                    dispatch({
                      type: "UPDATE_SECTION",
                      sectionId: section.id,
                      patch: { showSectionMarks: checked },
                    })
                  }
                />
                <span className="text-[10px] text-muted-foreground">
                  Show Section Marks
                </span>
              </div>
              <div className="col-span-7 flex items-center gap-1">
                <Input
                  value={section.sectionMarksLabel || ""}
                  onChange={(e) =>
                    dispatch({
                      type: "UPDATE_SECTION",
                      sectionId: section.id,
                      patch: {
                        sectionMarksLabel: e.target.value,
                        ...(e.target.value.trim() ? { showSectionMarks: true } : {}),
                      },
                    })
                  }
                  placeholder="Custom mark (e.g. [15 MARKS])"
                  className="h-7 text-xs flex-1"
                />
                {(section.sectionMarksLabel || section.showSectionMarks !== false) && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() =>
                      dispatch({
                        type: "UPDATE_SECTION",
                        sectionId: section.id,
                        patch: { showSectionMarks: false, sectionMarksLabel: "" },
                      })
                    }
                    className="h-7 w-7 text-destructive cursor-pointer shrink-0"
                    title="Remove section mark"
                  >
                    <X className="h-3.5 w-3.5" />
                  </Button>
                )}
              </div>
            </div>

            <div className="space-y-1.5 pt-1.5 border-t border-border/50">
              <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                Section Margin &amp; Content Padding (mm)
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                <div className="space-y-0.5">
                  <span className="text-[9px] text-muted-foreground">Sec M.Top</span>
                  <Input
                    type="number"
                    step="0.5"
                    min={0}
                    max={30}
                    value={section.marginTopMm ?? 0}
                    onChange={(e) =>
                      dispatch({
                        type: "UPDATE_SECTION",
                        sectionId: section.id,
                        patch: { marginTopMm: Number(e.target.value) || 0 },
                      })
                    }
                    className="h-7 text-[11px] px-1.5"
                  />
                </div>
                <div className="space-y-0.5">
                  <span className="text-[9px] text-muted-foreground">Sec M.Bot</span>
                  <Input
                    type="number"
                    step="0.5"
                    min={0}
                    max={25}
                    value={section.marginBottomMm ?? 0}
                    onChange={(e) =>
                      dispatch({
                        type: "UPDATE_SECTION",
                        sectionId: section.id,
                        patch: { marginBottomMm: Number(e.target.value) || 0 },
                      })
                    }
                    className="h-7 text-[11px] px-1.5"
                  />
                </div>
                <div className="space-y-0.5">
                  <span className="text-[9px] text-muted-foreground">Body M.Top</span>
                  <Input
                    type="number"
                    step="0.5"
                    min={0}
                    max={25}
                    value={section.contentMarginTopMm ?? 0}
                    onChange={(e) =>
                      dispatch({
                        type: "UPDATE_SECTION",
                        sectionId: section.id,
                        patch: { contentMarginTopMm: Number(e.target.value) || 0 },
                      })
                    }
                    className="h-7 text-[11px] px-1.5"
                  />
                </div>
                <div className="space-y-0.5">
                  <span className="text-[9px] text-muted-foreground">Body M.Bot</span>
                  <Input
                    type="number"
                    step="0.5"
                    min={0}
                    max={25}
                    value={section.contentMarginBottomMm ?? 0}
                    onChange={(e) =>
                      dispatch({
                        type: "UPDATE_SECTION",
                        sectionId: section.id,
                        patch: { contentMarginBottomMm: Number(e.target.value) || 0 },
                      })
                    }
                    className="h-7 text-[11px] px-1.5"
                  />
                </div>
                <div className="space-y-0.5">
                  <span className="text-[9px] text-muted-foreground">Pad Top</span>
                  <Input
                    type="number"
                    step="0.5"
                    min={0}
                    max={20}
                    value={section.contentPaddingTopMm ?? 0}
                    onChange={(e) =>
                      dispatch({
                        type: "UPDATE_SECTION",
                        sectionId: section.id,
                        patch: { contentPaddingTopMm: Number(e.target.value) || 0 },
                      })
                    }
                    className="h-7 text-[11px] px-1.5"
                  />
                </div>
                <div className="space-y-0.5">
                  <span className="text-[9px] text-muted-foreground">Pad Right</span>
                  <Input
                    type="number"
                    step="0.5"
                    min={0}
                    max={20}
                    value={section.contentPaddingRightMm ?? 0}
                    onChange={(e) =>
                      dispatch({
                        type: "UPDATE_SECTION",
                        sectionId: section.id,
                        patch: { contentPaddingRightMm: Number(e.target.value) || 0 },
                      })
                    }
                    className="h-7 text-[11px] px-1.5"
                  />
                </div>
                <div className="space-y-0.5">
                  <span className="text-[9px] text-muted-foreground">Pad Bot</span>
                  <Input
                    type="number"
                    step="0.5"
                    min={0}
                    max={20}
                    value={section.contentPaddingBottomMm ?? 0}
                    onChange={(e) =>
                      dispatch({
                        type: "UPDATE_SECTION",
                        sectionId: section.id,
                        patch: { contentPaddingBottomMm: Number(e.target.value) || 0 },
                      })
                    }
                    className="h-7 text-[11px] px-1.5"
                  />
                </div>
                <div className="space-y-0.5">
                  <span className="text-[9px] text-muted-foreground">Pad Left</span>
                  <Input
                    type="number"
                    step="0.5"
                    min={0}
                    max={20}
                    value={section.contentPaddingLeftMm ?? 0}
                    onChange={(e) =>
                      dispatch({
                        type: "UPDATE_SECTION",
                        sectionId: section.id,
                        patch: { contentPaddingLeftMm: Number(e.target.value) || 0 },
                      })
                    }
                    className="h-7 text-[11px] px-1.5"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-12 gap-2 items-center pt-1 border-t border-border/50">
              <div className="col-span-5 space-y-0.5">
                <span className="text-[10px] text-muted-foreground">Section Subtitle</span>
                <Input
                  value={section.subtitle || ""}
                  onChange={(e) =>
                    dispatch({
                      type: "UPDATE_SECTION",
                      sectionId: section.id,
                      patch: { subtitle: e.target.value },
                    })
                  }
                  placeholder="e.g. Answer any 10 questions"
                  className="h-7 text-xs"
                />
              </div>
              <div className="col-span-4 space-y-0.5">
                <span className="text-[10px] text-muted-foreground">Header Layout</span>
                <ShadcnSelect
                  value={section.headerLayout || "split"}
                  onValueChange={(val) =>
                    dispatch({
                      type: "UPDATE_SECTION",
                      sectionId: section.id,
                      patch: { headerLayout: val as "split" | "centered-stacked" },
                    })
                  }
                  options={[
                    { value: "split", label: "Left + Right Marks" },
                    { value: "centered-stacked", label: "Centered Stacked" },
                  ]}
                />
              </div>
              <div className="col-span-3 flex items-center gap-1.5 pt-3">
                <Switch
                  checked={section.showQuestionMarks !== false}
                  onCheckedChange={(checked) =>
                    dispatch({
                      type: "UPDATE_SECTION",
                      sectionId: section.id,
                      patch: { showQuestionMarks: checked },
                    })
                  }
                />
                <span className="text-[10px] text-muted-foreground leading-tight">
                  Item Marks
                </span>
              </div>
            </div>

            <div className="grid grid-cols-12 gap-2 items-center pt-1.5 border-t border-border/50">
              <div className="col-span-4 space-y-0.5">
                <span className="text-[10px] text-muted-foreground">Section Target Page</span>
                <ShadcnSelect
                  value={section.pageNumber ? String(section.pageNumber) : "AUTO"}
                  onValueChange={(val) =>
                    dispatch({
                      type: "UPDATE_SECTION",
                      sectionId: section.id,
                      patch: {
                        pageNumber: val === "AUTO" ? undefined : Number(val),
                      },
                    })
                  }
                  options={[
                    { value: "AUTO", label: "Auto Flow" },
                    ...Array.from(
                      { length: Math.max(totalPages, section.pageNumber || 1, 2) },
                      (_, i) => ({
                        value: String(i + 1),
                        label: `Page ${i + 1}`,
                      })
                    ),
                  ]}
                />
              </div>
              <div className="col-span-4 flex items-center gap-1.5 pt-3">
                <Switch
                  checked={Boolean(section.startOnNewPage)}
                  onCheckedChange={(checked) =>
                    dispatch({
                      type: "UPDATE_SECTION",
                      sectionId: section.id,
                      patch: { startOnNewPage: checked },
                    })
                  }
                />
                <span className="text-[10px] text-muted-foreground leading-tight">
                  New Page
                </span>
              </div>
              <div className="col-span-4 flex items-center gap-1.5 pt-3">
                <Switch
                  checked={section.showHeader !== false}
                  onCheckedChange={(checked) =>
                    dispatch({
                      type: "UPDATE_SECTION",
                      sectionId: section.id,
                      patch: { showHeader: checked },
                    })
                  }
                />
                <span className="text-[10px] text-muted-foreground leading-tight">
                  Show Banner
                </span>
              </div>
            </div>
          </div>
        )}
      </CardHeader>

      <CardContent className="p-3 space-y-2.5">
        <DndContext
          sensors={qSensors}
          collisionDetection={closestCenter}
          onDragEnd={handleQuestionDragEnd}
        >
          <SortableContext
            items={section.items.map((item) => item.id)}
            strategy={verticalListSortingStrategy}
          >
            <div className="space-y-2">
              {section.items.map((item) => {
                const eff = resolveEffectiveStyle(
                  globalDefaults,
                  section.styleOverrides,
                  item.styleOverrides
                );
                const pos = questionIndexMap[item.id] ?? {
                  indexInSection: 0,
                  indexInPaper: 0,
                };
                const displayNumber =
                  item.type === "CONTENT_BLOCK"
                    ? ""
                    : formatQuestionNumber(
                        pos.indexInPaper,
                        pos.indexInSection,
                        section,
                        eff.numberPrefix,
                        eff.numberSuffix,
                        language
                      );

                return (
                  <QuestionItemEditor
                    key={item.id}
                    sectionId={section.id}
                    item={item}
                    displayNumber={displayNumber}
                    language={language}
                    totalPages={totalPages}
                    allSections={allSections}
                    isSelected={selectedQuestionId === item.id}
                    onSelect={() =>
                      onSelectQuestion?.(
                        selectedQuestionId === item.id ? null : item.id
                      )
                    }
                    dispatch={dispatch}
                  />
                );
              })}
            </div>
          </SortableContext>
        </DndContext>

        {section.items.length === 0 && (
          <div className="rounded-lg border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
            No questions in this section yet. Add a question below.
          </div>
        )}

        <div className="flex flex-wrap gap-1.5 pt-1">
          {QUESTION_TYPE_BUTTONS.map((btn) => (
            <Button
              key={btn.type}
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                dispatch({
                  type: "ADD_QUESTION",
                  sectionId: section.id,
                  questionType: btn.type,
                })
              }
              className="h-7 px-2.5 text-[11px] font-medium cursor-pointer"
            >
              {btn.label}
            </Button>
          ))}

          <Popover open={presetMenuOpen} onOpenChange={setPresetMenuOpen}>
            <PopoverTrigger className="inline-flex items-center gap-1 h-7 px-2.5 rounded-md border border-primary/40 bg-primary/10 hover:bg-primary/20 text-primary text-[11px] font-semibold cursor-pointer">
              <Sparkles className="h-3 w-3" />
              + Class 9–12 Math/Sci Use Cases
            </PopoverTrigger>
            <PopoverContent align="end" className="w-64 p-1.5 rounded-xl space-y-1">
              {(
                [
                  {
                    key: "bahupadi-mcq",
                    title: "বহুপদী MCQ (i, ii, iii + Circle Badges)",
                    sub: "NCTB style statements + নিচের কোনটি সঠিক? + 4-col ⓚ",
                  },
                  {
                    key: "math-roots-mcq",
                    title: "Algebra / Roots MCQ",
                    sub: "Includes √, fractions & powers (√3)",
                  },
                  {
                    key: "math-trig-cq",
                    title: "Geometry & Trig CQ (π, θ, ∠, △)",
                    sub: "Right triangle + proof + circle area",
                  },
                  {
                    key: "stats-table-cq",
                    title: "Statistics Table CQ (Class 9–10)",
                    sub: "Frequency table + ∑ mean formula",
                  },
                  {
                    key: "calculus-integral",
                    title: "Calculus Integral / Limit (11–12)",
                    sub: "Includes ∫₀^(π/2), dy/dx & lim",
                  },
                  {
                    key: "science-rxn-cq",
                    title: "Physics / Chemistry Equation CQ",
                    sub: "Reaction arrow ⟶, ΔH & formulas",
                  },
                ] as const
              ).map((preset) => (
                <button
                  key={preset.key}
                  type="button"
                  onClick={() => {
                    dispatch({
                      type: "INSERT_EXISTING_QUESTION",
                      sectionId: section.id,
                      item: buildUseCasePresetItem(
                        preset.key,
                        section.items.length,
                        language
                      ),
                    });
                    setPresetMenuOpen(false);
                  }}
                  className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-muted transition-colors cursor-pointer"
                >
                  <div className="text-xs font-semibold text-foreground">
                    {preset.title}
                  </div>
                  <div className="text-[10px] text-muted-foreground">
                    {preset.sub}
                  </div>
                </button>
              ))}
            </PopoverContent>
          </Popover>
        </div>
      </CardContent>
    </Card>
  );
}

export function SectionEditor({
  sections,
  globalDefaults,
  language,
  totalPages = 1,
  selectedQuestionId,
  onSelectQuestion,
  dispatch,
}: SectionEditorProps) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } })
  );

  const handleSectionDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      dispatch({
        type: "REORDER_SECTIONS",
        activeId: String(active.id),
        overId: String(over.id),
      });
    }
  };

  const questionIndexMap = computeQuestionIndexMap(sections);
  const allSectionsSummary = sections.map((s) => ({ id: s.id, title: s.title }));

  return (
    <div className="space-y-3">
      {sections.length === 0 && (
        <div className="rounded-xl border border-dashed border-border bg-muted/20 p-4 space-y-3 text-center">
          <div className="space-y-1">
            <p className="text-xs font-bold text-foreground">
              Paper Body Is Empty
            </p>
            <p className="text-[11px] text-muted-foreground">
              Only the header is shown on the paper. Start by adding a section or insert any question type below.
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-1.5">
            {QUESTION_TYPE_BUTTONS.map((btn) => (
              <Button
                key={`empty-add-${btn.type}`}
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  dispatch({
                    type: "ADD_SECTION",
                    initialType: btn.type,
                  })
                }
                className="h-7 px-2.5 text-[11px] font-medium cursor-pointer bg-card"
              >
                {btn.label}
              </Button>
            ))}
          </div>
        </div>
      )}

      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={handleSectionDragEnd}
      >
        <SortableContext
          items={sections.map((s) => s.id)}
          strategy={verticalListSortingStrategy}
        >
          <div className="space-y-3">
            {sections.map((section) => (
              <SortableSectionCard
                key={section.id}
                section={section}
                questionIndexMap={questionIndexMap}
                allSections={allSectionsSummary}
                canDeleteSection={sections.length > 0}
                globalDefaults={globalDefaults}
                language={language}
                totalPages={totalPages}
                selectedQuestionId={selectedQuestionId}
                onSelectQuestion={onSelectQuestion}
                dispatch={dispatch}
              />
            ))}
          </div>
        </SortableContext>
      </DndContext>

      <div className="grid grid-cols-2 gap-2">
        <Button
          type="button"
          variant="outline"
          onClick={() => dispatch({ type: "ADD_SECTION" })}
          className="w-full h-9 rounded-xl border-dashed text-xs font-semibold gap-1.5 cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" />
          Add Section + Question
        </Button>
        <Button
          type="button"
          variant="ghost"
          onClick={() => dispatch({ type: "ADD_SECTION", empty: true })}
          className="w-full h-9 rounded-xl border border-dashed border-border text-xs font-semibold gap-1.5 cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" />
          Add Empty Section
        </Button>
      </div>
    </div>
  );
}
