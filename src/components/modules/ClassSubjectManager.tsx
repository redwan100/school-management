"use client";

import { useState, useMemo, useEffect } from "react";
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
} from "lucide-react";
import { WithiconsEditDuo } from "@/components/icons/EditDuoIcon";
import { IcTwotoneDelete } from "@/components/icons/TrashDuoIcon";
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
import { DashboardBanner } from "@/components/common/DashboardBanner";
import { MetricCard } from "@/components/common/MetricCard";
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

export default function ClassSubjectManager({ showBanner = false }: ClassSubjectManagerProps) {
  const { activeTenantId, activeTenantName, activeRole } = useAppSelector((state) => state.auth);
  const canModify = activeRole === "SUPER_ADMIN" || activeRole === "SCHOOL_ADMIN";

  const { data: classesResponse, isLoading } = useGetClassesQuery({
    tenantId: activeTenantId,
  });

  const [createAcademicEntity, { isLoading: isCreating }] = useCreateAcademicEntityMutation();
  const [updateAcademicEntity, { isLoading: isUpdating }] = useUpdateAcademicEntityMutation();
  const [deleteAcademicEntity, { isLoading: isDeleting }] = useDeleteAcademicEntityMutation();

  const classes: any[] = classesResponse?.data || [];

  const [selectedClassId, setSelectedClassId] = useState<string>("");
  const [pendingClassId, setPendingClassId] = useState<string | null>(null);
  const [classSearch, setClassSearch] = useState("");
  const [subjectSearch, setSubjectSearch] = useState("");

  // Create Class Modal
  const [showCreateClass, setShowCreateClass] = useState(false);

  // Edit / Delete Class Modal
  const [editingClass, setEditingClass] = useState<any | null>(null);
  const [editClassName, setEditClassName] = useState("");
  const [editClassOrder, setEditClassOrder] = useState("1");
  const [deletingClass, setDeletingClass] = useState<any | null>(null);
  const [classActionError, setClassActionError] = useState("");

  // Create / Edit Subject Modal
  const [showSubjectModal, setShowSubjectModal] = useState(false);
  const [editingSubject, setEditingSubject] = useState<any | null>(null);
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
  const [deletingSubject, setDeletingSubject] = useState<any | null>(null);

  // Auto-select first class once loaded, or switch to newly created class when refetch lands
  useEffect(() => {
    if (pendingClassId && classes.some((c) => c.id === pendingClassId)) {
      setSelectedClassId(pendingClassId);
      setPendingClassId(null);
      return;
    }
    if (
      classes.length > 0 &&
      !pendingClassId &&
      (!selectedClassId || !classes.some((c) => c.id === selectedClassId))
    ) {
      setSelectedClassId(classes[0].id);
    }
  }, [classes, selectedClassId, pendingClassId]);

  const filteredClasses = useMemo(() => {
    if (!classSearch.trim()) return classes;
    const q = classSearch.toLowerCase();
    return classes.filter((c) => c.name?.toLowerCase().includes(q));
  }, [classes, classSearch]);

  const selectedClass = useMemo(
    () => classes.find((c) => c.id === selectedClassId) || classes[0] || null,
    [classes, selectedClassId]
  );

  const classSubjects: any[] = selectedClass?.subjects || [];

  const filteredSubjects = useMemo(() => {
    if (!subjectSearch.trim()) return classSubjects;
    const q = subjectSearch.toLowerCase();
    return classSubjects.filter(
      (s) => s.name?.toLowerCase().includes(q) || s.code?.toLowerCase().includes(q)
    );
  }, [classSubjects, subjectSearch]);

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

  const openEditSubjectModal = (sub: any) => {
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
      setSubjectCode(suggestSubjectCode(val, targetCls?.orderIndex));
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
    } catch (err: any) {
      setSubjectFeedback({
        type: "error",
        text: err?.data?.message || "Failed to save subject.",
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

  const openEditClassModal = (cls: any) => {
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
    } catch (err: any) {
      setClassActionError(err?.data?.message || "Failed to update class.");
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
    } catch (err: any) {
      setClassActionError(err?.data?.message || "Failed to delete class.");
    }
  };

  const isSavingSubject = isCreating || isUpdating;

  return (
    <div className="space-y-6 animate-in fade-in-50 duration-200">
      {showBanner && (
        <>
          <DashboardBanner
            badgeText="Academic Curriculum"
            badgeSubtext={activeTenantName}
            title="Classes & Subject Management"
            description="Create academic classes and manage subjects (create, update, and delete) under each class."
            actions={
              canModify ? (
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setShowCreateClass(true)}
                    className="h-9 px-3.5 text-xs font-semibold gap-1.5 cursor-pointer"
                  >
                    <Plus className="h-4 w-4 text-primary" />
                    Create Class
                  </Button>
                  <Button
                    size="sm"
                    disabled={!selectedClass}
                    onClick={openAddSubjectModal}
                    className="h-9 px-3.5 text-xs font-semibold gap-1.5 cursor-pointer"
                  >
                    <Plus className="h-4 w-4" />
                    Add Subject
                  </Button>
                </div>
              ) : undefined
            }
          />

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <MetricCard
              title="Total Classes"
              value={classes.length.toString()}
              description="Configured grade levels"
              icon={Layers}
            />
            <MetricCard
              title="Total Subjects"
              value={totalSubjectsCount.toString()}
              description="Assigned across all classes"
              icon={BookOpen}
            />
            <MetricCard
              title="Enrolled Students"
              value={totalStudentsCount.toString()}
              description="Active students in classes"
              icon={GraduationCap}
            />
          </div>
        </>
      )}

      {/* Master-Detail Class & Subject Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Panel: Classes List */}
        <Card className="lg:col-span-5 rounded-xl border border-border bg-card shadow-xs overflow-hidden">
          <CardHeader className="p-4 pb-3 border-b border-border space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <CardTitle className="text-sm font-bold text-foreground flex items-center gap-2">
                  <Layers className="h-4 w-4 text-primary" />
                  Academic Classes ({classes.length})
                </CardTitle>
                <CardDescription className="text-[11px]">
                  Select a class to manage its subjects
                </CardDescription>
              </div>
              {canModify && (
                <Button
                  size="sm"
                  onClick={() => setShowCreateClass(true)}
                  className="h-8 px-2.5 text-xs font-semibold gap-1 cursor-pointer shrink-0"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Create Class
                </Button>
              )}
            </div>

            <div className="relative">
              <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2" />
              <Input
                placeholder="Search classes..."
                value={classSearch}
                onChange={(e) => setClassSearch(e.target.value)}
                className="h-8 pl-8 text-xs rounded-lg"
              />
            </div>
          </CardHeader>

          <CardContent className="p-2.5 space-y-1.5 max-h-[540px] overflow-y-auto">
            {isLoading ? (
              <div className="p-8 text-center text-xs text-muted-foreground">
                Loading classes...
              </div>
            ) : filteredClasses.length === 0 ? (
              <div className="p-8 text-center space-y-2">
                <p className="text-xs font-medium text-muted-foreground">No classes found.</p>
                {canModify && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setShowCreateClass(true)}
                    className="h-8 text-xs gap-1 cursor-pointer"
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
                    onClick={() => setSelectedClassId(cls.id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setSelectedClassId(cls.id);
                      }
                    }}
                    className={`group p-3 rounded-lg border transition-all cursor-pointer flex items-center justify-between gap-2 ${
                      isSelected
                        ? "border-primary bg-primary/5 shadow-xs"
                        : "border-border/70 bg-card hover:bg-muted/40"
                    }`}
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2">
                        <span
                          className={`text-xs font-semibold truncate ${
                            isSelected ? "text-primary" : "text-foreground"
                          }`}
                        >
                          {cls.name}
                        </span>
                        <Badge variant="outline" className="text-[10px] px-1.5 py-0 font-mono">
                          #{cls.orderIndex}
                        </Badge>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                        <span className="inline-flex items-center gap-1">
                          <BookOpen className="h-3 w-3 text-primary/70" />
                          <strong className="text-foreground">{subCount}</strong> Subject(s)
                        </span>
                        <span>•</span>
                        <span>{secCount} Sec</span>
                        <span>•</span>
                        <span className="inline-flex items-center gap-1">
                          <Users className="h-3 w-3" />
                          {studentCount}
                        </span>
                      </div>
                    </div>

                    {canModify && (
                      <div
                        className="flex items-center gap-0.5 shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => openEditClassModal(cls)}
                          title="Edit Class"
                          className="h-7 w-7 text-muted-foreground hover:text-primary cursor-pointer"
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
                          className="h-7 w-7 text-muted-foreground hover:text-destructive cursor-pointer"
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
        <Card className="lg:col-span-7 rounded-xl border border-border bg-card shadow-xs overflow-hidden">
          <CardHeader className="p-4 pb-3 border-b border-border space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <CardTitle className="text-sm font-bold text-foreground flex items-center gap-2">
                    <BookOpen className="h-4 w-4 text-primary" />
                    {selectedClass ? `${selectedClass.name} — Subjects` : "Class Subjects"}
                  </CardTitle>
                  {selectedClass && (
                    <Badge variant="info" className="text-[10px] font-semibold">
                      {classSubjects.length} Subject(s)
                    </Badge>
                  )}
                </div>
                <CardDescription className="text-[11px]">
                  {selectedClass
                    ? `Create, edit, or delete subjects under ${selectedClass.name}.`
                    : "Select a class from the left panel to manage its subjects."}
                </CardDescription>
              </div>

              {canModify && selectedClass && (
                <Button
                  size="sm"
                  onClick={openAddSubjectModal}
                  className="h-8 px-3 text-xs font-semibold gap-1.5 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Subject
                </Button>
              )}
            </div>

            {selectedClass && classSubjects.length > 0 && (
              <div className="relative">
                <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2" />
                <Input
                  placeholder={`Search subjects in ${selectedClass.name}...`}
                  value={subjectSearch}
                  onChange={(e) => setSubjectSearch(e.target.value)}
                  className="h-8 pl-8 text-xs rounded-lg"
                />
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
                <div className="h-10 w-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center mx-auto">
                  <BookOpen className="h-5 w-5" />
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-foreground">
                    {subjectSearch.trim()
                      ? "No Matching Subjects"
                      : `No Subjects Added in ${selectedClass.name}`}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {canModify
                      ? `Click "+ Add Subject" to assign subjects under ${selectedClass.name}.`
                      : "No subjects have been assigned to this class yet."}
                  </p>
                </div>
                {canModify && !subjectSearch.trim() && (
                  <Button
                    size="sm"
                    onClick={openAddSubjectModal}
                    className="h-8 text-xs gap-1.5 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Subject to {selectedClass.name}
                  </Button>
                )}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader className="bg-muted/40">
                    <TableRow className="border-b border-border hover:bg-transparent">
                      <TableHead className="text-xs font-semibold text-muted-foreground">
                        Subject Name
                      </TableHead>
                      <TableHead className="text-xs font-semibold text-muted-foreground">
                        Code
                      </TableHead>
                      <TableHead className="text-xs font-semibold text-muted-foreground">
                        Type
                      </TableHead>
                      {canModify && (
                        <TableHead className="text-xs font-semibold text-muted-foreground text-right">
                          Actions
                        </TableHead>
                      )}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredSubjects.map((sub) => (
                      <TableRow key={sub.id} className="border-b border-border/50 hover:bg-muted/25">
                        <TableCell className="font-semibold text-xs text-foreground">
                          {sub.name}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className="text-[10px] font-mono">
                            {sub.code}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant={sub.isOptional ? "warning" : "success"}
                            className="text-[10px]"
                          >
                            {sub.isOptional ? "Optional" : "Core"}
                          </Badge>
                        </TableCell>
                        {canModify && (
                          <TableCell className="text-right">
                            <div className="inline-flex items-center justify-end gap-1">
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                onClick={() => openEditSubjectModal(sub)}
                                className="h-7 px-2 text-xs text-primary hover:bg-primary/10 cursor-pointer"
                              >
                                <WithiconsEditDuo className="h-3.5 w-3.5 mr-1" />
                                Edit
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                onClick={() => setDeletingSubject(sub)}
                                className="h-7 px-2 text-xs text-destructive hover:bg-destructive/10 cursor-pointer"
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
            {selectedClass?.sections?.length > 0 && (
              <div className="px-4 py-3 border-t border-border bg-muted/20 flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-semibold text-muted-foreground">
                  Assigned Sections:
                </span>
                {selectedClass.sections.map((sec: any) => (
                  <Badge key={sec.id} variant="outline" className="text-[10px] bg-card">
                    {sec.name} • Max {sec.capacity}
                    {sec.classTeacher?.user?.name ? ` (${sec.classTeacher.user.name})` : ""}
                  </Badge>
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
                  setSubjectCode(suggestSubjectCode(subjectName, targetCls?.orderIndex));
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
                className="h-9 text-xs font-mono uppercase"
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
                className="h-9 text-xs font-mono"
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
