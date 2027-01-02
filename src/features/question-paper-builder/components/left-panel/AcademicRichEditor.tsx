"use client";

import { useEffect, useMemo, useState } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import TextAlign from "@tiptap/extension-text-align";
import Highlight from "@tiptap/extension-highlight";
import Placeholder from "@tiptap/extension-placeholder";
import { Color, FontSize, TextStyle } from "@tiptap/extension-text-style";
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  Highlighter,
  Italic,
  List,
  ListOrdered,
  Palette,
  Redo2,
  RemoveFormatting,
  Search,
  Sigma,
  Sparkles,
  Strikethrough,
  Underline as UnderlineIcon,
  Undo2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";
import { isRichEditorHtml, renderAcademicRichText } from "../../utils/math-renderer";
import {
  ACADEMIC_SYMBOLS_BY_CATEGORY,
  SYMBOL_CATEGORY_TABS,
  type SymbolCategoryKey,
} from "../../utils/math-symbols";
import { ArabicKeyboardPopover } from "./ArabicKeyboardPopover";
import { cn } from "@/lib/utils";

interface AcademicRichEditorProps {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  minHeight?: string;
}

const COLOR_SWATCHES = [
  "#0f172a",
  "#1d4ed8",
  "#047857",
  "#b45309",
  "#b91c1c",
  "#6d28d9",
];

const HIGHLIGHT_SWATCHES = [
  "#fef08a",
  "#bbf7d0",
  "#bae6fd",
  "#fecdd3",
  "#e9d5ff",
];

function toEditorContent(raw: string): string {
  const source = raw || "";
  if (!source) return "";
  if (isRichEditorHtml(source)) return source;
  const escaped = source
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\n/g, "<br />");
  return `<p>${escaped}</p>`;
}

export function AcademicRichEditor({
  value,
  onChange,
  placeholder = "Type question text, equations (-18/30, √(x+1)), or formatted content...",
  minHeight = "96px",
}: AcademicRichEditorProps) {
  const [, setSelectionTick] = useState(0);
  const [fractionOpen, setFractionOpen] = useState(false);
  const [fracTop, setFracTop] = useState("3");
  const [fracBottom, setFracBottom] = useState("7");
  const [rootOpen, setRootOpen] = useState(false);
  const [rootVal, setRootVal] = useState("x + 1");
  const [isCubeRoot, setIsCubeRoot] = useState(false);
  const [symbolsOpen, setSymbolsOpen] = useState(false);
  const [symbolTab, setSymbolTab] = useState<SymbolCategoryKey>("ALGEBRA");
  const [symbolQuery, setSymbolQuery] = useState("");

  const visibleSymbols = useMemo(() => {
    const q = symbolQuery.trim().toLowerCase();
    if (!q) return ACADEMIC_SYMBOLS_BY_CATEGORY[symbolTab];
    return Object.values(ACADEMIC_SYMBOLS_BY_CATEGORY)
      .flat()
      .filter(
        (sym) =>
          sym.label.toLowerCase().includes(q) ||
          sym.title.toLowerCase().includes(q) ||
          sym.keywords.toLowerCase().includes(q)
      );
  }, [symbolQuery, symbolTab]);

  const initialHtml = useMemo(() => toEditorContent(value), [value]);

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3, 4] },
      }),
      Underline,
      TextStyle,
      Color,
      FontSize,
      Highlight.configure({ multicolor: true }),
      TextAlign.configure({
        types: ["heading", "paragraph"],
      }),
      Placeholder.configure({
        placeholder,
      }),
    ],
    content: initialHtml,
    editorProps: {
      attributes: {
        dir: "auto",
        class:
          "qpb-rich-editor-prose outline-none px-3 py-2 text-xs leading-relaxed text-foreground focus:outline-none",
        style: `min-height: ${minHeight};`,
      },
    },
    onUpdate: ({ editor: ed }) => {
      onChange(ed.getHTML());
      setSelectionTick((t) => t + 1);
    },
    onSelectionUpdate: () => {
      setSelectionTick((t) => t + 1);
    },
  });

  useEffect(() => {
    if (!editor) return;
    const normalizedIncoming = toEditorContent(value);
    const current = editor.getHTML();
    if (normalizedIncoming !== current && value !== current) {
      editor.commands.setContent(normalizedIncoming, { emitUpdate: false });
    }
  }, [editor, value]);

  const insertToken = (snippet: string) => {
    if (!editor) return;
    if (snippet.includes("<")) {
      editor.chain().focus().insertContent(snippet).run();
    } else {
      editor.chain().focus().insertContent({ type: "text", text: snippet }).run();
    }
  };

  if (!editor) {
    return (
      <div className="rounded-xl border border-border bg-background p-3 text-xs text-muted-foreground">
        Loading visual editor...
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-border bg-background overflow-hidden focus-within:ring-1 focus-within:ring-primary/50">
      {/* Row 1: Word-Style Rich Formatting */}
      <div className="flex flex-wrap items-center gap-0.5 px-2 py-1.5 border-b border-border/70 bg-muted/35">
        <button
          type="button"
          onClick={() => editor.chain().focus().undo().run()}
          disabled={!editor.can().undo()}
          title="Undo"
          className="h-7 w-7 inline-flex items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-35 cursor-pointer"
        >
          <Undo2 className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().redo().run()}
          disabled={!editor.can().redo()}
          title="Redo"
          className="h-7 w-7 inline-flex items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-35 cursor-pointer"
        >
          <Redo2 className="h-3.5 w-3.5" />
        </button>

        <span className="h-4 w-px bg-border mx-1" />

        <button
          type="button"
          onClick={() => editor.chain().focus().toggleBold().run()}
          title="Bold"
          className={cn(
            "h-7 w-7 inline-flex items-center justify-center rounded-md cursor-pointer",
            editor.isActive("bold")
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground hover:bg-muted hover:text-foreground"
          )}
        >
          <Bold className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleItalic().run()}
          title="Italic"
          className={cn(
            "h-7 w-7 inline-flex items-center justify-center rounded-md cursor-pointer",
            editor.isActive("italic")
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground hover:bg-muted hover:text-foreground"
          )}
        >
          <Italic className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleUnderline().run()}
          title="Underline"
          className={cn(
            "h-7 w-7 inline-flex items-center justify-center rounded-md cursor-pointer",
            editor.isActive("underline")
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground hover:bg-muted hover:text-foreground"
          )}
        >
          <UnderlineIcon className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleStrike().run()}
          title="Strikethrough"
          className={cn(
            "h-7 w-7 inline-flex items-center justify-center rounded-md cursor-pointer",
            editor.isActive("strike")
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground hover:bg-muted hover:text-foreground"
          )}
        >
          <Strikethrough className="h-3.5 w-3.5" />
        </button>

        <span className="h-4 w-px bg-border mx-1" />

        {/* Text Color */}
        <Popover>
          <PopoverTrigger
            className="h-7 w-7 inline-flex items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
            title="Text Color"
          >
            <Palette className="h-3.5 w-3.5" />
          </PopoverTrigger>
          <PopoverContent align="start" className="w-40 p-2 rounded-xl space-y-1.5">
            <div className="text-[10px] font-bold text-muted-foreground">Text Color</div>
            <div className="flex flex-wrap gap-1.5">
              {COLOR_SWATCHES.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => editor.chain().focus().setColor(hex).run()}
                  style={{ backgroundColor: hex }}
                  className="h-5 w-5 rounded-full border border-border cursor-pointer"
                />
              ))}
              <button
                type="button"
                onClick={() => editor.chain().focus().unsetColor().run()}
                className="text-[10px] font-semibold px-1.5 py-0.5 rounded border border-border hover:bg-muted cursor-pointer"
              >
                Reset
              </button>
            </div>
          </PopoverContent>
        </Popover>

        {/* Highlight */}
        <Popover>
          <PopoverTrigger
            className="h-7 w-7 inline-flex items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
            title="Highlight"
          >
            <Highlighter className="h-3.5 w-3.5" />
          </PopoverTrigger>
          <PopoverContent align="start" className="w-40 p-2 rounded-xl space-y-1.5">
            <div className="text-[10px] font-bold text-muted-foreground">Highlight</div>
            <div className="flex flex-wrap gap-1.5">
              {HIGHLIGHT_SWATCHES.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() =>
                    editor.chain().focus().toggleHighlight({ color: hex }).run()
                  }
                  style={{ backgroundColor: hex }}
                  className="h-5 w-5 rounded-full border border-border cursor-pointer"
                />
              ))}
              <button
                type="button"
                onClick={() => editor.chain().focus().unsetHighlight().run()}
                className="text-[10px] font-semibold px-1.5 py-0.5 rounded border border-border hover:bg-muted cursor-pointer"
              >
                Clear
              </button>
            </div>
          </PopoverContent>
        </Popover>

        <span className="h-4 w-px bg-border mx-1" />

        <button
          type="button"
          onClick={() => editor.chain().focus().toggleBulletList().run()}
          title="Bullet List"
          className={cn(
            "h-7 w-7 inline-flex items-center justify-center rounded-md cursor-pointer",
            editor.isActive("bulletList")
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground hover:bg-muted hover:text-foreground"
          )}
        >
          <List className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
          title="Numbered List"
          className={cn(
            "h-7 w-7 inline-flex items-center justify-center rounded-md cursor-pointer",
            editor.isActive("orderedList")
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground hover:bg-muted hover:text-foreground"
          )}
        >
          <ListOrdered className="h-3.5 w-3.5" />
        </button>

        <span className="h-4 w-px bg-border mx-1" />

        {(
          [
            { align: "left", Icon: AlignLeft },
            { align: "center", Icon: AlignCenter },
            { align: "right", Icon: AlignRight },
            { align: "justify", Icon: AlignJustify },
          ] as const
        ).map(({ align, Icon }) => (
          <button
            key={align}
            type="button"
            onClick={() => editor.chain().focus().setTextAlign(align).run()}
            title={`Align ${align}`}
            className={cn(
              "h-7 w-7 inline-flex items-center justify-center rounded-md cursor-pointer",
              editor.isActive({ textAlign: align })
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:bg-muted hover:text-foreground"
            )}
          >
            <Icon className="h-3.5 w-3.5" />
          </button>
        ))}

        <button
          type="button"
          onClick={() => editor.chain().focus().unsetAllMarks().run()}
          title="Clear Formatting"
          className="h-7 w-7 inline-flex items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer ml-auto"
        >
          <RemoveFormatting className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Row 2: Instant Exam Math & Bangla Typography Bar */}
      <div className="flex flex-wrap items-center gap-1 px-2 py-1 border-b border-border/60 bg-muted/20">
        <span className="text-[10px] font-semibold text-muted-foreground inline-flex items-center gap-0.5 mr-0.5">
          <Sigma className="h-3 w-3" />
          Insert:
        </span>

        <Popover open={fractionOpen} onOpenChange={setFractionOpen}>
          <PopoverTrigger className="inline-flex items-center h-6 px-2 rounded border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold cursor-pointer">
            a/b Fraction
          </PopoverTrigger>
          <PopoverContent align="start" className="w-56 p-2.5 rounded-xl space-y-2">
            <div className="text-xs font-bold">Visual Fraction</div>
            <Input
              value={fracTop}
              onChange={(e) => setFracTop(e.target.value)}
              placeholder="Top (e.g. 3)"
              className="h-7 text-xs text-center"
            />
            <div className="border-t-2 border-foreground/60 mx-4" />
            <Input
              value={fracBottom}
              onChange={(e) => setFracBottom(e.target.value)}
              placeholder="Bottom (e.g. 7)"
              className="h-7 text-xs text-center"
            />
            <Button
              type="button"
              size="sm"
              disabled={!fracTop.trim() || !fracBottom.trim()}
              onClick={() => {
                const t = fracTop.trim();
                const b = fracBottom.trim();
                const needsParen = t.includes(" ") || b.includes(" ");
                insertToken(needsParen ? `(${t})/(${b}) ` : `${t}/${b} `);
                setFractionOpen(false);
              }}
              className="w-full h-7 text-xs font-semibold cursor-pointer"
            >
              Insert Fraction
            </Button>
          </PopoverContent>
        </Popover>

        <Popover open={rootOpen} onOpenChange={setRootOpen}>
          <PopoverTrigger className="inline-flex items-center h-6 px-2 rounded border border-sky-500/40 bg-sky-500/10 hover:bg-sky-500/20 text-sky-700 dark:text-sky-300 text-[10px] font-bold cursor-pointer">
            √ Root
          </PopoverTrigger>
          <PopoverContent align="start" className="w-56 p-2.5 rounded-xl space-y-2">
            <div className="text-xs font-bold">Visual Root</div>
            <Input
              value={rootVal}
              onChange={(e) => setRootVal(e.target.value)}
              placeholder="Inside root..."
              className="h-7 text-xs"
            />
            <label className="flex items-center gap-1.5 text-[11px] cursor-pointer">
              <Switch checked={isCubeRoot} onCheckedChange={setIsCubeRoot} />
              Cube Root (∛)
            </label>
            <Button
              type="button"
              size="sm"
              disabled={!rootVal.trim()}
              onClick={() => {
                const v = rootVal.trim();
                const p = isCubeRoot ? "∛" : "√";
                insertToken(/^[A-Za-z0-9π]+$/.test(v) ? `${p}${v} ` : `${p}(${v}) `);
                setRootOpen(false);
              }}
              className="w-full h-7 text-xs font-semibold cursor-pointer"
            >
              Insert Root
            </Button>
          </PopoverContent>
        </Popover>

        {["π", "θ", "±", "°", "—", "x^2", "≤", "≥"].map((sym) => (
          <button
            key={sym}
            type="button"
            onClick={() => insertToken(sym)}
            className="h-6 px-1.5 rounded border border-border bg-card hover:bg-muted text-[10px] font-semibold cursor-pointer"
          >
            {sym}
          </button>
        ))}

        <ArabicKeyboardPopover
          onInsert={(txt) => insertToken(txt)}
          triggerLabel="عربي"
          align="end"
        />

        <Popover open={symbolsOpen} onOpenChange={setSymbolsOpen}>
          <PopoverTrigger className="inline-flex items-center gap-1 h-6 px-2 rounded border border-primary/40 bg-primary/10 hover:bg-primary/20 text-primary text-[10px] font-bold cursor-pointer ml-auto">
            <Sparkles className="h-2.5 w-2.5" />
            Symbols
          </PopoverTrigger>
          <PopoverContent align="end" className="w-[340px] p-2.5 rounded-xl space-y-2">
            <div className="relative">
              <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <Input
                value={symbolQuery}
                onChange={(e) => setSymbolQuery(e.target.value)}
                placeholder="Search root, pi, matrix, integral..."
                className="h-7 pl-8 text-xs"
              />
            </div>
            {!symbolQuery.trim() && (
              <div className="flex flex-wrap gap-1">
                {SYMBOL_CATEGORY_TABS.map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => setSymbolTab(t.key)}
                    className={cn(
                      "px-1.5 py-0.5 rounded text-[10px] font-semibold cursor-pointer",
                      symbolTab === t.key
                        ? "bg-primary text-primary-foreground"
                        : "bg-muted text-muted-foreground"
                    )}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            )}
            <div className="max-h-40 overflow-y-auto grid grid-cols-4 gap-1">
              {visibleSymbols.map((sym) => (
                <button
                  key={`${sym.label}-${sym.snippet}`}
                  type="button"
                  onClick={() => {
                    insertToken(`${sym.snippet} `);
                    setSymbolsOpen(false);
                  }}
                  title={sym.title}
                  className="rounded border border-border bg-card hover:bg-primary/10 px-1 py-1 text-center cursor-pointer"
                >
                  <div className="text-[11px] font-bold truncate">{sym.label}</div>
                  <div className="text-[8px] text-muted-foreground truncate">
                    {sym.title}
                  </div>
                </button>
              ))}
            </div>
          </PopoverContent>
        </Popover>
      </div>

      {/* Editor Surface */}
      <EditorContent editor={editor} />

      {/* Live Math Preview if content has math shorthand */}
      {value &&
        (value.includes("/") ||
          value.includes("√") ||
          value.includes("∛") ||
          value.includes("$") ||
          /\^/.test(value)) && (
          <div className="px-3 py-1.5 border-t border-border/60 bg-white text-slate-900 text-[11px]">
            <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400 mr-1.5">
              Live Render:
            </span>
            <span
              className="qpb-rich-html"
              dangerouslySetInnerHTML={{ __html: renderAcademicRichText(value) }}
            />
          </div>
        )}
    </div>
  );
}
