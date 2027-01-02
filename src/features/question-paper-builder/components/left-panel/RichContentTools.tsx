"use client";

import { useMemo, useRef, useState } from "react";
import toast from "react-hot-toast";
import {
  ImagePlus,
  Loader2,
  Plus,
  Search,
  Sigma,
  Sparkles,
  Table as TableIcon,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";
import { ShadcnSelect } from "@/components/ui/form-field";
import { createBuilderId } from "../../schemas/paper.schema";
import type {
  QuestionItem,
  QuestionMediaAttachment,
  QuestionTableData,
} from "../../types/paper.types";
import { renderAcademicRichText } from "../../utils/math-renderer";
import {
  ACADEMIC_SYMBOLS_BY_CATEGORY,
  SYMBOL_CATEGORY_TABS,
  type SymbolCategoryKey,
} from "../../utils/math-symbols";
import { ArabicKeyboardPopover } from "./ArabicKeyboardPopover";
import { cn } from "@/lib/utils";

interface RichContentToolsProps {
  item: QuestionItem;
  onUpdateItem: (patch: Partial<QuestionItem>) => void;
  onInsertMarkup: (snippet: string) => void;
  activeTargetLabel?: string;
}

const QUICK_MARKUP_CHIPS = [
  { label: "B", title: "Bold (**text**)", snippet: "**bold**" },
  { label: "I", title: "Italic (*text*)", snippet: "*italic*" },
  { label: "U", title: "Underline (__text__)", snippet: "__underline__" },
  { label: "x²", title: "Power (type e.g. x^2)", snippet: "x^2" },
  { label: "π", title: "Pi (π)", snippet: "π" },
  { label: "θ", title: "Theta (θ)", snippet: "θ" },
  { label: "±", title: "Plus-Minus", snippet: "±" },
  { label: "°", title: "Degree (°)", snippet: "°" },
  { label: "∫", title: "Integral", snippet: "$\\int f(x)\\,dx$" },
];

export function RichContentTools({
  item,
  onUpdateItem,
  onInsertMarkup,
  activeTargetLabel = "Prompt",
}: RichContentToolsProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [studioOpen, setStudioOpen] = useState(false);
  const [fractionOpen, setFractionOpen] = useState(false);
  const [rootOpen, setRootOpen] = useState(false);
  const [fracTop, setFracTop] = useState("44");
  const [fracBottom, setFracBottom] = useState("-72");
  const [rootInner, setRootInner] = useState("x + 1");
  const [isCubeRoot, setIsCubeRoot] = useState(false);
  const [tableMenuOpen, setTableMenuOpen] = useState(false);
  const [activeCategory, setActiveCategory] =
    useState<SymbolCategoryKey>("ALGEBRA");
  const [symbolQuery, setSymbolQuery] = useState("");
  const [scratchTex, setScratchTex] = useState("\\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}");

  const visibleSymbols = useMemo(() => {
    const q = symbolQuery.trim().toLowerCase();
    if (!q) {
      return ACADEMIC_SYMBOLS_BY_CATEGORY[activeCategory];
    }
    const all = Object.values(ACADEMIC_SYMBOLS_BY_CATEGORY).flat();
    return all.filter(
      (sym) =>
        sym.label.toLowerCase().includes(q) ||
        sym.title.toLowerCase().includes(q) ||
        sym.keywords.toLowerCase().includes(q)
    );
  }, [activeCategory, symbolQuery]);

  const handleUploadImage = async (file: File | undefined) => {
    if (!file) return;
    setIsUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("folder", "question-papers");
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok || !data?.success || !data?.url) {
        throw new Error(data?.message || "Failed to upload diagram.");
      }

      const nextMedia: QuestionMediaAttachment = {
        id: createBuilderId("img"),
        url: data.url,
        widthPercent: 45,
        aspectLocked: true,
        caption: "",
        align: "center",
        borderEnabled: false,
        borderColor: "#cbd5e1",
      };
      onUpdateItem({ media: [...(item.media || []), nextMedia] });
      toast.success("Diagram attached to question!");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Image upload failed.");
    } finally {
      setIsUploading(false);
    }
  };

  const handleAddTablePreset = (kind: "basic" | "stats") => {
    setTableMenuOpen(false);
    const starter: QuestionTableData =
      kind === "stats"
        ? {
            headers: ["Class Interval", "31-40", "41-50", "51-60", "61-70", "71-80"],
            rows: [["Frequency ($f_i$)", "6", "8", "13", "10", "8"]],
            bordered: true,
            borderColor: "#334155",
          }
        : {
            headers: ["Column 1", "Column 2"],
            rows: [
              ["Value A", "Value B"],
              ["Value C", "Value D"],
            ],
            bordered: true,
            borderColor: "#94a3b8",
          };
    onUpdateItem({ table: starter });
  };

  const handleAppendScratchToken = (snippet: string) => {
    const bare =
      snippet.startsWith("$") && snippet.endsWith("$")
        ? snippet.replace(/^\$+/, "").replace(/\$+$/, "")
        : snippet;
    setScratchTex((prev) => (prev.trim() ? `${prev} ${bare}` : bare));
  };

  return (
    <div className="space-y-2.5 pt-2 border-t border-border/60">
      {/* Quick Formatting & KaTeX Math Toolbar */}
      <div className="flex flex-wrap items-center gap-1">
        <span className="text-[10px] font-semibold text-muted-foreground mr-0.5 inline-flex items-center gap-1">
          <Sigma className="h-3 w-3" />
          Quick:
        </span>

        {QUICK_MARKUP_CHIPS.map((chip) => (
          <button
            key={chip.label}
            type="button"
            title={`${chip.title} (inserts at cursor in ${activeTargetLabel})`}
            onClick={() => onInsertMarkup(chip.snippet)}
            className="h-6 px-1.5 rounded border border-border bg-card hover:bg-muted text-[10px] font-semibold cursor-pointer"
          >
            {chip.label}
          </button>
        ))}

        {/* Easy No-LaTeX Visual Fraction Maker */}
        <Popover open={fractionOpen} onOpenChange={setFractionOpen}>
          <PopoverTrigger className="inline-flex items-center gap-1 h-6 px-2 rounded border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold cursor-pointer">
            a/b Fraction
          </PopoverTrigger>
          <PopoverContent align="start" className="w-60 p-3 rounded-xl space-y-2">
            <div className="text-xs font-bold text-foreground">
              Easy Fraction Builder (No Code)
            </div>
            <p className="text-[10px] text-muted-foreground">
              Type numerator &amp; denominator — or just type <code className="font-mono font-semibold">44/-72</code> directly!
            </p>
            <div className="space-y-1.5">
              <Input
                value={fracTop}
                onChange={(e) => setFracTop(e.target.value)}
                placeholder="Top (e.g. -18 or x+1)"
                className="h-7 text-xs text-center"
              />
              <div className="border-t-2 border-foreground/60 mx-4" />
              <Input
                value={fracBottom}
                onChange={(e) => setFracBottom(e.target.value)}
                placeholder="Bottom (e.g. 30 or x-1)"
                className="h-7 text-xs text-center"
              />
            </div>
            <div className="flex items-center justify-between gap-2 pt-1">
              <div
                className="flex-1 min-h-7 rounded border border-border/70 bg-white text-slate-900 px-2 py-1 text-xs flex items-center justify-center"
                dangerouslySetInnerHTML={{
                  __html: renderAcademicRichText(
                    fracTop.trim() && fracBottom.trim()
                      ? fracTop.includes(" ") ||
                        fracBottom.includes(" ") ||
                        /[+\-*]/.test(fracTop.slice(1)) ||
                        /[+\-*]/.test(fracBottom.slice(1))
                        ? `(${fracTop.trim()})/(${fracBottom.trim()})`
                        : `${fracTop.trim()}/${fracBottom.trim()}`
                      : ""
                  ),
                }}
              />
              <Button
                type="button"
                size="sm"
                disabled={!fracTop.trim() || !fracBottom.trim()}
                onClick={() => {
                  const t = fracTop.trim();
                  const b = fracBottom.trim();
                  const needsParen =
                    t.includes(" ") ||
                    b.includes(" ") ||
                    /[+\-*]/.test(t.slice(1)) ||
                    /[+\-*]/.test(b.slice(1));
                  onInsertMarkup(needsParen ? `(${t})/(${b})` : `${t}/${b}`);
                  setFractionOpen(false);
                }}
                className="h-7 px-2.5 text-[10px] font-semibold cursor-pointer"
              >
                Insert
              </Button>
            </div>
          </PopoverContent>
        </Popover>

        {/* Easy No-LaTeX Visual Root Maker */}
        <Popover open={rootOpen} onOpenChange={setRootOpen}>
          <PopoverTrigger className="inline-flex items-center gap-1 h-6 px-2 rounded border border-sky-500/40 bg-sky-500/10 hover:bg-sky-500/20 text-sky-700 dark:text-sky-300 text-[10px] font-bold cursor-pointer">
            √ Root
          </PopoverTrigger>
          <PopoverContent align="start" className="w-60 p-3 rounded-xl space-y-2">
            <div className="text-xs font-bold text-foreground">
              Easy Root Builder
            </div>
            <Input
              value={rootInner}
              onChange={(e) => setRootInner(e.target.value)}
              placeholder="Value inside root (e.g. 3 or x^2+1)"
              className="h-7 text-xs"
            />
            <label className="flex items-center gap-1.5 text-[11px] cursor-pointer">
              <Switch checked={isCubeRoot} onCheckedChange={setIsCubeRoot} />
              Cube Root (∛)
            </label>
            <div className="flex items-center justify-between gap-2 pt-1">
              <div
                className="flex-1 min-h-7 rounded border border-border/70 bg-white text-slate-900 px-2 py-1 text-xs flex items-center justify-center"
                dangerouslySetInnerHTML={{
                  __html: renderAcademicRichText(
                    rootInner.trim()
                      ? `${isCubeRoot ? "∛" : "√"}(${rootInner.trim()})`
                      : ""
                  ),
                }}
              />
              <Button
                type="button"
                size="sm"
                disabled={!rootInner.trim()}
                onClick={() => {
                  const val = rootInner.trim();
                  const prefix = isCubeRoot ? "∛" : "√";
                  onInsertMarkup(
                    /^[A-Za-z0-9π]+$/.test(val) ? `${prefix}${val}` : `${prefix}(${val})`
                  );
                  setRootOpen(false);
                }}
                className="h-7 px-2.5 text-[10px] font-semibold cursor-pointer"
              >
                Insert
              </Button>
            </div>
          </PopoverContent>
        </Popover>

        {/* Arabic Virtual Keyboard & Harakat */}
        <ArabicKeyboardPopover onInsert={onInsertMarkup} align="start" />

        {/* Full Math & Symbols Studio Popover */}
        <Popover open={studioOpen} onOpenChange={setStudioOpen}>
          <PopoverTrigger className="inline-flex items-center gap-1 h-6 px-2 rounded border border-primary/40 bg-primary/10 hover:bg-primary/20 text-primary text-[10px] font-bold cursor-pointer">
            <Sparkles className="h-2.5 w-2.5" />
            All Math Symbols
          </PopoverTrigger>
          <PopoverContent align="start" className="w-[360px] sm:w-[440px] p-3 rounded-xl space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-xs font-bold text-foreground">
                  Class 1–12 Math &amp; Science Symbol Studio
                </p>
                <p className="text-[10px] text-muted-foreground">
                  Tip: Type <code className="font-mono">-18/30</code>, <code className="font-mono">√3</code>, <code className="font-mono">x^2</code> directly — auto-formats cleanly!
                </p>
              </div>
            </div>

            <div className="relative">
              <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <Input
                value={symbolQuery}
                onChange={(e) => setSymbolQuery(e.target.value)}
                placeholder="Search root, pi, theta, integral, matrix, ohm..."
                className="h-7 pl-8 text-xs"
              />
            </div>

            {!symbolQuery.trim() && (
              <div className="flex flex-wrap gap-1">
                {SYMBOL_CATEGORY_TABS.map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setActiveCategory(tab.key)}
                    className={cn(
                      "px-2 py-1 rounded-md text-[10px] font-semibold cursor-pointer transition-colors",
                      activeCategory === tab.key
                        ? "bg-primary text-primary-foreground"
                        : "bg-muted/60 text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            )}

            {/* Symbol Grid */}
            <div className="max-h-44 overflow-y-auto grid grid-cols-4 sm:grid-cols-5 gap-1.5 pr-0.5">
              {visibleSymbols.map((sym) => (
                <button
                  key={`${sym.label}-${sym.snippet}`}
                  type="button"
                  title={`${sym.title}\n${sym.snippet}`}
                  onClick={() => onInsertMarkup(sym.snippet)}
                  className="rounded-lg border border-border bg-card hover:border-primary/50 hover:bg-primary/[0.06] px-1.5 py-1.5 text-center transition-colors cursor-pointer"
                >
                  <div className="text-xs font-bold text-foreground truncate">
                    {sym.label}
                  </div>
                  <div className="text-[9px] text-muted-foreground truncate">
                    {sym.title}
                  </div>
                </button>
              ))}
              {visibleSymbols.length === 0 && (
                <div className="col-span-full py-4 text-center text-[11px] text-muted-foreground">
                  No matching symbols. Try &ldquo;root&rdquo;, &ldquo;pi&rdquo;, or &ldquo;integral&rdquo;.
                </div>
              )}
            </div>

            {/* Interactive Formula Scratchpad + Live KaTeX Preview */}
            <div className="rounded-lg border border-border/80 bg-muted/25 p-2 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-bold text-foreground">
                  Formula Composer (Live KaTeX Preview)
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => handleAppendScratchToken("\\sqrt{}")}
                    className="px-1.5 py-0.5 rounded border border-border bg-card text-[9px] font-semibold cursor-pointer"
                  >
                    +√
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAppendScratchToken("\\frac{}{}")}
                    className="px-1.5 py-0.5 rounded border border-border bg-card text-[9px] font-semibold cursor-pointer"
                  >
                    +a/b
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAppendScratchToken("\\pi")}
                    className="px-1.5 py-0.5 rounded border border-border bg-card text-[9px] font-semibold cursor-pointer"
                  >
                    +π
                  </button>
                  <button
                    type="button"
                    onClick={() => setScratchTex("")}
                    className="px-1.5 py-0.5 rounded text-[9px] text-muted-foreground hover:text-destructive cursor-pointer"
                  >
                    Clear
                  </button>
                </div>
              </div>
              <Input
                value={scratchTex}
                onChange={(e) => setScratchTex(e.target.value)}
                placeholder="Type or compose LaTeX expression..."
                className="h-7 text-[11px] font-mono bg-background"
              />
              <div className="flex items-center justify-between gap-2 pt-1">
                <div
                  className="flex-1 min-h-7 rounded border border-border/70 bg-white text-slate-900 px-2 py-1 text-xs overflow-x-auto"
                  dangerouslySetInnerHTML={{
                    __html: renderAcademicRichText(
                      scratchTex.trim() ? `$${scratchTex.trim()}$` : ""
                    ),
                  }}
                />
                <Button
                  type="button"
                  size="sm"
                  disabled={!scratchTex.trim()}
                  onClick={() => {
                    const wrapped = scratchTex.trim().startsWith("$")
                      ? scratchTex.trim()
                      : `$${scratchTex.trim()}$`;
                    onInsertMarkup(wrapped);
                    setStudioOpen(false);
                  }}
                  className="h-7 px-2.5 text-[10px] font-semibold cursor-pointer shrink-0"
                >
                  Insert
                </Button>
              </div>
            </div>
          </PopoverContent>
        </Popover>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            void handleUploadImage(e.target.files?.[0]);
            e.target.value = "";
          }}
        />

        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={isUploading}
          onClick={() => fileInputRef.current?.click()}
          className="h-6 px-2 text-[10px] gap-1 cursor-pointer ml-auto"
        >
          {isUploading ? (
            <Loader2 className="h-3 w-3 animate-spin" />
          ) : (
            <ImagePlus className="h-3 w-3" />
          )}
          Diagram
        </Button>

        {!item.table && (
          <Popover open={tableMenuOpen} onOpenChange={setTableMenuOpen}>
            <PopoverTrigger className="inline-flex items-center gap-1 h-6 px-2 rounded border border-input bg-background hover:bg-muted text-[10px] font-medium cursor-pointer">
              <TableIcon className="h-3 w-3" />
              Table
            </PopoverTrigger>
            <PopoverContent align="end" className="w-52 p-1.5 rounded-xl space-y-1">
              <button
                type="button"
                onClick={() => handleAddTablePreset("basic")}
                className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs hover:bg-muted cursor-pointer"
              >
                <div className="font-semibold">Standard 2×2 Data Table</div>
                <div className="text-[10px] text-muted-foreground">General comparison / science table</div>
              </button>
              <button
                type="button"
                onClick={() => handleAddTablePreset("stats")}
                className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs hover:bg-muted cursor-pointer"
              >
                <div className="font-semibold">Class 9–10 Frequency Table</div>
                <div className="text-[10px] text-muted-foreground">Statistics interval &amp; frequency grid</div>
              </button>
            </PopoverContent>
          </Popover>
        )}
      </div>

      {/* Attached Diagrams / Images */}
      {item.media && item.media.length > 0 && (
        <div className="space-y-2">
          {item.media.map((img) => (
            <div
              key={img.id}
              className="rounded-lg border border-border/70 bg-card p-2 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold truncate">
                  Diagram / Image
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() =>
                    onUpdateItem({
                      media: item.media.filter((m) => m.id !== img.id),
                    })
                  }
                  className="h-6 w-6 text-destructive cursor-pointer"
                >
                  <Trash2 className="h-3 w-3" />
                </Button>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div className="space-y-0.5">
                  <span className="text-[10px] text-muted-foreground">
                    Width ({img.widthPercent}%)
                  </span>
                  <Input
                    type="number"
                    min={15}
                    max={100}
                    value={img.widthPercent}
                    onChange={(e) =>
                      onUpdateItem({
                        media: item.media.map((m) =>
                          m.id === img.id
                            ? { ...m, widthPercent: Number(e.target.value) || 45 }
                            : m
                        ),
                      })
                    }
                    className="h-7 text-xs"
                  />
                </div>
                <div className="space-y-0.5">
                  <span className="text-[10px] text-muted-foreground">Align / Float</span>
                  <ShadcnSelect
                    value={img.align}
                    onValueChange={(val) =>
                      onUpdateItem({
                        media: item.media.map((m) =>
                          m.id === img.id
                            ? {
                                ...m,
                                align: val as QuestionMediaAttachment["align"],
                              }
                            : m
                        ),
                      })
                    }
                    options={[
                      { value: "left", label: "Left" },
                      { value: "center", label: "Center" },
                      { value: "right", label: "Right" },
                      { value: "float-left", label: "Float Left" },
                      { value: "float-right", label: "Float Right" },
                    ]}
                  />
                </div>
                <div className="space-y-0.5">
                  <span className="text-[10px] text-muted-foreground">Border</span>
                  <div className="flex items-center gap-1.5 h-7">
                    <Switch
                      checked={Boolean(img.borderEnabled)}
                      onCheckedChange={(checked) =>
                        onUpdateItem({
                          media: item.media.map((m) =>
                            m.id === img.id ? { ...m, borderEnabled: checked } : m
                          ),
                        })
                      }
                    />
                    {img.borderEnabled && (
                      <input
                        type="color"
                        value={img.borderColor || "#cbd5e1"}
                        onChange={(e) =>
                          onUpdateItem({
                            media: item.media.map((m) =>
                              m.id === img.id ? { ...m, borderColor: e.target.value } : m
                            ),
                          })
                        }
                        className="h-6 w-7 rounded border border-border cursor-pointer"
                      />
                    )}
                  </div>
                </div>
              </div>

              <Input
                value={img.caption || ""}
                onChange={(e) =>
                  onUpdateItem({
                    media: item.media.map((m) =>
                      m.id === img.id ? { ...m, caption: e.target.value } : m
                    ),
                  })
                }
                placeholder="Optional figure caption (e.g. Fig 1.1)..."
                className="h-7 text-xs"
              />
            </div>
          ))}
        </div>
      )}

      {/* Attached Data Table Editor */}
      {item.table && (
        <div className="rounded-lg border border-border/70 bg-card p-2 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Label className="text-[11px] font-semibold">Question Data Table</Label>
            <div className="flex items-center gap-2">
              <label className="flex items-center gap-1 text-[10px] cursor-pointer">
                <Switch
                  checked={item.table.bordered}
                  onCheckedChange={(checked) =>
                    onUpdateItem({
                      table: { ...item.table!, bordered: checked },
                    })
                  }
                />
                Borders
              </label>
              {item.table.bordered && (
                <input
                  type="color"
                  value={item.table.borderColor || "#94a3b8"}
                  onChange={(e) =>
                    onUpdateItem({
                      table: { ...item.table!, borderColor: e.target.value },
                    })
                  }
                  className="h-6 w-6 rounded border border-border cursor-pointer"
                />
              )}
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => onUpdateItem({ table: null })}
                className="h-6 w-6 text-destructive cursor-pointer"
                title="Remove table"
              >
                <Trash2 className="h-3 w-3" />
              </Button>
            </div>
          </div>

          <div
            className="grid gap-1"
            style={{
              gridTemplateColumns: `repeat(${item.table.headers.length}, minmax(0, 1fr))`,
            }}
          >
            {item.table.headers.map((h, cIdx) => (
              <Input
                key={`th-${cIdx}`}
                value={h}
                onChange={(e) => {
                  const nextHeaders = [...item.table!.headers];
                  nextHeaders[cIdx] = e.target.value;
                  onUpdateItem({ table: { ...item.table!, headers: nextHeaders } });
                }}
                className="h-7 text-[11px] font-semibold"
              />
            ))}
          </div>

          <div className="space-y-1">
            {item.table.rows.map((row, rIdx) => (
              <div
                key={`tr-${rIdx}`}
                className="grid gap-1"
                style={{
                  gridTemplateColumns: `repeat(${item.table!.headers.length}, minmax(0, 1fr))`,
                }}
              >
                {row.map((cell, cIdx) => (
                  <Input
                    key={`td-${rIdx}-${cIdx}`}
                    value={cell}
                    onChange={(e) => {
                      const nextRows = item.table!.rows.map((r, ri) =>
                        ri === rIdx
                          ? r.map((v, ci) => (ci === cIdx ? e.target.value : v))
                          : r
                      );
                      onUpdateItem({ table: { ...item.table!, rows: nextRows } });
                    }}
                    className="h-7 text-[11px]"
                  />
                ))}
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                onUpdateItem({
                  table: {
                    ...item.table!,
                    rows: [
                      ...item.table!.rows,
                      item.table!.headers.map(() => ""),
                    ],
                  },
                })
              }
              className="h-6 px-2 text-[10px] gap-1 cursor-pointer"
            >
              <Plus className="h-3 w-3" />
              Row
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                onUpdateItem({
                  table: {
                    ...item.table!,
                    headers: [...item.table!.headers, `Col ${item.table!.headers.length + 1}`],
                    rows: item.table!.rows.map((r) => [...r, ""]),
                  },
                })
              }
              className="h-6 px-2 text-[10px] gap-1 cursor-pointer"
            >
              <Plus className="h-3 w-3" />
              Column
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
