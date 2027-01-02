"use client";

import { useState } from "react";
import { Languages } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  ARABIC_DIGITS,
  ARABIC_LETTER_ROWS,
  HARAKAT_BASIC_KEYS,
  ISLAMIC_HONORIFIC_SYMBOLS,
  QUICK_ARABIC_PHRASES,
  QURAN_WAQF_AND_SYMBOLS,
  TASHDID_COMBO_KEYS,
} from "../../utils/arabic-keyboard";
import { cn } from "@/lib/utils";

interface ArabicKeyboardPopoverProps {
  onInsert: (text: string) => void;
  triggerLabel?: string;
  triggerClassName?: string;
  align?: "start" | "center" | "end";
}

export function ArabicKeyboardPopover({
  onInsert,
  triggerLabel = "عربي Keyboard",
  triggerClassName,
  align = "start",
}: ArabicKeyboardPopoverProps) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"tashdid" | "quran" | "honorifics">("tashdid");

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        className={cn(
          "inline-flex items-center gap-1 h-6 px-2 rounded border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 text-amber-700 dark:text-amber-300 text-[10px] font-bold cursor-pointer",
          triggerClassName
        )}
        title="Open Arabic & Quranic Keyboard, Harakat, Tashdid (التشديد) & Waqf Signs"
      >
        <Languages className="h-3 w-3 shrink-0" />
        {triggerLabel}
      </PopoverTrigger>
      <PopoverContent
        data-arabic-keyboard="true"
        align={align}
        className="w-[350px] sm:w-[450px] p-2.5 rounded-xl space-y-2 max-h-[75vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-foreground">
            Arabic &amp; Quranic Keyboard (التشكيل والتشديد)
          </span>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => onInsert(" ")}
            className="px-2 py-0.5 rounded border border-border bg-muted/50 hover:bg-muted text-[10px] font-semibold cursor-pointer"
          >
            Space
          </button>
        </div>

        <div className="inline-flex items-center rounded-lg border border-border bg-muted/40 p-0.5">
          {(
            [
              { id: "tashdid", label: "Harakat & Tashdid" },
              { id: "quran", label: "Quran Waqf" },
              { id: "honorifics", label: "Honorifics (ﷺ)" },
            ] as const
          ).map((item) => (
            <button
              key={`pop-tab-${item.id}`}
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => setTab(item.id)}
              className={cn(
                "h-6 px-2 rounded-md text-[10px] font-semibold transition-colors cursor-pointer",
                tab === item.id
                  ? "bg-card text-foreground shadow-2xs"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {item.label}
            </button>
          ))}
        </div>

        {tab === "tashdid" && (
          <div className="space-y-1">
            <div className="grid grid-cols-12 gap-1" dir="rtl">
              {HARAKAT_BASIC_KEYS.map((hk) => (
                <button
                  key={hk.title}
                  type="button"
                  title={hk.title}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => onInsert(hk.char)}
                  className="qpb-arabic-font h-7 rounded border border-amber-500/30 bg-amber-500/[0.08] hover:bg-amber-500/20 text-sm font-bold text-foreground cursor-pointer"
                >
                  {hk.preview}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-12 gap-1" dir="rtl">
              {TASHDID_COMBO_KEYS.map((hk) => (
                <button
                  key={hk.title}
                  type="button"
                  title={hk.title}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => onInsert(hk.char)}
                  className="qpb-arabic-font h-7 rounded border border-orange-500/35 bg-orange-500/[0.09] hover:bg-orange-500/20 text-sm font-bold text-foreground cursor-pointer"
                >
                  {hk.preview}
                </button>
              ))}
            </div>
          </div>
        )}

        {tab === "quran" && (
          <div className="grid grid-cols-8 gap-1" dir="rtl">
            {QURAN_WAQF_AND_SYMBOLS.map((sym) => (
              <button
                key={sym.title}
                type="button"
                title={sym.title}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => onInsert(sym.char)}
                className="qpb-arabic-font h-7 rounded border border-emerald-500/30 bg-emerald-500/[0.07] hover:bg-emerald-500/20 text-sm font-semibold text-foreground cursor-pointer"
              >
                {sym.label || sym.char}
              </button>
            ))}
          </div>
        )}

        {tab === "honorifics" && (
          <div className="grid grid-cols-8 gap-1" dir="rtl">
            {ISLAMIC_HONORIFIC_SYMBOLS.map((sym) => (
              <button
                key={sym.title}
                type="button"
                title={sym.title}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => onInsert(sym.char)}
                className="qpb-arabic-font h-7 rounded border border-sky-500/35 bg-sky-500/[0.08] hover:bg-sky-500/20 text-sm font-semibold text-foreground cursor-pointer"
              >
                {sym.label || sym.char}
              </button>
            ))}
          </div>
        )}

        {/* Arabic Letters */}
        <div className="space-y-1" dir="rtl">
          {ARABIC_LETTER_ROWS.map((row, rIdx) => (
            <div key={`ar-pop-row-${rIdx}`} className="grid grid-cols-12 gap-1">
              {row.map((ch) => (
                <button
                  key={`pop-${ch}`}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => onInsert(ch)}
                  className="qpb-arabic-font h-7 rounded border border-border bg-card hover:bg-primary/10 hover:border-primary/40 text-sm font-semibold text-foreground cursor-pointer"
                >
                  {ch}
                </button>
              ))}
            </div>
          ))}
        </div>

        {/* Arabic-Indic Digits */}
        <div className="grid grid-cols-10 gap-1 pt-0.5" dir="rtl">
          {ARABIC_DIGITS.map((d) => (
            <button
              key={d}
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => onInsert(d)}
              className="qpb-arabic-font h-6 rounded border border-border/80 bg-muted/40 hover:bg-muted text-xs font-bold text-foreground cursor-pointer"
            >
              {d}
            </button>
          ))}
        </div>

        {/* Quick Arabic Exam Phrases */}
        <div className="pt-1.5 border-t border-border/60 space-y-1">
          <div className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">
            Quick Exam Prompts
          </div>
          <div className="flex flex-wrap gap-1" dir="rtl">
            {QUICK_ARABIC_PHRASES.map((phrase) => (
              <button
                key={phrase.label}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => onInsert(phrase.value)}
                className="qpb-arabic-font px-2 py-0.5 rounded-md border border-border bg-card hover:bg-primary/10 text-xs font-medium text-foreground cursor-pointer"
              >
                {phrase.label}
              </button>
            ))}
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
