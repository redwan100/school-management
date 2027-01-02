"use client";

import { useMemo, useState } from "react";
import { CheckCircle2, FileText, Loader2, Save, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ShadcnSelect } from "@/components/ui/form-field";
import { Switch } from "@/components/ui/switch";
import type { PaperMetadata, QuestionPaperDocument } from "../types/paper.types";
import { formatMarksValue } from "../utils/marks-calculator";

interface ClassOptionItem {
  id: string;
  name: string;
  subjects?: Array<{ id: string; name: string; code?: string | null }>;
}

interface FinalizePaperDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: "FINALIZED" | "DRAFT";
  document: QuestionPaperDocument;
  computedTotalMarks: number;
  classes: ClassOptionItem[];
  isSaving: boolean;
  onConfirmSave: (
    targetStatus: "FINALIZED" | "DRAFT",
    metadataPatch: Partial<PaperMetadata>,
    openListAfter?: boolean
  ) => Promise<void>;
}

function FinalizePaperForm({
  mode,
  document,
  computedTotalMarks,
  classes,
  isSaving,
  onOpenChange,
  onConfirmSave,
}: Omit<FinalizePaperDialogProps, "open">) {
  const [title, setTitle] = useState(document.metadata.title || "");
  const [chapterTag, setChapterTag] = useState(document.metadata.chapterTag || "");
  const [classId, setClassId] = useState(document.metadata.classId || "");
  const [subjectId, setSubjectId] = useState(document.metadata.subjectId || "");
  const [syncExamHeading, setSyncExamHeading] = useState(false);
  const [openListAfter, setOpenListAfter] = useState(mode === "FINALIZED");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const selectedClass = useMemo(
    () => classes.find((c) => c.id === classId),
    [classes, classId]
  );

  const subjectOptions = useMemo(
    () =>
      (selectedClass?.subjects || []).map((s) => ({
        value: s.id,
        label: s.code ? `${s.name} (${s.code})` : s.name,
      })),
    [selectedClass]
  );

  const totalQuestions = useMemo(
    () =>
      document.sections.reduce(
        (sum, sec) => sum + (sec.items?.length || 0),
        0
      ),
    [document.sections]
  );

  const selectedSubjectObj = useMemo(
    () => selectedClass?.subjects?.find((s) => s.id === subjectId),
    [selectedClass, subjectId]
  );

  const suggestedTitle = useMemo(() => {
    const clsName = selectedClass?.name || document.metadata.className || "Class";
    const subName = selectedSubjectObj?.name || document.metadata.subjectName || "Subject";
    const exam = document.metadata.examTitle || "Exam";
    return `${clsName} — ${subName} (${exam})`.slice(0, 180);
  }, [
    document.metadata.className,
    document.metadata.examTitle,
    document.metadata.subjectName,
    selectedClass?.name,
    selectedSubjectObj?.name,
  ]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setErrorMsg("Please enter a Paper Title before saving.");
      return;
    }
    if (!classId || !subjectId) {
      setErrorMsg("Please select both Class and Subject.");
      return;
    }
    setErrorMsg(null);

    const nextClassName = selectedClass?.name || document.metadata.className;
    const nextSubjectName = selectedSubjectObj?.name || document.metadata.subjectName;
    const nextSubjectCode =
      selectedSubjectObj?.code !== undefined
        ? selectedSubjectObj.code || ""
        : document.metadata.subjectCode || "";

    await onConfirmSave(
      mode,
      {
        title: trimmedTitle,
        chapterTag: chapterTag.trim(),
        classId,
        className: nextClassName,
        subjectId,
        subjectName: nextSubjectName,
        subjectCode: nextSubjectCode,
        ...(syncExamHeading ? { examTitle: trimmedTitle } : {}),
      },
      mode === "FINALIZED" ? openListAfter : false
    );
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2 text-base">
          {mode === "FINALIZED" ? (
            <CheckCircle2 className="h-4.5 w-4.5 text-emerald-600 dark:text-emerald-400" />
          ) : (
            <Save className="h-4.5 w-4.5 text-primary" />
          )}
          {mode === "FINALIZED"
            ? "Finalize & Save Question Paper"
            : "Save Question Paper Draft"}
        </DialogTitle>
        <DialogDescription>
          {mode === "FINALIZED"
            ? "Give this finalized question paper a clear title. It will be stored in your dedicated Finalized Question Papers table so you can search, filter, sort, print, or edit it anytime."
            : "Save this question paper with a title so you can resume editing from Drafts later."}
        </DialogDescription>
      </DialogHeader>

      <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-border/70 bg-muted/30 px-3 py-2 text-xs">
        <FileText className="h-3.5 w-3.5 text-primary shrink-0" />
        <Badge variant="outline" className="text-[10px] font-semibold bg-background">
          {document.sections.length}{" "}
          {document.sections.length === 1 ? "Section" : "Sections"}
        </Badge>
        <Badge variant="outline" className="text-[10px] font-semibold bg-background">
          {totalQuestions} {totalQuestions === 1 ? "Question" : "Questions"}
        </Badge>
        <Badge variant="outline" className="text-[10px] font-semibold bg-background">
          {formatMarksValue(computedTotalMarks)} /{" "}
          {formatMarksValue(document.metadata.targetFullMarks)} Marks
        </Badge>
        <Badge variant="outline" className="text-[10px] font-semibold bg-background">
          {document.metadata.language === "AR"
            ? "العربية (Arabic)"
            : document.metadata.language === "BN"
            ? "বাংলা"
            : "English"}
        </Badge>
      </div>

      <div className="space-y-3">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <Label htmlFor="qpb-save-title" className="text-xs font-semibold">
              Question Paper Title <span className="text-destructive">*</span>
            </Label>
            <button
              type="button"
              onClick={() => setTitle(suggestedTitle)}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary hover:underline cursor-pointer"
            >
              <Sparkles className="h-3 w-3" />
              Use Suggested Title
            </button>
          </div>
          <Input
            id="qpb-save-title"
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Class 10 Mathematics — Midterm 2027 (Set A)"
            className="h-9 text-xs sm:text-sm"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div className="space-y-1">
            <Label className="text-xs font-semibold">
              Class <span className="text-destructive">*</span>
            </Label>
            <ShadcnSelect
              value={classId}
              onValueChange={(nextClsId) => {
                setClassId(nextClsId);
                const nextCls = classes.find((c) => c.id === nextClsId);
                const nextFirstSub = nextCls?.subjects?.[0];
                setSubjectId(nextFirstSub?.id || "");
              }}
              options={classes.map((c) => ({ value: c.id, label: c.name }))}
              placeholder="Select Class"
            />
          </div>

          <div className="space-y-1">
            <Label className="text-xs font-semibold">
              Subject <span className="text-destructive">*</span>
            </Label>
            <ShadcnSelect
              value={subjectId}
              onValueChange={setSubjectId}
              options={subjectOptions}
              placeholder="Select Subject"
            />
          </div>
        </div>

        <div className="space-y-1">
          <Label htmlFor="qpb-save-topic" className="text-xs font-semibold">
            Topic / Chapter Tag (Optional)
          </Label>
          <Input
            id="qpb-save-topic"
            value={chapterTag}
            onChange={(e) => setChapterTag(e.target.value)}
            placeholder="e.g. Chapter 1–3, Algebra & Trigonometry"
            className="h-9 text-xs"
          />
        </div>

        <div className="space-y-2 pt-1 border-t border-border/60">
          <div className="flex items-center justify-between gap-3">
            <Label className="text-xs font-medium text-muted-foreground cursor-pointer">
              Sync this title into Paper Exam Heading
            </Label>
            <Switch
              checked={syncExamHeading}
              onCheckedChange={setSyncExamHeading}
            />
          </div>

          {mode === "FINALIZED" && (
            <div className="flex items-center justify-between gap-3">
              <Label className="text-xs font-medium text-muted-foreground cursor-pointer">
                Open Finalized Question Papers list after saving
              </Label>
              <Switch
                checked={openListAfter}
                onCheckedChange={setOpenListAfter}
              />
            </div>
          )}
        </div>

        {errorMsg && (
          <p className="text-xs font-medium text-destructive">{errorMsg}</p>
        )}
      </div>

      <DialogFooter className="gap-2">
        <Button
          type="button"
          variant="outline"
          onClick={() => onOpenChange(false)}
          disabled={isSaving}
          className="h-9 text-xs cursor-pointer"
        >
          Cancel
        </Button>
        <Button
          type="submit"
          disabled={isSaving}
          className="h-9 px-4 text-xs font-semibold gap-1.5 cursor-pointer"
        >
          {isSaving ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : mode === "FINALIZED" ? (
            <CheckCircle2 className="h-3.5 w-3.5" />
          ) : (
            <Save className="h-3.5 w-3.5" />
          )}
          {mode === "FINALIZED" ? "Save & Finalize" : "Save Draft"}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function FinalizePaperDialog({
  open,
  onOpenChange,
  mode,
  document,
  computedTotalMarks,
  classes,
  isSaving,
  onConfirmSave,
}: FinalizePaperDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg p-5">
        {open && (
          <FinalizePaperForm
            key={`${mode}-${document.metadata.paperId || "new"}-${document.updatedAtIso}`}
            mode={mode}
            document={document}
            computedTotalMarks={computedTotalMarks}
            classes={classes}
            isSaving={isSaving}
            onOpenChange={onOpenChange}
            onConfirmSave={onConfirmSave}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
