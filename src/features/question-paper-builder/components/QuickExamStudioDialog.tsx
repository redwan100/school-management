"use client";

import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { useAppSelector } from "@/redux/hooks";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ShadcnSelect } from "@/components/ui/form-field";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  Check,
  Clock,
  Layers,
  Loader2,
  Sparkles,
  Wand2,
  Zap,
} from "lucide-react";
import type {
  PaperLanguage,
  PaperMetadata,
  PaperSection,
  QuestionDifficulty,
} from "../types/paper.types";
import type { PaperBuilderAction } from "../state/paperReducer";
import {
  buildInstantSkeletonSections,
  type ClassPresetOption,
  computeQuickBlueprintTotalMarks,
  estimateRecommendedPages,
  EXAM_BLUEPRINT_PRESETS,
  getDefaultBlueprintForTier,
  getSubjectsForTier,
  QUICK_CLASS_PRESETS,
  type QuickExamCounts,
  type QuickExamMarksPerType,
} from "../utils/quick-blueprints";
import { cn } from "@/lib/utils";

interface ClassOptionItem {
  id: string;
  name: string;
  subjects?: Array<{ id: string; name: string; code?: string | null }>;
}

interface QuickExamStudioDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  classes: ClassOptionItem[];
  currentMetadata: PaperMetadata;
  dispatch: React.Dispatch<PaperBuilderAction>;
  onApplied?: () => void;
}

const PROGRESS_MESSAGES = [
  "Calibrating curriculum depth for selected class...",
  "Writing age-appropriate questions & options...",
  "Preparing answer keys & marking scheme...",
  "Auto-filling live A4 question paper layout...",
];

const QUESTION_COUNT_FIELDS: Array<{
  key: keyof QuickExamCounts;
  label: string;
  short: string;
}> = [
  { key: "mcq", label: "MCQ", short: "MCQ" },
  { key: "short", label: "Short Q", short: "Short" },
  { key: "fillInBlanks", label: "Fill Blanks", short: "Blanks" },
  { key: "trueFalse", label: "True / False", short: "T/F" },
  { key: "matching", label: "Matching", short: "Match" },
  { key: "creative", label: "Creative CQ", short: "CQ" },
  { key: "long", label: "Long Essay", short: "Long" },
];

export function QuickExamStudioDialog({
  open,
  onOpenChange,
  classes,
  currentMetadata,
  dispatch,
  onApplied,
}: QuickExamStudioDialogProps) {
  const { activeTenantId, activeRole, user } = useAppSelector((state) => state.auth);

  const [selectedPreset, setSelectedPreset] = useState<ClassPresetOption>(
    QUICK_CLASS_PRESETS[1] // Class 1 ready by default
  );
  const [language, setLanguage] = useState<PaperLanguage>(
    currentMetadata.language || "EN"
  );
  const [subjectName, setSubjectName] = useState("English");
  const [examTitle, setExamTitle] = useState("First Term Examination — 2027");
  const [topic, setTopic] = useState(
    "Vocabulary, Sentence Making & Short Comprehension"
  );
  const [difficulty, setDifficulty] = useState<QuestionDifficulty>("MEDIUM");
  const [additionalNotes, setAdditionalNotes] = useState("");

  const [blueprintId, setBlueprintId] = useState<string>("primary-worksheet");
  const [durationMinutes, setDurationMinutes] = useState<number>(60);
  const [includeAnswerLines, setIncludeAnswerLines] = useState<boolean>(true);
  const [counts, setCounts] = useState<QuickExamCounts>(
    EXAM_BLUEPRINT_PRESETS[0].counts
  );
  const [marksPerType, setMarksPerType] = useState<QuickExamMarksPerType>(
    EXAM_BLUEPRINT_PRESETS[0].marksPerType
  );

  const [isGenerating, setIsGenerating] = useState(false);
  const [stepIdx, setStepIdx] = useState(0);

  useEffect(() => {
    if (!isGenerating) return;
    const timer = setInterval(() => {
      setStepIdx((prev) => (prev + 1) % PROGRESS_MESSAGES.length);
    }, 1500);
    return () => clearInterval(timer);
  }, [isGenerating]);

  const tierSubjects = useMemo(
    () => getSubjectsForTier(selectedPreset.tier),
    [selectedPreset.tier]
  );

  const totalMarks = useMemo(
    () => computeQuickBlueprintTotalMarks(counts, marksPerType),
    [counts, marksPerType]
  );

  const totalQuestions = useMemo(
    () =>
      counts.mcq +
      counts.short +
      counts.long +
      counts.creative +
      counts.fillInBlanks +
      counts.trueFalse +
      counts.matching,
    [counts]
  );

  const recommendedPages = useMemo(
    () => estimateRecommendedPages(counts),
    [counts]
  );

  const handleSelectClassPreset = (preset: ClassPresetOption) => {
    setSelectedPreset(preset);
    const tierSubs = getSubjectsForTier(preset.tier);
    const firstSub = tierSubs[0];
    if (firstSub) {
      setSubjectName(
        language === "AR"
          ? firstSub.ar || firstSub.en
          : language === "BN"
          ? firstSub.bn
          : firstSub.en
      );
      setTopic(
        language === "AR"
          ? firstSub.defaultTopicAr || firstSub.defaultTopicEn
          : language === "BN"
          ? firstSub.defaultTopicBn
          : firstSub.defaultTopicEn
      );
    }

    const bestBlueprint = getDefaultBlueprintForTier(preset.tier);
    setBlueprintId(bestBlueprint.id);
    setCounts({ ...bestBlueprint.counts });
    setMarksPerType({ ...bestBlueprint.marksPerType });
    setDurationMinutes(bestBlueprint.durationMinutes);
    setIncludeAnswerLines(bestBlueprint.includeAnswerLines);
    setDifficulty(
      preset.tier === "EARLY" || preset.tier === "PRIMARY" ? "EASY" : "MIXED"
    );
  };

  const handleApplyBlueprint = (bpId: string) => {
    const found = EXAM_BLUEPRINT_PRESETS.find((b) => b.id === bpId);
    if (!found) return;
    setBlueprintId(found.id);
    setCounts({ ...found.counts });
    setMarksPerType({ ...found.marksPerType });
    setDurationMinutes(found.durationMinutes);
    setIncludeAnswerLines(found.includeAnswerLines);
  };

  const resolveMatchingDbIds = (clsLabel: string, subLabel: string) => {
    const clsNorm = clsLabel.toLowerCase();
    const subNorm = subLabel.toLowerCase();
    const matchedClass =
      classes.find(
        (c) =>
          c.name.toLowerCase() === clsNorm ||
          c.name.toLowerCase().includes(String(selectedPreset.gradeNumber))
      ) || classes[0];
    const matchedSubject =
      matchedClass?.subjects?.find((s) =>
        s.name.toLowerCase().includes(subNorm)
      ) || matchedClass?.subjects?.[0];

    return {
      classId: matchedClass?.id || currentMetadata.classId || "",
      subjectId: matchedSubject?.id || currentMetadata.subjectId || "",
      subjectCode: matchedSubject?.code || currentMetadata.subjectCode || "",
    };
  };

  const handleApplyInstantSkeleton = () => {
    if (totalQuestions <= 0) {
      toast.error("Select at least 1 question count.");
      return;
    }

    const isBn = language === "BN";
    const isAr = language === "AR";
    const classDisplay = isAr
      ? selectedPreset.arLabel
      : isBn
      ? selectedPreset.bnLabel
      : selectedPreset.label;
    const dbMatch = resolveMatchingDbIds(selectedPreset.label, subjectName);

    const sections = buildInstantSkeletonSections({
      language,
      counts,
      marksPerType,
      includeAnswerLines,
    });

    dispatch({
      type: "IMPORT_EXTRACTED_PAPER",
      mode: "replace",
      designPreference: "keep-current",
      pageCountOverride: recommendedPages,
      stylePatch: {
        fontFamily: isAr ? "amiri" : isBn ? "noto-bengali" : "geist",
        optionLabelStyle: isAr
          ? "ARABIC_ABJAD"
          : isBn
          ? "BANGLA_KA"
          : "UPPER_ALPHA",
        textDirection: isAr ? "rtl" : "ltr",
        questionTextAlign: isAr ? "right" : "left",
        stemAlign: isAr ? "right" : "left",
        optionTextAlign: isAr ? "right" : "left",
        instructionAlign: isAr ? "right" : "left",
        numberSuffix: isBn ? "।" : ".",
      },
      metadataPatch: {
        title: `${classDisplay} - ${subjectName} (${examTitle || "Exam"})`,
        examTitle:
          examTitle ||
          (isAr
            ? "امتحان منتصف الفصل الدراسي — ٢٠٢٧"
            : isBn
            ? "শ্রেণি মূল্যায়ন পরীক্ষা — ২০২৭"
            : "Term Examination — 2027"),
        classId: dbMatch.classId,
        className: classDisplay,
        subjectId: dbMatch.subjectId,
        subjectName,
        subjectCode: dbMatch.subjectCode,
        chapterTag: topic,
        durationMinutes,
        targetFullMarks: Math.max(1, totalMarks),
        language,
        difficulty,
        instructions: isAr
          ? [
              "أجب عن جميع الأسئلة بوضوح وترتيب.",
              "الدرجات المخصصة لكل سؤال مكتوبة أمامه.",
            ]
          : isBn
          ? [
              "সকল প্রশ্নের উত্তর স্পষ্টাক্ষরে লেখো।",
              "ডানপাশে প্রতিটি প্রশ্নের মান দেওয়া আছে।",
            ]
          : [
              "Answer all questions neatly and clearly.",
              "Marks for each question are indicated in the right margin.",
            ],
      },
      sections,
    });

    toast.success(
      `${classDisplay} ${subjectName} blueprint loaded (${totalQuestions} questions, ${totalMarks} marks)!`
    );
    onOpenChange(false);
    onApplied?.();
  };

  const handleAiGeneratePaper = async () => {
    if (!subjectName.trim() || topic.trim().length < 2) {
      toast.error("Enter both Subject and Chapter/Topic first.");
      return;
    }
    if (totalQuestions <= 0) {
      toast.error("Select at least 1 question to generate.");
      return;
    }

    setIsGenerating(true);
    setStepIdx(0);
    try {
      const res = await fetch("/api/question-builder/quick-generate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(activeTenantId ? { "x-tenant-id": activeTenantId } : {}),
          ...(activeRole ? { "x-user-role": activeRole } : {}),
          ...(user?.id ? { "x-user-id": user.id } : {}),
          ...(user?.email ? { "x-user-email": user.email } : {}),
        },
        body: JSON.stringify({
          tenantId: activeTenantId,
          className:
            language === "AR"
              ? selectedPreset.arLabel
              : language === "BN"
              ? selectedPreset.bnLabel
              : selectedPreset.label,
          gradeNumber: selectedPreset.gradeNumber,
          subjectName: subjectName.trim(),
          examTitle: examTitle.trim() || undefined,
          topic: topic.trim(),
          language,
          difficulty,
          durationMinutes,
          includeAnswerLines,
          counts,
          marksPerType,
          additionalNotes: additionalNotes.trim() || undefined,
        }),
      });

      const payload = await res.json().catch(() => null);
      if (!res.ok || !payload?.success) {
        throw new Error(payload?.message || "Failed to generate exam paper.");
      }

      const generatedSections: PaperSection[] = payload.data?.sections || [];
      const metadataPatch: Partial<PaperMetadata> | undefined =
        payload.data?.metadataPatch;
      const pagesCount: number | undefined = payload.data?.recommendedPages;

      if (generatedSections.length === 0) {
        throw new Error("No questions were generated.");
      }

      const dbMatch = resolveMatchingDbIds(selectedPreset.label, subjectName);

      dispatch({
        type: "IMPORT_EXTRACTED_PAPER",
        mode: "replace",
        designPreference: "keep-current",
        pageCountOverride: pagesCount,
        metadataPatch: {
          ...(metadataPatch || {}),
          classId: dbMatch.classId,
          subjectId: dbMatch.subjectId,
          subjectCode: dbMatch.subjectCode,
        },
        sections: generatedSections,
      });

      toast.success(
        payload.message ||
          `${selectedPreset.label} ${subjectName} exam ready! You can edit, print, or save draft.`
      );
      onOpenChange(false);
      onApplied?.();
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Unable to generate quick question paper."
      );
    } finally {
      setIsGenerating(false);
      setStepIdx(0);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl max-h-[90vh] flex flex-col p-5 gap-4">
        <DialogHeader>
          <div className="flex flex-wrap items-center justify-between gap-2 pr-6">
            <div>
              <DialogTitle className="flex items-center gap-2 text-base">
                <span className="h-7 w-7 rounded-lg bg-primary/15 text-primary flex items-center justify-center">
                  <Wand2 className="h-4 w-4" />
                </span>
                Express Exam Maker (Class 1 – Class 12)
                <Badge className="text-[10px] font-bold bg-gradient-to-r from-primary to-sky-600 text-white border-0 gap-1">
                  <Sparkles className="h-2.5 w-2.5" />
                  1-Minute Builder
                </Badge>
              </DialogTitle>
              <DialogDescription className="mt-1">
                Pick any class from Class 1 to Class 12, choose a subject &amp;
                ready-made exam blueprint, and build a complete printable paper in
                seconds.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto space-y-4 pr-1">
          {/* Step 1: Class 1 - Class 12 Picker */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                1. Choose Class Level (KG / Class 1 to Class 12)
              </Label>
              <Badge variant="outline" className="text-[10px] font-semibold">
                {selectedPreset.label} ({selectedPreset.tier})
              </Badge>
            </div>
            <div className="grid grid-cols-4 sm:grid-cols-7 gap-1.5">
              {QUICK_CLASS_PRESETS.map((preset) => {
                const isSelected = selectedPreset.label === preset.label;
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => handleSelectClassPreset(preset)}
                    className={cn(
                      "rounded-lg border px-2 py-1.5 text-center text-[11px] font-semibold transition-all cursor-pointer",
                      isSelected
                        ? "border-primary bg-primary text-primary-foreground shadow-xs"
                        : "border-border bg-card hover:bg-muted text-foreground"
                    )}
                  >
                    {preset.label === "Nursery / KG" ? "KG / Play" : preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Step 2: Language, Subject Chips & Topic */}
          <div className="rounded-xl border border-border/80 bg-muted/20 p-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                2. Subject, Language &amp; Chapter Topic
              </Label>
              <div className="inline-flex items-center rounded-lg border border-border bg-background p-0.5">
                {(
                  [
                    { code: "EN", label: "English" },
                    { code: "BN", label: "বাংলা" },
                    { code: "AR", label: "العربية" },
                  ] as const
                ).map((langOpt) => (
                  <button
                    key={langOpt.code}
                    type="button"
                    onClick={() => {
                      setLanguage(langOpt.code);
                      const match = tierSubjects.find(
                        (s) =>
                          s.en === subjectName ||
                          s.bn === subjectName ||
                          s.ar === subjectName
                      );
                      if (match) {
                        setSubjectName(
                          langOpt.code === "AR"
                            ? match.ar || match.en
                            : langOpt.code === "BN"
                            ? match.bn
                            : match.en
                        );
                        setTopic(
                          langOpt.code === "AR"
                            ? match.defaultTopicAr || match.defaultTopicEn
                            : langOpt.code === "BN"
                            ? match.defaultTopicBn
                            : match.defaultTopicEn
                        );
                      }
                      if (langOpt.code === "AR") {
                        setExamTitle("امتحان منتصف الفصل الدراسي — ٢٠٢٧");
                      } else if (langOpt.code === "BN") {
                        setExamTitle("অর্ধবার্ষিক মূল্যায়ন পরীক্ষা — ২০২৭");
                      } else {
                        setExamTitle("First Term Examination — 2027");
                      }
                    }}
                    className={cn(
                      "h-6 px-2.5 rounded-md text-[11px] font-semibold transition-colors cursor-pointer",
                      language === langOpt.code
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {langOpt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Quick Subject Pills */}
            <div className="flex flex-wrap gap-1.5">
              {tierSubjects.map((sub) => {
                const subLabel =
                  language === "AR"
                    ? sub.ar || sub.en
                    : language === "BN"
                    ? sub.bn
                    : sub.en;
                const active = subjectName === subLabel;
                return (
                  <button
                    key={sub.en}
                    type="button"
                    onClick={() => {
                      setSubjectName(subLabel);
                      setTopic(
                        language === "AR"
                          ? sub.defaultTopicAr || sub.defaultTopicEn
                          : language === "BN"
                          ? sub.defaultTopicBn
                          : sub.defaultTopicEn
                      );
                    }}
                    className={cn(
                      "rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-colors cursor-pointer",
                      active
                        ? "border-primary bg-primary/12 text-primary font-semibold"
                        : "border-border bg-card hover:bg-muted text-muted-foreground"
                    )}
                  >
                    {subLabel}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
              <div className="sm:col-span-4 space-y-1">
                <Label className="text-[11px]">Subject Name</Label>
                <Input
                  value={subjectName}
                  onChange={(e) => setSubjectName(e.target.value)}
                  placeholder="e.g. Mathematics"
                  className="h-8 text-xs bg-card"
                />
              </div>
              <div className="sm:col-span-5 space-y-1">
                <Label className="text-[11px]">Chapter / Syllabus Topic</Label>
                <Input
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder="e.g. Addition, Fractions, Verbs..."
                  className="h-8 text-xs bg-card"
                />
              </div>
              <div className="sm:col-span-3 space-y-1">
                <Label className="text-[11px]">Difficulty</Label>
                <ShadcnSelect
                  value={difficulty}
                  onValueChange={(v) => setDifficulty(v as QuestionDifficulty)}
                  options={[
                    { value: "EASY", label: "Easy (Primary)" },
                    { value: "MEDIUM", label: "Medium" },
                    { value: "HARD", label: "Hard" },
                    { value: "MIXED", label: "Mixed" },
                  ]}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
              <div className="sm:col-span-8 space-y-1">
                <Label className="text-[11px]">Exam Heading</Label>
                <Input
                  value={examTitle}
                  onChange={(e) => setExamTitle(e.target.value)}
                  placeholder="e.g. First Term Examination — 2027"
                  className="h-8 text-xs bg-card"
                />
              </div>
              <div className="sm:col-span-4 space-y-1">
                <Label className="text-[11px]">Duration (Mins)</Label>
                <Input
                  type="number"
                  min={10}
                  max={360}
                  value={durationMinutes}
                  onChange={(e) =>
                    setDurationMinutes(Math.max(10, Number(e.target.value) || 60))
                  }
                  className="h-8 text-xs bg-card"
                />
              </div>
            </div>
          </div>

          {/* Step 3: Exam Blueprints + Question Counts */}
          <div className="space-y-2.5">
            <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              3. Pick a Ready-Made Exam Pattern (Or Customize Counts)
            </Label>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {EXAM_BLUEPRINT_PRESETS.map((bp) => {
                const isActive = blueprintId === bp.id;
                const isRecommended = bp.recommendedTiers.includes(
                  selectedPreset.tier
                );
                return (
                  <button
                    key={bp.id}
                    type="button"
                    onClick={() => handleApplyBlueprint(bp.id)}
                    className={cn(
                      "rounded-xl border p-2.5 text-left transition-all cursor-pointer flex flex-col justify-between gap-1",
                      isActive
                        ? "border-primary bg-primary/[0.06] ring-1 ring-primary/35"
                        : "border-border bg-card hover:bg-muted/40"
                    )}
                  >
                    <div className="flex items-start justify-between gap-1.5">
                      <span className="text-xs font-bold text-foreground leading-tight">
                        {bp.name}
                      </span>
                      {isActive && (
                        <Check className="h-3.5 w-3.5 text-primary shrink-0" />
                      )}
                    </div>
                    <p className="text-[10px] text-muted-foreground leading-snug">
                      {bp.subtitle}
                    </p>
                    {isRecommended && (
                      <Badge
                        variant="outline"
                        className="w-fit text-[9px] font-semibold bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 mt-0.5"
                      >
                        Recommended for {selectedPreset.label}
                      </Badge>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Fine-tune Question Type Counts & Marks */}
            <div className="rounded-xl border border-border/80 bg-card p-3 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-foreground flex items-center gap-1.5">
                  <Layers className="h-3.5 w-3.5 text-primary" />
                  Question Counts &amp; Auto Marks
                </span>
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="text-[10px] font-bold">
                    {totalQuestions} Questions
                  </Badge>
                  <Badge className="text-[10px] font-bold bg-primary text-primary-foreground">
                    Total: {totalMarks} Marks
                  </Badge>
                  <Badge variant="outline" className="text-[10px] font-semibold gap-1">
                    <Clock className="h-2.5 w-2.5" />
                    {durationMinutes}m &bull; {recommendedPages}p
                  </Badge>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
                {QUESTION_COUNT_FIELDS.map(({ key, label }) => (
                  <div
                    key={key}
                    className="rounded-lg border border-border/70 bg-muted/20 p-2 space-y-1"
                  >
                    <div className="text-[10px] font-semibold text-foreground truncate">
                      {label}
                    </div>
                    <div className="grid grid-cols-2 gap-1">
                      <div>
                        <span className="text-[8px] uppercase text-muted-foreground block">
                          Qty
                        </span>
                        <Input
                          type="number"
                          min={0}
                          max={40}
                          value={counts[key]}
                          onChange={(e) => {
                            setBlueprintId("custom");
                            setCounts((prev) => ({
                              ...prev,
                              [key]: Math.max(0, Number(e.target.value) || 0),
                            }));
                          }}
                          className="h-7 text-xs px-1.5 bg-background text-center"
                        />
                      </div>
                      <div>
                        <span className="text-[8px] uppercase text-muted-foreground block">
                          Mrk
                        </span>
                        <Input
                          type="number"
                          step="0.5"
                          min={0.5}
                          max={30}
                          value={marksPerType[key]}
                          onChange={(e) =>
                            setMarksPerType((prev) => ({
                              ...prev,
                              [key]: Math.max(0.5, Number(e.target.value) || 1),
                            }))
                          }
                          className="h-7 text-xs px-1.5 bg-background text-center"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-border/50">
                <div className="flex items-center gap-2">
                  <Switch
                    checked={includeAnswerLines}
                    onCheckedChange={setIncludeAnswerLines}
                  />
                  <span className="text-[11px] font-medium text-foreground">
                    Add ruled student writing lines under Short / Long questions
                    (Class 1–5 Worksheet mode)
                  </span>
                </div>
              </div>

              <div className="space-y-1">
                <Label className="text-[10px] text-muted-foreground">
                  Special Teacher Instructions for AI (Optional)
                </Label>
                <Textarea
                  rows={2}
                  value={additionalNotes}
                  onChange={(e) => setAdditionalNotes(e.target.value)}
                  placeholder="e.g. Focus on word problems from Chapter 3, keep English words simple for Class 1..."
                  className="text-xs"
                />
              </div>
            </div>
          </div>

          {isGenerating && (
            <div className="rounded-xl border border-primary/30 bg-primary/[0.06] px-3.5 py-2.5 flex items-center gap-3">
              <Loader2 className="h-4.5 w-4.5 text-primary animate-spin shrink-0" />
              <div className="min-w-0">
                <p className="text-xs font-bold text-foreground">
                  Creating {selectedPreset.label} — {subjectName} Exam
                </p>
                <p className="text-[11px] text-muted-foreground truncate">
                  {PROGRESS_MESSAGES[stepIdx]}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Footer Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-border/80">
          <Button
            type="button"
            variant="outline"
            disabled={isGenerating}
            onClick={handleApplyInstantSkeleton}
            className="h-9 px-3.5 rounded-xl text-xs font-semibold gap-1.5 cursor-pointer"
          >
            <Zap className="h-3.5 w-3.5 text-amber-600" />
            Instant Blank Structure (0s)
          </Button>

          <Button
            type="button"
            disabled={isGenerating}
            onClick={handleAiGeneratePaper}
            className="h-9 px-5 rounded-xl text-xs font-bold gap-2 cursor-pointer shadow-sm"
          >
            {isGenerating ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            {isGenerating
              ? "Generating Complete Exam..."
              : `AI Build ${selectedPreset.label} Paper (${totalMarks} Marks)`}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
