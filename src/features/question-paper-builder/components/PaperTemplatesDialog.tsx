"use client";

import { useMemo, useState } from "react";
import { BookOpen, CheckCircle2, LayoutGrid, Search } from "lucide-react";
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
import type { PaperMetadata, QuestionPaperDocument } from "../types/paper.types";
import {
  RESEARCHED_PAPER_TEMPLATES,
  type ResearchedPaperTemplate,
} from "../utils/paper-templates";
import { cn } from "@/lib/utils";

interface ClassOptionItem {
  id: string;
  name: string;
  subjects?: Array<{ id: string; name: string; code?: string | null }>;
}

interface PaperTemplatesDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  classes: ClassOptionItem[];
  currentMetadata: PaperMetadata;
  onLoadTemplate: (doc: QuestionPaperDocument) => void;
}

const CLASS_FILTER_PILLS: Array<{ value: number | "ALL"; label: string }> = [
  { value: "ALL", label: "All Classes" },
  { value: 0, label: "Special Layouts" },
  ...Array.from({ length: 12 }, (_, idx) => ({
    value: idx + 1,
    label: `Class ${idx + 1}`,
  })),
];

export function PaperTemplatesDialog({
  open,
  onOpenChange,
  classes,
  currentMetadata,
  onLoadTemplate,
}: PaperTemplatesDialogProps) {
  const [selectedClass, setSelectedClass] = useState<number | "ALL">(1);
  const [selectedSubject, setSelectedSubject] = useState<string>("ALL");
  const [langFilter, setLangFilter] = useState<"ALL" | "EN" | "BN" | "AR">("ALL");
  const [search, setSearch] = useState("");

  const availableSubjectsForFilter = useMemo(() => {
    const matching = RESEARCHED_PAPER_TEMPLATES.filter((t) =>
      selectedClass === "ALL" ? true : t.classNumber === selectedClass
    );
    const unique = Array.from(new Set(matching.map((t) => t.subject)));
    return unique;
  }, [selectedClass]);

  const filteredTemplates = useMemo(() => {
    const q = search.trim().toLowerCase();
    return RESEARCHED_PAPER_TEMPLATES.filter((tpl) => {
      if (selectedClass !== "ALL" && tpl.classNumber !== selectedClass) return false;
      if (selectedSubject !== "ALL" && tpl.subject !== selectedSubject) return false;
      if (langFilter !== "ALL" && tpl.language !== langFilter) return false;
      if (!q) return true;
      return [
        tpl.name,
        tpl.subject,
        tpl.gradeRange,
        tpl.description,
        tpl.badge,
      ]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [langFilter, search, selectedClass, selectedSubject]);

  const handleApplyTemplate = (tpl: ResearchedPaperTemplate) => {
    const matchedClass =
      classes.find(
        (c) =>
          (tpl.classNumber > 0 && c.name.includes(String(tpl.classNumber))) ||
          c.name.toLowerCase() === tpl.classLabel.toLowerCase()
      ) || classes[0];
    const subLower = tpl.subject.toLowerCase();
    const matchedSub =
      matchedClass?.subjects?.find((s) =>
        s.name.toLowerCase().includes(subLower)
      ) || matchedClass?.subjects?.[0];

    const built = tpl.build({
      schoolName: currentMetadata.schoolName,
      schoolAddress: currentMetadata.schoolAddress,
      schoolLogoUrl: currentMetadata.schoolLogoUrl,
      classId: matchedClass?.id || currentMetadata.classId || "",
      subjectId: matchedSub?.id || currentMetadata.subjectId || "",
    });
    onLoadTemplate(built);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-4xl max-h-[90vh] flex flex-col p-5 gap-3.5">
        <DialogHeader>
          <div className="pr-6">
            <DialogTitle className="flex flex-wrap items-center gap-2 text-base">
              <LayoutGrid className="h-4.5 w-4.5 text-primary" />
              Class 1–12 All-Subject Exam Templates
              <Badge variant="outline" className="text-[10px] font-bold">
                {RESEARCHED_PAPER_TEMPLATES.length} Ready Templates
              </Badge>
            </DialogTitle>
            <DialogDescription className="mt-1">
              Select Class 1 to Class 12 and any subject to instantly load a full
              ready-to-edit question paper template into the builder.
            </DialogDescription>
          </div>
        </DialogHeader>

        {/* Class 1–12 Filter Bar */}
        <div className="flex flex-wrap gap-1.5">
          {CLASS_FILTER_PILLS.map((pill) => (
            <button
              key={String(pill.value)}
              type="button"
              onClick={() => {
                setSelectedClass(pill.value);
                setSelectedSubject("ALL");
              }}
              className={cn(
                "px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition-colors cursor-pointer",
                selectedClass === pill.value
                  ? "border-primary bg-primary text-primary-foreground shadow-2xs"
                  : "border-border bg-card hover:bg-muted text-foreground"
              )}
            >
              {pill.label}
            </button>
          ))}
        </div>

        {/* Subject Pills + Language + Search */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-1 border-b border-border/60">
          <div className="flex flex-wrap items-center gap-1">
            <button
              type="button"
              onClick={() => setSelectedSubject("ALL")}
              className={cn(
                "px-2 py-0.5 rounded-full border text-[10px] font-semibold cursor-pointer",
                selectedSubject === "ALL"
                  ? "border-primary bg-primary/12 text-primary"
                  : "border-border bg-muted/40 text-muted-foreground hover:text-foreground"
              )}
            >
              All Subjects
            </button>
            {availableSubjectsForFilter.map((sub) => (
              <button
                key={sub}
                type="button"
                onClick={() => setSelectedSubject(sub)}
                className={cn(
                  "px-2 py-0.5 rounded-full border text-[10px] font-semibold cursor-pointer",
                  selectedSubject === sub
                    ? "border-primary bg-primary/12 text-primary"
                    : "border-border bg-muted/40 text-muted-foreground hover:text-foreground"
                )}
              >
                {sub}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center rounded-lg border border-border bg-muted/40 p-0.5">
              {(
                [
                  { key: "ALL", label: "All" },
                  { key: "EN", label: "EN" },
                  { key: "BN", label: "বাংলা" },
                  { key: "AR", label: "العربية" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setLangFilter(tab.key)}
                  className={cn(
                    "h-6 px-2 rounded-md text-[11px] font-semibold transition-colors cursor-pointer",
                    langFilter === tab.key
                      ? "bg-card text-foreground shadow-2xs"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="relative w-48">
              <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search template..."
                className="h-7 pl-8 text-xs"
              />
            </div>
          </div>
        </div>

        {/* Matching Templates Grid */}
        <div className="flex-1 overflow-y-auto grid grid-cols-1 md:grid-cols-2 gap-3 pr-1 min-h-[260px]">
          {filteredTemplates.map((tpl) => (
            <div
              key={tpl.id}
              className="rounded-xl border border-border bg-card p-3.5 flex flex-col justify-between gap-2.5 hover:border-primary/45 transition-colors"
            >
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <Badge
                    variant="outline"
                    className="text-[10px] font-semibold bg-primary/10 text-primary border-primary/25"
                  >
                    {tpl.gradeRange} &bull; {tpl.subject}
                  </Badge>
                  <Badge
                    variant="outline"
                    className="text-[9px] font-semibold text-muted-foreground"
                  >
                    {tpl.badge}
                  </Badge>
                </div>

                <h4 className="text-sm font-bold text-foreground flex items-center gap-1.5">
                  <BookOpen className="h-3.5 w-3.5 text-primary shrink-0" />
                  {tpl.name}
                </h4>

                <p className="text-[11px] text-muted-foreground leading-relaxed">
                  {tpl.description}
                </p>
              </div>

              <Button
                type="button"
                size="sm"
                onClick={() => handleApplyTemplate(tpl)}
                className="w-full h-8 rounded-lg text-xs font-semibold gap-1.5 cursor-pointer"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Use Template
              </Button>
            </div>
          ))}

          {filteredTemplates.length === 0 && (
            <div className="col-span-full rounded-xl border border-dashed border-border p-8 text-center text-xs text-muted-foreground">
              No templates match your current filter. Click &ldquo;All Classes&rdquo; or
              &ldquo;All Subjects&rdquo; to browse all {RESEARCHED_PAPER_TEMPLATES.length}{" "}
              templates.
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
