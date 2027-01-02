"use client";

import { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { Check, Copy, CornerDownLeft, Delete, Languages, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  ARABIC_DIGITS,
  ARABIC_LETTER_ROWS,
  HARAKAT_BASIC_KEYS,
  ISLAMIC_HONORIFIC_SYMBOLS,
  PHONETIC_ARABIC_MAP,
  QUICK_ARABIC_PHRASES,
  QURAN_WAQF_AND_SYMBOLS,
  TASHDID_COMBO_KEYS,
  backspaceInElement,
  insertTextIntoElement,
  isEditableTarget,
} from "../utils/arabic-keyboard";
import { cn } from "@/lib/utils";

interface ArabicKeyboardDockProps {
  open: boolean;
  onClose: () => void;
}

type DockSymbolTab = "tashdid" | "quran" | "honorifics";

export function ArabicKeyboardDock({ open, onClose }: ArabicKeyboardDockProps) {
  const lastTargetRef = useRef<HTMLElement | null>(null);
  const composeRef = useRef<HTMLTextAreaElement | null>(null);

  const [hasExternalTarget, setHasExternalTarget] = useState(false);
  const [composeText, setComposeText] = useState("");
  const [phoneticMode, setPhoneticMode] = useState(false);
  const [symbolTab, setSymbolTab] = useState<DockSymbolTab>("tashdid");
  const [copied, setCopied] = useState(false);

  // Track last focused input / textarea / Tiptap contenteditable across the page
  useEffect(() => {
    if (!open) return;

    const syncTarget = (candidate: Element | null) => {
      if (isEditableTarget(candidate)) {
        lastTargetRef.current = candidate;
        setHasExternalTarget(true);
      }
    };

    syncTarget(document.activeElement);

    const handleFocusIn = (e: FocusEvent) => {
      syncTarget(e.target as Element | null);
    };

    document.addEventListener("focusin", handleFocusIn);
    return () => document.removeEventListener("focusin", handleFocusIn);
  }, [open]);

  // Optional global phonetic physical keyboard mapping when Phonetic Mode is ON
  useEffect(() => {
    if (!open || !phoneticMode) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const mapped = PHONETIC_ARABIC_MAP[e.key];
      if (!mapped) return;

      const active = document.activeElement as Element | null;
      const target = isEditableTarget(active)
        ? (active as HTMLElement)
        : active === composeRef.current
        ? composeRef.current
        : null;

      if (!target) return;
      e.preventDefault();
      insertTextIntoElement(target, mapped);
    };

    document.addEventListener("keydown", handleKeyDown, true);
    return () => document.removeEventListener("keydown", handleKeyDown, true);
  }, [open, phoneticMode]);

  if (!open) return null;

  const resolveActiveTarget = (): HTMLElement | null => {
    if (
      lastTargetRef.current &&
      lastTargetRef.current.isConnected &&
      document.contains(lastTargetRef.current)
    ) {
      return lastTargetRef.current;
    }
    return composeRef.current;
  };

  const handleVirtualKey = (value: string) => {
    const target = resolveActiveTarget();
    const ok = insertTextIntoElement(target, value);
    if (!ok && composeRef.current) {
      insertTextIntoElement(composeRef.current, value);
    }
  };

  const handleVirtualBackspace = () => {
    const target = resolveActiveTarget();
    backspaceInElement(target);
  };

  const handleInsertComposeToField = () => {
    if (!composeText) return;
    if (
      lastTargetRef.current &&
      lastTargetRef.current.isConnected &&
      insertTextIntoElement(lastTargetRef.current, composeText)
    ) {
      toast.success("Inserted Arabic text into active field!");
    } else {
      toast.error("Click any question, option, or header input first.");
    }
  };

  const handleCopyCompose = async () => {
    if (!composeText) return;
    try {
      await navigator.clipboard.writeText(composeText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      toast.error("Copy failed.");
    }
  };

  return (
    <div
      data-arabic-keyboard="true"
      className="print:hidden fixed bottom-3 right-3 left-3 sm:left-auto sm:w-[590px] z-50"
    >
      <Card className="rounded-2xl border border-primary/35 bg-card/95 backdrop-blur-md shadow-2xl p-3 space-y-2.5 max-h-[82vh] overflow-y-auto">
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-1.5 border-b border-border/70">
          <div className="flex items-center gap-2 min-w-0">
            <div className="h-7 w-7 rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
              <Languages className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold text-foreground truncate">
                Arabic &amp; Quranic Keyboard (التشكيل والتشديد والوقف)
              </div>
              <div className="text-[10px] text-muted-foreground truncate">
                {hasExternalTarget
                  ? "Connected to active paper field — click letter then harakat/tashdid"
                  : "Click any question/header box or compose in the box below"}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <label
              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-muted/40 px-2 py-1 text-[10px] font-semibold cursor-pointer"
              title="When ON, typing English keys on your physical keyboard writes connected Arabic & harakat"
            >
              <Switch checked={phoneticMode} onCheckedChange={setPhoneticMode} />
              <span>Phonetic (EN→عربي)</span>
            </label>

            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={onClose}
              className="h-7 w-7 rounded-lg cursor-pointer"
              title="Close Arabic Keyboard"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Built-in Quranic Compose Box (Preview + Copy / Insert) */}
        <div className="flex items-center gap-1.5">
          <Textarea
            ref={composeRef}
            dir="rtl"
            rows={2}
            value={composeText}
            onChange={(e) => setComposeText(e.target.value)}
            placeholder="اكتب الآية أو السؤال هنا (أو اضغط على أي حقل في الورقة مباشرة)..."
            className="qpb-arabic-font text-base sm:text-lg bg-background min-h-[54px] py-1.5 px-3 resize-none flex-1"
          />
          <div className="flex flex-col gap-1 shrink-0">
            <Button
              type="button"
              size="sm"
              disabled={!composeText}
              onMouseDown={(e) => e.preventDefault()}
              onClick={handleInsertComposeToField}
              className="h-7 px-2.5 text-[10px] font-semibold cursor-pointer"
              title="Insert composed Arabic into the last focused question/field"
            >
              Insert
            </Button>
            <div className="flex items-center gap-1">
              <Button
                type="button"
                variant="outline"
                size="icon"
                disabled={!composeText}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => void handleCopyCompose()}
                className="h-6 w-7 cursor-pointer"
                title="Copy Arabic text"
              >
                {copied ? (
                  <Check className="h-3 w-3 text-emerald-600" />
                ) : (
                  <Copy className="h-3 w-3" />
                )}
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={!composeText}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => setComposeText("")}
                className="h-6 px-1.5 text-[10px] text-muted-foreground hover:text-destructive cursor-pointer"
              >
                Clear
              </Button>
            </div>
          </div>
        </div>

        {/* Symbol Strip Switcher: Tashkeel & Tashdid | Quran & Tajweed | Honorifics & Prompts */}
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <div className="inline-flex items-center rounded-lg border border-border bg-muted/40 p-0.5">
              {(
                [
                  { id: "tashdid", label: "Harakat & Tashdid (التشديد)" },
                  { id: "quran", label: "Quran Waqf & Tajweed (الوقف)" },
                  { id: "honorifics", label: "Honorifics & Ligatures (ﷺ)" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => setSymbolTab(tab.id)}
                  className={cn(
                    "h-6 px-2 rounded-md text-[10px] font-semibold transition-colors cursor-pointer",
                    symbolTab === tab.id
                      ? "bg-card text-foreground shadow-2xs"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {symbolTab === "tashdid" && (
            <div className="space-y-1">
              <div className="grid grid-cols-12 gap-1" dir="rtl">
                {HARAKAT_BASIC_KEYS.map((hk) => (
                  <button
                    key={hk.title}
                    type="button"
                    title={hk.title}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => handleVirtualKey(hk.char)}
                    className="qpb-arabic-font h-8 rounded-md border border-amber-500/35 bg-amber-500/[0.08] hover:bg-amber-500/20 text-base font-bold text-foreground cursor-pointer transition-colors"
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
                    onClick={() => handleVirtualKey(hk.char)}
                    className="qpb-arabic-font h-8 rounded-md border border-orange-500/35 bg-orange-500/[0.09] hover:bg-orange-500/20 text-base font-bold text-foreground cursor-pointer transition-colors"
                  >
                    {hk.preview}
                  </button>
                ))}
              </div>
            </div>
          )}

          {symbolTab === "quran" && (
            <div className="grid grid-cols-8 sm:grid-cols-12 gap-1" dir="rtl">
              {QURAN_WAQF_AND_SYMBOLS.map((sym) => (
                <button
                  key={sym.title}
                  type="button"
                  title={sym.title}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => handleVirtualKey(sym.char)}
                  className="qpb-arabic-font h-8 rounded-md border border-emerald-500/35 bg-emerald-500/[0.08] hover:bg-emerald-500/20 text-base font-semibold text-foreground cursor-pointer transition-colors"
                >
                  {sym.label || sym.char}
                </button>
              ))}
            </div>
          )}

          {symbolTab === "honorifics" && (
            <div className="grid grid-cols-8 sm:grid-cols-12 gap-1" dir="rtl">
              {ISLAMIC_HONORIFIC_SYMBOLS.map((sym) => (
                <button
                  key={sym.title}
                  type="button"
                  title={sym.title}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => handleVirtualKey(sym.char)}
                  className="qpb-arabic-font h-8 rounded-md border border-sky-500/35 bg-sky-500/[0.08] hover:bg-sky-500/20 text-sm font-semibold text-foreground cursor-pointer transition-colors"
                >
                  {sym.label || sym.char}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Main Arabic Letter Grid */}
        <div className="space-y-1" dir="rtl">
          {ARABIC_LETTER_ROWS.map((row, rIdx) => (
            <div key={`ar-dock-row-${rIdx}`} className="grid grid-cols-12 gap-1">
              {row.map((ch) => (
                <button
                  key={`ar-dock-${ch}`}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => handleVirtualKey(ch)}
                  className="qpb-arabic-font h-8 rounded-md border border-border bg-background hover:bg-primary/10 hover:border-primary/45 text-base font-semibold text-foreground cursor-pointer transition-colors"
                >
                  {ch}
                </button>
              ))}
            </div>
          ))}
        </div>

        {/* Digits + Backspace */}
        <div className="grid grid-cols-12 gap-1 items-center" dir="rtl">
          {ARABIC_DIGITS.map((d) => (
            <button
              key={`ar-digit-${d}`}
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => handleVirtualKey(d)}
              className="qpb-arabic-font h-7 rounded-md border border-border/80 bg-muted/40 hover:bg-muted text-sm font-bold text-foreground cursor-pointer"
            >
              {d}
            </button>
          ))}
          <button
            type="button"
            title="Backspace (Delete 1 character or haraka)"
            onMouseDown={(e) => e.preventDefault()}
            onClick={handleVirtualBackspace}
            className="col-span-2 h-7 rounded-md border border-destructive/35 bg-destructive/10 hover:bg-destructive/20 text-destructive text-[11px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
          >
            <Delete className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-12 gap-1.5" dir="ltr">
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => handleVirtualKey(" ")}
            className="col-span-9 h-7 rounded-md border border-border bg-muted/50 hover:bg-muted text-xs font-semibold text-foreground cursor-pointer"
          >
            Space (مسافة)
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => handleVirtualKey("\n")}
            className="col-span-3 h-7 rounded-md border border-border bg-muted/50 hover:bg-muted text-[11px] font-semibold inline-flex items-center justify-center gap-1 text-foreground cursor-pointer"
          >
            <CornerDownLeft className="h-3 w-3" />
            New Line
          </button>
        </div>

        {/* Quick Phrases */}
        <div className="flex flex-wrap gap-1 pt-1 border-t border-border/60" dir="rtl">
          {QUICK_ARABIC_PHRASES.map((phrase) => (
            <button
              key={`dock-phrase-${phrase.label}`}
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => handleVirtualKey(phrase.value)}
              className="qpb-arabic-font px-2 py-0.5 rounded-md border border-border bg-background hover:bg-primary/10 text-xs font-medium text-foreground cursor-pointer"
            >
              {phrase.label}
            </button>
          ))}
        </div>
      </Card>
    </div>
  );
}
