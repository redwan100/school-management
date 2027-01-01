"use client";

import { useMemo, useState } from "react";
import {
  CheckCircle2,
  Clock,
  FileEdit,
  FilePlus2,
  FileText,
  Pencil,
  Search,
} from "lucide-react";
import { IcTwotoneDelete } from "@/components/icons/TrashDuoIcon";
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
import type { BuilderPaperRecord } from "../types/paper.types";
import { cn } from "@/lib/utils";

interface SavedDraftsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  papers: BuilderPaperRecord[];
  activePaperId?: string | null;
  isLoading?: boolean;
  onEditPaper: (paper: BuilderPaperRecord) => void;
  onDeletePaper: (paper: BuilderPaperRecord) => void;
  onCreateNew: () => void;
}

type StatusFilter = "DRAFT" | "ALL" | "FINALIZED";

export function SavedDraftsDialog({
  open,
  onOpenChange,
  papers,
  activePaperId,
  isLoading,
  onEditPaper,
  onDeletePaper,
  onCreateNew,
}: SavedDraftsDialogProps) {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("DRAFT");
  const [searchQuery, setSearchQuery] = useState("");

  const counts = useMemo(() => {
    const draft = papers.filter((p) => p.status === "DRAFT").length;
    const finalized = papers.filter((p) => p.status === "FINALIZED").length;
    return {
      draft,
      finalized,
      all: papers.length,
    };
  }, [papers]);

  const filteredPapers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return papers.filter((paper) => {
      if (statusFilter !== "ALL" && paper.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      const hay = [
        paper.title,
        paper.topic,
        paper.gradeLevel?.name,
        paper.subject?.name,
        paper.subject?.code,
        paper.document?.metadata?.examTitle,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [papers, searchQuery, statusFilter]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-[85vh] flex flex-col p-5 gap-4">
        <DialogHeader>
          <div className="flex flex-wrap items-center justify-between gap-2 pr-6">
            <div>
              <DialogTitle className="flex items-center gap-2 text-base">
                <FileEdit className="h-4.5 w-4.5 text-primary" />
                Saved Drafts &amp; Question Papers
                <Badge
                  variant="outline"
                  className="text-[11px] font-bold bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/30"
                >
                  {counts.draft} {counts.draft === 1 ? "Draft" : "Drafts"}
                </Badge>
              </DialogTitle>
              <DialogDescription className="mt-1">
                View all saved draft and finalized papers. Click Edit to load any paper
                into the builder or Delete to remove it permanently.
              </DialogDescription>
            </div>
            <Button
              type="button"
              size="sm"
              onClick={() => {
                onCreateNew();
                onOpenChange(false);
              }}
              className="h-8 px-3 rounded-lg text-xs font-semibold gap-1.5 cursor-pointer shrink-0"
            >
              <FilePlus2 className="h-3.5 w-3.5" />
              New Paper
            </Button>
          </div>
        </DialogHeader>

        {/* Filter Tabs & Search */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center rounded-lg border border-border bg-muted/40 p-0.5">
            {(
              [
                { key: "DRAFT", label: `Drafts (${counts.draft})` },
                { key: "ALL", label: `All (${counts.all})` },
                { key: "FINALIZED", label: `Finalized (${counts.finalized})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setStatusFilter(tab.key)}
                className={cn(
                  "h-7 px-2.5 rounded-md text-xs font-semibold transition-colors cursor-pointer",
                  statusFilter === tab.key
                    ? "bg-card text-foreground shadow-2xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search title, class, subject..."
              className="h-8 pl-8 text-xs"
            />
          </div>
        </div>

        {/* Draft / Paper List */}
        <div className="flex-1 overflow-y-auto space-y-2 pr-1 min-h-[240px]">
          {isLoading ? (
            <div className="rounded-xl border border-dashed border-border p-8 text-center text-xs text-muted-foreground">
              Loading saved drafts...
            </div>
          ) : filteredPapers.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border p-8 text-center space-y-1.5">
              <FileText className="h-7 w-7 text-muted-foreground/60 mx-auto" />
              <p className="text-sm font-semibold text-foreground">
                {statusFilter === "DRAFT"
                  ? "No saved drafts found"
                  : "No saved question papers match"}
              </p>
              <p className="text-xs text-muted-foreground">
                {searchQuery
                  ? "Try clearing your search query or switch filter tab."
                  : 'Click "Save Draft" in the builder toolbar to store a draft here.'}
              </p>
            </div>
          ) : (
            filteredPapers.map((paper) => {
              const isCurrent = activePaperId === paper.id;
              const isDraft = paper.status === "DRAFT";
              const totalQs = (paper.document?.sections || []).reduce(
                (sum, sec) => sum + (sec.items?.length || 0),
                0
              );
              const updatedLabel = new Date(paper.updatedAt).toLocaleString(
                undefined,
                {
                  month: "short",
                  day: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                }
              );

              return (
                <div
                  key={paper.id}
                  className={cn(
                    "rounded-xl border p-3 transition-colors flex flex-wrap sm:flex-nowrap items-center justify-between gap-3",
                    isCurrent
                      ? "border-primary/50 bg-primary/[0.04]"
                      : "border-border bg-card hover:bg-muted/30"
                  )}
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h4 className="text-xs sm:text-sm font-bold text-foreground truncate max-w-[280px]">
                        {paper.title}
                      </h4>
                      <Badge
                        variant="outline"
                        className={cn(
                          "text-[10px] font-semibold px-1.5 py-0 h-5",
                          isDraft
                            ? "bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/35"
                            : "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/35"
                        )}
                      >
                        {isDraft ? (
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-2.5 w-2.5" />
                            Draft
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1">
                            <CheckCircle2 className="h-2.5 w-2.5" />
                            Finalized
                          </span>
                        )}
                      </Badge>
                      {isCurrent && (
                        <Badge className="text-[10px] px-1.5 py-0 h-5 bg-primary text-primary-foreground">
                          Editing Now
                        </Badge>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-muted-foreground">
                      <span>{paper.gradeLevel?.name || "Class"}</span>
                      <span>&bull;</span>
                      <span>
                        {paper.subject?.name || "Subject"}
                        {paper.subject?.code ? ` (${paper.subject.code})` : ""}
                      </span>
                      <span>&bull;</span>
                      <span>{paper.totalMarks} Marks</span>
                      <span>&bull;</span>
                      <span>{totalQs} Questions</span>
                      <span>&bull;</span>
                      <span>Updated {updatedLabel}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <Button
                      type="button"
                      variant={isCurrent ? "outline" : "default"}
                      size="sm"
                      onClick={() => {
                        onEditPaper(paper);
                        onOpenChange(false);
                      }}
                      className="h-8 px-2.5 rounded-lg text-xs font-semibold gap-1.5 cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      {isCurrent ? "Open" : "Edit"}
                    </Button>

                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => onDeletePaper(paper)}
                      className="h-8 w-8 rounded-lg text-destructive hover:bg-destructive/10 cursor-pointer"
                      title={`Delete "${paper.title}"`}
                    >
                      <IcTwotoneDelete className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
