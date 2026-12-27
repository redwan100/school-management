"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useAppSelector } from "@/redux/hooks";
import { useTableRowAnimation } from "@/hooks/useMotion";
import { TableBlockSkeleton } from "@/components/common/PageSkeletons";
import {
  useGetClassFeesQuery,
  useGetPendingClassFeeStudentsQuery,
  useCreateClassFeeMutation,
  useUpdateClassFeeMutation,
  useDeleteClassFeeMutation,
  useGetClassesQuery,
  usePayInvoiceMutation,
  useCreateInvoiceMutation,
} from "@/redux/api/baseApi";
import {
  Wallet,
  Plus,
  Search,
  SlidersHorizontal,
  Layers,
  Image as ImageIcon,
  X,
  AlertCircle,
  CheckCircle2,
  Eye,
  GraduationCap,
  Sparkles,
  CreditCard,
  Receipt,
  Users,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { UimCalender } from "@/components/icons/UimCalenderIcon";
import { KubaiDuotoneUpload } from "@/components/icons/KubaiDuotoneUploadIcon";
import { currencyFormatter } from "@/utils/currencyFormatter";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { ShadcnSelect, FormSwitch } from "@/components/ui/form-field";
import { Switch } from "@/components/ui/switch";
import { DatePicker } from "@/components/ui/date-picker";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { MetricCard } from "@/components/common/MetricCard";
import { DashboardBanner } from "@/components/common/DashboardBanner";
import { FormDialog } from "@/components/common/FormDialog";
import { WithiconsEditDuo } from "@/components/icons/EditDuoIcon";
import { IcTwotoneDelete } from "@/components/icons/TrashDuoIcon";

const FREQUENCY_OPTIONS = [
  { value: "MONTHLY", label: "Monthly" },
  { value: "ONETIME", label: "One-Time" },
  { value: "TERM", label: "Per Term" },
  { value: "YEARLY", label: "Yearly" },
];

function getFrequencyBadgeClass(freq: string): string {
  switch (String(freq || "").toUpperCase()) {
    case "MONTHLY":
      return "bg-primary/10 text-primary border-primary/25";
    case "ONETIME":
      return "bg-chart-2/15 text-chart-2 border-chart-2/25";
    case "TERM":
      return "bg-chart-3/15 text-chart-3 border-chart-3/25";
    case "YEARLY":
      return "bg-chart-5/15 text-chart-5 border-chart-5/25";
    default:
      return "bg-muted text-muted-foreground border-border";
  }
}

function formatIsoDateOnly(value?: string | Date | null): string {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return d.toISOString().split("T")[0];
}

function getInitials(name?: string | null): string {
  const clean = String(name || "").trim();
  if (!clean) return "ST";
  return clean
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

interface PaginationFooterProps {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasPrevPage: boolean;
  hasNextPage: boolean;
  isFetching?: boolean;
  itemLabel: string;
  pageSizeOptions?: number[];
  onPageChange: (nextPage: number) => void;
  onPageSizeChange: (nextLimit: number) => void;
}

function PaginationFooter({
  page,
  limit,
  total,
  totalPages,
  hasPrevPage,
  hasNextPage,
  isFetching,
  itemLabel,
  pageSizeOptions = [10, 20, 50],
  onPageChange,
  onPageSizeChange,
}: PaginationFooterProps) {
  const safeTotalPages = Math.max(1, totalPages || 1);
  const startIdx = total === 0 ? 0 : (page - 1) * limit + 1;
  const endIdx = Math.min(total, page * limit);

  const visiblePages: Array<number | "ellipsis"> = [];
  for (let p = 1; p <= safeTotalPages; p++) {
    if (
      p === 1 ||
      p === safeTotalPages ||
      (p >= page - 1 && p <= page + 1)
    ) {
      visiblePages.push(p);
    } else if (visiblePages[visiblePages.length - 1] !== "ellipsis") {
      visiblePages.push("ellipsis");
    }
  }

  return (
    <div className="px-5 py-3.5 border-t border-border/70 bg-gradient-to-r from-muted/30 via-card to-primary/[0.03] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
        <span>
          Showing{" "}
          <strong className="text-foreground font-semibold">
            {startIdx}–{endIdx}
          </strong>{" "}
          of{" "}
          <strong className="text-foreground font-semibold">{total}</strong>{" "}
          {itemLabel}
        </span>

        <div className="flex items-center gap-1.5">
          <span className="text-[11px]">Rows:</span>
          <ShadcnSelect
            size="sm"
            value={String(limit)}
            onValueChange={(val) => onPageSizeChange(Number(val))}
            className="w-[68px] text-xs font-medium bg-background border-border/80 rounded-lg"
            options={pageSizeOptions.map((n) => ({
              value: String(n),
              label: String(n),
            }))}
          />
        </div>

        {isFetching && (
          <span className="text-[11px] text-primary font-medium animate-pulse">
            Syncing...
          </span>
        )}
      </div>

      <div className="flex items-center gap-1 self-end sm:self-auto">
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={!hasPrevPage || isFetching}
          onClick={() => onPageChange(Math.max(1, page - 1))}
          className="h-8 px-2.5 text-xs gap-1 rounded-lg bg-card border-border/80 cursor-pointer disabled:opacity-45"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          Prev
        </Button>

        <div className="hidden xs:flex sm:flex items-center gap-1">
          {visiblePages.map((item, idx) =>
            item === "ellipsis" ? (
              <span
                key={`el-${idx}`}
                className="px-1.5 text-xs text-muted-foreground select-none"
              >
                …
              </span>
            ) : (
              <Button
                key={item}
                type="button"
                size="sm"
                variant={item === page ? "default" : "outline"}
                disabled={isFetching}
                onClick={() => onPageChange(item)}
                className={`h-8 min-w-8 px-2 text-xs font-semibold rounded-lg cursor-pointer ${
                  item === page
                    ? "bg-primary text-primary-foreground border-primary shadow-2xs"
                    : "bg-card text-foreground border-border/80 hover:bg-primary/10 hover:text-primary"
                }`}
              >
                {item}
              </Button>
            )
          )}
        </div>

        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={!hasNextPage || isFetching}
          onClick={() => onPageChange(Math.min(safeTotalPages, page + 1))}
          className="h-8 px-2.5 text-xs gap-1 rounded-lg bg-card border-border/80 cursor-pointer disabled:opacity-45"
        >
          Next
          <ChevronRight className="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  );
}

export default function FeesModule() {
  const { activeTenantId, activeTenantName, activeRole, user } = useAppSelector(
    (state) => state.auth
  );

  const canManage =
    activeRole === "SUPER_ADMIN" ||
    activeRole === "SCHOOL_ADMIN" ||
    activeRole === "ACCOUNTANT";
  const isStudentOrParent = activeRole === "STUDENT" || activeRole === "PARENT";

  // Directory Filters & Backend Pagination
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState("");
  const [classFilter, setClassFilter] = useState("ALL");
  const [frequencyFilter, setFrequencyFilter] = useState("ALL");
  const [directoryStatusFilter, setDirectoryStatusFilter] = useState("ALL");
  const [directoryPage, setDirectoryPage] = useState(1);
  const [directoryPageSize, setDirectoryPageSize] = useState(8);

  // Active Fee Pending Students Filters & Backend Pagination
  const [pendingSearchQuery, setPendingSearchQuery] = useState("");
  const [debouncedPendingSearch, setDebouncedPendingSearch] = useState("");
  const [pendingFeeFilter, setPendingFeeFilter] = useState("ALL");
  const [pendingClassFilter, setPendingClassFilter] = useState("ALL");
  const [pendingRollFilter, setPendingRollFilter] = useState("");
  const [debouncedPendingRoll, setDebouncedPendingRoll] = useState("");
  const [pendingPage, setPendingPage] = useState(1);
  const [pendingPageSize, setPendingPageSize] = useState(10);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearchQuery(searchQuery.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedPendingSearch(pendingSearchQuery.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [pendingSearchQuery]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedPendingRoll(pendingRollFilter.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [pendingRollFilter]);

  useEffect(() => {
    setDirectoryPage(1);
  }, [debouncedSearchQuery, classFilter, frequencyFilter, directoryStatusFilter, directoryPageSize]);

  useEffect(() => {
    setPendingPage(1);
  }, [debouncedPendingSearch, pendingFeeFilter, pendingClassFilter, debouncedPendingRoll, pendingPageSize]);

  // Queries & Mutations
  const {
    data: feesResponse,
    isLoading,
    isFetching: isFetchingFees,
    refetch,
  } = useGetClassFeesQuery({
    tenantId: activeTenantId,
    gradeLevelId: canManage ? classFilter : undefined,
    frequency: frequencyFilter,
    status: canManage ? directoryStatusFilter : undefined,
    search: debouncedSearchQuery || undefined,
    page: directoryPage,
    limit: directoryPageSize,
    userId: user?.id,
    email: user?.email,
    role: activeRole,
  });

  const {
    data: pendingStudentsResponse,
    isLoading: isLoadingPending,
    isFetching: isFetchingPending,
    refetch: refetchPendingStudents,
  } = useGetPendingClassFeeStudentsQuery(
    {
      tenantId: activeTenantId,
      role: activeRole,
      gradeLevelId: pendingClassFilter,
      feeId: pendingFeeFilter,
      search: debouncedPendingSearch || undefined,
      roll: debouncedPendingRoll || undefined,
      page: pendingPage,
      limit: pendingPageSize,
    },
    { skip: !canManage }
  );

  const { data: classesResponse } = useGetClassesQuery(
    { tenantId: activeTenantId },
    { skip: isStudentOrParent }
  );

  const [createClassFee, { isLoading: isCreating }] = useCreateClassFeeMutation();
  const [updateClassFee, { isLoading: isUpdating }] = useUpdateClassFeeMutation();
  const [deleteClassFee, { isLoading: isDeleting }] = useDeleteClassFeeMutation();
  const [payInvoice, { isLoading: isPaying }] = usePayInvoiceMutation();
  const [createInvoice, { isLoading: isGeneratingInv }] = useCreateInvoiceMutation();

  const fees: any[] = feesResponse?.data || [];
  const paidFees: any[] = feesResponse?.paidFees || [];
  const allFeesPaid: boolean = Boolean(feesResponse?.allFeesPaid);
  const studentMeta = feesResponse?.studentMeta || null;
  const feesSummary = feesResponse?.summary || {
    totalFeesCount: fees.length,
    totalAssignedAmount: fees.reduce((acc, f) => acc + Number(f.amount || 0), 0),
    distinctClassesCount: new Set(fees.map((f) => f.gradeLevelId)).size,
    withImagesCount: fees.filter((f) => Boolean(f.imageUrl)).length,
  };
  const directoryPagination = feesResponse?.pagination || {
    page: 1,
    limit: directoryPageSize,
    total: fees.length,
    totalPages: 1,
    hasNextPage: false,
    hasPrevPage: false,
  };

  const pendingEntries: any[] = pendingStudentsResponse?.data || [];
  const activeFeesForPendingDropdown: any[] = pendingStudentsResponse?.activeFees || [];
  const pendingSummary = pendingStudentsResponse?.summary || {
    totalUnpaid: 0,
    filteredUnpaid: 0,
    clearedCount: 0,
  };
  const feesTableWrapRef = useRef<HTMLDivElement | null>(null);
  const { preparePageTransition: prepareFeesTransition } = useTableRowAnimation(
    feesTableWrapRef,
    {
      page: directoryPage,
      dataSignature: fees.map((f) => f.id).join("|"),
      isLoading: isLoading || isFetchingFees,
    }
  );
  const pendingTableWrapRef = useRef<HTMLDivElement | null>(null);
  const { preparePageTransition: preparePendingTransition } = useTableRowAnimation(
    pendingTableWrapRef,
    {
      page: pendingPage,
      dataSignature: pendingEntries.map((e) => e.key).join("|"),
      isLoading: isLoadingPending || isFetchingPending,
    }
  );
  const pendingPagination = pendingStudentsResponse?.pagination || {
    page: 1,
    limit: pendingPageSize,
    total: pendingEntries.length,
    totalPages: 1,
    hasNextPage: false,
    hasPrevPage: false,
  };

  const classes: any[] = useMemo(() => {
    const raw = classesResponse?.data || [];
    return [...raw].sort((a, b) => (a.orderIndex ?? 0) - (b.orderIndex ?? 0));
  }, [classesResponse?.data]);

  // Collect Payment Modal
  const [collectingEntry, setCollectingEntry] = useState<any | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<"BKASH" | "NAGAD" | "CREDIT_CARD" | "BANK_TRANSFER" | "CASH">("BKASH");
  const [collectError, setCollectError] = useState("");

  // Create Modal State
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [frequency, setFrequency] = useState("MONTHLY");
  const [dueDate, setDueDate] = useState("");
  const [description, setDescription] = useState("");
  const [selectedGradeIds, setSelectedGradeIds] = useState<string[]>([]);
  const [imageUrl, setImageUrl] = useState("");
  const [imageName, setImageName] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const [formError, setFormError] = useState("");

  // Edit Modal State
  const [editingFee, setEditingFee] = useState<any | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editAmount, setEditAmount] = useState("");
  const [editFrequency, setEditFrequency] = useState("MONTHLY");
  const [editDueDate, setEditDueDate] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editGradeId, setEditGradeId] = useState("");
  const [editImageUrl, setEditImageUrl] = useState("");
  const [editImageName, setEditImageName] = useState("");
  const [editIsActive, setEditIsActive] = useState(true);
  const [isEditUploading, setIsEditUploading] = useState(false);
  const [editError, setEditError] = useState("");

  // Delete & Preview Modals
  const [deletingFee, setDeletingFee] = useState<any | null>(null);
  const [previewImage, setPreviewImage] = useState<{
    url: string;
    title: string;
    className?: string;
  } | null>(null);

  const handlePendingClassFilterChange = (nextClassId: string) => {
    setPendingClassFilter(nextClassId);
    if (nextClassId !== "ALL" && pendingFeeFilter !== "ALL") {
      const currentFee = activeFeesForPendingDropdown.find((f) => f.id === pendingFeeFilter);
      if (!currentFee || currentFee.gradeLevelId !== nextClassId) {
        setPendingFeeFilter("ALL");
      }
    }
  };

  const hasActivePendingFilters =
    pendingSearchQuery.trim() !== "" ||
    pendingFeeFilter !== "ALL" ||
    pendingClassFilter !== "ALL" ||
    pendingRollFilter.trim() !== "";

  const handleCollectActiveFee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManage || !collectingEntry) return;
    setCollectError("");

    try {
      let targetInvoiceId = collectingEntry.matchingInvoice?.id;
      const amountToCollect = Number(collectingEntry.remainingAmount || collectingEntry.fee.amount || 0);

      if (!targetInvoiceId) {
        const createdInv = await createInvoice({
          studentId: collectingEntry.student.id,
          subTotal: amountToCollect,
          description: collectingEntry.fee.title,
          classFeeId: collectingEntry.fee.id,
          dueDate: collectingEntry.fee.dueDate || undefined,
          invoiceNumber: `INV-${Date.now().toString().slice(-6)}`,
          tenantId: activeTenantId || "ideal-school",
        }).unwrap();
        targetInvoiceId = createdInv?.data?.id;
      }

      if (!targetInvoiceId) {
        setCollectError("Could not resolve invoice reference for payment.");
        return;
      }

      const payRes = await payInvoice({
        invoiceId: targetInvoiceId,
        amount: amountToCollect,
        paymentMethod,
        tenantId: activeTenantId || "ideal-school",
      }).unwrap();

      if (payRes?.success) {
        setCollectingEntry(null);
        refetchPendingStudents();
        refetch();
      }
    } catch (err: any) {
      setCollectError(err?.data?.message || "Failed to collect active fee payment.");
    }
  };

  const uploadFeeImage = async (
    file: File,
    mode: "create" | "edit"
  ) => {
    if (!file.type.startsWith("image/")) {
      const msg = "Only image files (PNG, JPG, WebP, SVG) are allowed.";
      if (mode === "create") setFormError(msg);
      else setEditError(msg);
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      const msg = "Image file size must be 5MB or less.";
      if (mode === "create") setFormError(msg);
      else setEditError(msg);
      return;
    }

    if (mode === "create") {
      setFormError("");
      setIsUploading(true);
    } else {
      setEditError("");
      setIsEditUploading(true);
    }

    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("folder", "fees");

      const res = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();

      if (data.success && data.url) {
        if (mode === "create") {
          setImageUrl(data.url);
          setImageName(file.name);
        } else {
          setEditImageUrl(data.url);
          setEditImageName(file.name);
        }
      } else {
        const msg = data.message || "Image upload failed.";
        if (mode === "create") setFormError(msg);
        else setEditError(msg);
      }
    } catch (err: any) {
      const msg = err?.message || "Image upload request failed.";
      if (mode === "create") setFormError(msg);
      else setEditError(msg);
    } finally {
      if (mode === "create") setIsUploading(false);
      else setIsEditUploading(false);
    }
  };

  const resetCreateForm = () => {
    setTitle("");
    setAmount("");
    setFrequency("MONTHLY");
    setDueDate("");
    setDescription("");
    setSelectedGradeIds(classes[0]?.id ? [classes[0].id] : []);
    setImageUrl("");
    setImageName("");
    setFormError("");
  };

  const handleOpenCreateModal = () => {
    resetCreateForm();
    setShowCreateModal(true);
  };

  const toggleClassSelection = (gradeId: string) => {
    setSelectedGradeIds((prev) =>
      prev.includes(gradeId) ? prev.filter((id) => id !== gradeId) : [...prev, gradeId]
    );
  };

  const handleCreateFee = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");

    if (!title.trim()) {
      setFormError("Please enter a fee title.");
      return;
    }
    const numericAmount = Number(amount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setFormError("Please enter a valid positive fee amount.");
      return;
    }
    if (selectedGradeIds.length === 0) {
      setFormError("Please select at least one class to assign this fee.");
      return;
    }

    try {
      const res = await createClassFee({
        title: title.trim(),
        amount: numericAmount,
        frequency,
        dueDate: dueDate || undefined,
        description: description.trim() || undefined,
        imageUrl: imageUrl || undefined,
        gradeLevelIds: selectedGradeIds,
        tenantId: activeTenantId || "ideal-school",
      }).unwrap();

      if (res?.success) {
        setShowCreateModal(false);
        resetCreateForm();
        refetch();
      }
    } catch (err: any) {
      setFormError(err?.data?.message || "Failed to create class fee.");
    }
  };

  const handleOpenEdit = (fee: any) => {
    if (!canManage) return;
    setEditingFee(fee);
    setEditTitle(fee.title || "");
    setEditAmount(String(Number(fee.amount || 0)));
    setEditFrequency(fee.frequency || "MONTHLY");
    setEditDueDate(formatIsoDateOnly(fee.dueDate));
    setEditDescription(fee.description || "");
    setEditGradeId(fee.gradeLevelId || "");
    setEditIsActive(fee.isActive !== false);
    setEditImageUrl(fee.imageUrl || "");
    setEditImageName(fee.imageUrl ? fee.imageUrl.split("/").pop() || "Attached image" : "");
    setEditError("");
  };

  const handleToggleFeeStatus = async (fee: any) => {
    if (!canManage) return;
    const nextStatus = !(fee.isActive !== false);
    try {
      const res = await updateClassFee({
        id: fee.id,
        isActive: nextStatus,
      }).unwrap();
      if (res?.success) {
        if (!nextStatus && pendingFeeFilter === fee.id) {
          setPendingFeeFilter("ALL");
        }
        refetch();
      }
    } catch {
      // Handled via global toast middleware
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManage || !editingFee) return;
    setEditError("");

    if (!editTitle.trim()) {
      setEditError("Fee title cannot be empty.");
      return;
    }
    const numericAmount = Number(editAmount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setEditError("Fee amount must be greater than 0.");
      return;
    }
    if (!editGradeId) {
      setEditError("Please assign a class for this fee.");
      return;
    }

    try {
      const res = await updateClassFee({
        id: editingFee.id,
        title: editTitle.trim(),
        amount: numericAmount,
        frequency: editFrequency,
        dueDate: editDueDate || null,
        description: editDescription.trim() || null,
        imageUrl: editImageUrl || null,
        gradeLevelId: editGradeId,
        isActive: editIsActive,
      }).unwrap();

      if (res?.success) {
        if (!editIsActive && pendingFeeFilter === editingFee.id) {
          setPendingFeeFilter("ALL");
        }
        setEditingFee(null);
        refetch();
      }
    } catch (err: any) {
      setEditError(err?.data?.message || "Failed to update class fee.");
    }
  };

  const handleConfirmDelete = async () => {
    if (!canManage || !deletingFee) return;
    try {
      const res = await deleteClassFee({ id: deletingFee.id }).unwrap();
      if (res?.success) {
        setDeletingFee(null);
        refetch();
      }
    } catch {
      // Handled via global toast middleware
    }
  };

  const hasActiveFilters =
    searchQuery.trim() !== "" ||
    frequencyFilter !== "ALL" ||
    (canManage && classFilter !== "ALL") ||
    (canManage && directoryStatusFilter !== "ALL");

  return (
    <div className="space-y-6 animate-in fade-in-50 duration-200">
      <DashboardBanner
        badgeText={isStudentOrParent ? "Student Fee Schedule" : "Class Fee Configuration"}
        badgeSubtext={
          isStudentOrParent && studentMeta?.className
            ? `${studentMeta.className}${studentMeta.sectionName ? ` • ${studentMeta.sectionName}` : ""}`
            : activeTenantName
        }
        title={
          isStudentOrParent
            ? `Class Fees — ${studentMeta?.className || "My Enrolled Class"}`
            : "Class-Wise Fees & Notice Management"
        }
        description={
          isStudentOrParent
            ? "View tuition, exam, lab, and institutional fees assigned specifically to your enrolled class."
            : "Create class-specific fee schedules with descriptions and optional visual notices. Students automatically see only fees assigned to their class."
        }
        buttonText={canManage ? "Create New Fee" : undefined}
        onButtonClick={canManage ? handleOpenCreateModal : undefined}
        actions={
          isStudentOrParent ? (
            <Badge
              variant="outline"
              className="text-xs px-3 py-1 bg-primary/10 text-primary border-primary/25 font-semibold"
            >
              <GraduationCap className="h-3.5 w-3.5 mr-1.5" />
              {studentMeta?.className
                ? `Class Filter Active: ${studentMeta.className}`
                : "Class-Filtered View"}
            </Badge>
          ) : undefined
        }
      />

      {/* KPI Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          title={isStudentOrParent ? "Pending Class Fees" : "Total Fee Schedules"}
          value={String(feesSummary.totalFeesCount)}
          description={
            isStudentOrParent
              ? allFeesPaid
                ? "All active fees cleared!"
                : `Remaining for ${studentMeta?.className || "your class"}`
              : "Active configured fee plans"
          }
          icon={Wallet}
          iconColor="text-primary"
          iconBg="bg-primary/10"
          accentClass="border-primary/20 bg-gradient-to-br from-primary/[0.04] via-card to-card"
        />
        <MetricCard
          title={isStudentOrParent ? "Paid Class Fees" : "Configured Total"}
          value={
            isStudentOrParent
              ? paidFees.length.toString()
              : currencyFormatter(feesSummary.totalAssignedAmount || 0)
          }
          description={
            isStudentOrParent
              ? `Cleared fee schedule(s)`
              : "Combined schedule sum"
          }
          icon={CheckCircle2}
          iconColor="text-chart-2"
          iconBg="bg-chart-2/15"
          accentClass="border-chart-2/25 bg-gradient-to-br from-chart-2/[0.05] via-card to-card"
        />
        <MetricCard
          title={isStudentOrParent ? "Enrolled Class" : "Classes Covered"}
          value={
            isStudentOrParent
              ? studentMeta?.className || "—"
              : String(feesSummary.distinctClassesCount)
          }
          description={
            isStudentOrParent
              ? studentMeta?.sectionName || "Verified academic placement"
              : "Distinct classes with fees"
          }
          icon={Layers}
          iconColor="text-chart-5"
          iconBg="bg-chart-5/15"
          accentClass="border-chart-5/25 bg-gradient-to-br from-chart-5/[0.05] via-card to-card"
        />
        <MetricCard
          title={canManage ? "Pending Fee Dues" : "Visual Attachments"}
          value={
            canManage
              ? String(
                  hasActivePendingFilters
                    ? pendingPagination.total
                    : pendingSummary.totalUnpaid
                )
              : String(feesSummary.withImagesCount)
          }
          description={
            canManage
              ? hasActivePendingFilters
                ? `Filtered unpaid student dues`
                : `Active unpaid student fee dues`
              : "Fees with image circulars"
          }
          icon={canManage ? Users : ImageIcon}
          iconColor="text-chart-3"
          iconBg="bg-chart-3/15"
          accentClass="border-chart-3/25 bg-gradient-to-br from-chart-3/[0.05] via-card to-card"
        />
      </div>

      {/* Main Directory Card */}
      <Card className="rounded-2xl border border-border/80 bg-card shadow-xs overflow-hidden">
        <CardHeader className="p-5 pb-4 border-b border-border/70 bg-gradient-to-r from-primary/[0.05] via-card to-chart-5/[0.04] space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <CardTitle className="text-base font-bold text-foreground">
                  {isStudentOrParent ? "Assigned Class Fee Notices" : "Class Fee Directory"}
                </CardTitle>
                <Badge
                  variant="outline"
                  className="text-[11px] bg-primary/10 text-primary border-primary/25"
                >
                  {isStudentOrParent && allFeesPaid
                    ? "All Paid"
                    : `${directoryPagination.total} / ${feesSummary.totalFeesCount} fees`}
                </Badge>
                {isStudentOrParent && paidFees.length > 0 && !allFeesPaid && (
                  <Badge
                    variant="outline"
                    className="text-[11px] font-semibold bg-chart-2/15 text-chart-2 border-chart-2/30"
                  >
                    <CheckCircle2 className="h-3 w-3 mr-1" />
                    {paidFees.length} Paid
                  </Badge>
                )}
              </div>
              <CardDescription className="text-xs mt-0.5">
                {isStudentOrParent
                  ? `Displaying only fee items assigned to ${studentMeta?.className || "your enrolled class"}.`
                  : "Filter by class or billing frequency, inspect fee descriptions/images, or manage schedules."}
              </CardDescription>
            </div>

            <div className="flex items-center gap-2 self-start sm:self-center">
              {hasActiveFilters && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setSearchQuery("");
                    setClassFilter("ALL");
                    setFrequencyFilter("ALL");
                    setDirectoryStatusFilter("ALL");
                  }}
                  className="h-9 px-3 text-xs font-medium gap-1 bg-card hover:bg-destructive/10 hover:text-destructive hover:border-destructive/30 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                  Reset
                </Button>
              )}
              {canManage && (
                <Button
                  size="sm"
                  onClick={handleOpenCreateModal}
                  className="h-9 rounded-lg px-3.5 text-xs font-semibold cursor-pointer bg-primary text-primary-foreground hover:bg-primary/90"
                >
                  <Plus className="h-3.5 w-3.5 mr-1.5" />
                  Create Fee
                </Button>
              )}
            </div>
          </div>

          {/* Search & Filters */}
          <div className="w-full p-3 rounded-xl border border-primary/20 bg-card/85 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center">
            <div className={`relative ${canManage ? "sm:col-span-4" : "sm:col-span-8"}`}>
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-primary" />
              <Input
                placeholder="Search fee title, description, or class..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="h-9 pl-8 text-xs bg-background border-border/80"
              />
            </div>

            {canManage && (
              <div className="sm:col-span-3 flex items-center gap-2">
                <div className="h-7 w-7 rounded-md bg-primary/15 text-primary flex items-center justify-center shrink-0">
                  <Layers className="h-3.5 w-3.5" />
                </div>
                <div className="flex-1 min-w-0">
                  <ShadcnSelect
                    value={classFilter}
                    onValueChange={setClassFilter}
                    className="bg-background border-border/80"
                    options={[
                      { value: "ALL", label: "All Classes" },
                      ...classes.map((c) => ({ value: c.id, label: c.name })),
                    ]}
                  />
                </div>
              </div>
            )}

            <div className={`${canManage ? "sm:col-span-3" : "sm:col-span-4"} flex items-center gap-2`}>
              <div className="h-7 w-7 rounded-md bg-chart-5/15 text-chart-5 flex items-center justify-center shrink-0">
                <SlidersHorizontal className="h-3.5 w-3.5" />
              </div>
              <div className="flex-1 min-w-0">
                <ShadcnSelect
                  value={frequencyFilter}
                  onValueChange={setFrequencyFilter}
                  className="bg-background border-border/80"
                  options={[
                    { value: "ALL", label: "All Frequencies" },
                    ...FREQUENCY_OPTIONS,
                  ]}
                />
              </div>
            </div>

            {canManage && (
              <div className="sm:col-span-2">
                <ShadcnSelect
                  value={directoryStatusFilter}
                  onValueChange={setDirectoryStatusFilter}
                  className="bg-background border-border/80"
                  options={[
                    { value: "ALL", label: "All Status" },
                    { value: "ACTIVE", label: "Active Only" },
                    { value: "INACTIVE", label: "Inactive Only" },
                  ]}
                />
              </div>
            )}
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {isLoading ? (
            <TableBlockSkeleton rows={5} columns={5} />
          ) : fees.length === 0 ? (
            isStudentOrParent && allFeesPaid ? (
              <div className="p-6 sm:p-8">
                <div className="rounded-2xl border border-chart-2/30 bg-gradient-to-br from-chart-2/12 via-primary/5 to-chart-5/5 p-6 text-center space-y-4">
                  <div className="mx-auto h-14 w-14 rounded-2xl bg-chart-2/20 text-chart-2 flex items-center justify-center shadow-xs">
                    <CheckCircle2 className="h-8 w-8" />
                  </div>
                  <div className="space-y-1.5 max-w-md mx-auto">
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-chart-2 text-primary-foreground text-[11px] font-semibold">
                      <Sparkles className="h-3.5 w-3.5" />
                      All Active Fees Paid &amp; Cleared
                    </div>
                    <h3 className="text-lg font-bold text-foreground pt-1">
                      Zero Pending Class Fees!
                    </h3>
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      You have paid all {paidFees.length} active fee schedule(s) assigned to{" "}
                      <span className="font-semibold text-foreground">
                        {studentMeta?.className || "your class"}
                      </span>
                      . Cleared fees are automatically archived from your pending dues list.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                    {paidFees.map((pf: any) => (
                      <Badge
                        key={pf.id}
                        variant="outline"
                        className="text-xs font-semibold px-3 py-1 bg-card/90 text-chart-2 border-chart-2/30 gap-1.5"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {pf.title} &bull; {currencyFormatter(pf.amount || 0)} PAID
                      </Badge>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="py-12 text-center space-y-2 px-4">
                <p className="text-sm font-semibold text-foreground">
                  {feesSummary.totalFeesCount === 0
                    ? isStudentOrParent
                      ? `No fee schedules assigned yet for ${studentMeta?.className || "your class"}.`
                      : "No class fees configured yet."
                    : "No class fees match your current filter."}
                </p>
                <p className="text-xs text-muted-foreground">
                  {canManage
                    ? 'Click "+ Create Fee" to assign a new fee schedule with description and optional image.'
                    : "When administration assigns a fee to your class, it will appear right here."}
                </p>
              </div>
            )
          ) : (
            <>
              <div ref={feesTableWrapRef} className="overflow-x-auto">
                <Table>
                  <TableHeader className="bg-gradient-to-r from-primary/[0.08] via-muted/60 to-chart-2/[0.08]">
                    <TableRow className="border-b border-border hover:bg-transparent">
                      <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80 pl-5 w-[76px]">
                        Image
                      </TableHead>
                      <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80">
                        Fee Title & Description
                      </TableHead>
                      <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80">
                        Assigned Class
                      </TableHead>
                      <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80">
                        Amount
                      </TableHead>
                      <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80">
                        Frequency & Due
                      </TableHead>
                      {canManage && (
                        <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80">
                          Status
                        </TableHead>
                      )}
                      {canManage && (
                        <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80 text-right pr-5">
                          Actions
                        </TableHead>
                      )}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {fees.map((fee: any, idx: number) => {
                      const isFeeActive = fee.isActive !== false;
                      return (
                    <TableRow
                      key={fee.id}
                      className={`border-b border-border/50 transition-colors hover:bg-primary/[0.04] ${
                        idx % 2 === 1 ? "bg-muted/20" : "bg-card"
                      } ${!isFeeActive ? "opacity-65" : ""}`}
                    >
                      <TableCell className="py-3.5 pl-5">
                        {fee.imageUrl ? (
                          <button
                            type="button"
                            title="Click to preview fee image"
                            aria-label={`View image for ${fee.title}`}
                            onClick={() =>
                              setPreviewImage({
                                url: fee.imageUrl,
                                title: fee.title,
                                className: fee.gradeLevel?.name,
                              })
                            }
                            className="group/img relative h-11 w-11 rounded-xl overflow-hidden border border-primary/25 bg-muted/40 block cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                          >
                            <img
                              src={fee.imageUrl}
                              alt={fee.title}
                              className="h-full w-full object-cover transition-transform duration-200 group-hover/img:scale-105"
                            />
                            <span className="absolute inset-0 bg-foreground/55 opacity-0 group-hover/img:opacity-100 transition-opacity duration-150 flex items-center justify-center text-background">
                              <Eye className="h-4 w-4" />
                            </span>
                          </button>
                        ) : (
                          <div
                            title="No image attached"
                            className="h-11 w-11 rounded-xl border border-dashed border-border/80 bg-muted/30 flex items-center justify-center text-muted-foreground/45"
                          >
                            <ImageIcon className="h-4 w-4" />
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="py-3.5 max-w-[320px]">
                        <div className="space-y-1">
                          <div className="font-semibold text-xs text-foreground">
                            {fee.title}
                          </div>
                          {fee.description ? (
                            <p className="text-[11px] text-muted-foreground leading-relaxed whitespace-pre-line line-clamp-2">
                              {fee.description}
                            </p>
                          ) : (
                            <span className="text-[11px] text-muted-foreground/70 italic">
                              No description provided
                            </span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="py-3.5">
                        <Badge
                          variant="outline"
                          className="text-[11px] font-semibold bg-chart-5/10 text-chart-5 border-chart-5/25"
                        >
                          {fee.gradeLevel?.name || "Class"}
                        </Badge>
                      </TableCell>
                      <TableCell className="py-3.5">
                        <span className="text-sm font-bold text-primary">
                          {currencyFormatter(fee.amount || 0)}
                        </span>
                      </TableCell>
                      <TableCell className="py-3.5">
                        <div className="flex flex-col items-start gap-1">
                          <Badge
                            variant="outline"
                            className={`text-[10px] font-semibold ${getFrequencyBadgeClass(
                              fee.frequency
                            )}`}
                          >
                            {fee.frequency}
                          </Badge>
                          {fee.dueDate && (
                            <span className="text-[10px] text-muted-foreground flex items-center gap-1">
                              <UimCalender className="h-3 w-3 text-chart-3" />
                              Due: {new Date(fee.dueDate).toLocaleDateString()}
                            </span>
                          )}
                        </div>
                      </TableCell>
                      {canManage && (
                        <TableCell className="py-3.5">
                          <div className="flex items-center gap-2">
                            <Switch
                              checked={isFeeActive}
                              disabled={isUpdating}
                              aria-label={`Toggle ${fee.title} active status`}
                              onCheckedChange={() => handleToggleFeeStatus(fee)}
                            />
                            <Badge
                              variant="outline"
                              className={`text-[10px] font-semibold ${
                                isFeeActive
                                  ? "bg-chart-2/15 text-chart-2 border-chart-2/30"
                                  : "bg-muted text-muted-foreground border-border"
                              }`}
                            >
                              {isFeeActive ? "Active" : "Inactive"}
                            </Badge>
                          </div>
                        </TableCell>
                      )}
                      {canManage && (
                        <TableCell className="py-3.5 text-right pr-5">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <Button
                              type="button"
                              size="icon"
                              variant="outline"
                              title="Edit class fee"
                              aria-label={`Edit ${fee.title}`}
                              onClick={() => handleOpenEdit(fee)}
                              className="h-7 w-7 rounded-md border-primary/25 bg-primary/5 text-primary hover:bg-primary/15 cursor-pointer"
                            >
                              <WithiconsEditDuo className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              type="button"
                              size="icon"
                              variant="outline"
                              title="Delete class fee"
                              aria-label={`Delete ${fee.title}`}
                              onClick={() => setDeletingFee(fee)}
                              className="h-7 w-7 rounded-md border-destructive/25 bg-destructive/5 text-destructive hover:bg-destructive/15 cursor-pointer"
                            >
                              <IcTwotoneDelete className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </TableCell>
                      )}
                    </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
            <PaginationFooter
              page={directoryPagination.page}
              limit={directoryPagination.limit}
              total={directoryPagination.total}
              totalPages={directoryPagination.totalPages}
              hasPrevPage={directoryPagination.hasPrevPage}
              hasNextPage={directoryPagination.hasNextPage}
              isFetching={isFetchingFees}
              itemLabel="fee schedule(s)"
              pageSizeOptions={[8, 15, 30]}
              onPageChange={(nextPage) => {
                prepareFeesTransition(nextPage);
                setDirectoryPage(nextPage);
              }}
              onPageSizeChange={setDirectoryPageSize}
            />
            </>
          )}
        </CardContent>
      </Card>

      {/* Active Fee Pending Students Ledger (Fees & Invoices Style - Removes student once PAID) */}
      {canManage && (
        <Card className="rounded-2xl border border-primary/20 bg-card shadow-xs overflow-hidden">
          <CardHeader className="p-5 pb-4 border-b border-border/70 bg-gradient-to-r from-chart-2/[0.06] via-card to-primary/[0.06] space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <CardTitle className="text-base font-bold text-foreground flex items-center gap-2">
                    <span className="h-7 w-7 rounded-lg bg-primary/15 text-primary flex items-center justify-center">
                      <Receipt className="h-4 w-4" />
                    </span>
                    Active Fee Pending Students
                  </CardTitle>
                  <Badge
                    variant="outline"
                    className="text-[11px] bg-chart-4/15 text-chart-4 border-chart-4/30"
                  >
                    {pendingPagination.total} unpaid
                  </Badge>
                </div>
                <CardDescription className="text-xs mt-0.5">
                  Students with active pending class fees. Collecting payment automatically clears and removes the student from this list.
                </CardDescription>
              </div>

              {hasActivePendingFilters && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setPendingSearchQuery("");
                    setPendingFeeFilter("ALL");
                    setPendingClassFilter("ALL");
                    setPendingRollFilter("");
                  }}
                  className="h-9 px-3 text-xs font-medium gap-1 bg-card hover:bg-destructive/10 hover:text-destructive hover:border-destructive/30 cursor-pointer self-start sm:self-center"
                >
                  <X className="h-3.5 w-3.5" />
                  Reset Filters
                </Button>
              )}
            </div>

            {/* Filter Bar */}
            <div className="w-full p-3 rounded-xl border border-primary/20 bg-card/90 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center">
              <div className="sm:col-span-3 flex items-center gap-2">
                <div className="h-7 w-7 rounded-md bg-primary/15 text-primary flex items-center justify-center shrink-0">
                  <Layers className="h-3.5 w-3.5" />
                </div>
                <div className="flex-1 min-w-0">
                  <ShadcnSelect
                    value={pendingClassFilter}
                    onValueChange={handlePendingClassFilterChange}
                    className="bg-background border-border/80"
                    options={[
                      { value: "ALL", label: "All Classes" },
                      ...classes.map((c) => ({ value: c.id, label: c.name })),
                    ]}
                  />
                </div>
              </div>

              <div className="sm:col-span-3 flex items-center gap-2">
                <div className="h-7 w-7 rounded-md bg-chart-2/15 text-chart-2 flex items-center justify-center shrink-0">
                  <Wallet className="h-3.5 w-3.5" />
                </div>
                <div className="flex-1 min-w-0">
                  <ShadcnSelect
                    value={pendingFeeFilter}
                    onValueChange={setPendingFeeFilter}
                    className="bg-background border-border/80"
                    options={[
                      { value: "ALL", label: "All Active Fees" },
                      ...activeFeesForPendingDropdown.map((f) => ({
                        value: f.id,
                        label: `${f.title} (${f.gradeLevel?.name || "Class"})`,
                      })),
                    ]}
                  />
                </div>
              </div>

              <div className="relative sm:col-span-4">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-primary" />
                <Input
                  placeholder="Search student, fee, or invoice..."
                  value={pendingSearchQuery}
                  onChange={(e) => setPendingSearchQuery(e.target.value)}
                  className="h-9 pl-8 pr-7 text-xs bg-background border-border/80"
                />
                {pendingSearchQuery && (
                  <button
                    type="button"
                    onClick={() => setPendingSearchQuery("")}
                    aria-label="Clear pending fee search"
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <div className="relative sm:col-span-2">
                <Input
                  placeholder="Roll (e.g. 01)"
                  value={pendingRollFilter}
                  onChange={(e) => setPendingRollFilter(e.target.value)}
                  className="h-9 pr-7 text-xs bg-background border-border/80"
                />
                {pendingRollFilter && (
                  <button
                    type="button"
                    onClick={() => setPendingRollFilter("")}
                    aria-label="Clear roll filter"
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          </CardHeader>

          <CardContent className="p-0">
            {isLoadingPending ? (
              <div className="py-12 text-center text-xs text-muted-foreground">
                Loading pending student fee dues...
              </div>
            ) : pendingEntries.length === 0 ? (
              pendingSummary.totalUnpaid === 0 && pendingSummary.clearedCount > 0 && !hasActivePendingFilters ? (
                <div className="p-6 sm:p-8">
                  <div className="rounded-2xl border border-chart-2/30 bg-gradient-to-br from-chart-2/12 via-primary/5 to-chart-5/5 p-6 text-center space-y-2.5">
                    <div className="mx-auto h-12 w-12 rounded-2xl bg-chart-2/20 text-chart-2 flex items-center justify-center">
                      <CheckCircle2 className="h-7 w-7" />
                    </div>
                    <h3 className="text-sm font-bold text-foreground">
                      All Students Cleared Active Fees!
                    </h3>
                    <p className="text-xs text-muted-foreground max-w-md mx-auto">
                      All {pendingSummary.clearedCount} active fee obligation(s) across assigned classes have been paid and removed from the pending list.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="py-10 text-center text-xs text-muted-foreground px-4">
                  {pendingSummary.totalUnpaid === 0
                    ? "No pending student fee dues found for configured active fees."
                    : "No pending students match your active filters."}
                </div>
              )
            ) : (
              <>
                <div ref={pendingTableWrapRef} className="overflow-x-auto">
                  <Table>
                    <TableHeader className="bg-gradient-to-r from-primary/[0.08] via-muted/60 to-chart-5/[0.08]">
                      <TableRow className="border-b border-border hover:bg-transparent">
                        <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80 pl-5">
                          Invoice No
                        </TableHead>
                        <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80">
                          Student
                        </TableHead>
                        <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80">
                          Active Fee
                        </TableHead>
                        <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80">
                          Class &amp; Sec
                        </TableHead>
                        <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80">
                          Due Date
                        </TableHead>
                        <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80">
                          Due Amount
                        </TableHead>
                        <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80">
                          Status
                        </TableHead>
                        <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80 text-right pr-5">
                          Actions
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {pendingEntries.map((entry, idx) => {
                      const stName = entry.student.user?.name || "Student";
                      return (
                        <TableRow
                          key={entry.key}
                          className={`border-b border-border/50 transition-colors hover:bg-primary/[0.04] ${
                            idx % 2 === 1 ? "bg-muted/20" : "bg-card"
                          }`}
                        >
                          <TableCell className="py-3.5 pl-5 text-xs">
                            {entry.matchingInvoice ? (
                              <span className="font-semibold text-foreground">
                                {entry.matchingInvoice.invoiceNumber}
                              </span>
                            ) : (
                              <Badge
                                variant="outline"
                                className="text-[10px] font-sans text-muted-foreground border-border"
                              >
                                Auto-Bill Ready
                              </Badge>
                            )}
                          </TableCell>
                          <TableCell className="py-3.5">
                            <div className="flex items-center gap-2.5">
                              <div className="h-8 w-8 rounded-full bg-gradient-to-br from-primary/20 to-chart-5/20 text-primary border border-primary/25 font-bold text-[11px] flex items-center justify-center shrink-0">
                                {getInitials(stName)}
                              </div>
                              <div className="min-w-0">
                                <div className="text-xs font-semibold text-foreground truncate">
                                  {stName}
                                </div>
                                <span className="text-[10px] text-muted-foreground">
                                  Roll: {entry.student.rollNumber || "01"}
                                </span>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell className="py-3.5">
                            <div className="space-y-0.5">
                              <p className="text-xs font-semibold text-foreground">
                                {entry.fee.title}
                              </p>
                              <Badge
                                variant="outline"
                                className={`text-[10px] font-semibold ${getFrequencyBadgeClass(
                                  entry.fee.frequency
                                )}`}
                              >
                                {entry.fee.frequency}
                              </Badge>
                            </div>
                          </TableCell>
                          <TableCell className="py-3.5">
                            <Badge
                              variant="outline"
                              className="text-[11px] font-semibold bg-chart-5/10 text-chart-5 border-chart-5/25"
                            >
                              {entry.fee.gradeLevel?.name || "Class"} &bull;{" "}
                              {entry.student.section?.name || "A"}
                            </Badge>
                          </TableCell>
                          <TableCell className="py-3.5 text-xs text-muted-foreground">
                            {entry.dueDate
                              ? new Date(entry.dueDate).toLocaleDateString()
                              : "—"}
                          </TableCell>
                          <TableCell className="py-3.5 text-sm font-bold text-primary">
                            {currencyFormatter(entry.remainingAmount || 0)}
                          </TableCell>
                          <TableCell className="py-3.5">
                            <Badge
                              variant="outline"
                              className={`text-[10px] font-bold ${
                                entry.status === "PARTIALLY_PAID"
                                  ? "bg-chart-4/15 text-chart-4 border-chart-4/30"
                                  : "bg-destructive/15 text-destructive border-destructive/30"
                              }`}
                            >
                              {entry.status}
                            </Badge>
                          </TableCell>
                          <TableCell className="py-3.5 text-right pr-5">
                            <Button
                              type="button"
                              size="sm"
                              onClick={() => {
                                setCollectError("");
                                setPaymentMethod("BKASH");
                                setCollectingEntry(entry);
                              }}
                              className="h-7 px-3 text-[11px] rounded-md font-semibold cursor-pointer bg-primary text-primary-foreground hover:bg-primary/90 shadow-xs"
                            >
                              Collect Fee
                            </Button>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
              <PaginationFooter
                page={pendingPagination.page}
                limit={pendingPagination.limit}
                total={pendingPagination.total}
                totalPages={pendingPagination.totalPages}
                hasPrevPage={pendingPagination.hasPrevPage}
                hasNextPage={pendingPagination.hasNextPage}
                isFetching={isFetchingPending}
                itemLabel="unpaid record(s)"
                pageSizeOptions={[10, 20, 50]}
                onPageChange={(nextPage) => {
                  preparePendingTransition(nextPage);
                  setPendingPage(nextPage);
                }}
                onPageSizeChange={setPendingPageSize}
              />
              </>
            )}
          </CardContent>
        </Card>
      )}

      {/* Create New Fee Modal */}
      {canManage && (
        <FormDialog
          open={showCreateModal}
          onOpenChange={(open) => {
            setShowCreateModal(open);
            if (!open) setFormError("");
          }}
          title="Create & Assign Class Fee"
          description="Set fee amount, assign target class(es), add a description, and optionally attach an image circular."
          icon={Wallet}
          badgeText="Fee Setup"
          maxWidth="lg"
          footer={
            <div className="flex items-center justify-end gap-2 w-full">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowCreateModal(false)}
                className="h-9 rounded-lg px-4 text-xs font-medium cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                form="create-fee-form"
                size="sm"
                disabled={isCreating || isUploading}
                className="h-9 rounded-lg px-5 text-xs font-semibold cursor-pointer bg-primary text-primary-foreground hover:bg-primary/90"
              >
                {isCreating ? "Saving Fee..." : "Create Class Fee"}
              </Button>
            </div>
          }
        >
          <form id="create-fee-form" onSubmit={handleCreateFee} className="space-y-4">
            {formError && (
              <div className="p-3 rounded-lg text-xs font-medium flex items-center gap-2 bg-destructive/10 text-destructive border border-destructive/25">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-[11px] font-semibold text-foreground/85">
                  Fee Title *
                </Label>
                <Input
                  placeholder="e.g. Tuition Fee, Exam Fee, Lab Fee"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="h-9 text-xs bg-card border-border/80"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-[11px] font-semibold text-foreground/85">
                  Fee Amount (BDT ৳) *
                </Label>
                <Input
                  type="number"
                  min="1"
                  step="0.01"
                  placeholder="e.g. 2500"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="h-9 text-xs bg-card border-border/80"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-[11px] font-semibold text-foreground/85">
                  Billing Frequency
                </Label>
                <ShadcnSelect
                  value={frequency}
                  onValueChange={setFrequency}
                  className="bg-card border-border/80"
                  options={FREQUENCY_OPTIONS}
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-[11px] font-semibold text-foreground/85">
                  Due Date (Optional)
                </Label>
                <DatePicker
                  value={dueDate}
                  onChange={setDueDate}
                  placeholder="Select due date (optional)"
                />
              </div>
            </div>

            {/* Assign Class(es) */}
            <div className="space-y-2 p-3.5 rounded-xl border border-primary/20 bg-primary/[0.03]">
              <div className="flex items-center justify-between gap-2">
                <Label className="text-[11px] font-semibold text-foreground/90">
                  Assign to Class(es) * ({selectedGradeIds.length} selected)
                </Label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedGradeIds(classes.map((c) => c.id))}
                    className="text-[11px] font-semibold text-primary hover:underline cursor-pointer"
                  >
                    Select All
                  </button>
                  <span className="text-muted-foreground text-xs">&bull;</span>
                  <button
                    type="button"
                    onClick={() => setSelectedGradeIds([])}
                    className="text-[11px] font-medium text-muted-foreground hover:text-destructive cursor-pointer"
                  >
                    Clear
                  </button>
                </div>
              </div>

              {classes.length === 0 ? (
                <p className="text-xs text-destructive">
                  No classes found. Please create a class first.
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {classes.map((cls) => {
                    const isSelected = selectedGradeIds.includes(cls.id);
                    return (
                      <button
                        key={cls.id}
                        type="button"
                        onClick={() => toggleClassSelection(cls.id)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                          isSelected
                            ? "bg-primary text-primary-foreground border-primary shadow-xs"
                            : "bg-card text-foreground border-border hover:border-primary/40 hover:bg-primary/5"
                        }`}
                      >
                        {cls.name}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Description */}
            <div className="space-y-1.5">
              <Label className="text-[11px] font-semibold text-foreground/85">
                Fee Description
              </Label>
              <Textarea
                rows={3}
                placeholder="Write details about this fee, payment instructions, late fee rules, or items included..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="bg-card border-border/80"
              />
            </div>

            {/* Optional Image Upload */}
            <div className="space-y-2 p-3.5 rounded-xl border border-dashed border-primary/30 bg-muted/20">
              <div className="flex items-center justify-between gap-2">
                <Label className="text-[11px] font-semibold text-foreground/85 flex items-center gap-1.5">
                  <ImageIcon className="h-3.5 w-3.5 text-primary" />
                  Fee Notice Image
                </Label>
                <Badge variant="outline" className="text-[10px] font-medium text-muted-foreground">
                  Optional
                </Badge>
              </div>

              {imageUrl ? (
                <div className="flex items-center justify-between gap-3 p-2.5 rounded-lg border border-border bg-card">
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={imageUrl}
                      alt="Fee attachment preview"
                      className="h-12 w-12 rounded-lg object-cover border border-border shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-foreground truncate">
                        {imageName || "Uploaded image"}
                      </p>
                      <p className="text-[11px] text-chart-2 font-medium">
                        Image attached & ready
                      </p>
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setImageUrl("");
                      setImageName("");
                    }}
                    className="h-8 px-2.5 text-xs text-destructive hover:bg-destructive/10 border-destructive/30 cursor-pointer shrink-0"
                  >
                    <X className="h-3.5 w-3.5 mr-1" />
                    Remove
                  </Button>
                </div>
              ) : (
                <label className="flex flex-col items-center justify-center gap-1.5 py-4 px-3 rounded-lg border border-border/70 bg-card/70 hover:bg-primary/[0.04] transition-colors cursor-pointer">
                  <KubaiDuotoneUpload className="h-5 w-5 text-primary" />
                  <span className="text-xs font-medium text-foreground">
                    {isUploading
                      ? "Uploading image..."
                      : "Click to upload fee notice image (PNG, JPG, WebP)"}
                  </span>
                  <span className="text-[10px] text-muted-foreground">
                    Optional • Max 5MB • Visible to assigned class students
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    disabled={isUploading}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) uploadFeeImage(f, "create");
                      e.target.value = "";
                    }}
                  />
                </label>
              )}
            </div>
          </form>
        </FormDialog>
      )}

      {/* Edit Fee Modal */}
      {canManage && (
        <FormDialog
          open={Boolean(editingFee)}
          onOpenChange={(open) => {
            if (!open) {
              setEditingFee(null);
              setEditError("");
            }
          }}
          title="Edit Class Fee"
          description="Update fee amount, class assignment, description, or optional image."
          icon={WithiconsEditDuo}
          badgeText="Edit Fee"
          maxWidth="lg"
          footer={
            <div className="flex items-center justify-end gap-2 w-full">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setEditingFee(null)}
                className="h-9 rounded-lg px-4 text-xs font-medium cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                form="edit-fee-form"
                size="sm"
                disabled={isUpdating || isEditUploading}
                className="h-9 rounded-lg px-5 text-xs font-semibold cursor-pointer bg-primary text-primary-foreground hover:bg-primary/90"
              >
                {isUpdating ? "Saving..." : "Save Changes"}
              </Button>
            </div>
          }
        >
          {editingFee && (
            <form id="edit-fee-form" onSubmit={handleSaveEdit} className="space-y-4">
              {editError && (
                <div className="p-3 rounded-lg text-xs font-medium flex items-center gap-2 bg-destructive/10 text-destructive border border-destructive/25">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{editError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-[11px] font-semibold text-foreground/85">
                    Fee Title *
                  </Label>
                  <Input
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    className="h-9 text-xs bg-card border-border/80"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-[11px] font-semibold text-foreground/85">
                    Assigned Class *
                  </Label>
                  <ShadcnSelect
                    value={editGradeId}
                    onValueChange={setEditGradeId}
                    className="bg-card border-border/80"
                    options={classes.map((c) => ({ value: c.id, label: c.name }))}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-[11px] font-semibold text-foreground/85">
                    Amount (BDT ৳) *
                  </Label>
                  <Input
                    type="number"
                    min="1"
                    step="0.01"
                    value={editAmount}
                    onChange={(e) => setEditAmount(e.target.value)}
                    className="h-9 text-xs bg-card border-border/80"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-[11px] font-semibold text-foreground/85">
                    Frequency
                  </Label>
                  <ShadcnSelect
                    value={editFrequency}
                    onValueChange={setEditFrequency}
                    className="bg-card border-border/80"
                    options={FREQUENCY_OPTIONS}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-[11px] font-semibold text-foreground/85">
                    Due Date (Optional)
                  </Label>
                  <DatePicker
                    value={editDueDate}
                    onChange={setEditDueDate}
                    placeholder="Select due date"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-[11px] font-semibold text-foreground/85">
                  Fee Description
                </Label>
                <Textarea
                  rows={3}
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  className="bg-card border-border/80"
                />
              </div>

              <div className="p-3.5 rounded-xl border border-primary/20 bg-primary/[0.03] flex items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <Label className="text-xs font-semibold text-foreground">
                    Active Fee Status
                  </Label>
                  <p className="text-[11px] text-muted-foreground">
                    Only active fees appear in dropdowns, invoice generators, and student portals.
                  </p>
                </div>
                <FormSwitch
                  checked={editIsActive}
                  onCheckedChange={setEditIsActive}
                  label={editIsActive ? "Active" : "Inactive"}
                />
              </div>

              {/* Optional Image */}
              <div className="space-y-2 p-3.5 rounded-xl border border-dashed border-primary/30 bg-muted/20">
                <div className="flex items-center justify-between gap-2">
                  <Label className="text-[11px] font-semibold text-foreground/85 flex items-center gap-1.5">
                    <ImageIcon className="h-3.5 w-3.5 text-primary" />
                    Fee Notice Image
                  </Label>
                  <Badge variant="outline" className="text-[10px] font-medium text-muted-foreground">
                    Optional
                  </Badge>
                </div>

                {editImageUrl ? (
                  <div className="flex items-center justify-between gap-3 p-2.5 rounded-lg border border-border bg-card">
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={editImageUrl}
                        alt="Fee preview"
                        className="h-12 w-12 rounded-lg object-cover border border-border shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-foreground truncate">
                          {editImageName || "Attached image"}
                        </p>
                        <p className="text-[11px] text-chart-2 font-medium">
                          Image attached
                        </p>
                      </div>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setEditImageUrl("");
                        setEditImageName("");
                      }}
                      className="h-8 px-2.5 text-xs text-destructive hover:bg-destructive/10 border-destructive/30 cursor-pointer shrink-0"
                    >
                      <X className="h-3.5 w-3.5 mr-1" />
                      Remove
                    </Button>
                  </div>
                ) : (
                  <label className="flex flex-col items-center justify-center gap-1.5 py-3.5 px-3 rounded-lg border border-border/70 bg-card/70 hover:bg-primary/[0.04] transition-colors cursor-pointer">
                    <KubaiDuotoneUpload className="h-4 w-4 text-primary" />
                    <span className="text-xs font-medium text-foreground">
                      {isEditUploading ? "Uploading image..." : "Upload optional image"}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      disabled={isEditUploading}
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) uploadFeeImage(f, "edit");
                        e.target.value = "";
                      }}
                    />
                  </label>
                )}
              </div>
            </form>
          )}
        </FormDialog>
      )}

      {/* Delete Confirmation Modal */}
      {canManage && (
        <FormDialog
          open={Boolean(deletingFee)}
          onOpenChange={(open) => {
            if (!open) setDeletingFee(null);
          }}
          title="Delete Class Fee"
          description="Are you sure you want to remove this class fee schedule?"
          icon={IcTwotoneDelete}
          badgeText="Confirm Delete"
          maxWidth="md"
          footer={
            <div className="flex items-center justify-end gap-2 w-full">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setDeletingFee(null)}
                className="h-9 rounded-lg px-4 text-xs font-medium cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                disabled={isDeleting}
                onClick={handleConfirmDelete}
                className="h-9 rounded-lg px-4 text-xs font-semibold cursor-pointer"
              >
                {isDeleting ? "Deleting..." : "Confirm Delete"}
              </Button>
            </div>
          }
        >
          {deletingFee && (
            <div className="p-3.5 rounded-xl border border-destructive/25 bg-destructive/5 space-y-1.5 text-xs">
              <p className="font-semibold text-foreground">{deletingFee.title}</p>
              <p className="text-muted-foreground">
                Class: <span className="font-semibold text-foreground">{deletingFee.gradeLevel?.name}</span> &bull; Amount:{" "}
                <span className="font-semibold text-foreground">
                  {currencyFormatter(deletingFee.amount || 0)}
                </span>
              </p>
            </div>
          )}
        </FormDialog>
      )}

      {/* Image Preview Modal */}
      <FormDialog
        open={Boolean(previewImage)}
        onOpenChange={(open) => {
          if (!open) setPreviewImage(null);
        }}
        title={previewImage?.title || "Fee Attachment Preview"}
        description={previewImage?.className ? `Assigned to ${previewImage.className}` : "Uploaded fee circular image"}
        icon={ImageIcon}
        badgeText="Attachment"
        maxWidth="lg"
        footer={
          <div className="flex items-center justify-end w-full">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setPreviewImage(null)}
              className="h-9 rounded-lg px-4 text-xs font-medium cursor-pointer"
            >
              Close Preview
            </Button>
          </div>
        }
      >
        {previewImage && (
          <div className="flex items-center justify-center rounded-xl border border-border bg-muted/30 p-3">
            <img
              src={previewImage.url}
              alt={previewImage.title}
              className="max-h-[60vh] w-auto rounded-lg object-contain"
            />
          </div>
        )}
      </FormDialog>

      {/* Collect Active Fee Payment Modal */}
      {canManage && (
        <FormDialog
          open={Boolean(collectingEntry)}
          onOpenChange={(open) => {
            if (!open) {
              setCollectingEntry(null);
              setCollectError("");
            }
          }}
          title="Collect Active Class Fee"
          description="Confirm payment receipt. Once paid, this student is automatically removed from the pending list."
          icon={CreditCard}
          badgeText="Fee Collection"
          maxWidth="md"
          footer={
            <div className="flex items-center justify-end gap-2 w-full">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setCollectingEntry(null)}
                className="h-9 rounded-lg px-4 text-xs font-medium cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                form="collect-active-fee-form"
                size="sm"
                disabled={isPaying || isGeneratingInv}
                className="h-9 rounded-lg px-4 text-xs font-semibold cursor-pointer bg-primary hover:bg-primary/90 text-primary-foreground"
              >
                {isPaying || isGeneratingInv ? "Recording..." : "Confirm & Mark Paid"}
              </Button>
            </div>
          }
        >
          {collectingEntry && (
            <form id="collect-active-fee-form" onSubmit={handleCollectActiveFee} className="space-y-4">
              {collectError && (
                <div className="p-3 rounded-lg text-xs font-medium flex items-center gap-2 bg-destructive/10 text-destructive border border-destructive/25">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{collectError}</span>
                </div>
              )}

              <div className="p-3.5 rounded-xl border border-primary/25 bg-primary/[0.04] space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Student</span>
                  <span className="font-semibold text-foreground">
                    {collectingEntry.student.user?.name} (Roll {collectingEntry.student.rollNumber})
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Class &amp; Fee</span>
                  <span className="font-medium text-foreground">
                    {collectingEntry.fee.gradeLevel?.name} &bull; {collectingEntry.fee.title}
                  </span>
                </div>
                <div className="flex justify-between pt-1.5 border-t border-primary/15">
                  <span className="font-semibold text-foreground">Payable Amount</span>
                  <span className="text-base font-bold text-primary">
                    {currencyFormatter(collectingEntry.remainingAmount || 0)}
                  </span>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-[11px] font-semibold text-foreground/85">
                  Collection Channel
                </Label>
                <ShadcnSelect
                  value={paymentMethod}
                  onValueChange={(val) => setPaymentMethod(val as any)}
                  className="bg-card border-border/80"
                  options={[
                    { value: "BKASH", label: "bKash Merchant Pay" },
                    { value: "NAGAD", label: "Nagad Online" },
                    { value: "CREDIT_CARD", label: "POS / Card Terminal" },
                    { value: "BANK_TRANSFER", label: "Bank Deposit / EFT" },
                    { value: "CASH", label: "Cash at Campus Cashier" },
                  ]}
                />
              </div>
            </form>
          )}
        </FormDialog>
      )}
    </div>
  );
}
