"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { useAppSelector } from "@/redux/hooks";
import {
  useCreateBuilderPaperMutation,
  useDeleteBuilderPaperMutation,
  useGetBuilderPapersQuery,
  useGetClassesQuery,
  useSaveBuilderPaperMutation,
} from "@/redux/api/baseApi";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { KubaiDuotonePrinter } from "@/components/icons/PrinterDuoIcon";
import { IcTwotoneDelete } from "@/components/icons/TrashDuoIcon";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ShadcnSelect } from "@/components/ui/form-field";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  ArrowLeft,
  ArrowUpDown,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  FileEdit,
  FilePlus2,
  FileSpreadsheet,
  FilterX,
  MoreVertical,
  Pencil,
  Search,
} from "lucide-react";
import type { BuilderPaperRecord, QuestionPaperDocument } from "../types/paper.types";
import { cn } from "@/lib/utils";

interface ClassOption {
  id: string;
  name: string;
  subjects?: Array<{ id: string; name: string; code?: string | null }>;
}

interface FinalizedPapersLibraryProps {
  /** When used inside QuestionPaperBuilderWorkspace, callbacks run inline instead of router navigation */
  embedded?: boolean;
  activePaperId?: string | null;
  onEditPaper?: (paper: BuilderPaperRecord) => void;
  onPrintPaper?: (paper: BuilderPaperRecord) => void;
  onCreateNew?: () => void;
  onBackToBuilder?: () => void;
}

type SortKey =
  | "UPDATED_DESC"
  | "UPDATED_ASC"
  | "TITLE_ASC"
  | "TITLE_DESC"
  | "MARKS_DESC"
  | "MARKS_ASC"
  | "QUESTIONS_DESC"
  | "DURATION_DESC";

type StatusView = "FINALIZED" | "ALL" | "DRAFT";

function getQuestionCount(paper: BuilderPaperRecord): number {
  return (paper.document?.sections || []).reduce(
    (sum, sec) => sum + (sec.items?.length || 0),
    0
  );
}

function getSectionCount(paper: BuilderPaperRecord): number {
  return (paper.document?.sections || []).length;
}

export function FinalizedPapersLibrary({
  embedded = false,
  activePaperId,
  onEditPaper,
  onPrintPaper,
  onCreateNew,
  onBackToBuilder,
}: FinalizedPapersLibraryProps) {
  const router = useRouter();
  const { activeTenantId } = useAppSelector((state) => state.auth);

  const { data: classesResponse } = useGetClassesQuery({ tenantId: activeTenantId });
  const {
    data: papersResponse,
    isLoading,
    refetch,
  } = useGetBuilderPapersQuery({ tenantId: activeTenantId });
  const [createPaper, { isLoading: isCloning }] = useCreateBuilderPaperMutation();
  const [savePaper, { isLoading: isUpdatingStatus }] = useSaveBuilderPaperMutation();
  const [deletePaper, { isLoading: isDeleting }] = useDeleteBuilderPaperMutation();

  const classes: ClassOption[] = useMemo(
    () => classesResponse?.data || [],
    [classesResponse?.data]
  );
  const allPapers: BuilderPaperRecord[] = useMemo(
    () => papersResponse?.data || [],
    [papersResponse?.data]
  );

  // Filters, search & sorting state
  const [statusView, setStatusView] = useState<StatusView>("FINALIZED");
  const [searchQuery, setSearchQuery] = useState("");
  const [classFilter, setClassFilter] = useState("ALL");
  const [subjectFilter, setSubjectFilter] = useState("ALL");
  const [languageFilter, setLanguageFilter] = useState("ALL");
  const [difficultyFilter, setDifficultyFilter] = useState("ALL");
  const [setCodeFilter, setSetCodeFilter] = useState("ALL");
  const [sortBy, setSortBy] = useState<SortKey>("UPDATED_DESC");
  const [pageSize, setPageSize] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; title: string } | null>(
    null
  );

  const counts = useMemo(() => {
    const finalized = allPapers.filter((p) => p.status === "FINALIZED").length;
    const draft = allPapers.filter((p) => p.status === "DRAFT").length;
    return { finalized, draft, all: allPapers.length };
  }, [allPapers]);

  // Class dropdown options (union of API classes + classes referenced in saved papers)
  const classOptions = useMemo(() => {
    const map = new Map<string, string>();
    classes.forEach((c) => map.set(c.id, c.name));
    allPapers.forEach((p) => {
      if (p.classId && p.gradeLevel?.name) {
        map.set(p.classId, p.gradeLevel.name);
      }
    });
    return [
      { value: "ALL", label: "All Classes" },
      ...Array.from(map.entries()).map(([id, name]) => ({ value: id, label: name })),
    ];
  }, [allPapers, classes]);

  // Subject dropdown options (filtered by selected class if chosen)
  const subjectOptions = useMemo(() => {
    const map = new Map<string, string>();
    if (classFilter !== "ALL") {
      const cls = classes.find((c) => c.id === classFilter);
      (cls?.subjects || []).forEach((s) =>
        map.set(s.id, s.code ? `${s.name} (${s.code})` : s.name)
      );
      allPapers
        .filter((p) => p.classId === classFilter && p.subjectId && p.subject?.name)
        .forEach((p) =>
          map.set(
            p.subjectId,
            p.subject?.code ? `${p.subject.name} (${p.subject.code})` : p.subject!.name
          )
        );
    } else {
      classes.forEach((c) =>
        (c.subjects || []).forEach((s) =>
          map.set(s.id, s.code ? `${s.name} (${s.code})` : s.name)
        )
      );
      allPapers.forEach((p) => {
        if (p.subjectId && p.subject?.name) {
          map.set(
            p.subjectId,
            p.subject?.code ? `${p.subject.name} (${p.subject.code})` : p.subject!.name
          );
        }
      });
    }
    return [
      { value: "ALL", label: "All Subjects" },
      ...Array.from(map.entries()).map(([id, name]) => ({ value: id, label: name })),
    ];
  }, [allPapers, classFilter, classes]);

  const hasActiveFilters =
    searchQuery.trim() !== "" ||
    classFilter !== "ALL" ||
    subjectFilter !== "ALL" ||
    languageFilter !== "ALL" ||
    difficultyFilter !== "ALL" ||
    setCodeFilter !== "ALL";

  const resetFilters = () => {
    setSearchQuery("");
    setClassFilter("ALL");
    setSubjectFilter("ALL");
    setLanguageFilter("ALL");
    setDifficultyFilter("ALL");
    setSetCodeFilter("ALL");
    setCurrentPage(1);
  };

  const filteredAndSorted = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = allPapers.filter((paper) => {
      if (statusView !== "ALL" && paper.status !== statusView) return false;
      if (classFilter !== "ALL" && paper.classId !== classFilter) return false;
      if (subjectFilter !== "ALL" && paper.subjectId !== subjectFilter) return false;
      if (languageFilter !== "ALL" && paper.language !== languageFilter) return false;
      if (difficultyFilter !== "ALL" && paper.difficulty !== difficultyFilter) {
        return false;
      }
      const paperSet = paper.document?.metadata?.setCode || "A";
      const paperSetEnabled = paper.document?.metadata?.showSetCode !== false;
      if (setCodeFilter !== "ALL") {
        if (!paperSetEnabled || paperSet !== setCodeFilter) return false;
      }

      if (!q) return true;
      const hay = [
        paper.title,
        paper.topic,
        paper.gradeLevel?.name,
        paper.subject?.name,
        paper.subject?.code,
        paper.createdBy?.name,
        paper.document?.metadata?.examTitle,
        paper.document?.metadata?.chapterTag,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });

    const sorted = [...list];
    sorted.sort((a, b) => {
      switch (sortBy) {
        case "UPDATED_ASC":
          return new Date(a.updatedAt).getTime() - new Date(b.updatedAt).getTime();
        case "TITLE_ASC":
          return a.title.localeCompare(b.title);
        case "TITLE_DESC":
          return b.title.localeCompare(a.title);
        case "MARKS_DESC":
          return b.totalMarks - a.totalMarks;
        case "MARKS_ASC":
          return a.totalMarks - b.totalMarks;
        case "QUESTIONS_DESC":
          return getQuestionCount(b) - getQuestionCount(a);
        case "DURATION_DESC":
          return b.durationMinutes - a.durationMinutes;
        case "UPDATED_DESC":
        default:
          return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
      }
    });
    return sorted;
  }, [
    allPapers,
    classFilter,
    difficultyFilter,
    languageFilter,
    searchQuery,
    setCodeFilter,
    sortBy,
    statusView,
    subjectFilter,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredAndSorted.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedRows = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredAndSorted.slice(start, start + pageSize);
  }, [filteredAndSorted, pageSize, safePage]);

  const finalizedStats = useMemo(() => {
    const finalizedList = allPapers.filter((p) => p.status === "FINALIZED");
    const uniqueClasses = new Set(finalizedList.map((p) => p.classId)).size;
    const totalQs = finalizedList.reduce((sum, p) => sum + getQuestionCount(p), 0);
    const enCount = finalizedList.filter((p) => p.language === "EN").length;
    const bnCount = finalizedList.filter((p) => p.language === "BN").length;
    const arCount = finalizedList.filter((p) => p.language === "AR").length;
    return {
      total: finalizedList.length,
      uniqueClasses,
      totalQs,
      enCount,
      bnCount,
      arCount,
    };
  }, [allPapers]);

  const handleOpenEdit = (paper: BuilderPaperRecord) => {
    setOpenMenuId(null);
    if (onEditPaper) {
      onEditPaper(paper);
      return;
    }
    router.push(`/dashboard/question-builder?paperId=${encodeURIComponent(paper.id)}`);
  };

  const handleOpenPrint = (paper: BuilderPaperRecord) => {
    setOpenMenuId(null);
    if (onPrintPaper) {
      onPrintPaper(paper);
      return;
    }
    router.push(
      `/dashboard/question-builder?paperId=${encodeURIComponent(paper.id)}&print=1`
    );
  };

  const handleCreateFresh = () => {
    if (onCreateNew) {
      onCreateNew();
      return;
    }
    router.push("/dashboard/question-builder?new=1");
  };

  const handleDuplicate = async (paper: BuilderPaperRecord) => {
    setOpenMenuId(null);
    if (!paper.document) return;
    try {
      const clonedDoc: QuestionPaperDocument = {
        ...paper.document,
        status: "FINALIZED",
        metadata: {
          ...paper.document.metadata,
          paperId: undefined,
          title: `${paper.title} (Copy)`.slice(0, 195),
        },
        updatedAtIso: new Date().toISOString(),
      };
      await createPaper({
        tenantId: activeTenantId,
        document: clonedDoc,
      }).unwrap();
      toast.success(`Created a copy of "${paper.title}"`);
      refetch();
    } catch {
      // handled by RTK Query middleware
    }
  };

  const handleToggleStatus = async (
    paper: BuilderPaperRecord,
    nextStatus: "DRAFT" | "FINALIZED"
  ) => {
    setOpenMenuId(null);
    if (!paper.document) return;
    try {
      await savePaper({
        id: paper.id,
        tenantId: activeTenantId,
        status: nextStatus,
        document: {
          ...paper.document,
          status: nextStatus,
          updatedAtIso: new Date().toISOString(),
        },
      }).unwrap();
      toast.success(
        nextStatus === "FINALIZED"
          ? `Moved "${paper.title}" to Finalized Question Papers`
          : `Moved "${paper.title}" back to Drafts`
      );
      refetch();
    } catch {
      // handled by RTK Query middleware
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deletePaper({
        id: deleteTarget.id,
        tenantId: activeTenantId,
      }).unwrap();
      toast.success(`Deleted "${deleteTarget.title}"`);
      setDeleteTarget(null);
      refetch();
    } catch {
      // handled by RTK Query middleware
    }
  };

  const toggleColumnSort = (ascKey: SortKey, descKey: SortKey) => {
    setSortBy((prev) => (prev === descKey ? ascKey : descKey));
  };

  return (
    <div className="space-y-4">
      {/* Header Strip */}
      <Card className="rounded-2xl border border-border/80 bg-card p-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {embedded && onBackToBuilder && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onBackToBuilder}
                className="h-9 px-3 rounded-lg text-xs font-semibold gap-1.5 cursor-pointer shrink-0"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to Builder
              </Button>
            )}
            <div className="h-10 w-10 rounded-xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base sm:text-lg font-bold tracking-tight text-foreground truncate">
                  Finalized Question Papers
                </h2>
                <Badge
                  variant="outline"
                  className="text-[11px] font-bold bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/30"
                >
                  {counts.finalized} Finalized
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground">
                Search, filter, sort, print, duplicate, or reopen any finalized question paper for future editing.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* View Filter Pills */}
            <div className="inline-flex items-center rounded-lg border border-border bg-muted/40 p-0.5">
              {(
                [
                  { key: "FINALIZED", label: `Finalized (${counts.finalized})` },
                  { key: "DRAFT", label: `Drafts (${counts.draft})` },
                  { key: "ALL", label: `All (${counts.all})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => {
                    setStatusView(tab.key);
                    setCurrentPage(1);
                  }}
                  className={cn(
                    "h-7 px-2.5 rounded-md text-xs font-semibold transition-colors cursor-pointer",
                    statusView === tab.key
                      ? "bg-card text-foreground shadow-2xs"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <Button
              type="button"
              size="sm"
              onClick={handleCreateFresh}
              className="h-9 px-3.5 rounded-lg text-xs font-semibold gap-1.5 cursor-pointer"
            >
              <FilePlus2 className="h-3.5 w-3.5" />
              Create New Paper
            </Button>
          </div>
        </div>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mt-4 pt-3.5 border-t border-border/60">
          <div className="rounded-xl border border-border/70 bg-muted/25 px-3 py-2">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              Finalized Papers
            </div>
            <div className="text-lg font-bold tabular-nums text-foreground">
              {finalizedStats.total}
            </div>
          </div>
          <div className="rounded-xl border border-border/70 bg-muted/25 px-3 py-2">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              Classes Covered
            </div>
            <div className="text-lg font-bold tabular-nums text-foreground">
              {finalizedStats.uniqueClasses}
            </div>
          </div>
          <div className="rounded-xl border border-border/70 bg-muted/25 px-3 py-2">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              Total Questions
            </div>
            <div className="text-lg font-bold tabular-nums text-foreground">
              {finalizedStats.totalQs}
            </div>
          </div>
          <div className="rounded-xl border border-border/70 bg-muted/25 px-3 py-2">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              Language Split
            </div>
            <div className="text-sm font-bold text-foreground mt-0.5">
              {finalizedStats.enCount} EN &bull; {finalizedStats.bnCount} বাংলা &bull;{" "}
              {finalizedStats.arCount} عربي
            </div>
          </div>
        </div>
      </Card>

      {/* Search, Filters & Sorting Bar */}
      <Card className="rounded-2xl border border-border/80 bg-card p-3.5 shadow-xs space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 items-center">
          <div className="relative lg:col-span-4">
            <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <Input
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Search title, topic, exam heading, subject, author..."
              className="h-9 pl-8.5 text-xs"
            />
          </div>

          <div className="lg:col-span-2">
            <ShadcnSelect
              value={classFilter}
              onValueChange={(val) => {
                setClassFilter(val);
                setSubjectFilter("ALL");
                setCurrentPage(1);
              }}
              options={classOptions}
              placeholder="All Classes"
            />
          </div>

          <div className="lg:col-span-2">
            <ShadcnSelect
              value={subjectFilter}
              onValueChange={(val) => {
                setSubjectFilter(val);
                setCurrentPage(1);
              }}
              options={subjectOptions}
              placeholder="All Subjects"
            />
          </div>

          <div className="lg:col-span-1">
            <ShadcnSelect
              value={languageFilter}
              onValueChange={(val) => {
                setLanguageFilter(val);
                setCurrentPage(1);
              }}
              options={[
                { value: "ALL", label: "All Lang" },
                { value: "EN", label: "English" },
                { value: "BN", label: "বাংলা" },
                { value: "AR", label: "العربية" },
              ]}
            />
          </div>

          <div className="lg:col-span-1">
            <ShadcnSelect
              value={difficultyFilter}
              onValueChange={(val) => {
                setDifficultyFilter(val);
                setCurrentPage(1);
              }}
              options={[
                { value: "ALL", label: "Difficulty" },
                { value: "EASY", label: "Easy" },
                { value: "MEDIUM", label: "Medium" },
                { value: "HARD", label: "Hard" },
                { value: "MIXED", label: "Mixed" },
              ]}
            />
          </div>

          <div className="lg:col-span-2">
            <ShadcnSelect
              value={sortBy}
              onValueChange={(val) => setSortBy(val as SortKey)}
              options={[
                { value: "UPDATED_DESC", label: "Sort: Latest Updated" },
                { value: "UPDATED_ASC", label: "Sort: Oldest First" },
                { value: "TITLE_ASC", label: "Sort: Title (A–Z)" },
                { value: "TITLE_DESC", label: "Sort: Title (Z–A)" },
                { value: "MARKS_DESC", label: "Sort: Marks (High–Low)" },
                { value: "MARKS_ASC", label: "Sort: Marks (Low–High)" },
                { value: "QUESTIONS_DESC", label: "Sort: Most Questions" },
                { value: "DURATION_DESC", label: "Sort: Longest Duration" },
              ]}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
          <div className="flex flex-wrap items-center gap-2">
            <span>Set Code:</span>
            <div className="inline-flex items-center gap-1">
              {(["ALL", "A", "B", "C", "D"] as const).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => {
                    setSetCodeFilter(code);
                    setCurrentPage(1);
                  }}
                  className={cn(
                    "px-2 py-0.5 rounded-md border text-[11px] font-semibold transition-colors cursor-pointer",
                    setCodeFilter === code
                      ? "bg-primary text-primary-foreground border-primary"
                      : "bg-background border-border hover:bg-muted"
                  )}
                >
                  {code === "ALL" ? "All" : `Set ${code}`}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span>
              Showing <strong className="text-foreground">{filteredAndSorted.length}</strong>{" "}
              {filteredAndSorted.length === 1 ? "paper" : "papers"}
            </span>
            {hasActiveFilters && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={resetFilters}
                className="h-7 px-2 text-xs text-primary gap-1 cursor-pointer"
              >
                <FilterX className="h-3.5 w-3.5" />
                Clear Filters
              </Button>
            )}
          </div>
        </div>
      </Card>

      {/* Finalized Question Papers Data Table */}
      <Card className="rounded-2xl border border-border/80 bg-card shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/40 hover:bg-muted/40">
                <TableHead className="w-[52px] text-center">Actions</TableHead>
                <TableHead>
                  <button
                    type="button"
                    onClick={() => toggleColumnSort("TITLE_ASC", "TITLE_DESC")}
                    className="inline-flex items-center gap-1 font-semibold hover:text-primary cursor-pointer"
                  >
                    Question Paper Title &amp; Topic
                    <ArrowUpDown className="h-3 w-3 opacity-70" />
                  </button>
                </TableHead>
                <TableHead>Class &amp; Subject</TableHead>
                <TableHead>Format &amp; Set</TableHead>
                <TableHead className="text-right">
                  <button
                    type="button"
                    onClick={() => toggleColumnSort("MARKS_ASC", "MARKS_DESC")}
                    className="inline-flex items-center gap-1 font-semibold hover:text-primary cursor-pointer ml-auto"
                  >
                    Marks &amp; Qs
                    <ArrowUpDown className="h-3 w-3 opacity-70" />
                  </button>
                </TableHead>
                <TableHead>
                  <button
                    type="button"
                    onClick={() => toggleColumnSort("UPDATED_ASC", "UPDATED_DESC")}
                    className="inline-flex items-center gap-1 font-semibold hover:text-primary cursor-pointer"
                  >
                    Updated &amp; Author
                    <ArrowUpDown className="h-3 w-3 opacity-70" />
                  </button>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={6} className="h-36 text-center text-xs text-muted-foreground">
                    Loading question papers...
                  </TableCell>
                </TableRow>
              ) : paginatedRows.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="h-44 text-center">
                    <div className="flex flex-col items-center justify-center gap-2 py-6">
                      <FileSpreadsheet className="h-8 w-8 text-muted-foreground/50" />
                      <p className="text-sm font-semibold text-foreground">
                        {statusView === "FINALIZED"
                          ? "No finalized question papers found"
                          : "No matching question papers found"}
                      </p>
                      <p className="text-xs text-muted-foreground max-w-md">
                        {hasActiveFilters
                          ? "Try adjusting your search query or filters to see more results."
                          : 'Build your questions in the Question Paper Studio and click "Finalize" to save papers into this table.'}
                      </p>
                      {!hasActiveFilters && (
                        <Button
                          type="button"
                          size="sm"
                          onClick={handleCreateFresh}
                          className="mt-1 h-8 px-3 text-xs gap-1.5 cursor-pointer"
                        >
                          <FilePlus2 className="h-3.5 w-3.5" />
                          Create Question Paper
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                paginatedRows.map((paper) => {
                  const isCurrent = activePaperId === paper.id;
                  const isFinalized = paper.status === "FINALIZED";
                  const qCount = getQuestionCount(paper);
                  const secCount = getSectionCount(paper);
                  const setCode = paper.document?.metadata?.setCode || "A";
                  const showSet = paper.document?.metadata?.showSetCode !== false;
                  const updatedLabel = new Date(paper.updatedAt).toLocaleString(
                    undefined,
                    {
                      year: "numeric",
                      month: "short",
                      day: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    }
                  );

                  return (
                    <TableRow
                      key={paper.id}
                      className={cn(
                        "transition-colors",
                        isCurrent && "bg-primary/[0.04]"
                      )}
                    >
                      {/* First Column: 3-Dot Modern Action Popover */}
                      <TableCell className="text-center">
                        <Popover
                          open={openMenuId === paper.id}
                          onOpenChange={(open) =>
                            setOpenMenuId(open ? paper.id : null)
                          }
                        >
                          <PopoverTrigger
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-transparent text-muted-foreground hover:border-border hover:bg-muted hover:text-foreground cursor-pointer transition-colors"
                            title="Paper actions"
                          >
                            <MoreVertical className="h-4 w-4" />
                          </PopoverTrigger>
                          <PopoverContent
                            align="start"
                            className="w-52 p-1.5 rounded-xl space-y-0.5 shadow-lg border border-border/80"
                          >
                            <button
                              type="button"
                              onClick={() => handleOpenEdit(paper)}
                              className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left text-xs font-semibold hover:bg-muted transition-colors cursor-pointer"
                            >
                              <Pencil className="h-3.5 w-3.5 text-primary shrink-0" />
                              <span>Edit Question Paper</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleOpenPrint(paper)}
                              className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left text-xs font-medium hover:bg-muted transition-colors cursor-pointer"
                            >
                              <KubaiDuotonePrinter className="h-3.5 w-3.5 text-sky-600 shrink-0" />
                              <span>Print / Export PDF</span>
                            </button>

                            <button
                              type="button"
                              disabled={isCloning}
                              onClick={() => void handleDuplicate(paper)}
                              className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left text-xs font-medium hover:bg-muted transition-colors cursor-pointer disabled:opacity-50"
                            >
                              <Copy className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                              <span>Duplicate Copy</span>
                            </button>

                            <button
                              type="button"
                              disabled={isUpdatingStatus}
                              onClick={() =>
                                void handleToggleStatus(
                                  paper,
                                  isFinalized ? "DRAFT" : "FINALIZED"
                                )
                              }
                              className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left text-xs font-medium hover:bg-muted transition-colors cursor-pointer disabled:opacity-50"
                            >
                              {isFinalized ? (
                                <>
                                  <FileEdit className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                                  <span>Move to Drafts</span>
                                </>
                              ) : (
                                <>
                                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                                  <span>Mark as Finalized</span>
                                </>
                              )}
                            </button>

                            <div className="my-1 border-t border-border/60" />

                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                setDeleteTarget({ id: paper.id, title: paper.title });
                              }}
                              className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left text-xs font-semibold text-destructive hover:bg-destructive/10 transition-colors cursor-pointer"
                            >
                              <IcTwotoneDelete className="h-3.5 w-3.5 shrink-0" />
                              <span>Delete Paper</span>
                            </button>
                          </PopoverContent>
                        </Popover>
                      </TableCell>

                      {/* Title & Topic */}
                      <TableCell className="min-w-[240px]">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleOpenEdit(paper)}
                              className="text-xs sm:text-sm font-bold text-foreground hover:text-primary text-left cursor-pointer"
                            >
                              {paper.title}
                            </button>
                            <Badge
                              variant="outline"
                              className={cn(
                                "text-[10px] font-semibold px-1.5 py-0 h-5",
                                isFinalized
                                  ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/35"
                                  : "bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/35"
                              )}
                            >
                              {isFinalized ? "Finalized" : "Draft"}
                            </Badge>
                            {isCurrent && (
                              <Badge className="text-[10px] px-1.5 py-0 h-5 bg-primary text-primary-foreground">
                                Active
                              </Badge>
                            )}
                          </div>
                          <div className="text-[11px] text-muted-foreground flex flex-wrap items-center gap-2">
                            {paper.document?.metadata?.examTitle && (
                              <span className="truncate max-w-[260px]">
                                {paper.document.metadata.examTitle}
                              </span>
                            )}
                            {paper.topic && (
                              <Badge
                                variant="secondary"
                                className="text-[10px] px-1.5 py-0 h-4 font-normal"
                              >
                                {paper.topic}
                              </Badge>
                            )}
                          </div>
                        </div>
                      </TableCell>

                      {/* Class & Subject */}
                      <TableCell className="min-w-[165px]">
                        <div className="space-y-0.5">
                          <div className="text-xs font-semibold text-foreground">
                            {paper.gradeLevel?.name ||
                              paper.document?.metadata?.className ||
                              "Class"}
                            {paper.document?.metadata?.sectionName
                              ? ` (${paper.document.metadata.sectionName})`
                              : ""}
                          </div>
                          <div className="text-[11px] text-muted-foreground">
                            {paper.subject?.name ||
                              paper.document?.metadata?.subjectName ||
                              "Subject"}
                            {paper.subject?.code ? ` • ${paper.subject.code}` : ""}
                          </div>
                        </div>
                      </TableCell>

                      {/* Format, Difficulty & Set */}
                      <TableCell className="min-w-[140px]">
                        <div className="flex flex-wrap items-center gap-1">
                          <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-5">
                            {paper.language === "AR"
                              ? "العربية"
                              : paper.language === "BN"
                              ? "বাংলা"
                              : "EN"}
                          </Badge>
                          <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-5">
                            {paper.difficulty}
                          </Badge>
                          {showSet ? (
                            <Badge
                              variant="outline"
                              className="text-[10px] px-1.5 py-0 h-5 bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/30"
                            >
                              Set {setCode}
                            </Badge>
                          ) : (
                            <Badge
                              variant="outline"
                              className="text-[10px] px-1.5 py-0 h-5 text-muted-foreground"
                            >
                              No Set
                            </Badge>
                          )}
                        </div>
                      </TableCell>

                      {/* Marks, Questions & Duration */}
                      <TableCell className="text-right min-w-[125px]">
                        <div className="text-xs font-bold text-foreground tabular-nums">
                          {paper.totalMarks} Marks
                        </div>
                        <div className="text-[11px] text-muted-foreground tabular-nums">
                          {qCount} Qs &bull; {secCount} Sec &bull;{" "}
                          <span className="inline-flex items-center gap-0.5">
                            <Clock className="h-2.5 w-2.5" />
                            {paper.durationMinutes}m
                          </span>
                        </div>
                      </TableCell>

                      {/* Updated & Creator */}
                      <TableCell className="min-w-[165px]">
                        <div className="text-xs text-foreground">{updatedLabel}</div>
                        <div className="text-[11px] text-muted-foreground truncate max-w-[165px]">
                          {paper.createdBy?.name || "Faculty"}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>

        {/* Pagination Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-t border-border/70 bg-muted/20 text-xs">
          <div className="flex items-center gap-2 text-muted-foreground">
            <span>Rows per page:</span>
            <div className="w-20">
              <ShadcnSelect
                value={String(pageSize)}
                onValueChange={(val) => {
                  setPageSize(Number(val) || 10);
                  setCurrentPage(1);
                }}
                options={[
                  { value: "10", label: "10" },
                  { value: "20", label: "20" },
                  { value: "50", label: "50" },
                ]}
              />
            </div>
            <span>
              Page <strong className="text-foreground">{safePage}</strong> of{" "}
              <strong className="text-foreground">{totalPages}</strong>
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={safePage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="h-8 px-2.5 text-xs gap-1 cursor-pointer"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              Prev
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={safePage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              className="h-8 px-2.5 text-xs gap-1 cursor-pointer"
            >
              Next
              <ChevronRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </Card>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Delete Question Paper"
        description={`Are you sure you want to permanently delete "${
          deleteTarget?.title || ""
        }"?`}
        confirmLabel="Delete Paper"
        isLoading={isDeleting}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
