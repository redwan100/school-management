"use client";

import { useState, useMemo } from "react";
import { useAppSelector } from "@/redux/hooks";
import {
  useGetClassesQuery,
  useCreateAcademicEntityMutation,
  useUpdateAcademicEntityMutation,
  useDeleteAcademicEntityMutation,
} from "@/redux/api/baseApi";
import {
  Layers,
  BookOpen,
  Plus,
  Search,
  CheckCircle2,
  AlertCircle,
  Users,
  GraduationCap,
  X,
  Sparkles,
  ChevronRight,
  UserCheck,
  MoreVertical,
} from "lucide-react";
import { WithiconsEditDuo } from "@/components/icons/EditDuoIcon";
import { IcTwotoneDelete } from "@/components/icons/TrashDuoIcon";
import { KubaiDuotonePrinter } from "@/components/icons/PrinterDuoIcon";
import {
  printClassWiseSubjects,
  type PrintableClassRecord,
  type PrintableSectionItem,
  type PrintableSubjectItem,
} from "@/lib/print-class-subjects";
import { cn } from "@/lib/utils";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { AnimatedNumber } from "@/components/common/AnimatedNumber";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ShadcnSelect, FormSwitch } from "@/components/ui/form-field";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { FormDialog } from "@/components/common/FormDialog";
import { CreateClassModal } from "@/components/modules/CreateClassModal";

interface ClassSubjectManagerProps {
  showBanner?: boolean;
}

function suggestSubjectCode(name: string, orderIndex?: number): string {
  const letters = name
    .trim()
    .toUpperCase()
    .replace(/[^A-Z]/g, "")
    .slice(0, 4);
  if (!letters) return "";
  return `${letters}-${orderIndex || 1}`;
}

function getApiErrorMessage(err: unknown, fallback: string): string {
  if (err && typeof err === "object" && "data" in err) {
    const data = (err as { data?: { message?: string } }).data;
    if (data?.message) return data.message;
  }
  return fallback;
}

export default function ClassSubjectManager({ showBanner = false }: ClassSubjectManagerProps) {
  const { activeTenantId, activeTenantName, activeRole } = useAppSelector((state) => state.auth);
  const canModify = activeRole === "SUPER_ADMIN" || activeRole === "SCHOOL_ADMIN";

  const { data: classesResponse, isLoading } = useGetClassesQuery({
    tenantId: activeTenantId,
  });

  const [createAcademicEntity, { isLoading: isCreating }] = useCreateAcademicEntityMutation();
  const [updateAcademicEntity, { isLoading: isUpdating }] = useUpdateAcademicEntityMutation();
  const [deleteAcademicEntity, { isLoading: isDeleting }] = useDeleteAcademicEntityMutation();

  const classes: PrintableClassRecord[] = useMemo(
    () => (Array.isArray(classesResponse?.data) ? classesResponse.data : []),
    [classesResponse]
  );

  const [selectedClassId, setSelectedClassId] = useState<string>("");
  const [pendingClassId, setPendingClassId] = useState<string | null>(null);
  const [classSearch, setClassSearch] = useState("");
  const [subjectSearch, setSubjectSearch] = useState("");
  const [subjectTypeFilter, setSubjectTypeFilter] = useState<"ALL" | "CORE" | "OPTIONAL">("ALL");
  const [openPrintMenu, setOpenPrintMenu] = useState(false);
  const [openClassesMenu, setOpenClassesMenu] = useState(false);

  // Create Class Modal
  const [showCreateClass, setShowCreateClass] = useState(false);

  // Edit / Delete Class Modal
  const [editingClass, setEditingClass] = useState<PrintableClassRecord | null>(null);
  const [editClassName, setEditClassName] = useState("");
  const [editClassOrder, setEditClassOrder] = useState("1");
  const [deletingClass, setDeletingClass] = useState<PrintableClassRecord | null>(null);
  const [classActionError, setClassActionError] = useState("");

  // Create / Edit Subject Modal
  const [showSubjectModal, setShowSubjectModal] = useState(false);
  const [editingSubject, setEditingSubject] = useState<
    (PrintableSubjectItem & { gradeLevelId?: string }) | null
  >(null);
  const [subjectClassId, setSubjectClassId] = useState("");
  const [subjectName, setSubjectName] = useState("");
  const [subjectCode, setSubjectCode] = useState("");
  const [codeManuallyEdited, setCodeManuallyEdited] = useState(false);
  const [isOptional, setIsOptional] = useState(false);
  const [subjectFeedback, setSubjectFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Delete Subject Modal
  const [deletingSubject, setDeletingSubject] = useState<PrintableSubjectItem | null>(null);

  const filteredClasses = useMemo(() => {
    if (!classSearch.trim()) return classes;
    const q = classSearch.toLowerCase();
    return classes.filter((c) => c.name?.toLowerCase().includes(q));
  }, [classes, classSearch]);

  const selectedClass = useMemo(() => {
    if (pendingClassId) {
      const pendingMatch = classes.find((c) => c.id === pendingClassId);
      if (pendingMatch) return pendingMatch;
    }
    return classes.find((c) => c.id === selectedClassId) || classes[0] || null;
  }, [classes, selectedClassId, pendingClassId]);

  const classSubjects: PrintableSubjectItem[] = useMemo(
    () => selectedClass?.subjects || [],
    [selectedClass]
  );

  const coreSubjectsCount = useMemo(
    () => classSubjects.filter((s) => !s.isOptional).length,
    [classSubjects]
  );

  const optionalSubjectsCount = useMemo(
    () => classSubjects.filter((s) => Boolean(s.isOptional)).length,
    [classSubjects]
  );

  const filteredSubjects = useMemo(() => {
    const q = subjectSearch.trim().toLowerCase();
    return classSubjects.filter((s) => {
      if (subjectTypeFilter === "CORE" && s.isOptional) return false;
      if (subjectTypeFilter === "OPTIONAL" && !s.isOptional) return false;
      if (!q) return true;
      return s.name?.toLowerCase().includes(q) || s.code?.toLowerCase().includes(q);
    });
  }, [classSubjects, subjectSearch, subjectTypeFilter]);

  const totalSubjectsCount = useMemo(
    () => classes.reduce((sum, c) => sum + (c.subjects?.length || 0), 0),
    [classes]
  );

  const totalStudentsCount = useMemo(
    () => classes.reduce((sum, c) => sum + (c._count?.students || 0), 0),
    [classes]
  );

  const openAddSubjectModal = () => {
    const targetCls = selectedClass;
    setEditingSubject(null);
    setSubjectClassId(targetCls?.id || "");
    setSubjectName("");
    setSubjectCode("");
    setCodeManuallyEdited(false);
    setIsOptional(false);
    setSubjectFeedback(null);
    setShowSubjectModal(true);
  };

  const openEditSubjectModal = (sub: PrintableSubjectItem & { gradeLevelId?: string }) => {
    setEditingSubject(sub);
    setSubjectClassId(sub.gradeLevelId || selectedClass?.id || "");
    setSubjectName(sub.name || "");
    setSubjectCode(sub.code || "");
    setCodeManuallyEdited(true);
    setIsOptional(Boolean(sub.isOptional));
    setSubjectFeedback(null);
    setShowSubjectModal(true);
  };

  const handleSubjectNameChange = (val: string) => {
    setSubjectName(val);
    if (!editingSubject && !codeManuallyEdited) {
      const targetCls = classes.find((c) => c.id === subjectClassId) || selectedClass;
      setSubjectCode(suggestSubjectCode(val, targetCls?.orderIndex ?? undefined));
    }
  };

  const handleSaveSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubjectFeedback(null);

    if (!subjectClassId || !subjectName.trim() || !subjectCode.trim()) {
      setSubjectFeedback({
        type: "error",
        text: "Class, Subject Name, and Subject Code are required.",
      });
      return;
    }

    try {
      const res = editingSubject
        ? await updateAcademicEntity({
            type: "SUBJECT",
            id: editingSubject.id,
            gradeLevelId: subjectClassId,
            name: subjectName.trim(),
            code: subjectCode.trim().toUpperCase(),
            isOptional,
          }).unwrap()
        : await createAcademicEntity({
            type: "SUBJECT",
            gradeLevelId: subjectClassId,
            name: subjectName.trim(),
            code: subjectCode.trim().toUpperCase(),
            isOptional,
            tenantId: activeTenantId || "ideal-school",
          }).unwrap();

      setSelectedClassId(subjectClassId);
      setSubjectFeedback({
        type: "success",
        text:
          res?.message ||
          (editingSubject ? "Subject updated successfully!" : "Subject added successfully!"),
      });

      setTimeout(() => {
        setShowSubjectModal(false);
        setSubjectFeedback(null);
      }, 700);
    } catch (err: unknown) {
      setSubjectFeedback({
        type: "error",
        text: getApiErrorMessage(err, "Failed to save subject."),
      });
    }
  };

  const handleConfirmDeleteSubject = async () => {
    if (!deletingSubject) return;
    try {
      await deleteAcademicEntity({ type: "SUBJECT", id: deletingSubject.id }).unwrap();
      setDeletingSubject(null);
    } catch {
      setDeletingSubject(null);
    }
  };

  const openEditClassModal = (cls: PrintableClassRecord) => {
    setEditingClass(cls);
    setEditClassName(cls.name || "");
    setEditClassOrder(String(cls.orderIndex || 1));
    setClassActionError("");
  };

  const handleSaveClassEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingClass || !editClassName.trim()) return;
    setClassActionError("");

    try {
      await updateAcademicEntity({
        type: "GRADE_LEVEL",
        id: editingClass.id,
        name: editClassName.trim(),
        orderIndex: Number(editClassOrder) || 1,
      }).unwrap();
      setEditingClass(null);
    } catch (err: unknown) {
      setClassActionError(getApiErrorMessage(err, "Failed to update class."));
    }
  };

  const handleConfirmDeleteClass = async () => {
    if (!deletingClass) return;
    setClassActionError("");
    try {
      await deleteAcademicEntity({ type: "GRADE_LEVEL", id: deletingClass.id }).unwrap();
      if (selectedClassId === deletingClass.id) {
        setSelectedClassId("");
      }
      setDeletingClass(null);
    } catch (err: unknown) {
      setClassActionError(getApiErrorMessage(err, "Failed to delete class."));
    }
  };

  const handlePrintSelectedClass = () => {
    if (!selectedClass) return;
    const filterLabel =
      subjectTypeFilter === "CORE"
        ? "Core Subjects Only"
        : subjectTypeFilter === "OPTIONAL"
        ? "Optional Subjects Only"
        : subjectSearch.trim()
        ? `Filtered: "${subjectSearch.trim()}"`
        : "All Assigned Subjects";

    printClassWiseSubjects([{ ...selectedClass, subjects: filteredSubjects }], {
      schoolName: activeTenantName || "Ideal International School",
      filterLabel,
    });
  };

  const handlePrintAllClasses = () => {
    const targetList = filteredClasses.length > 0 ? filteredClasses : classes;
    if (targetList.length === 0) return;
    printClassWiseSubjects(targetList, {
      schoolName: activeTenantName || "Ideal International School",
      filterLabel: "Complete Class-Wise Curriculum",
    });
  };

  const isSavingSubject = isCreating || isUpdating;

  return (
    <div className="space-y-6 animate-in fade-in-50 duration-200">
      {showBanner && (
        <>
          <div className="relative overflow-hidden rounded-2xl border border-primary/20 bg-gradient-to-br from-primary/[0.08] via-card to-chart-2/[0.08] p-5 sm:p-6 shadow-xs">
            <div className="pointer-events-none absolute -right-14 -top-14 h-44 w-44 rounded-full bg-primary/10 blur-2xl" />
            <div className="pointer-events-none absolute -bottom-16 left-1/3 h-40 w-40 rounded-full bg-chart-2/10 blur-2xl" />
            <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-5">
              <div className="flex items-start gap-4 max-w-2xl">
                <div className="hidden sm:flex h-12 w-12 rounded-2xl bg-gradient-to-br from-primary to-primary/80 text-primary-foreground items-center justify-center shrink-0 shadow-sm ring-4 ring-primary/10">
                  <BookOpen className="h-6 w-6" />
                </div>
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge
                      variant="outline"
                      className="text-[11px] font-semibold bg-primary/12 text-primary border-primary/25 px-2.5 py-0.5 rounded-full gap-1.5"
                    >
                      <Sparkles className="h-3 w-3" />
                      Academic Curriculum
                    </Badge>
                    {activeTenantName && (
                      <span className="text-[11px] font-medium text-muted-foreground">
                        {activeTenantName}
                      </span>
                    )}
                  </div>
                  <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
                    Classes &amp; Subject Management
                  </h1>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Create academic classes and manage subjects (create, update, and delete) under each class.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 lg:shrink-0">
                {classes.length > 0 && (
                  <Popover open={openPrintMenu} onOpenChange={setOpenPrintMenu}>
                    <PopoverTrigger
                      render={
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="h-9.5 rounded-xl px-3.5 text-xs font-semibold gap-1.5 cursor-pointer border-primary/30 bg-card/90 text-primary hover:bg-primary/10 shadow-2xs"
                        >
                          <KubaiDuotonePrinter className="h-4 w-4" />
                          Print Subjects
                        </Button>
                      }
                    />
                    <PopoverContent
                      align="end"
                      sideOffset={8}
                      className="w-64 p-0 overflow-hidden rounded-2xl border border-border/90 bg-popover/95 backdrop-blur-xl shadow-xl text-left"
                    >
                      <div className="px-3.5 py-2.5 bg-gradient-to-r from-primary/10 via-muted/40 to-transparent border-b border-border/80">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-primary block">
                          Curriculum Print Options
                        </span>
                        <p className="text-xs font-semibold text-foreground mt-0.5">
                          Class-Wise Syllabus Print
                        </p>
                      </div>
                      <div className="p-1.5 space-y-0.5">
                        <button
                          type="button"
                          disabled={!selectedClass}
                          onClick={() => {
                            setOpenPrintMenu(false);
                            handlePrintSelectedClass();
                          }}
                          className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left hover:bg-primary/10 transition-colors cursor-pointer disabled:opacity-50"
                        >
                          <div className="h-7 w-7 rounded-lg bg-primary/12 text-primary flex items-center justify-center shrink-0">
                            <KubaiDuotonePrinter className="h-3.5 w-3.5" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-foreground truncate">
                              Print {selectedClass?.name || "Selected Class"}
                            </p>
                            <p className="text-[10px] text-muted-foreground truncate">
                              {filteredSubjects.length} subject(s) in current view
                            </p>
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setOpenPrintMenu(false);
                            handlePrintAllClasses();
                          }}
                          className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left hover:bg-chart-2/12 transition-colors cursor-pointer"
                        >
                          <div className="h-7 w-7 rounded-lg bg-chart-2/15 text-chart-2 flex items-center justify-center shrink-0">
                            <Layers className="h-3.5 w-3.5" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-foreground">
                              Print All Classes ({filteredClasses.length})
                            </p>
                            <p className="text-[10px] text-muted-foreground truncate">
                              Separate A4 page per class
                            </p>
                          </div>
                        </button>
                      </div>
                    </PopoverContent>
                  </Popover>
                )}

                {canModify && (
                  <>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setShowCreateClass(true)}
                      className="h-9.5 rounded-xl px-3.5 text-xs font-semibold gap-1.5 cursor-pointer border-primary/30 bg-card/90 hover:bg-primary/10 hover:text-primary shadow-2xs"
                    >
                      <Plus className="h-4 w-4 text-primary" />
                      Create Class
                    </Button>
                    <Button
                      size="sm"
                      disabled={!selectedClass}
                      onClick={openAddSubjectModal}
                      className="h-9.5 rounded-xl px-4 text-xs font-semibold gap-1.5 cursor-pointer bg-primary text-primary-foreground hover:bg-primary/90 shadow-sm"
                    >
                      <Plus className="h-4 w-4" />
                      Add Subject
                    </Button>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="group relative overflow-hidden rounded-2xl border border-border/80 bg-gradient-to-br from-primary/[0.07] via-card to-card p-5 shadow-xs hover:border-primary/35 transition-all">
              <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-primary via-primary/75 to-transparent" />
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-muted-foreground">Total Classes</p>
                  <div className="text-3xl font-extrabold tracking-tight text-foreground">
                    <AnimatedNumber value={classes.length} />
                  </div>
                </div>
                <div className="h-10 w-10 rounded-xl bg-primary/15 text-primary border border-primary/20 flex items-center justify-center shrink-0">
                  <Layers className="h-5 w-5" />
                </div>
              </div>
              <p className="mt-2.5 text-[11px] text-muted-foreground">Configured grade levels</p>
            </div>

            <div className="group relative overflow-hidden rounded-2xl border border-border/80 bg-gradient-to-br from-chart-2/[0.07] via-card to-card p-5 shadow-xs hover:border-chart-2/40 transition-all">
              <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-chart-2 via-chart-2/75 to-transparent" />
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-muted-foreground">Total Subjects</p>
                  <div className="text-3xl font-extrabold tracking-tight text-foreground">
                    <AnimatedNumber value={totalSubjectsCount} />
                  </div>
                </div>
                <div className="h-10 w-10 rounded-xl bg-chart-2/15 text-chart-2 border border-chart-2/25 flex items-center justify-center shrink-0">
                  <BookOpen className="h-5 w-5" />
                </div>
              </div>
              <p className="mt-2.5 text-[11px] text-muted-foreground">Assigned across all classes</p>
            </div>

            <div className="group relative overflow-hidden rounded-2xl border border-border/80 bg-gradient-to-br from-chart-5/[0.07] via-card to-card p-5 shadow-xs hover:border-chart-5/40 transition-all">
              <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-chart-5 via-chart-5/75 to-transparent" />
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-muted-foreground">Enrolled Students</p>
                  <div className="text-3xl font-extrabold tracking-tight text-foreground">
                    <AnimatedNumber value={totalStudentsCount} />
                  </div>
                </div>
                <div className="h-10 w-10 rounded-xl bg-chart-5/15 text-chart-5 border border-chart-5/25 flex items-center justify-center shrink-0">
                  <GraduationCap className="h-5 w-5" />
                </div>
              </div>
              <p className="mt-2.5 text-[11px] text-muted-foreground">Active students in classes</p>
            </div>
          </div>
        </>
      )}

      {/* Master-Detail Class & Subject Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Panel: Classes List */}
        <Card className="lg:col-span-5 rounded-2xl border border-border/80 bg-card shadow-xs overflow-hidden">
          <CardHeader className="p-4 sm:p-5 pb-4 border-b border-border/70 bg-gradient-to-r from-primary/[0.08] via-card to-chart-5/[0.05] space-y-3.5">
            <div className="flex items-center justify-between gap-2.5">
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <div className="h-10 w-10 rounded-xl bg-primary/15 text-primary border border-primary/20 flex items-center justify-center shrink-0 shadow-2xs">
                  <Layers className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <CardTitle className="text-sm sm:text-base font-bold text-foreground truncate">
                      Academic Classes
                    </CardTitle>
                    <Badge
                      variant="outline"
                      className="text-[10px] font-bold px-2 py-0.5 bg-primary/12 text-primary border-primary/25 rounded-full shrink-0"
                    >
                      {classes.length}
                    </Badge>
                  </div>
                  <CardDescription className="text-[11px] mt-0.5 truncate">
                    Select a grade level to inspect &amp; manage subjects
                  </CardDescription>
                </div>
              </div>
              {(classes.length > 0 || canModify) && (
                <Popover open={openClassesMenu} onOpenChange={setOpenClassesMenu}>
                  <PopoverTrigger
                    render={
                      <button
                        type="button"
                        aria-label="Academic classes actions"
                        title="Class actions & print"
                        className={cn(
                          "h-9 w-9 rounded-full border inline-flex items-center justify-center transition-colors duration-150 cursor-pointer shadow-2xs shrink-0",
                          openClassesMenu
                            ? "bg-primary text-primary-foreground border-primary shadow-sm"
                            : "bg-card border-border/90 text-muted-foreground hover:bg-primary/10 hover:border-primary/40 hover:text-primary"
                        )}
                      >
                        <MoreVertical className="h-4 w-4" />
                      </button>
                    }
                  />
                  <PopoverContent
                    align="end"
                    sideOffset={8}
                    className="w-64 p-0 overflow-hidden rounded-2xl border border-border/90 bg-popover/95 backdrop-blur-xl shadow-xl text-left"
                  >
                    <div className="px-3.5 py-2.5 bg-gradient-to-r from-primary/10 via-muted/40 to-transparent border-b border-border/80">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-primary block">
                        Class Actions
                      </span>
                      <p className="text-xs font-semibold text-foreground mt-0.5">
                        Manage &amp; Print Grade Levels
                      </p>
                    </div>
                    <div className="p-1.5 space-y-0.5">
                      {canModify && (
                        <button
                          type="button"
                          onClick={() => {
                            setOpenClassesMenu(false);
                            setShowCreateClass(true);
                          }}
                          className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left hover:bg-primary/10 transition-colors cursor-pointer"
                        >
                          <div className="h-7 w-7 rounded-lg bg-primary/12 text-primary flex items-center justify-center shrink-0">
                            <Plus className="h-3.5 w-3.5" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-foreground">
                              Create Class
                            </p>
                            <p className="text-[10px] text-muted-foreground truncate">
                              Add new academic grade level
                            </p>
                          </div>
                        </button>
                      )}
                      {classes.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setOpenClassesMenu(false);
                            handlePrintAllClasses();
                          }}
                          className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left hover:bg-chart-2/12 transition-colors cursor-pointer"
                        >
                          <div className="h-7 w-7 rounded-lg bg-chart-2/15 text-chart-2 flex items-center justify-center shrink-0">
                            <KubaiDuotonePrinter className="h-3.5 w-3.5" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-foreground">
                              Print All Classes ({filteredClasses.length})
                            </p>
                            <p className="text-[10px] text-muted-foreground truncate">
                              Class-wise A4 syllabus sheets
                            </p>
                          </div>
                        </button>
                      )}
                    </div>
                  </PopoverContent>
                </Popover>
              )}
            </div>

            <div className="relative">
              <Search className="h-3.5 w-3.5 text-primary absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                placeholder="Search classes by name..."
                value={classSearch}
                onChange={(e) => setClassSearch(e.target.value)}
                className="h-9 pl-9 pr-8 text-xs rounded-xl bg-background/90 border-border/80 focus-visible:border-primary/50"
              />
              {classSearch && (
                <button
                  type="button"
                  onClick={() => setClassSearch("")}
                  aria-label="Clear class search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </CardHeader>

          <CardContent className="p-3 space-y-2 max-h-[580px] overflow-y-auto bg-muted/[0.15]">
            {isLoading ? (
              <div className="p-10 text-center text-xs text-muted-foreground">
                Loading classes...
              </div>
            ) : filteredClasses.length === 0 ? (
              <div className="p-8 text-center space-y-2.5 rounded-xl border border-dashed border-border bg-card">
                <p className="text-xs font-semibold text-muted-foreground">No matching classes found.</p>
                {canModify && !classSearch.trim() && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setShowCreateClass(true)}
                    className="h-8 text-xs gap-1.5 rounded-xl cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Create First Class
                  </Button>
                )}
              </div>
            ) : (
              filteredClasses.map((cls) => {
                const isSelected = selectedClass?.id === cls.id;
                const subCount = cls.subjects?.length || 0;
                const secCount = cls.sections?.length || 0;
                const studentCount = cls._count?.students || 0;

                return (
                  <div
                    key={cls.id}
                    onClick={() => {
                      setPendingClassId(null);
                      setSelectedClassId(cls.id);
                    }}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setPendingClassId(null);
                        setSelectedClassId(cls.id);
                      }
                    }}
                    className={cn(
                      "group relative p-3 rounded-xl border transition-all duration-150 cursor-pointer flex items-center justify-between gap-2.5",
                      isSelected
                        ? "border-primary/50 bg-gradient-to-r from-primary/[0.09] via-primary/[0.03] to-card shadow-xs ring-1 ring-primary/15"
                        : "border-border/75 bg-card hover:border-primary/30 hover:bg-primary/[0.02] hover:shadow-2xs"
                    )}
                  >
                    {isSelected && (
                      <span className="absolute left-0 top-2.5 bottom-2.5 w-1 rounded-r-full bg-primary" />
                    )}

                    <div className="flex items-center gap-3 min-w-0 pl-1">
                      <div
                        className={cn(
                          "h-10 w-10 rounded-xl flex flex-col items-center justify-center shrink-0 border transition-all font-bold",
                          isSelected
                            ? "bg-primary text-primary-foreground border-primary shadow-xs"
                            : "bg-primary/10 text-primary border-primary/20 group-hover:bg-primary/15"
                        )}
                      >
                        <span className="text-[8px] uppercase tracking-wider opacity-80 leading-none">
                          Lvl
                        </span>
                        <span className="text-xs font-extrabold leading-tight">
                          {String(cls.orderIndex || 1).padStart(2, "0")}
                        </span>
                      </div>

                      <div className="min-w-0 space-y-1.5">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={cn(
                              "text-xs sm:text-[13px] font-bold truncate",
                              isSelected ? "text-primary" : "text-foreground"
                            )}
                          >
                            {cls.name}
                          </span>
                          {isSelected && (
                            <ChevronRight className="h-3.5 w-3.5 text-primary shrink-0" />
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-chart-2/10 text-chart-2 border border-chart-2/20 font-semibold">
                            <BookOpen className="h-2.5 w-2.5" />
                            {subCount} Subject{subCount === 1 ? "" : "s"}
                          </span>
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-muted/70 text-muted-foreground border border-border/70 font-medium">
                            {secCount} Sec
                          </span>
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-chart-5/10 text-chart-5 border border-chart-5/20 font-semibold">
                            <Users className="h-2.5 w-2.5" />
                            {studentCount}
                          </span>
                        </div>
                      </div>
                    </div>

                    {canModify && (
                      <div
                        className="flex items-center gap-1.5 shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => openEditClassModal(cls)}
                          title="Edit Class"
                          className="h-7.5 w-7.5 rounded-lg bg-primary/10 text-primary border border-primary/20 hover:bg-primary/20 cursor-pointer"
                        >
                          <WithiconsEditDuo className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => {
                            setClassActionError("");
                            setDeletingClass(cls);
                          }}
                          title="Delete Class"
                          className="h-7.5 w-7.5 rounded-lg bg-destructive/10 text-destructive border border-destructive/20 hover:bg-destructive/20 cursor-pointer"
                        >
                          <IcTwotoneDelete className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>

        {/* Right Panel: Subjects under Selected Class */}
        <Card className="lg:col-span-7 rounded-2xl border border-border/80 bg-card shadow-xs overflow-hidden">
          <CardHeader className="p-4 sm:p-5 pb-4 border-b border-border/70 bg-gradient-to-r from-chart-2/[0.08] via-card to-primary/[0.06] space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="h-10 w-10 rounded-xl bg-chart-2/15 text-chart-2 border border-chart-2/25 flex items-center justify-center shrink-0 shadow-2xs">
                  <BookOpen className="h-5 w-5" />
                </div>
                <div className="space-y-0.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <CardTitle className="text-sm sm:text-base font-bold text-foreground truncate">
                      {selectedClass ? `${selectedClass.name} — Subjects` : "Class Subjects"}
                    </CardTitle>
                    {selectedClass && (
                      <Badge
                        variant="outline"
                        className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-chart-2/12 text-chart-2 border-chart-2/25"
                      >
                        {classSubjects.length} Total
                      </Badge>
                    )}
                  </div>
                  <CardDescription className="text-[11px] truncate">
                    {selectedClass
                      ? `Manage core and elective curriculum subjects assigned to ${selectedClass.name}.`
                      : "Select a class from the left panel to manage its subjects."}
                  </CardDescription>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {selectedClass && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={filteredSubjects.length === 0}
                    onClick={handlePrintSelectedClass}
                    title={`Print ${selectedClass.name} subject curriculum`}
                    className="h-8.5 px-3 text-xs font-semibold gap-1.5 rounded-xl cursor-pointer border-primary/25 text-primary bg-card hover:bg-primary/10 shadow-2xs disabled:opacity-50"
                  >
                    <KubaiDuotonePrinter className="h-3.5 w-3.5" />
                    Print {selectedClass.name}
                  </Button>
                )}
                {canModify && selectedClass && (
                  <Button
                    size="sm"
                    onClick={openAddSubjectModal}
                    className="h-8.5 px-3.5 text-xs font-semibold gap-1.5 rounded-xl cursor-pointer bg-primary text-primary-foreground hover:bg-primary/90 shadow-xs"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Subject
                  </Button>
                )}
              </div>
            </div>

            {selectedClass && classSubjects.length > 0 && (
              <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
                <div className="relative flex-1">
                  <Search className="h-3.5 w-3.5 text-primary absolute left-3 top-1/2 -translate-y-1/2" />
                  <Input
                    placeholder={`Search subjects or code in ${selectedClass.name}...`}
                    value={subjectSearch}
                    onChange={(e) => setSubjectSearch(e.target.value)}
                    className="h-9 pl-9 pr-8 text-xs rounded-xl bg-background/90 border-border/80 focus-visible:border-primary/50"
                  />
                  {subjectSearch && (
                    <button
                      type="button"
                      onClick={() => setSubjectSearch("")}
                      aria-label="Clear subject search"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                <div className="inline-flex items-center gap-1 p-1 rounded-xl border border-border/80 bg-muted/50 shrink-0">
                  <button
                    type="button"
                    onClick={() => setSubjectTypeFilter("ALL")}
                    className={cn(
                      "px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all cursor-pointer",
                      subjectTypeFilter === "ALL"
                        ? "bg-primary text-primary-foreground shadow-2xs"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    All ({classSubjects.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setSubjectTypeFilter("CORE")}
                    className={cn(
                      "px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all cursor-pointer",
                      subjectTypeFilter === "CORE"
                        ? "bg-chart-2 text-primary-foreground shadow-2xs"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    Core ({coreSubjectsCount})
                  </button>
                  <button
                    type="button"
                    onClick={() => setSubjectTypeFilter("OPTIONAL")}
                    className={cn(
                      "px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all cursor-pointer",
                      subjectTypeFilter === "OPTIONAL"
                        ? "bg-chart-4 text-primary-foreground shadow-2xs"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    Optional ({optionalSubjectsCount})
                  </button>
                </div>
              </div>
            )}
          </CardHeader>

          <CardContent className="p-0">
            {!selectedClass ? (
              <div className="p-12 text-center text-xs text-muted-foreground">
                Create or select a class to manage its subjects.
              </div>
            ) : filteredSubjects.length === 0 ? (
              <div className="p-10 text-center space-y-3">
                <div className="h-11 w-11 rounded-2xl bg-primary/10 text-primary border border-primary/20 flex items-center justify-center mx-auto">
                  <BookOpen className="h-5 w-5" />
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-bold text-foreground">
                    {subjectSearch.trim() || subjectTypeFilter !== "ALL"
                      ? "No Matching Subjects"
                      : `No Subjects Added in ${selectedClass.name}`}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {subjectSearch.trim() || subjectTypeFilter !== "ALL"
                      ? "Try resetting your search query or subject type filter."
                      : canModify
                      ? `Click "+ Add Subject" to assign subjects under ${selectedClass.name}.`
                      : "No subjects have been assigned to this class yet."}
                  </p>
                </div>
                {subjectSearch.trim() || subjectTypeFilter !== "ALL" ? (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setSubjectSearch("");
                      setSubjectTypeFilter("ALL");
                    }}
                    className="h-8 text-xs gap-1.5 rounded-xl cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                    Reset Filters
                  </Button>
                ) : (
                  canModify && (
                    <Button
                      size="sm"
                      onClick={openAddSubjectModal}
                      className="h-8.5 text-xs gap-1.5 rounded-xl cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add Subject to {selectedClass.name}
                    </Button>
                  )
                )}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader className="bg-gradient-to-r from-primary/[0.08] via-muted/60 to-chart-2/[0.08]">
                    <TableRow className="border-b border-border hover:bg-transparent">
                      <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80 pl-5">
                        Subject
                      </TableHead>
                      <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80">
                        Code
                      </TableHead>
                      <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80">
                        Classification
                      </TableHead>
                      {canModify && (
                        <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80 text-right pr-5">
                          Actions
                        </TableHead>
                      )}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredSubjects.map((sub) => (
                      <TableRow
                        key={sub.id}
                        className="group border-b border-border/60 hover:bg-primary/[0.03] transition-colors"
                      >
                        <TableCell className="py-3 pl-5">
                          <div className="flex items-center gap-2.5">
                            <div
                              className={cn(
                                "h-8 w-8 rounded-xl border flex items-center justify-center shrink-0 text-[11px] font-extrabold shadow-2xs",
                                sub.isOptional
                                  ? "bg-chart-4/15 text-chart-4 border-chart-4/30"
                                  : "bg-chart-2/12 text-chart-2 border-chart-2/25"
                              )}
                            >
                              {(sub.name || "S").slice(0, 2).toUpperCase()}
                            </div>
                            <div className="min-w-0">
                              <p className="font-semibold text-xs text-foreground truncate">
                                {sub.name}
                              </p>
                              <p className="text-[10px] text-muted-foreground">
                                {sub.isOptional ? "Elective Track" : "Mandatory Curriculum"}
                              </p>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="py-3">
                          <Badge
                            variant="outline"
                            className="text-[10px] font-semibold px-2 py-0.5 rounded-lg bg-primary/8 text-primary border-primary/25"
                          >
                            {sub.code}
                          </Badge>
                        </TableCell>
                        <TableCell className="py-3">
                          <Badge
                            variant="outline"
                            className={cn(
                              "text-[10px] font-semibold px-2 py-0.5 rounded-full gap-1.5",
                              sub.isOptional
                                ? "bg-chart-4/15 text-chart-4 border-chart-4/30"
                                : "bg-chart-2/12 text-chart-2 border-chart-2/25"
                            )}
                          >
                            <span
                              className={cn(
                                "h-1.5 w-1.5 rounded-full",
                                sub.isOptional ? "bg-chart-4" : "bg-chart-2"
                              )}
                            />
                            {sub.isOptional ? "Optional" : "Core"}
                          </Badge>
                        </TableCell>
                        {canModify && (
                          <TableCell className="py-3 pr-5 text-right">
                            <div className="inline-flex items-center justify-end gap-1.5">
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                onClick={() => openEditSubjectModal(sub)}
                                className="h-7.5 px-2.5 rounded-lg text-[11px] font-semibold bg-primary/10 text-primary border border-primary/20 hover:bg-primary/15 cursor-pointer"
                              >
                                <WithiconsEditDuo className="h-3.5 w-3.5 mr-1" />
                                Edit
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                onClick={() => setDeletingSubject(sub)}
                                className="h-7.5 px-2.5 rounded-lg text-[11px] font-semibold bg-destructive/10 text-destructive border border-destructive/20 hover:bg-destructive/15 cursor-pointer"
                              >
                                <IcTwotoneDelete className="h-3.5 w-3.5 mr-1" />
                                Delete
                              </Button>
                            </div>
                          </TableCell>
                        )}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}

            {/* Assigned Sections Strip */}
            {selectedClass && (selectedClass.sections?.length || 0) > 0 && (
              <div className="px-5 py-3.5 border-t border-border/70 bg-gradient-to-r from-muted/35 via-muted/20 to-primary/[0.04] flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground mr-1">
                  Sections ({selectedClass.sections?.length || 0}):
                </span>
                {(selectedClass.sections || []).map((sec: PrintableSectionItem) => (
                  <div
                    key={sec.id}
                    className="inline-flex items-center gap-2 px-2.5 py-1 rounded-xl border border-border/80 bg-card shadow-2xs text-[11px]"
                  >
                    <span className="font-semibold text-foreground">{sec.name}</span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-primary/10 text-primary font-semibold">
                      Cap {sec.capacity}
                    </span>
                    {sec.classTeacher?.user?.name && (
                      <span className="inline-flex items-center gap-1 text-[10px] text-muted-foreground">
                        <UserCheck className="h-3 w-3 text-chart-2" />
                        {sec.classTeacher.user.name}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Create Class Modal */}
      <CreateClassModal
        open={showCreateClass}
        onOpenChange={setShowCreateClass}
        onSuccess={(created) => {
          if (created?.id) setPendingClassId(created.id);
        }}
      />

      {/* Create / Edit Subject Modal */}
      <FormDialog
        open={showSubjectModal}
        onOpenChange={setShowSubjectModal}
        title={editingSubject ? "Update Subject" : "Add Subject Under Class"}
        description={
          editingSubject
            ? "Update subject name, code, or curriculum classification."
            : "Create a new subject under the selected academic class."
        }
        icon={BookOpen}
        badgeText={
          classes.find((c) => c.id === subjectClassId)?.name || selectedClass?.name || "Curriculum"
        }
        maxWidth="md"
        footer={
          <div className="flex items-center justify-end gap-2 w-full">
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowSubjectModal(false)}
              className="h-9 px-3.5 text-xs cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form="class-subject-form"
              disabled={isSavingSubject}
              className="h-9 px-4 text-xs font-semibold cursor-pointer"
            >
              {isSavingSubject
                ? "Saving..."
                : editingSubject
                ? "Update Subject"
                : "Create Subject"}
            </Button>
          </div>
        }
      >
        <form id="class-subject-form" onSubmit={handleSaveSubject} className="space-y-4">
          {subjectFeedback && (
            <div
              className={`p-3 rounded-lg text-xs font-medium flex items-center gap-2 ${
                subjectFeedback.type === "success"
                  ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20"
                  : "bg-destructive/10 text-destructive border border-destructive/20"
              }`}
            >
              {subjectFeedback.type === "success" ? (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              ) : (
                <AlertCircle className="h-4 w-4 shrink-0" />
              )}
              <span>{subjectFeedback.text}</span>
            </div>
          )}

          <div className="space-y-1.5">
            <Label>Target Class *</Label>
            <ShadcnSelect
              value={subjectClassId}
              onValueChange={(val) => {
                setSubjectClassId(val);
                if (!editingSubject && !codeManuallyEdited && subjectName.trim()) {
                  const targetCls = classes.find((c) => c.id === val);
                  setSubjectCode(suggestSubjectCode(subjectName, targetCls?.orderIndex ?? undefined));
                }
              }}
              placeholder="Select class"
              options={classes.map((c) => ({ value: c.id, label: c.name }))}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2 space-y-1.5">
              <Label>Subject Name *</Label>
              <Input
                placeholder="e.g. Physics or Higher Math"
                value={subjectName}
                onChange={(e) => handleSubjectNameChange(e.target.value)}
                className="h-9 text-xs"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label>Subject Code *</Label>
              <Input
                placeholder="e.g. PHY-10"
                value={subjectCode}
                onChange={(e) => {
                  setCodeManuallyEdited(true);
                  setSubjectCode(e.target.value.toUpperCase());
                }}
                className="h-9 text-xs uppercase"
                required
              />
            </div>
          </div>

          <FormSwitch
            label="Optional / Elective Subject"
            description="Mark if this subject is an elective choice for this class"
            checked={isOptional}
            onCheckedChange={setIsOptional}
          />
        </form>
      </FormDialog>

      {/* Delete Subject Confirmation Dialog */}
      <FormDialog
        open={Boolean(deletingSubject)}
        onOpenChange={(open) => !open && setDeletingSubject(null)}
        title="Delete Subject"
        description="This permanently removes the subject and its linked exam/routine schedules."
        icon={IcTwotoneDelete}
        maxWidth="sm"
      >
        <div className="space-y-4">
          <p className="text-xs text-muted-foreground leading-relaxed">
            Are you sure you want to delete{" "}
            <strong className="text-foreground">
              {deletingSubject?.name} ({deletingSubject?.code})
            </strong>{" "}
            from <strong className="text-foreground">{selectedClass?.name}</strong>?
          </p>
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-border/80">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setDeletingSubject(null)}
              className="h-8 text-xs cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={isDeleting}
              onClick={handleConfirmDeleteSubject}
              className="h-8 text-xs cursor-pointer"
            >
              {isDeleting ? "Deleting..." : "Confirm Delete"}
            </Button>
          </div>
        </div>
      </FormDialog>

      {/* Edit Class Dialog */}
      <FormDialog
        open={Boolean(editingClass)}
        onOpenChange={(open) => !open && setEditingClass(null)}
        title="Edit Academic Class"
        description="Update the grade level name or display order."
        icon={Layers}
        maxWidth="sm"
      >
        <form onSubmit={handleSaveClassEdit} className="space-y-4">
          {classActionError && (
            <div className="p-2.5 rounded-lg bg-destructive/10 text-destructive border border-destructive/20 text-xs">
              {classActionError}
            </div>
          )}
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2 space-y-1.5">
              <Label>Class Name *</Label>
              <Input
                value={editClassName}
                onChange={(e) => setEditClassName(e.target.value)}
                className="h-9 text-xs"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label>Order</Label>
              <Input
                type="number"
                min={1}
                value={editClassOrder}
                onChange={(e) => setEditClassOrder(e.target.value)}
                className="h-9 text-xs"
                required
              />
            </div>
          </div>
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-border/80">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setEditingClass(null)}
              className="h-8 text-xs cursor-pointer"
            >
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={isUpdating} className="h-8 text-xs cursor-pointer">
              {isUpdating ? "Saving..." : "Save Class"}
            </Button>
          </div>
        </form>
      </FormDialog>

      {/* Delete Class Confirmation Dialog */}
      <FormDialog
        open={Boolean(deletingClass)}
        onOpenChange={(open) => !open && setDeletingClass(null)}
        title="Delete Class"
        description="Classes with enrolled students cannot be deleted."
        icon={IcTwotoneDelete}
        maxWidth="sm"
      >
        <div className="space-y-4">
          {classActionError && (
            <div className="p-2.5 rounded-lg bg-destructive/10 text-destructive border border-destructive/20 text-xs">
              {classActionError}
            </div>
          )}
          <p className="text-xs text-muted-foreground leading-relaxed">
            Are you sure you want to delete <strong className="text-foreground">{deletingClass?.name}</strong>{" "}
            and all of its sections &amp; subjects?
          </p>
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-border/80">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setDeletingClass(null)}
              className="h-8 text-xs cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={isDeleting}
              onClick={handleConfirmDeleteClass}
              className="h-8 text-xs cursor-pointer"
            >
              {isDeleting ? "Deleting..." : "Confirm Delete"}
            </Button>
          </div>
        </div>
      </FormDialog>
    </div>
  );
}
