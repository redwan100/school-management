"use client";

import { useDraggable } from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";
import {
  AlignJustify,
  ArrowUpDown,
  CheckSquare,
  Columns2,
  Columns3,
  FilePlus2,
  GripVertical,
  Heading,
  HelpCircle,
  Image as ImageIcon,
  ListChecks,
  Megaphone,
  Minus,
  PenLine,
  Pilcrow,
  Plus,
  ScissorsLineDashed,
  Sparkles,
  Stamp,
  Table2,
  TextCursorInput,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type {
  ContentBlockKind,
  HeaderBlockType,
  PaperLanguage,
  PaperSection,
  QuestionItemType,
} from "../../types/paper.types";
import type { PaperBuilderAction } from "../../state/paperReducer";
import { cn } from "@/lib/utils";

export interface PaletteDragPayload {
  source: "palette";
  questionType: QuestionItemType;
  contentBlockKind?: ContentBlockKind;
  label: string;
}

interface PaletteTileSpec {
  id: string;
  label: string;
  hint: string;
  questionType: QuestionItemType;
  contentBlockKind?: ContentBlockKind;
  Icon: React.ComponentType<{ className?: string }>;
  accentClass: string;
}

const CONTENT_BLOCK_TILES: PaletteTileSpec[] = [
  {
    id: "palette-blk-TEXT",
    label: "Rich Text / Passage",
    hint: "Free paragraph anywhere",
    questionType: "CONTENT_BLOCK",
    contentBlockKind: "TEXT",
    Icon: Pilcrow,
    accentClass: "text-sky-600 dark:text-sky-400 bg-sky-500/10 border-sky-500/25",
  },
  {
    id: "palette-blk-HEADING",
    label: "Heading Banner",
    hint: "Sub-title or part divider",
    questionType: "CONTENT_BLOCK",
    contentBlockKind: "HEADING",
    Icon: Heading,
    accentClass: "text-indigo-600 dark:text-indigo-400 bg-indigo-500/10 border-indigo-500/25",
  },
  {
    id: "palette-blk-TWO_COLUMN",
    label: "2-Column Split",
    hint: "Side-by-side text / notes",
    questionType: "CONTENT_BLOCK",
    contentBlockKind: "TWO_COLUMN",
    Icon: Columns2,
    accentClass: "text-violet-600 dark:text-violet-400 bg-violet-500/10 border-violet-500/25",
  },
  {
    id: "palette-blk-CALLOUT",
    label: "Instruction / Callout",
    hint: "Highlighted note box",
    questionType: "CONTENT_BLOCK",
    contentBlockKind: "CALLOUT",
    Icon: Megaphone,
    accentClass: "text-amber-600 dark:text-amber-400 bg-amber-500/10 border-amber-500/25",
  },
  {
    id: "palette-blk-DIVIDER",
    label: "Horizontal Line",
    hint: "Solid, dashed, or double",
    questionType: "CONTENT_BLOCK",
    contentBlockKind: "DIVIDER",
    Icon: Minus,
    accentClass: "text-slate-600 dark:text-slate-300 bg-slate-500/10 border-slate-500/25",
  },
  {
    id: "palette-blk-SPACER",
    label: "Vertical Spacer",
    hint: "Adjustable blank gap",
    questionType: "CONTENT_BLOCK",
    contentBlockKind: "SPACER",
    Icon: ArrowUpDown,
    accentClass: "text-teal-600 dark:text-teal-400 bg-teal-500/10 border-teal-500/25",
  },
  {
    id: "palette-blk-IMAGE",
    label: "Image / Diagram",
    hint: "Figure with resize & float",
    questionType: "CONTENT_BLOCK",
    contentBlockKind: "IMAGE",
    Icon: ImageIcon,
    accentClass: "text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border-emerald-500/25",
  },
  {
    id: "palette-blk-SIGNATURE_STRIP",
    label: "Signature Strip",
    hint: "Examiner & head sign boxes",
    questionType: "CONTENT_BLOCK",
    contentBlockKind: "SIGNATURE_STRIP",
    Icon: Stamp,
    accentClass: "text-rose-600 dark:text-rose-400 bg-rose-500/10 border-rose-500/25",
  },
  {
    id: "palette-blk-PAGE_BREAK",
    label: "Page Break",
    hint: "Push next content to new page",
    questionType: "CONTENT_BLOCK",
    contentBlockKind: "PAGE_BREAK",
    Icon: ScissorsLineDashed,
    accentClass: "text-orange-600 dark:text-orange-400 bg-orange-500/10 border-orange-500/25",
  },
];

const QUESTION_BLOCK_TILES: PaletteTileSpec[] = [
  {
    id: "palette-q-MCQ",
    label: "MCQ Question",
    hint: "Options A/B/C/D or ক/খ/গ/ঘ",
    questionType: "MCQ",
    Icon: ListChecks,
    accentClass: "text-primary bg-primary/10 border-primary/25",
  },
  {
    id: "palette-q-CREATIVE",
    label: "Creative / CQ",
    hint: "Stem + a, b, c, d sub-parts",
    questionType: "CREATIVE",
    Icon: Sparkles,
    accentClass: "text-sky-600 dark:text-sky-400 bg-sky-500/10 border-sky-500/25",
  },
  {
    id: "palette-q-SHORT_WRITTEN",
    label: "Short Written",
    hint: "Concise answer + lines",
    questionType: "SHORT_WRITTEN",
    Icon: PenLine,
    accentClass: "text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border-emerald-500/25",
  },
  {
    id: "palette-q-LONG_WRITTEN",
    label: "Long / Essay",
    hint: "Descriptive + space box",
    questionType: "LONG_WRITTEN",
    Icon: AlignJustify,
    accentClass: "text-indigo-600 dark:text-indigo-400 bg-indigo-500/10 border-indigo-500/25",
  },
  {
    id: "palette-q-FILL_IN_BLANKS",
    label: "Fill in Blanks",
    hint: "Sentence + optional word bank",
    questionType: "FILL_IN_BLANKS",
    Icon: TextCursorInput,
    accentClass: "text-amber-600 dark:text-amber-400 bg-amber-500/10 border-amber-500/25",
  },
  {
    id: "palette-q-TRUE_FALSE",
    label: "True / False",
    hint: "Statement check + key",
    questionType: "TRUE_FALSE",
    Icon: CheckSquare,
    accentClass: "text-teal-600 dark:text-teal-400 bg-teal-500/10 border-teal-500/25",
  },
  {
    id: "palette-q-MATCHING",
    label: "Matching Table",
    hint: "Column A ↔ Column B pairs",
    questionType: "MATCHING",
    Icon: Table2,
    accentClass: "text-purple-600 dark:text-purple-400 bg-purple-500/10 border-purple-500/25",
  },
];

function DraggablePaletteTile({
  tile,
  onQuickInsert,
}: {
  tile: PaletteTileSpec;
  onQuickInsert: (tile: PaletteTileSpec) => void;
}) {
  const payload: PaletteDragPayload = {
    source: "palette",
    questionType: tile.questionType,
    contentBlockKind: tile.contentBlockKind,
    label: tile.label,
  };

  const { attributes, listeners, setNodeRef, transform, isDragging } =
    useDraggable({
      id: tile.id,
      data: payload,
    });

  const style = transform
    ? { transform: CSS.Translate.toString(transform) }
    : undefined;

  const Icon = tile.Icon;

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        "group relative flex items-center gap-2 rounded-xl border border-border/80 bg-card p-2 transition-all hover:border-primary/50 hover:shadow-xs",
        isDragging && "opacity-45 ring-2 ring-primary/50 shadow-md"
      )}
    >
      <button
        type="button"
        {...attributes}
        {...listeners}
        className="flex items-center justify-center h-7 w-5 text-muted-foreground hover:text-foreground cursor-grab active:cursor-grabbing shrink-0"
        title="Drag onto paper canvas"
      >
        <GripVertical className="h-3.5 w-3.5" />
      </button>

      <button
        type="button"
        onClick={() => onQuickInsert(tile)}
        className="flex-1 min-w-0 flex items-center gap-2 text-left cursor-pointer"
        title={`Click to insert ${tile.label} or drag onto paper`}
      >
        <span
          className={cn(
            "h-7 w-7 rounded-lg border flex items-center justify-center shrink-0",
            tile.accentClass
          )}
        >
          <Icon className="h-3.5 w-3.5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[11px] font-semibold text-foreground truncate">
            {tile.label}
          </span>
          <span className="block text-[10px] text-muted-foreground truncate">
            {tile.hint}
          </span>
        </span>
        <Plus className="h-3.5 w-3.5 text-muted-foreground group-hover:text-primary shrink-0" />
      </button>
    </div>
  );
}

interface BlocksPalettePanelProps {
  sections: PaperSection[];
  language: PaperLanguage;
  selectedQuestionId?: string | null;
  onInserted?: () => void;
  dispatch: React.Dispatch<PaperBuilderAction>;
}

export function BlocksPalettePanel({
  sections,
  selectedQuestionId,
  onInserted,
  dispatch,
}: BlocksPalettePanelProps) {
  const handleQuickInsert = (tile: PaletteTileSpec) => {
    let targetSectionId: string | undefined;
    let targetIndex: number | undefined;

    if (selectedQuestionId) {
      for (const sec of sections) {
        const idx = sec.items.findIndex((item) => item.id === selectedQuestionId);
        if (idx >= 0) {
          targetSectionId = sec.id;
          targetIndex = idx + 1;
          break;
        }
      }
    }

    dispatch({
      type: "INSERT_ITEM_ANYWHERE",
      questionType: tile.questionType,
      contentBlockKind: tile.contentBlockKind,
      targetSectionId,
      targetIndex,
    });
    onInserted?.();
  };

  const addSectionWithLayout = (cols: 1 | 2 | 3) => {
    dispatch({
      type: "ADD_SECTION",
      empty: false,
      initialType: cols > 1 ? "MCQ" : "SHORT_WRITTEN",
    });
    onInserted?.();
  };

  const addHeaderWidget = (blockType: HeaderBlockType) => {
    dispatch({
      type: "ADD_HEADER_BLOCK",
      blockType,
    });
  };

  return (
    <div className="space-y-3">
      <div className="rounded-xl border border-primary/25 bg-primary/5 p-2.5 flex items-start gap-2">
        <HelpCircle className="h-4 w-4 text-primary shrink-0 mt-0.5" />
        <div className="text-[11px] leading-snug text-muted-foreground">
          <span className="font-semibold text-foreground">
            Visual Email-Style Builder:
          </span>{" "}
          <strong>Drag</strong> any block below onto any section, gap, or page on
          the live paper — or <strong>click</strong> a tile to insert right away.
          You can also grab any item directly on the paper to move it anywhere.
        </div>
      </div>

      {/* Layout & Content Blocks */}
      <Card className="rounded-xl border border-border/80 bg-card shadow-none">
        <CardHeader className="p-3 pb-2 flex flex-row items-center justify-between gap-2">
          <CardTitle className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
            Layout &amp; Freeform Blocks
          </CardTitle>
          <Badge variant="outline" className="text-[9px] px-1.5 py-0 h-4">
            Drag or Click
          </Badge>
        </CardHeader>
        <CardContent className="p-3 pt-1 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
          {CONTENT_BLOCK_TILES.map((tile) => (
            <DraggablePaletteTile
              key={tile.id}
              tile={tile}
              onQuickInsert={handleQuickInsert}
            />
          ))}
        </CardContent>
      </Card>

      {/* Exam Question Blocks */}
      <Card className="rounded-xl border border-border/80 bg-card shadow-none">
        <CardHeader className="p-3 pb-2 flex flex-row items-center justify-between gap-2">
          <CardTitle className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
            Question Blocks
          </CardTitle>
          <Badge variant="outline" className="text-[9px] px-1.5 py-0 h-4">
            Auto-Numbered
          </Badge>
        </CardHeader>
        <CardContent className="p-3 pt-1 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
          {QUESTION_BLOCK_TILES.map((tile) => (
            <DraggablePaletteTile
              key={tile.id}
              tile={tile}
              onQuickInsert={handleQuickInsert}
            />
          ))}
        </CardContent>
      </Card>

      {/* Container Sections & Header Widgets */}
      <Card className="rounded-xl border border-border/80 bg-card shadow-none">
        <CardHeader className="p-3 pb-2">
          <CardTitle className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
            Section Containers &amp; Header Widgets
          </CardTitle>
        </CardHeader>
        <CardContent className="p-3 pt-1 space-y-2">
          <div className="grid grid-cols-3 gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => addSectionWithLayout(1)}
              className="h-8 text-[10px] font-semibold gap-1 cursor-pointer"
            >
              <FilePlus2 className="h-3 w-3 text-primary" />
              1-Col Section
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => addSectionWithLayout(2)}
              className="h-8 text-[10px] font-semibold gap-1 cursor-pointer"
            >
              <Columns2 className="h-3 w-3 text-sky-600" />
              2-Col Section
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                dispatch({
                  type: "ADD_SECTION",
                  empty: true,
                  showHeader: false,
                  title: "Freeform Block Area",
                })
              }
              className="h-8 text-[10px] font-semibold gap-1 cursor-pointer"
            >
              <Columns3 className="h-3 w-3 text-emerald-600" />
              Freeform Area
            </Button>
          </div>

          <div className="grid grid-cols-2 gap-1.5 pt-1 border-t border-border/50">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => addHeaderWidget("CUSTOM_NOTE")}
              className="h-7 justify-start text-[10px] font-semibold border border-dashed border-border gap-1.5 cursor-pointer"
            >
              <Plus className="h-3 w-3 text-primary" />
              Header Custom Note
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => addHeaderWidget("HEADER_DIVIDER")}
              className="h-7 justify-start text-[10px] font-semibold border border-dashed border-border gap-1.5 cursor-pointer"
            >
              <Minus className="h-3 w-3 text-muted-foreground" />
              Header Divider Line
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
