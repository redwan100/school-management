"use client";

import { useState } from "react";
import { Languages } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

interface ArabicKeyboardPopoverProps {
  onInsert: (text: string) => void;
  triggerLabel?: string;
  triggerClassName?: string;
  align?: "start" | "center" | "end";
}

const HARAKAT_KEYS: Array<{ char: string; preview: string; title: string }> = [
  { char: "\u064E", preview: "بَ", title: "Fatha (Zabar)" },
  { char: "\u0650", preview: "بِ", title: "Kasra (Zer)" },
  { char: "\u064F", preview: "بُ", title: "Damma (Pesh)" },
  { char: "\u0652", preview: "بْ", title: "Sukun (Jazm)" },
  { char: "\u0651", preview: "بّ", title: "Shadda (Tashdid)" },
  { char: "\u064B", preview: "بً", title: "Tanween Fath" },
  { char: "\u064D", preview: "بٍ", title: "Tanween Kasr" },
  { char: "\u064C", preview: "بٌ", title: "Tanween Damm" },
  { char: "\u0670", preview: "بٰ", title: "Dagger Alif" },
  { char: "\u0653", preview: "آ", title: "Maddah" },
];

const LETTER_ROWS: string[][] = [
  ["ض", "ص", "ث", "ق", "ف", "غ", "ع", "ه", "خ", "ح", "ج", "د"],
  ["ش", "س", "ي", "ب", "ل", "ا", "ت", "ن", "م", "ك", "ط", "ذ"],
  ["ئ", "ء", "ؤ", "ر", "لا", "ى", "ة", "و", "ز", "ظ", "أ", "إ"],
  ["آ", "ٱ", "؟", "،", "؛", "﴿", "﴾", "«", "»", "۝", "ﷺ", "ﷻ"],
];

const ARABIC_DIGITS = ["٠", "١", "٢", "٣", "٤", "٥", "٦", "٧", "٨", "٩"];

const QUICK_ARABIC_PHRASES = [
  { label: "أجب عن الأسئلة الآتية:", value: "أجب عن الأسئلة الآتية: " },
  { label: "اختر الإجابة الصحيحة:", value: "اختر الإجابة الصحيحة: " },
  { label: "املأ الفراغ:", value: "املأ الفراغ بالكلمة المناسبة: " },
  { label: "صح (✓) أو خطأ (✗):", value: "ضع علامة (✓) أو (✗): " },
  { label: "ترجم إلى البنغالية:", value: "ترجم إلى اللغة البنغالية: " },
  { label: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ", value: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
];

export function ArabicKeyboardPopover({
  onInsert,
  triggerLabel = "عربي Keyboard",
  triggerClassName,
  align = "start",
}: ArabicKeyboardPopoverProps) {
  const [open, setOpen] = useState(false);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        className={cn(
          "inline-flex items-center gap-1 h-6 px-2 rounded border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 text-amber-700 dark:text-amber-300 text-[10px] font-bold cursor-pointer",
          triggerClassName
        )}
        title="Open Arabic Keyboard, Harakat (تشكيل) & Exam Phrases"
      >
        <Languages className="h-3 w-3 shrink-0" />
        {triggerLabel}
      </PopoverTrigger>
      <PopoverContent
        align={align}
        className="w-[340px] sm:w-[400px] p-2.5 rounded-xl space-y-2"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-foreground">
            Arabic Keyboard &amp; Harakat (لوحة المفاتيح العربية)
          </span>
          <button
            type="button"
            onClick={() => onInsert(" ")}
            className="px-2 py-0.5 rounded border border-border bg-muted/50 hover:bg-muted text-[10px] font-semibold cursor-pointer"
          >
            Space
          </button>
        </div>

        {/* Harakat / Tashkeel */}
        <div className="space-y-1">
          <div className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">
            Harakat / Diacritics (التشكيل)
          </div>
          <div className="grid grid-cols-10 gap-1" dir="rtl">
            {HARAKAT_KEYS.map((hk) => (
              <button
                key={hk.title}
                type="button"
                title={hk.title}
                onClick={() => onInsert(hk.char)}
                className="h-7 rounded border border-amber-500/30 bg-amber-500/[0.08] hover:bg-amber-500/20 text-sm font-bold text-foreground cursor-pointer"
              >
                {hk.preview}
              </button>
            ))}
          </div>
        </div>

        {/* Arabic Letters & Quranic Symbols */}
        <div className="space-y-1" dir="rtl">
          {LETTER_ROWS.map((row, rIdx) => (
            <div key={`ar-row-${rIdx}`} className="grid grid-cols-12 gap-1">
              {row.map((ch) => (
                <button
                  key={ch}
                  type="button"
                  onClick={() => onInsert(ch)}
                  className="h-7 rounded border border-border bg-card hover:bg-primary/10 hover:border-primary/40 text-sm font-semibold text-foreground cursor-pointer"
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
              onClick={() => onInsert(d)}
              className="h-6 rounded border border-border/80 bg-muted/40 hover:bg-muted text-xs font-bold text-foreground cursor-pointer"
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
                onClick={() => onInsert(phrase.value)}
                className="px-2 py-1 rounded-md border border-border bg-card hover:bg-primary/10 text-[11px] font-medium text-foreground cursor-pointer"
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
