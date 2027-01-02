"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import toast from "react-hot-toast";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  closestCenter,
  pointerWithin,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { useAppSelector } from "@/redux/hooks";
import {
  useDeleteBuilderPaperMutation,
  useGetBuilderPapersQuery,
  useGetClassesQuery,
} from "@/redux/api/baseApi";
import { useInstitutionBranding } from "@/components/providers/BrandingProvider";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { KubaiDuotonePrinter } from "@/components/icons/PrinterDuoIcon";
import { KubaiDuotoneDownload } from "@/components/icons/KubaiDuotoneDownloadIcon";
import { KubaiDuotoneUpload } from "@/components/icons/KubaiDuotoneUploadIcon";
import { IcTwotoneDelete } from "@/components/icons/TrashDuoIcon";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ShadcnSelect } from "@/components/ui/form-field";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  AlertTriangle,
  Blocks,
  CheckCircle2,
  Columns2,
  Eye,
  FileEdit,
  FilePlus2,
  FileText,
  KeyRound,
  Languages,
  Layers,
  LayoutGrid,
  LayoutTemplate,
  Loader2,
  PanelLeft,
  Redo2,
  Save,
  Settings2,
  Undo2,
  Wand2,
} from "lucide-react";
import { createDefaultQuestionPaperDocument } from "../schemas/paper.schema";
import { usePaperBuilder } from "../state/usePaperBuilder";
import { formatMarksValue } from "../utils/marks-calculator";
import {
  BlocksPalettePanel,
  type PaletteDragPayload,
} from "./left-panel/BlocksPalettePanel";
import { HandwritingImportPanel } from "./left-panel/HandwritingImportPanel";
import { HeaderBuilderPanel } from "./left-panel/HeaderBuilderPanel";
import { PageSetupPanel } from "./left-panel/PageSetupPanel";
import { SectionEditor } from "./left-panel/SectionEditor";
import { type CanvasPaperMode, LivePaperCanvas } from "./preview/LivePaperCanvas";
import { PaperTemplatesDialog } from "./PaperTemplatesDialog";
import { QuickExamStudioDialog } from "./QuickExamStudioDialog";
import { SavedDraftsDialog } from "./SavedDraftsDialog";
import { FinalizePaperDialog } from "./FinalizePaperDialog";
import { FinalizedPapersLibrary } from "./FinalizedPapersLibrary";
import { ArabicKeyboardDock } from "./ArabicKeyboardDock";
import type {
  BuilderPaperRecord,
  PaperLanguage,
  PaperMetadata,
} from "../types/paper.types";
import { cn } from "@/lib/utils";

type ViewMode = "split" | "builder" | "preview";

interface ClassOption {
  id: string;
  name: string;
  sections?: Array<{ id: string; name: string }>;
  subjects?: Array<{ id: string; name: string; code?: string | null }>;
}

export default function QuestionPaperBuilderWorkspace() {
  const searchParams = useSearchParams();
  const { activeTenantId } = useAppSelector((state) => state.auth);
  const { branding } = useInstitutionBranding();

  const { data: classesResponse } = useGetClassesQuery({ tenantId: activeTenantId });
  const {
    data: papersResponse,
    isLoading: isLoadingPapers,
    refetch: refetchPapers,
  } = useGetBuilderPapersQuery({ tenantId: activeTenantId });
  const [deletePaper, { isLoading: isDeleting }] = useDeleteBuilderPaperMutation();

  const classes: ClassOption[] = useMemo(
    () => classesResponse?.data || [],
    [classesResponse?.data]
  );
  const savedPapers = useMemo(
    () => papersResponse?.data || [],
    [papersResponse?.data]
  );

  const initialDoc = useMemo(() => {
    const firstClass = classes[0];
    const firstSubject = firstClass?.subjects?.[0];
    return createDefaultQuestionPaperDocument({
      schoolName: branding.name,
      schoolAddress: branding.address || "",
      schoolLogoUrl: branding.logoUrl || null,
      classId: firstClass?.id || "",
      className: firstClass?.name || "Class 10",
      subjectId: firstSubject?.id || "",
      subjectName: firstSubject?.name || "Subject",
      subjectCode: firstSubject?.code || "",
    });
  }, [branding.address, branding.logoUrl, branding.name, classes]);

  const [selectedPaperId, setSelectedPaperId] = useState<string>("NEW");
  const [workspaceSection, setWorkspaceSection] = useState<"builder" | "finalized">(
    () => (searchParams.get("view") === "finalized" ? "finalized" : "builder")
  );
  const [viewMode, setViewMode] = useState<ViewMode>("split");
  const [inspectorTab, setInspectorTab] = useState<
    "blocks" | "sections" | "header" | "page" | "import"
  >("sections");
  const [selectedQuestionId, setSelectedQuestionId] = useState<string | null>(null);
  const [highlightedBlockId, setHighlightedBlockId] = useState<string | null>(null);
  const [activeDragLabel, setActiveDragLabel] = useState<string | null>(null);
  const [paperMode, setPaperMode] = useState<CanvasPaperMode>("paper");
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [draftsDialogOpen, setDraftsDialogOpen] = useState(false);
  const [saveDialogState, setSaveDialogState] = useState<{
    open: boolean;
    mode: "FINALIZED" | "DRAFT";
  }>({ open: false, mode: "FINALIZED" });
  const [quickStudioOpen, setQuickStudioOpen] = useState(false);
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [arabicKeyboardOpen, setArabicKeyboardOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; title: string } | null>(
    null
  );
  const syncedInitialClassRef = useRef(false);
  const handledUrlParamRef = useRef<string | null>(null);

  const workspaceSensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } })
  );

  const emailBuilderCollisionDetection: CollisionDetection = useCallback((args) => {
    const pointerHits = pointerWithin(args);
    if (pointerHits.length > 0) return pointerHits;
    return closestCenter(args);
  }, []);

  const {
    document: doc,
    isDirty,
    canUndo,
    canRedo,
    autoSaveStatus,
    isSaving,
    marksSummary,
    dispatch,
    persistNow,
  } = usePaperBuilder({
    initialDocument: initialDoc,
    tenantId: activeTenantId,
    onSavedPaper: (savedId) => {
      setSelectedPaperId(savedId);
      refetchPapers();
    },
  });

  // Sync first class/subject & school branding once API resolves on unsaved blank paper
  useEffect(() => {
    if (
      syncedInitialClassRef.current ||
      selectedPaperId !== "NEW" ||
      doc.metadata.paperId ||
      classes.length === 0
    ) {
      return;
    }
    const firstClass = classes[0];
    const firstSub = firstClass?.subjects?.[0];
    if (!firstClass) return;

    syncedInitialClassRef.current = true;
    dispatch({
      type: "UPDATE_METADATA",
      patch: {
        schoolName: branding.name || doc.metadata.schoolName,
        schoolAddress: branding.address || doc.metadata.schoolAddress,
        schoolLogoUrl: branding.logoUrl || doc.metadata.schoolLogoUrl,
        classId: doc.metadata.classId || firstClass.id,
        className: doc.metadata.classId ? doc.metadata.className : firstClass.name,
        subjectId: doc.metadata.subjectId || firstSub?.id || "",
        subjectName: doc.metadata.subjectId
          ? doc.metadata.subjectName
          : firstSub?.name || "",
        subjectCode: doc.metadata.subjectId
          ? doc.metadata.subjectCode
          : firstSub?.code || "",
      },
    });
  }, [
    branding.address,
    branding.logoUrl,
    branding.name,
    classes,
    dispatch,
    doc.metadata.classId,
    doc.metadata.className,
    doc.metadata.paperId,
    doc.metadata.schoolAddress,
    doc.metadata.schoolLogoUrl,
    doc.metadata.schoolName,
    doc.metadata.subjectCode,
    doc.metadata.subjectId,
    doc.metadata.subjectName,
    selectedPaperId,
  ]);

  const handleSelectPaper = useCallback(
    (value: string) => {
      if (value === "NEW") {
        setSelectedPaperId("NEW");
        setSelectedQuestionId(null);
        setWorkspaceSection("builder");
        const firstClass = classes[0];
        const firstSub = firstClass?.subjects?.[0];
        dispatch({
          type: "LOAD_DOCUMENT",
          document: createDefaultQuestionPaperDocument({
            schoolName: branding.name,
            schoolAddress: branding.address || "",
            schoolLogoUrl: branding.logoUrl || null,
            classId: firstClass?.id || "",
            className: firstClass?.name || "Class 10",
            subjectId: firstSub?.id || "",
            subjectName: firstSub?.name || "General Science",
            subjectCode: firstSub?.code || "",
          }),
          markClean: true,
        });
        return;
      }

      const found = savedPapers.find((p) => p.id === value);
      if (found?.document) {
        setSelectedPaperId(found.id);
        setWorkspaceSection("builder");
        dispatch({
          type: "LOAD_DOCUMENT",
          document: found.document,
          markClean: true,
        });
      }
    },
    [branding.address, branding.logoUrl, branding.name, classes, dispatch, savedPapers]
  );

  const handlePrintMode = useCallback(
    (targetMode: CanvasPaperMode) => {
      if (typeof window === "undefined") return;
      setExportMenuOpen(false);
      setPaperMode(targetMode);
      if (viewMode === "builder") {
        setViewMode("split");
      }
      requestAnimationFrame(() => {
        setTimeout(() => {
          window.document.body.classList.add("qpb-printing");
          const cleanup = () => {
            window.document.body.classList.remove("qpb-printing");
            window.removeEventListener("afterprint", cleanup);
          };
          window.addEventListener("afterprint", cleanup);
          window.print();
          setTimeout(cleanup, 60000);
        }, 120);
      });
    },
    [viewMode]
  );

  // Sync URL ?paperId=... / ?new=1 / ?print=1 when navigating from Finalized Papers page
  useEffect(() => {
    const urlPaperId = searchParams.get("paperId");
    const urlNew = searchParams.get("new");
    const urlPrint = searchParams.get("print") === "1";

    if (urlNew === "1" && handledUrlParamRef.current !== "NEW") {
      handledUrlParamRef.current = "NEW";
      const timer = setTimeout(() => {
        handleSelectPaper("NEW");
      }, 0);
      return () => clearTimeout(timer);
    }

    if (urlPaperId && handledUrlParamRef.current !== `${urlPaperId}:${urlPrint}`) {
      const found = savedPapers.find((p) => p.id === urlPaperId);
      if (found?.document) {
        handledUrlParamRef.current = `${urlPaperId}:${urlPrint}`;
        const timer = setTimeout(() => {
          setSelectedPaperId(found.id);
          setWorkspaceSection("builder");
          dispatch({
            type: "LOAD_DOCUMENT",
            document: found.document,
            markClean: true,
          });
          if (urlPrint) {
            setTimeout(() => handlePrintMode("paper"), 250);
          }
        }, 0);
        return () => clearTimeout(timer);
      }
    }
  }, [dispatch, handlePrintMode, handleSelectPaper, savedPapers, searchParams]);

  const handleDeleteTarget = async () => {
    if (!deleteTarget) return;
    try {
      await deletePaper({
        id: deleteTarget.id,
        tenantId: activeTenantId,
      }).unwrap();
      const deletedActive = doc.metadata.paperId === deleteTarget.id;
      setDeleteTarget(null);
      if (deletedActive) {
        handleSelectPaper("NEW");
      }
      refetchPapers();
      toast.success(`Deleted "${deleteTarget.title}"`);
    } catch {
      // handled by RTK Query middleware
    }
  };

  const draftCount = useMemo(
    () => savedPapers.filter((p) => p.status === "DRAFT").length,
    [savedPapers]
  );

  const finalizedCount = useMemo(
    () => savedPapers.filter((p) => p.status === "FINALIZED").length,
    [savedPapers]
  );

  const scrollEditorIntoView = useCallback((selector: string) => {
    if (typeof window === "undefined") return;
    requestAnimationFrame(() => {
      setTimeout(() => {
        const el = window.document.querySelector(selector);
        if (el instanceof HTMLElement) {
          el.scrollIntoView({ behavior: "smooth", block: "nearest" });
        }
      }, 60);
    });
  }, []);

  const handleWorkspaceDragStart = useCallback((event: DragStartEvent) => {
    const data = event.active.data.current as
      | (PaletteDragPayload & { source?: string; label?: string })
      | { source?: string }
      | undefined;
    if (!data?.source) {
      setActiveDragLabel("Moving Block");
      return;
    }
    if (data.source === "palette" && "label" in data && data.label) {
      setActiveDragLabel(data.label);
    } else if (data.source === "canvas-question") {
      setActiveDragLabel("Moving Question / Block");
    } else if (data.source === "canvas-section") {
      setActiveDragLabel("Moving Section");
    } else if (data.source === "canvas-header-block") {
      setActiveDragLabel("Moving Header Block");
    } else {
      setActiveDragLabel("Moving Item");
    }
  }, []);

  const handleWorkspaceDragEnd = useCallback(
    (event: DragEndEvent) => {
      setActiveDragLabel(null);
      const { active, over } = event;
      if (!over) return;

      const activeData = active.data.current as
        | {
            source?: string;
            questionType?: PaletteDragPayload["questionType"];
            contentBlockKind?: PaletteDragPayload["contentBlockKind"];
            sectionId?: string;
            questionId?: string;
            blockId?: string;
            pageNumber?: number;
          }
        | undefined;
      const overData = over.data.current as
        | {
            source?: string;
            targetType?: string;
            sectionId?: string;
            questionId?: string;
            blockId?: string;
            indexInSection?: number;
            pageNumber?: number;
          }
        | undefined;

      if (!activeData?.source) return;

      // 1. Palette tile dropped onto paper canvas
      if (activeData.source === "palette" && activeData.questionType) {
        if (overData?.source === "canvas-question" && overData.sectionId) {
          dispatch({
            type: "INSERT_ITEM_ANYWHERE",
            questionType: activeData.questionType,
            contentBlockKind: activeData.contentBlockKind,
            targetSectionId: overData.sectionId,
            targetIndex: overData.indexInSection,
            targetPageNumber:
              overData.pageNumber && overData.pageNumber > 1
                ? overData.pageNumber
                : undefined,
          });
          return;
        }
        if (
          (overData?.targetType === "section" ||
            overData?.source === "canvas-section") &&
          overData.sectionId
        ) {
          dispatch({
            type: "INSERT_ITEM_ANYWHERE",
            questionType: activeData.questionType,
            contentBlockKind: activeData.contentBlockKind,
            targetSectionId: overData.sectionId,
            targetPageNumber:
              overData.pageNumber && overData.pageNumber > 1
                ? overData.pageNumber
                : undefined,
          });
          return;
        }
        if (overData?.targetType === "page" && overData.pageNumber) {
          dispatch({
            type: "INSERT_ITEM_ANYWHERE",
            questionType: activeData.questionType,
            contentBlockKind: activeData.contentBlockKind,
            targetSectionId: "__NEW_FREEFORM__",
            targetPageNumber:
              overData.pageNumber > 1 ? overData.pageNumber : undefined,
          });
          return;
        }
        return;
      }

      // 2. Canvas Question / Content Block dragged anywhere
      if (
        activeData.source === "canvas-question" &&
        activeData.sectionId &&
        activeData.questionId
      ) {
        if (
          overData?.source === "canvas-question" &&
          overData.sectionId &&
          overData.questionId &&
          overData.questionId !== activeData.questionId
        ) {
          dispatch({
            type: "MOVE_ITEM_ANYWHERE",
            sourceSectionId: activeData.sectionId,
            questionId: activeData.questionId,
            targetSectionId: overData.sectionId,
            targetIndex: overData.indexInSection,
            targetPageNumber:
              overData.pageNumber && overData.pageNumber !== activeData.pageNumber
                ? overData.pageNumber
                : undefined,
          });
          return;
        }
        if (
          (overData?.targetType === "section" ||
            overData?.source === "canvas-section") &&
          overData.sectionId
        ) {
          dispatch({
            type: "MOVE_ITEM_ANYWHERE",
            sourceSectionId: activeData.sectionId,
            questionId: activeData.questionId,
            targetSectionId: overData.sectionId,
            targetPageNumber:
              overData.pageNumber && overData.pageNumber !== activeData.pageNumber
                ? overData.pageNumber
                : undefined,
          });
          return;
        }
        if (
          overData?.targetType === "page" &&
          overData.pageNumber &&
          overData.pageNumber !== activeData.pageNumber
        ) {
          dispatch({
            type: "MOVE_ITEM_ANYWHERE",
            sourceSectionId: activeData.sectionId,
            questionId: activeData.questionId,
            targetSectionId: "__NEW_FREEFORM__",
            targetPageNumber: overData.pageNumber,
          });
          return;
        }
        return;
      }

      // 3. Canvas Section dragged
      if (activeData.source === "canvas-section" && activeData.sectionId) {
        if (
          (overData?.source === "canvas-section" ||
            overData?.targetType === "section") &&
          overData.sectionId &&
          overData.sectionId !== activeData.sectionId
        ) {
          dispatch({
            type: "REORDER_SECTIONS",
            activeId: activeData.sectionId,
            overId: overData.sectionId,
          });
          return;
        }
        if (
          overData?.targetType === "page" &&
          overData.pageNumber &&
          overData.pageNumber !== activeData.pageNumber
        ) {
          dispatch({
            type: "MOVE_SECTION_TO_PAGE",
            sectionId: activeData.sectionId,
            pageNumber: overData.pageNumber,
          });
          return;
        }
        return;
      }

      // 4. Canvas Header Block dragged inside Page 1 Header
      if (
        activeData.source === "canvas-header-block" &&
        activeData.blockId &&
        overData?.source === "canvas-header-block" &&
        overData.blockId &&
        overData.blockId !== activeData.blockId
      ) {
        dispatch({
          type: "REORDER_HEADER_BLOCKS",
          activeId: activeData.blockId,
          overId: overData.blockId,
        });
      }
    },
    [dispatch]
  );

  const handleConfirmSaveDialog = async (
    targetStatus: "FINALIZED" | "DRAFT",
    metadataPatch: Partial<PaperMetadata>,
    openListAfter?: boolean
  ) => {
    const saved = await persistNow(targetStatus, false, metadataPatch);
    if (saved) {
      setSaveDialogState((prev) => ({ ...prev, open: false }));
      if (targetStatus === "FINALIZED" && openListAfter) {
        setWorkspaceSection("finalized");
      }
    }
  };

  const paperOptions = useMemo(
    () => [
      { value: "NEW", label: "+ Create New Question Paper" },
      ...savedPapers.map((p) => ({
        value: p.id,
        label: `[${p.status === "DRAFT" ? "Draft" : "Final"}] ${p.title} (${
          p.gradeLevel?.name || "Class"
        } • ${p.totalMarks}m)`,
      })),
    ],
    [savedPapers]
  );

  return (
    <div className="space-y-4">
      {/* Studio Top Toolbar */}
      <Card className="rounded-2xl border border-border/80 bg-card p-3 sm:p-4 shadow-xs print:hidden">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Left: Title & Saved Paper Switcher */}
          <div className="flex flex-wrap items-center gap-2.5 min-w-0">
            <div className="h-9 w-9 rounded-xl bg-primary/12 text-primary flex items-center justify-center shrink-0">
              <FileText className="h-4.5 w-4.5" />
            </div>

            <div className="min-w-[220px] sm:min-w-[270px]">
              <ShadcnSelect
                value={selectedPaperId}
                onValueChange={handleSelectPaper}
                options={paperOptions}
                placeholder={
                  isLoadingPapers ? "Loading papers..." : "Select or create paper"
                }
              />
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => handleSelectPaper("NEW")}
              className="h-9 px-3 rounded-lg text-xs font-semibold gap-1.5 cursor-pointer"
            >
              <FilePlus2 className="h-3.5 w-3.5" />
              New
            </Button>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setDraftsDialogOpen(true)}
              className="h-9 px-3 rounded-lg text-xs font-semibold gap-1.5 cursor-pointer"
            >
              <FileEdit className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
              Drafts
              <Badge
                variant="outline"
                className="text-[10px] font-bold px-1.5 py-0 h-5 bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/35"
              >
                {draftCount}
              </Badge>
            </Button>

            <Button
              type="button"
              variant={workspaceSection === "finalized" ? "default" : "outline"}
              size="sm"
              onClick={() =>
                setWorkspaceSection((prev) =>
                  prev === "finalized" ? "builder" : "finalized"
                )
              }
              className="h-9 px-3 rounded-lg text-xs font-semibold gap-1.5 cursor-pointer"
            >
              <CheckCircle2
                className={cn(
                  "h-3.5 w-3.5",
                  workspaceSection === "finalized"
                    ? "text-primary-foreground"
                    : "text-emerald-600 dark:text-emerald-400"
                )}
              />
              Finalized List
              <Badge
                variant="outline"
                className={cn(
                  "text-[10px] font-bold px-1.5 py-0 h-5",
                  workspaceSection === "finalized"
                    ? "bg-white/15 text-primary-foreground border-white/30"
                    : "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/35"
                )}
              >
                {finalizedCount}
              </Badge>
            </Button>

            {doc.metadata.paperId && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() =>
                  setDeleteTarget({
                    id: doc.metadata.paperId!,
                    title: doc.metadata.title,
                  })
                }
                className="h-9 w-9 text-destructive cursor-pointer"
                title="Delete current paper"
              >
                <IcTwotoneDelete className="h-4 w-4" />
              </Button>
            )}
          </div>

          {/* Right: Language Switcher, Validation, Undo/Redo, View Mode, Save & Print */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Prominent Paper Language Switcher (EN / BN / AR) */}
            <div
              className="inline-flex items-center gap-1 rounded-lg border border-border bg-muted/40 p-0.5"
              title="Switch Question Paper Language (English / বাংলা / العربية)"
            >
              <Languages className="h-3.5 w-3.5 text-primary ml-1.5 mr-0.5 shrink-0" />
              {(
                [
                  { code: "EN", label: "EN" },
                  { code: "BN", label: "বাংলা" },
                  { code: "AR", label: "العربية" },
                ] as const
              ).map((langOpt) => (
                <button
                  key={langOpt.code}
                  type="button"
                  onClick={() =>
                    dispatch({
                      type: "SWITCH_LANGUAGE",
                      language: langOpt.code as PaperLanguage,
                    })
                  }
                  className={cn(
                    "h-7 px-2 rounded-md text-[11px] font-semibold transition-colors cursor-pointer",
                    doc.metadata.language === langOpt.code
                      ? "bg-primary text-primary-foreground shadow-2xs"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {langOpt.label}
                </button>
              ))}
            </div>

            {/* Arabic & Quranic Keyboard Dock Toggle */}
            <Button
              type="button"
              variant={arabicKeyboardOpen ? "default" : "outline"}
              size="sm"
              onClick={() => setArabicKeyboardOpen((prev) => !prev)}
              className="h-8 px-2.5 rounded-lg text-xs font-semibold gap-1 cursor-pointer"
              title="Open floating Arabic & Quranic Keyboard (with Harakat & Phonetic typing)"
            >
              <Languages className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">عربي Keyboard</span>
            </Button>

            {/* Live Marks Counter & Target Match */}
            <Badge
              variant="outline"
              className={cn(
                "h-8 px-3 rounded-lg text-xs font-semibold gap-1.5",
                marksSummary.isExactMatch
                  ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/30"
                  : "bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/35"
              )}
              title={
                marksSummary.isExactMatch
                  ? "Computed question marks match Target Full Marks"
                  : `Marks mismatch: ${marksSummary.delta > 0 ? "+" : ""}${formatMarksValue(
                      marksSummary.delta
                    )} relative to target full marks`
              }
            >
              {marksSummary.isExactMatch ? (
                <CheckCircle2 className="h-3.5 w-3.5" />
              ) : (
                <AlertTriangle className="h-3.5 w-3.5" />
              )}
              {formatMarksValue(marksSummary.computedTotalMarks)} /{" "}
              {formatMarksValue(marksSummary.targetFullMarks)} Marks
            </Badge>

            {/* Undo / Redo */}
            <div className="inline-flex items-center rounded-lg border border-border bg-background p-0.5">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                disabled={!canUndo}
                onClick={() => dispatch({ type: "UNDO" })}
                className="h-7 w-7 cursor-pointer"
                title="Undo (Ctrl+Z)"
              >
                <Undo2 className="h-3.5 w-3.5" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                disabled={!canRedo}
                onClick={() => dispatch({ type: "REDO" })}
                className="h-7 w-7 cursor-pointer"
                title="Redo (Ctrl+Y)"
              >
                <Redo2 className="h-3.5 w-3.5" />
              </Button>
            </div>

            {/* Split / Builder / Preview Switcher */}
            <div className="inline-flex items-center rounded-lg border border-border bg-muted/40 p-0.5">
              {(
                [
                  { mode: "builder", label: "Editor", Icon: PanelLeft },
                  { mode: "split", label: "Split", Icon: Columns2 },
                  { mode: "preview", label: "Preview", Icon: Eye },
                ] as const
              ).map(({ mode, label, Icon }) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setViewMode(mode)}
                  className={cn(
                    "h-7 px-2.5 rounded-md text-[11px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer",
                    viewMode === mode
                      ? "bg-card text-foreground shadow-2xs"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <Icon className="h-3 w-3" />
                  <span className="hidden md:inline">{label}</span>
                </button>
              ))}
            </div>

            {/* Paper Mode Switcher: Question Paper / Answer Key */}
            <div className="inline-flex items-center rounded-lg border border-border bg-muted/40 p-0.5">
              {(
                [
                  { mode: "paper", label: "Paper", Icon: FileText },
                  { mode: "key", label: "Answer Key", Icon: KeyRound },
                ] as const
              ).map(({ mode, label, Icon }) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setPaperMode(mode)}
                  className={cn(
                    "h-7 px-2.5 rounded-md text-[11px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer",
                    paperMode === mode
                      ? "bg-primary text-primary-foreground shadow-2xs"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <Icon className="h-3 w-3" />
                  <span className="hidden sm:inline">{label}</span>
                </button>
              ))}
            </div>

            {/* Express Class 1-12 Exam Maker */}
            <Button
              type="button"
              variant="default"
              size="sm"
              onClick={() => setQuickStudioOpen(true)}
              className="h-8 px-3 rounded-lg text-xs font-semibold gap-1.5 cursor-pointer bg-gradient-to-r from-primary to-sky-600 text-white border-0 shadow-xs hover:opacity-95"
            >
              <Wand2 className="h-3.5 w-3.5" />
              Express Maker (Class 1–12)
            </Button>

            {/* Researched Templates Gallery */}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setTemplatesOpen(true)}
              className="h-8 px-3 rounded-lg text-xs font-semibold gap-1.5 cursor-pointer"
            >
              <LayoutGrid className="h-3.5 w-3.5 text-primary" />
              Templates
            </Button>

            {/* Import Handwritten Questions Button */}
            <Button
              type="button"
              variant={inspectorTab === "import" ? "default" : "outline"}
              size="sm"
              onClick={() => {
                if (viewMode === "preview") setViewMode("split");
                setInspectorTab("import");
              }}
              className="h-8 px-3 rounded-lg text-xs font-semibold gap-1.5 cursor-pointer"
            >
              <KubaiDuotoneUpload className="h-3.5 w-3.5" />
              Import Handwriting
            </Button>

            {/* Save Status + Save Draft & Finalize Buttons */}
            <div className="inline-flex items-center gap-1.5">
              <Button
                type="button"
                variant={doc.status === "FINALIZED" ? "outline" : "default"}
                size="sm"
                disabled={isSaving}
                onClick={() => {
                  if (!doc.metadata.paperId || !doc.metadata.classId || !doc.metadata.subjectId) {
                    setSaveDialogState({ open: true, mode: "DRAFT" });
                    return;
                  }
                  void persistNow("DRAFT");
                }}
                className="h-8 px-3 rounded-lg text-xs font-semibold gap-1.5 cursor-pointer"
              >
                {isSaving || autoSaveStatus === "saving" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Save className="h-3.5 w-3.5" />
                )}
                {isSaving || autoSaveStatus === "saving"
                  ? "Saving..."
                  : isDirty || !doc.metadata.paperId || doc.status !== "DRAFT"
                  ? "Save Draft"
                  : "Draft Saved"}
              </Button>

              <Button
                type="button"
                variant={doc.status === "FINALIZED" ? "default" : "outline"}
                size="sm"
                disabled={isSaving}
                onClick={() => setSaveDialogState({ open: true, mode: "FINALIZED" })}
                className="h-8 px-2.5 rounded-lg text-xs font-semibold gap-1 cursor-pointer"
                title="Save with Title to Finalized Question Papers list"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">
                  {doc.status === "FINALIZED" ? "Finalized (Save)" : "Finalize & Save"}
                </span>
              </Button>
            </div>

            {/* Direct 1-Click Print Button */}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => handlePrintMode(paperMode)}
              className="h-8 px-3 rounded-lg text-xs font-semibold gap-1.5 cursor-pointer"
              title={
                paperMode === "key"
                  ? "Print Answer Key"
                  : "Print Question Paper"
              }
            >
              <KubaiDuotonePrinter className="h-3.5 w-3.5 text-primary" />
              Print
            </Button>

            {/* Export / Print Menu (Question Paper & Answer Key) */}
            <Popover open={exportMenuOpen} onOpenChange={setExportMenuOpen}>
              <PopoverTrigger className="inline-flex items-center justify-center h-8 px-3 rounded-lg border border-input bg-background hover:bg-muted/60 text-xs font-semibold gap-1.5 cursor-pointer transition-colors">
                <KubaiDuotoneDownload className="h-3.5 w-3.5" />
                Export
              </PopoverTrigger>
              <PopoverContent align="end" className="w-64 p-1.5 rounded-xl space-y-1">
                <button
                  type="button"
                  onClick={() => handlePrintMode("paper")}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left text-xs font-medium hover:bg-muted transition-colors cursor-pointer"
                >
                  <KubaiDuotonePrinter className="h-4 w-4 text-primary shrink-0" />
                  <div>
                    <p className="font-semibold text-foreground">Question Paper (PDF / Print)</p>
                    <p className="text-[10px] text-muted-foreground">Student exam sheet with exact borders</p>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => handlePrintMode("key")}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left text-xs font-medium hover:bg-muted transition-colors cursor-pointer"
                >
                  <KeyRound className="h-4 w-4 text-emerald-600 shrink-0" />
                  <div>
                    <p className="font-semibold text-foreground">Answer Key (PDF / Print)</p>
                    <p className="text-[10px] text-muted-foreground">Teacher marking copy with solutions</p>
                  </div>
                </button>
              </PopoverContent>
            </Popover>
          </div>
        </div>
      </Card>

      {workspaceSection === "finalized" ? (
        <FinalizedPapersLibrary
          embedded
          activePaperId={doc.metadata.paperId}
          onBackToBuilder={() => setWorkspaceSection("builder")}
          onCreateNew={() => handleSelectPaper("NEW")}
          onEditPaper={(paper: BuilderPaperRecord) => {
            setSelectedPaperId(paper.id);
            setWorkspaceSection("builder");
            dispatch({
              type: "LOAD_DOCUMENT",
              document: paper.document,
              markClean: true,
            });
            setInspectorTab("sections");
            if (viewMode === "preview") setViewMode("split");
          }}
          onPrintPaper={(paper: BuilderPaperRecord) => {
            setSelectedPaperId(paper.id);
            setWorkspaceSection("builder");
            dispatch({
              type: "LOAD_DOCUMENT",
              document: paper.document,
              markClean: true,
            });
            setTimeout(() => handlePrintMode("paper"), 180);
          }}
        />
      ) : (
        <DndContext
          sensors={workspaceSensors}
          collisionDetection={emailBuilderCollisionDetection}
          onDragStart={handleWorkspaceDragStart}
          onDragEnd={handleWorkspaceDragEnd}
          onDragCancel={() => setActiveDragLabel(null)}
        >
        <div
          className={cn(
            "grid gap-4 items-start",
            viewMode === "split"
              ? "grid-cols-1 xl:grid-cols-12"
              : "grid-cols-1"
          )}
        >
        {/* LEFT: Builder / Inspector Panel */}
        {viewMode !== "preview" && (
          <Card
            className={cn(
              "rounded-2xl border border-border/80 bg-card shadow-xs overflow-hidden print:hidden",
              viewMode === "split" ? "xl:col-span-5" : "max-w-4xl mx-auto w-full"
            )}
          >
            <Tabs
              value={inspectorTab}
              onValueChange={(val) =>
                setInspectorTab(
                  val as "blocks" | "sections" | "header" | "page" | "import"
                )
              }
              className="flex flex-col"
            >
              <div className="p-2.5 border-b border-border/70 bg-muted/30">
                <TabsList className="w-full h-10 rounded-xl bg-background/80 p-1 grid grid-cols-5 border border-border/60">
                  <TabsTrigger
                    value="blocks"
                    className="rounded-lg text-[11px] font-semibold gap-1 cursor-pointer"
                  >
                    <Blocks className="h-3.5 w-3.5 text-violet-600 dark:text-violet-400 shrink-0" />
                    <span className="truncate">Blocks</span>
                  </TabsTrigger>
                  <TabsTrigger
                    value="sections"
                    className="rounded-lg text-[11px] font-semibold gap-1 cursor-pointer"
                  >
                    <Layers className="h-3.5 w-3.5 text-primary shrink-0" />
                    <span className="truncate">Questions</span>
                  </TabsTrigger>
                  <TabsTrigger
                    value="header"
                    className="rounded-lg text-[11px] font-semibold gap-1 cursor-pointer"
                  >
                    <LayoutTemplate className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
                    <span className="truncate">Header</span>
                  </TabsTrigger>
                  <TabsTrigger
                    value="page"
                    className="rounded-lg text-[11px] font-semibold gap-1 cursor-pointer"
                  >
                    <Settings2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span className="truncate">Borders</span>
                  </TabsTrigger>
                  <TabsTrigger
                    value="import"
                    className="rounded-lg text-[11px] font-semibold gap-1 cursor-pointer"
                  >
                    <KubaiDuotoneUpload className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                    <span className="truncate">Import</span>
                  </TabsTrigger>
                </TabsList>
              </div>

              <div className="p-3 sm:p-4 max-h-[calc(100vh-14rem)] overflow-y-auto">
                <TabsContent value="blocks" className="mt-0">
                  <BlocksPalettePanel
                    sections={doc.sections}
                    language={doc.metadata.language}
                    selectedQuestionId={selectedQuestionId}
                    onInserted={() => {
                      if (viewMode === "builder") setViewMode("split");
                    }}
                    dispatch={dispatch}
                  />
                </TabsContent>

                <TabsContent value="sections" className="mt-0">
                  <SectionEditor
                    sections={doc.sections}
                    globalDefaults={doc.layoutConfig.defaults}
                    language={doc.metadata.language}
                    totalPages={Math.max(1, doc.layoutConfig.pageCount ?? 1)}
                    selectedQuestionId={selectedQuestionId}
                    onSelectQuestion={setSelectedQuestionId}
                    dispatch={dispatch}
                  />
                </TabsContent>

                <TabsContent value="header" className="mt-0">
                  <HeaderBuilderPanel
                    metadata={doc.metadata}
                    layoutConfig={doc.layoutConfig}
                    headerBlocks={doc.headerBlocks}
                    classes={classes}
                    highlightedBlockId={highlightedBlockId}
                    dispatch={dispatch}
                  />
                </TabsContent>

                <TabsContent value="page" className="mt-0">
                  <PageSetupPanel
                    layoutConfig={doc.layoutConfig}
                    schoolLogoUrl={doc.metadata.schoolLogoUrl}
                    dispatch={dispatch}
                  />
                </TabsContent>

                <TabsContent value="import" className="mt-0">
                  <HandwritingImportPanel
                    sections={doc.sections}
                    dispatch={dispatch}
                    onImportedSuccess={() => setInspectorTab("sections")}
                  />
                </TabsContent>
              </div>
            </Tabs>
          </Card>
        )}

        {/* RIGHT: Live A4/Legal/Letter WYSIWYG Preview */}
        {viewMode !== "builder" && (
          <Card
            className={cn(
              "rounded-2xl border border-border/80 bg-card shadow-xs overflow-hidden min-h-[720px] xl:h-[calc(100vh-10.5rem)] print:border-0 print:shadow-none print:h-auto print:overflow-visible",
              viewMode === "split" ? "xl:col-span-7" : "w-full"
            )}
          >
            <LivePaperCanvas
              document={doc}
              paperMode={paperMode}
              selectedQuestionId={selectedQuestionId}
              highlightedBlockId={highlightedBlockId}
              onSelectQuestion={(qId) => {
                setSelectedQuestionId(qId);
                setInspectorTab("sections");
                scrollEditorIntoView(`[data-qpb-editor-id="${qId}"]`);
              }}
              onSelectHeaderBlock={(blockId) => {
                setHighlightedBlockId(blockId);
                setInspectorTab("header");
                scrollEditorIntoView(`[data-qpb-header-id="${blockId}"]`);
              }}
              onUpdateHeaderBlock={(blockId, patch) =>
                dispatch({ type: "UPDATE_HEADER_BLOCK", id: blockId, patch })
              }
              onMoveHeaderBlock={(blockId, direction) =>
                dispatch({ type: "MOVE_HEADER_BLOCK_STEP", id: blockId, direction })
              }
              onAddHeaderBlock={(blockType) => {
                dispatch({ type: "ADD_HEADER_BLOCK", blockType });
                setInspectorTab("header");
              }}
              onDuplicateHeaderBlock={(blockId) =>
                dispatch({ type: "DUPLICATE_HEADER_BLOCK", id: blockId })
              }
              onDeleteHeaderBlock={(blockId) =>
                dispatch({ type: "DELETE_HEADER_BLOCK", id: blockId })
              }
              onMoveQuestion={(sectionId, questionId, direction) =>
                dispatch({
                  type: "MOVE_QUESTION_STEP",
                  sectionId,
                  questionId,
                  direction,
                })
              }
              onMoveItemAnywhere={(
                sourceSectionId,
                questionId,
                targetSectionId,
                targetIndex,
                targetPageNumber
              ) =>
                dispatch({
                  type: "MOVE_ITEM_ANYWHERE",
                  sourceSectionId,
                  questionId,
                  targetSectionId,
                  targetIndex,
                  targetPageNumber,
                })
              }
              onInsertItemAnywhere={(
                questionType,
                contentBlockKind,
                targetSectionId,
                targetIndex,
                targetPageNumber
              ) => {
                dispatch({
                  type: "INSERT_ITEM_ANYWHERE",
                  questionType,
                  contentBlockKind,
                  targetSectionId,
                  targetIndex,
                  targetPageNumber,
                });
              }}
              onAlignQuestion={(sectionId, questionId, align) =>
                dispatch({
                  type: "UPDATE_QUESTION_STYLE_OVERRIDES",
                  sectionId,
                  questionId,
                  patch: {
                    questionTextAlign: align,
                    stemAlign: align,
                  },
                })
              }
              onDuplicateQuestion={(sectionId, questionId) =>
                dispatch({
                  type: "DUPLICATE_QUESTION",
                  sectionId,
                  questionId,
                })
              }
              onDeleteQuestion={(sectionId, questionId) =>
                dispatch({
                  type: "DELETE_QUESTION",
                  sectionId,
                  questionId,
                })
              }
              onUpdateSection={(sectionId, patch) =>
                dispatch({ type: "UPDATE_SECTION", sectionId, patch })
              }
              onMoveSectionStep={(sectionId, direction) =>
                dispatch({ type: "MOVE_SECTION_STEP", sectionId, direction })
              }
              onMoveSectionToPage={(sectionId, targetPage) =>
                dispatch({
                  type: "MOVE_SECTION_TO_PAGE",
                  sectionId,
                  pageNumber: targetPage,
                })
              }
              onDuplicateSection={(sectionId) =>
                dispatch({ type: "DUPLICATE_SECTION", sectionId })
              }
              onDeleteSection={(sectionId) =>
                dispatch({ type: "DELETE_SECTION", sectionId })
              }
              onSetPageCount={(nextCount) =>
                dispatch({
                  type: "SET_PAGE_COUNT",
                  pageCount: nextCount,
                })
              }
              onAutoDistributePages={(count) =>
                dispatch({
                  type: "AUTO_DISTRIBUTE_PAGES",
                  pageCount: count,
                })
              }
              onMoveQuestionToPage={(sectionId, questionId, pageNumber) =>
                dispatch({
                  type: "UPDATE_QUESTION",
                  sectionId,
                  questionId,
                  patch: { pageNumber, startOnNewPage: false },
                })
              }
              onPrintCurrent={() => handlePrintMode(paperMode)}
              onZoomChange={(nextZoom) =>
                dispatch({
                  type: "UPDATE_LAYOUT",
                  patch: { zoom: nextZoom },
                })
              }
            />
          </Card>
        )}
        </div>
        <DragOverlay dropAnimation={null}>
          {activeDragLabel ? (
            <div className="rounded-lg border border-primary/50 bg-primary text-primary-foreground px-3 py-1.5 text-xs font-semibold shadow-lg pointer-events-none">
              {activeDragLabel}
            </div>
          ) : null}
        </DragOverlay>
        </DndContext>
      )}

      <FinalizePaperDialog
        open={saveDialogState.open}
        onOpenChange={(open) => setSaveDialogState((prev) => ({ ...prev, open }))}
        mode={saveDialogState.mode}
        document={doc}
        computedTotalMarks={marksSummary.computedTotalMarks}
        classes={classes}
        isSaving={isSaving}
        onConfirmSave={handleConfirmSaveDialog}
      />

      <PaperTemplatesDialog
        open={templatesOpen}
        onOpenChange={setTemplatesOpen}
        classes={classes}
        currentMetadata={doc.metadata}
        onLoadTemplate={(templateDoc) => {
          setSelectedPaperId("NEW");
          dispatch({
            type: "LOAD_DOCUMENT",
            document: templateDoc,
            markClean: false,
          });
          toast.success(`Loaded "${templateDoc.metadata.title}" template!`);
          setInspectorTab("sections");
          if (viewMode === "builder") setViewMode("split");
        }}
      />

      <QuickExamStudioDialog
        open={quickStudioOpen}
        onOpenChange={setQuickStudioOpen}
        classes={classes}
        currentMetadata={doc.metadata}
        dispatch={dispatch}
        onApplied={() => {
          setInspectorTab("sections");
          if (viewMode === "builder") setViewMode("split");
        }}
      />

      <SavedDraftsDialog
        open={draftsDialogOpen}
        onOpenChange={setDraftsDialogOpen}
        papers={savedPapers}
        activePaperId={doc.metadata.paperId}
        isLoading={isLoadingPapers}
        onEditPaper={(paper) => {
          setSelectedPaperId(paper.id);
          dispatch({
            type: "LOAD_DOCUMENT",
            document: paper.document,
            markClean: true,
          });
          setInspectorTab("sections");
          if (viewMode === "preview") setViewMode("split");
        }}
        onDeletePaper={(paper) =>
          setDeleteTarget({ id: paper.id, title: paper.title })
        }
        onCreateNew={() => handleSelectPaper("NEW")}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Delete Question Paper"
        description={`Are you sure you want to delete "${
          deleteTarget?.title || ""
        }"? This action cannot be undone.`}
        confirmLabel="Delete Paper"
        isLoading={isDeleting}
        onConfirm={handleDeleteTarget}
      />

      <ArabicKeyboardDock
        open={arabicKeyboardOpen}
        onClose={() => setArabicKeyboardOpen(false)}
      />
    </div>
  );
}
