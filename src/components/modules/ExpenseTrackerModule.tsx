"use client";

import { useMemo, useState } from "react";
import { useAppSelector } from "@/redux/hooks";
import { currencyFormatter } from "@/utils/currencyFormatter";
import {
  useGetExpenseTrackerQuery,
  useCreateExpenseTrackerItemMutation,
  useUpdateExpenseTrackerActionMutation,
  useDeleteExpenseTrackerDraftMutation,
  useGetExpenseOperationsQuery,
  usePostExpenseOperationMutation,
} from "@/redux/api/baseApi";
import {
  Wallet,
  Plus,
  Search,
  SlidersHorizontal,
  X,
  CheckCircle2,
  XCircle,
  AlertCircle,
  AlertTriangle,
  ShieldCheck,
  Building2,
  ArrowLeftRight,
  Receipt,
  Coins,
  FileText,
  MoreVertical,
  Sparkles,
  TrendingUp,
  TrendingDown,
  Layers,
  Store,
  RefreshCw,
  Send,
  Lock,
  Eye,
  BarChart3,
} from "lucide-react";
import { UimClock } from "@/components/icons/UimClockIcon";
import { UimCalender } from "@/components/icons/UimCalenderIcon";
import { KubaiDuotoneUpload } from "@/components/icons/KubaiDuotoneUploadIcon";
import { CooliconsDownloadDuocolorRound } from "@/components/icons/CooliconsDownloadDuocolorRoundIcon";
import { KubaiDuotonePrinter } from "@/components/icons/PrinterDuoIcon";
import { WithiconsEditDuo } from "@/components/icons/EditDuoIcon";
import { IcTwotoneDelete } from "@/components/icons/TrashDuoIcon";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { DatePicker } from "@/components/ui/date-picker";
import { ShadcnSelect } from "@/components/ui/form-field";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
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
import {
  exportExpensesCsv,
  printExpenseVoucher,
  printFinancialStatement,
} from "@/lib/print-expense-reports";

const STATUS_STYLE_MAP: Record<string, { label: string; cls: string }> = {
  DRAFT: {
    label: "Draft",
    cls: "bg-muted text-muted-foreground border-border",
  },
  PENDING_APPROVAL: {
    label: "Pending Approval",
    cls: "bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/30",
  },
  APPROVED: {
    label: "Approved",
    cls: "bg-chart-3/12 text-chart-3 border-chart-3/30",
  },
  PAID: {
    label: "Paid",
    cls: "bg-chart-2/12 text-chart-2 border-chart-2/30",
  },
  REJECTED: {
    label: "Rejected",
    cls: "bg-destructive/12 text-destructive border-destructive/30",
  },
};

function ExpenseRowActionPopover({
  expense,
  isAdmin,
  isFinanceStaff,
  isTeacher,
  onPrintVoucher,
  onSubmitDraft,
  onApprove,
  onOpenReject,
  onMarkPaid,
  onDeleteDraft,
}: {
  expense: any;
  isAdmin: boolean;
  isFinanceStaff: boolean;
  isTeacher: boolean;
  onPrintVoucher: () => void;
  onSubmitDraft: () => void;
  onApprove: () => void;
  onOpenReject: () => void;
  onMarkPaid: () => void;
  onDeleteDraft: () => void;
}) {
  const [open, setOpen] = useState(false);
  const st = STATUS_STYLE_MAP[expense.status] || STATUS_STYLE_MAP.DRAFT;
  const canSubmit =
    (expense.status === "DRAFT" || expense.status === "REJECTED") &&
    (isTeacher || isFinanceStaff);
  const canApproveOrReject =
    isAdmin &&
    (expense.status === "PENDING_APPROVAL" || expense.status === "DRAFT");
  const canMarkPaid =
    isFinanceStaff &&
    expense.status !== "PAID" &&
    expense.status !== "REJECTED";
  const canDelete =
    expense.status === "DRAFT" || expense.status === "REJECTED";

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            type="button"
            size="icon-sm"
            variant="outline"
            aria-label={`Actions for ${expense.title}`}
            title="Voucher Actions"
            className={`h-8 w-8 rounded-xl border shadow-2xs transition-colors duration-150 cursor-pointer ${
              open
                ? "border-primary/50 bg-primary/12 text-primary ring-2 ring-primary/15"
                : "border-border/80 bg-card text-muted-foreground hover:text-primary hover:border-primary/40 hover:bg-primary/8"
            }`}
          >
            <MoreVertical className="h-4 w-4" />
          </Button>
        }
      />
      <PopoverContent
        align="start"
        sideOffset={8}
        className="w-64 p-0 gap-0 overflow-hidden rounded-2xl border border-border/85 bg-popover/95 backdrop-blur-xl shadow-xl ring-1 ring-primary/10"
      >
        {/* Top Voucher Summary Header */}
        <div className="px-3.5 py-2.5 bg-gradient-to-r from-primary/[0.08] via-muted/35 to-chart-2/[0.05] border-b border-border/70 space-y-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-primary truncate">
              {expense.voucherNumber || "Voucher Actions"}
            </span>
            <Badge
              variant="outline"
              className={`text-[9px] font-semibold px-1.5 py-0 shrink-0 ${st.cls}`}
            >
              {st.label}
            </Badge>
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <p className="text-xs font-bold text-foreground truncate">
              {expense.title}
            </p>
            <span className="text-[11px] font-bold text-primary shrink-0">
              {currencyFormatter(Number(expense.amount || 0))}
            </span>
          </div>
        </div>

        {/* Action Items */}
        <div className="p-1.5 space-y-0.5">
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              onPrintVoucher();
            }}
            className="group w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-xl text-left transition-colors duration-150 hover:bg-chart-2/10 cursor-pointer"
          >
            <span className="h-7 w-7 rounded-lg bg-chart-2/12 text-chart-2 border border-chart-2/25 flex items-center justify-center shrink-0">
              <KubaiDuotonePrinter className="h-3.5 w-3.5" />
            </span>
            <div className="min-w-0 flex-1">
              <span className="block text-xs font-semibold text-foreground group-hover:text-chart-2 transition-colors">
                Print Voucher
              </span>
              <span className="block text-[10px] text-muted-foreground truncate">
                Printable slip with sign-off blocks
              </span>
            </div>
          </button>

          {expense.receiptUrl && (
            <a
              href={expense.receiptUrl}
              target="_blank"
              rel="noreferrer"
              onClick={() => setOpen(false)}
              className="group w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-xl text-left transition-colors duration-150 hover:bg-primary/10 cursor-pointer"
            >
              <span className="h-7 w-7 rounded-lg bg-primary/12 text-primary border border-primary/25 flex items-center justify-center shrink-0">
                <Eye className="h-3.5 w-3.5" />
              </span>
              <div className="min-w-0 flex-1">
                <span className="block text-xs font-semibold text-foreground group-hover:text-primary transition-colors">
                  View Receipt / Memo
                </span>
                <span className="block text-[10px] text-muted-foreground truncate">
                  Inspect attached bill document
                </span>
              </div>
            </a>
          )}

          {canSubmit && (
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onSubmitDraft();
              }}
              className="group w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-xl text-left transition-colors duration-150 hover:bg-primary/10 cursor-pointer"
            >
              <span className="h-7 w-7 rounded-lg bg-primary/12 text-primary border border-primary/25 flex items-center justify-center shrink-0">
                <Send className="h-3.5 w-3.5" />
              </span>
              <div className="min-w-0 flex-1">
                <span className="block text-xs font-semibold text-foreground group-hover:text-primary transition-colors">
                  Submit for Approval
                </span>
                <span className="block text-[10px] text-muted-foreground truncate">
                  Route to Maker-Checker queue
                </span>
              </div>
            </button>
          )}

          {canApproveOrReject && (
            <>
              <div className="my-1 border-t border-border/60" />
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onApprove();
                }}
                className="group w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-xl text-left transition-colors duration-150 hover:bg-chart-2/10 cursor-pointer"
              >
                <span className="h-7 w-7 rounded-lg bg-chart-2/12 text-chart-2 border border-chart-2/25 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                </span>
                <div className="min-w-0 flex-1">
                  <span className="block text-xs font-semibold text-chart-2">
                    Approve Claim
                  </span>
                  <span className="block text-[10px] text-muted-foreground truncate">
                    Authorize for payment release
                  </span>
                </div>
              </button>
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onOpenReject();
                }}
                className="group w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-xl text-left transition-colors duration-150 hover:bg-destructive/10 cursor-pointer"
              >
                <span className="h-7 w-7 rounded-lg bg-destructive/12 text-destructive border border-destructive/25 flex items-center justify-center shrink-0">
                  <XCircle className="h-3.5 w-3.5" />
                </span>
                <div className="min-w-0 flex-1">
                  <span className="block text-xs font-semibold text-destructive">
                    Reject with Note
                  </span>
                  <span className="block text-[10px] text-destructive/75 truncate">
                    Return with mandatory remark
                  </span>
                </div>
              </button>
            </>
          )}

          {canMarkPaid && (
            <>
              {!canApproveOrReject && (
                <div className="my-1 border-t border-border/60" />
              )}
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onMarkPaid();
                }}
                className="group w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-xl text-left transition-colors duration-150 hover:bg-chart-3/10 cursor-pointer"
              >
                <span className="h-7 w-7 rounded-lg bg-chart-3/12 text-chart-3 border border-chart-3/25 flex items-center justify-center shrink-0">
                  <Coins className="h-3.5 w-3.5" />
                </span>
                <div className="min-w-0 flex-1">
                  <span className="block text-xs font-semibold text-chart-3">
                    Mark as Paid
                  </span>
                  <span className="block text-[10px] text-muted-foreground truncate">
                    Disburse &amp; update account ledger
                  </span>
                </div>
              </button>
            </>
          )}

          {canDelete && (
            <>
              <div className="my-1 border-t border-border/60" />
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onDeleteDraft();
                }}
                className="group w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-xl text-left transition-colors duration-150 hover:bg-destructive/10 cursor-pointer"
              >
                <span className="h-7 w-7 rounded-lg bg-destructive/12 text-destructive border border-destructive/25 flex items-center justify-center shrink-0">
                  <IcTwotoneDelete className="h-3.5 w-3.5" />
                </span>
                <div className="min-w-0 flex-1">
                  <span className="block text-xs font-semibold text-destructive">
                    Delete Draft
                  </span>
                  <span className="block text-[10px] text-destructive/75 truncate">
                    Permanently remove entry
                  </span>
                </div>
              </button>
            </>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}

export default function ExpenseTrackerModule() {
  const { activeTenantId, activeTenantName, activeRole } = useAppSelector((state) => state.auth);

  const isSuperAdmin = activeRole === "SUPER_ADMIN";
  const isAdmin = isSuperAdmin || activeRole === "SCHOOL_ADMIN";
  const isFinanceStaff = isAdmin || activeRole === "ACCOUNTANT";
  const isTeacher = activeRole === "TEACHER";
  const isStudentOrParent = activeRole === "STUDENT" || activeRole === "PARENT";

  // Cross-branch scope for Super-Admin
  const [branchScope, setBranchScope] = useState<string>(activeTenantId || "ideal-school");
  const effectiveTenantParam = isSuperAdmin ? branchScope : activeTenantId;

  const [activeTab, setActiveTab] = useState<
    "overview" | "ledger" | "accounts" | "vendors" | "reports" | "audit"
  >("overview");

  // Ledger Filter States
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [fundFilter, setFundFilter] = useState("ALL");
  const [categoryFilter, setCategoryFilter] = useState("ALL");

  const { data: trackerRes, isLoading, refetch } = useGetExpenseTrackerQuery(
    {
      tenantId: effectiveTenantParam,
      status: statusFilter,
      fundId: fundFilter,
      categoryId: categoryFilter,
      search: searchQuery,
    },
    { skip: isStudentOrParent }
  );

  const { data: opsRes, refetch: refetchOps } = useGetExpenseOperationsQuery(
    { tenantId: effectiveTenantParam },
    { skip: isStudentOrParent || isTeacher }
  );

  const [createItem, { isLoading: isCreating }] = useCreateExpenseTrackerItemMutation();
  const [updateAction, { isLoading: isUpdating }] = useUpdateExpenseTrackerActionMutation();
  const [deleteDraft] = useDeleteExpenseTrackerDraftMutation();
  const [postOperation, { isLoading: isPostingOp }] = usePostExpenseOperationMutation();

  const trackerData = trackerRes?.data || {};
  const expenses: any[] = trackerData.expenses || [];
  const funds: any[] = trackerData.funds || [];
  const categories: any[] = trackerData.categories || [];
  const departments: any[] = trackerData.departments || [];
  const departmentBudgets: any[] = trackerData.departmentBudgets || [];
  const eventBudgets: any[] = trackerData.eventBudgets || [];
  const staffList: any[] = trackerData.staffList || [];
  const tenants: any[] = trackerData.tenants || [];
  const settings = trackerData.settings || { approvalThreshold: 5000, receiptRequiredAbove: 1000 };
  const summary = trackerData.summary || {
    totalPaidOutflow: 0,
    totalApprovedUnpaid: 0,
    pendingApprovalCount: 0,
    pendingApprovalAmount: 0,
    feeCollectedTotal: 0,
    surplusDeficit: 0,
    totalLiquidity: 0,
    categoryBreakdown: [],
    sessionComparison: [],
  };

  const opsData = opsRes?.data || {};
  const accounts: any[] = opsData.accounts || trackerData.accounts || [];
  const transfers: any[] = opsData.transfers || [];
  const pettyCashEntries: any[] = opsData.pettyCashEntries || [];
  const pettyCashBalance: number = Number(opsData.pettyCashBalance || 0);
  const vendors: any[] = opsData.vendors || trackerData.vendors || [];
  const recurringBills: any[] = opsData.recurringBills || [];
  const auditLogs: any[] = opsData.auditLogs || [];

  // Modals State
  const [showExpenseModal, setShowExpenseModal] = useState(false);
  const [expTitle, setExpTitle] = useState("");
  const [expAmount, setExpAmount] = useState("");
  const [expDate, setExpDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [expPayee, setExpPayee] = useState("");
  const [expCatId, setExpCatId] = useState("");
  const [expFundId, setExpFundId] = useState("");
  const [expDeptId, setExpDeptId] = useState("");
  const [expAccountId, setExpAccountId] = useState("");
  const [expVendorId, setExpVendorId] = useState("");
  const [expEventTag, setExpEventTag] = useState("");
  const [expSession, setExpSession] = useState("2026-2027");
  const [expPaymentMethod, setExpPaymentMethod] = useState("CASH");
  const [expIsPetty, setExpIsPetty] = useState(false);
  const [expSaveAsDraft, setExpSaveAsDraft] = useState(false);
  const [expReceiptUrl, setExpReceiptUrl] = useState("");
  const [expDescription, setExpDescription] = useState("");
  const [isUploadingReceipt, setIsUploadingReceipt] = useState(false);
  const [expError, setExpError] = useState("");

  // Mandatory Rejection Note Modal
  const [rejectTarget, setRejectTarget] = useState<any | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [rejectError, setRejectError] = useState("");

  // Settings Modal
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [thresholdInput, setThresholdInput] = useState("5000");
  const [receiptLimitInput, setReceiptLimitInput] = useState("1000");

  // Salary / Allowance Expense Modal
  const [showSalaryModal, setShowSalaryModal] = useState(false);
  const [salStaffId, setSalStaffId] = useState("");
  const [salType, setSalType] = useState("Monthly Salary");
  const [salAmount, setSalAmount] = useState("");
  const [salFundId, setSalFundId] = useState("");
  const [salAccountId, setSalAccountId] = useState("");
  const [salDate, setSalDate] = useState(() => new Date().toISOString().split("T")[0]);

  // Budget / Fund / Event Creation Modals
  const [showBudgetModal, setShowBudgetModal] = useState<null | "FUND" | "DEPT" | "EVENT">(null);
  const [bName, setBName] = useState("");
  const [bCode, setBCode] = useState("");
  const [bDeptId, setBDeptId] = useState("");
  const [bDeptCreateMode, setBDeptCreateMode] = useState(false);
  const [bFiscalYear, setBFiscalYear] = useState("2026-2027");
  const [bAmount, setBAmount] = useState("");

  // Standalone New Department Modal
  const [showNewDeptModal, setShowNewDeptModal] = useState(false);
  const [newDeptName, setNewDeptName] = useState("");
  const [newDeptInitialBudget, setNewDeptInitialBudget] = useState("");
  const [deptError, setDeptError] = useState("");

  // Account / Transfer / Petty Cash Modals
  const [showAccountModal, setShowAccountModal] = useState(false);
  const [accName, setAccName] = useState("");
  const [accType, setAccType] = useState("BANK");
  const [accNumber, setAccNumber] = useState("");
  const [accBalance, setAccBalance] = useState("");

  const [showTransferModal, setShowTransferModal] = useState(false);
  const [trFromId, setTrFromId] = useState("");
  const [trToId, setTrToId] = useState("");
  const [trAmount, setTrAmount] = useState("");
  const [trNote, setTrNote] = useState("");

  const [showPettyModal, setShowPettyModal] = useState<null | "REPLENISH" | "EXPENSE">(null);
  const [pettyTitle, setPettyTitle] = useState("");
  const [pettyAmount, setPettyAmount] = useState("");
  const [pettyNotes, setPettyNotes] = useState("");

  // Vendor & Recurring Bill Modals
  const [showVendorModal, setShowVendorModal] = useState(false);
  const [venName, setVenName] = useState("");
  const [venCat, setVenCat] = useState("Stationery & Printing");
  const [venPhone, setVenPhone] = useState("");
  const [venBilled, setVenBilled] = useState("");

  const [vendorPayTarget, setVendorPayTarget] = useState<any | null>(null);
  const [vendorPayAmt, setVendorPayAmt] = useState("");
  const [vendorPayAccId, setVendorPayAccId] = useState("");

  const [showBillModal, setShowBillModal] = useState(false);
  const [billTitle, setBillTitle] = useState("");
  const [billAmount, setBillAmount] = useState("");
  const [billFreq, setBillFreq] = useState("MONTHLY");
  const [billDueDate, setBillDueDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [billAccountId, setBillAccountId] = useState("");

  // Reports Sub-view State
  const [reportType, setReportType] = useState<"CASHBOOK" | "INCOME_EXPENDITURE" | "FUND_CATEGORY">(
    "INCOME_EXPENDITURE"
  );
  const [auditSearch, setAuditSearch] = useState("");
  const [hoveredCatIdx, setHoveredCatIdx] = useState<number | null>(null);
  const [hoveredSessionIdx, setHoveredSessionIdx] = useState<number | null>(null);

  if (isStudentOrParent) {
    return (
      <Card className="rounded-2xl border border-destructive/25 bg-destructive/5 p-8 text-center space-y-2">
        <Lock className="h-8 w-8 text-destructive mx-auto" />
        <h3 className="text-base font-bold text-foreground">403 — Access Restricted</h3>
        <p className="text-xs text-muted-foreground">
          Institutional Expense Tracker and Financial Ledgers are unavailable for Student and Parent accounts.
        </p>
      </Card>
    );
  }

  const refreshAll = () => {
    refetch();
    if (!isTeacher) refetchOps();
  };

  const handleUploadReceipt = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setExpError("");
    setIsUploadingReceipt(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("folder", "expenses");
      const res = await fetch("/api/upload", { method: "POST", body: formData });
      const data = await res.json();
      if (!data?.success || !data?.url) {
        setExpError(data?.message || "Failed to upload receipt.");
        return;
      }
      setExpReceiptUrl(data.url);
    } catch {
      setExpError("Error uploading receipt file.");
    } finally {
      setIsUploadingReceipt(false);
    }
  };

  const openNewExpenseModal = () => {
    setExpTitle("");
    setExpAmount("");
    setExpDate(new Date().toISOString().split("T")[0]);
    setExpPayee("");
    setExpCatId(categories[0]?.id || "");
    setExpFundId(funds[0]?.id || "");
    setExpDeptId(departments[0]?.id || "");
    setExpAccountId(accounts[0]?.id || "");
    setExpVendorId("");
    setExpEventTag("");
    setExpSession("2026-2027");
    setExpPaymentMethod("CASH");
    setExpIsPetty(false);
    setExpSaveAsDraft(false);
    setExpReceiptUrl("");
    setExpDescription("");
    setExpError("");
    setShowExpenseModal(true);
  };

  const handleSubmitExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    setExpError("");
    const numAmt = Number(expAmount);
    if (!expTitle.trim() || !numAmt || numAmt <= 0) {
      setExpError("Expense title and a valid positive amount are required.");
      return;
    }
    if (numAmt > Number(settings.receiptRequiredAbove ?? 1000) && !expReceiptUrl) {
      setExpError(
        `Receipt attachment is required for expenses exceeding ${currencyFormatter(
          settings.receiptRequiredAbove || 1000
        )}.`
      );
      return;
    }

    try {
      await createItem({
        type: "EXPENSE",
        tenantId:
          effectiveTenantParam === "ALL" ? activeTenantId || "ideal-school" : effectiveTenantParam,
        title: expTitle.trim(),
        amount: numAmt,
        date: expDate,
        payeeName: expPayee.trim() || undefined,
        categoryId: expCatId || categories[0]?.id,
        fundId: expFundId || undefined,
        departmentId: expDeptId || undefined,
        accountId: expAccountId || undefined,
        vendorId: expVendorId || undefined,
        eventTag: expEventTag || undefined,
        academicSession: expSession,
        paymentMethod: expPaymentMethod,
        isPettyCash: expIsPetty,
        receiptUrl: expReceiptUrl || undefined,
        description: expDescription.trim() || undefined,
        requestedStatus: expSaveAsDraft ? "DRAFT" : "PENDING_APPROVAL",
      }).unwrap();
      setShowExpenseModal(false);
      refreshAll();
    } catch (err: any) {
      setExpError(err?.data?.message || "Failed to record expense.");
    }
  };

  const handleConfirmReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectTarget) return;
    if (!rejectReason.trim()) {
      setRejectError("Please provide a clear rejection reason.");
      return;
    }
    try {
      await updateAction({
        id: rejectTarget.id,
        action: "REJECT",
        rejectionReason: rejectReason.trim(),
      }).unwrap();
      setRejectTarget(null);
      setRejectReason("");
      setRejectError("");
      refreshAll();
    } catch (err: any) {
      setRejectError(err?.data?.message || "Failed to reject claim.");
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await createItem({
        type: "SETTINGS",
        tenantId:
          effectiveTenantParam === "ALL" ? activeTenantId || "ideal-school" : effectiveTenantParam,
        approvalThreshold: Number(thresholdInput) || 5000,
        receiptRequiredAbove: Number(receiptLimitInput) || 1000,
      }).unwrap();
      setShowSettingsModal(false);
      refreshAll();
    } catch {
      // toast handles
    }
  };

  const handleRecordSalaryExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await createItem({
        type: "SALARY_EXPENSE",
        tenantId:
          effectiveTenantParam === "ALL" ? activeTenantId || "ideal-school" : effectiveTenantParam,
        staffId: salStaffId || undefined,
        payoutType: salType,
        amount: Number(salAmount),
        date: salDate,
        fundId: salFundId || undefined,
        accountId: salAccountId || undefined,
        markPaidNow: Number(salAmount) <= Number(settings.approvalThreshold || 5000),
      }).unwrap();
      setShowSalaryModal(false);
      setSalAmount("");
      refreshAll();
    } catch {
      // toast handles
    }
  };

  const handleSaveBudgetOrFund = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetTenant =
      effectiveTenantParam === "ALL" ? activeTenantId || "ideal-school" : effectiveTenantParam;
    try {
      if (showBudgetModal === "FUND") {
        await createItem({
          type: "FUND",
          tenantId: targetTenant,
          name: bName.trim(),
          code: bCode.trim() || "FUND",
          allocatedBalance: Number(bAmount) || 0,
        }).unwrap();
      } else if (showBudgetModal === "DEPT") {
        const useNewDept = bDeptCreateMode || !bDeptId;
        await createItem({
          type: "DEPARTMENT_BUDGET",
          tenantId: targetTenant,
          departmentId: useNewDept ? undefined : bDeptId,
          departmentName: useNewDept ? bName.trim() : undefined,
          fiscalYear: bFiscalYear,
          annualLimit: Number(bAmount) || 0,
          monthlyLimit: Math.round((Number(bAmount) || 0) / 12),
        }).unwrap();
      } else if (showBudgetModal === "EVENT") {
        await createItem({
          type: "EVENT_BUDGET",
          tenantId: targetTenant,
          name: bName.trim(),
          allocatedBudget: Number(bAmount) || 0,
        }).unwrap();
      }
      setShowBudgetModal(null);
      setBName("");
      setBCode("");
      setBAmount("");
      setBDeptCreateMode(false);
      refreshAll();
    } catch {
      // toast handles
    }
  };

  const handleCreateDepartment = async (e: React.FormEvent) => {
    e.preventDefault();
    setDeptError("");
    const cleanName = newDeptName.trim();
    if (!cleanName) {
      setDeptError("Department name is required.");
      return;
    }
    const targetTenant =
      effectiveTenantParam === "ALL" ? activeTenantId || "ideal-school" : effectiveTenantParam;
    try {
      const limit = Number(newDeptInitialBudget || 0);
      if (limit > 0) {
        const res = await createItem({
          type: "DEPARTMENT_BUDGET",
          tenantId: targetTenant,
          departmentName: cleanName,
          fiscalYear: "2026-2027",
          annualLimit: limit,
          monthlyLimit: Math.round(limit / 12),
        }).unwrap();
        if (res?.data?.departmentId) {
          setExpDeptId(res.data.departmentId);
          setBDeptId(res.data.departmentId);
        }
      } else {
        const res = await createItem({
          type: "DEPARTMENT",
          tenantId: targetTenant,
          name: cleanName,
        }).unwrap();
        if (res?.data?.id) {
          setExpDeptId(res.data.id);
          setBDeptId(res.data.id);
        }
      }
      setShowNewDeptModal(false);
      setNewDeptName("");
      setNewDeptInitialBudget("");
      refreshAll();
    } catch (err: any) {
      setDeptError(err?.data?.message || "Failed to add department.");
    }
  };

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await postOperation({
        type: "ACCOUNT",
        tenantId:
          effectiveTenantParam === "ALL" ? activeTenantId || "ideal-school" : effectiveTenantParam,
        name: accName.trim(),
        accountType: accType,
        accountNumber: accNumber.trim() || undefined,
        balance: Number(accBalance) || 0,
      }).unwrap();
      setShowAccountModal(false);
      setAccName("");
      setAccNumber("");
      setAccBalance("");
      refreshAll();
    } catch {
      // toast handles
    }
  };

  const handleExecuteTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await postOperation({
        type: "TRANSFER",
        tenantId:
          effectiveTenantParam === "ALL" ? activeTenantId || "ideal-school" : effectiveTenantParam,
        fromAccountId: trFromId,
        toAccountId: trToId,
        amount: Number(trAmount),
        note: trNote.trim() || undefined,
      }).unwrap();
      setShowTransferModal(false);
      setTrAmount("");
      setTrNote("");
      refreshAll();
    } catch {
      // toast handles
    }
  };

  const handlePettySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await postOperation({
        type: showPettyModal === "REPLENISH" ? "PETTY_REPLENISH" : "PETTY_EXPENSE",
        tenantId:
          effectiveTenantParam === "ALL" ? activeTenantId || "ideal-school" : effectiveTenantParam,
        title: pettyTitle.trim() || (showPettyModal === "REPLENISH" ? "Petty Cash Top-Up" : ""),
        amount: Number(pettyAmount),
        notes: pettyNotes.trim() || undefined,
      }).unwrap();
      setShowPettyModal(null);
      setPettyTitle("");
      setPettyAmount("");
      setPettyNotes("");
      refreshAll();
    } catch {
      // toast handles
    }
  };

  const handleCreateVendor = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await postOperation({
        type: "VENDOR",
        tenantId:
          effectiveTenantParam === "ALL" ? activeTenantId || "ideal-school" : effectiveTenantParam,
        name: venName.trim(),
        category: venCat.trim(),
        phone: venPhone.trim() || undefined,
        totalBilled: Number(venBilled) || 0,
      }).unwrap();
      setShowVendorModal(false);
      setVenName("");
      setVenPhone("");
      setVenBilled("");
      refreshAll();
    } catch {
      // toast handles
    }
  };

  const handlePayVendorDue = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vendorPayTarget) return;
    try {
      await postOperation({
        type: "VENDOR_PAYMENT",
        tenantId:
          effectiveTenantParam === "ALL" ? activeTenantId || "ideal-school" : effectiveTenantParam,
        vendorId: vendorPayTarget.id,
        mode: "PAYMENT",
        amount: Number(vendorPayAmt),
        accountId: vendorPayAccId || undefined,
      }).unwrap();
      setVendorPayTarget(null);
      setVendorPayAmt("");
      refreshAll();
    } catch {
      // toast handles
    }
  };

  const handleCreateRecurringBill = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await postOperation({
        type: "RECURRING_BILL",
        tenantId:
          effectiveTenantParam === "ALL" ? activeTenantId || "ideal-school" : effectiveTenantParam,
        title: billTitle.trim(),
        amount: Number(billAmount),
        frequency: billFreq,
        nextDueDate: billDueDate,
        accountId: billAccountId || undefined,
      }).unwrap();
      setShowBillModal(false);
      setBillTitle("");
      setBillAmount("");
      refreshAll();
    } catch {
      // toast handles
    }
  };

  // Report statement rows generator
  const activeStatement = useMemo(() => {
    if (reportType === "CASHBOOK") {
      const paidList = expenses.filter((e) => e.status === "PAID");
      return {
        title: "Daily Institutional Cashbook",
        subtitle: "Chronological cash, bank & MFS disbursements with voucher numbers",
        headers: ["Date", "Voucher No", "Particulars", "Payee", "Mode", "Amount"],
        rows: paidList.map((e) => [
          new Date(e.date).toLocaleDateString("en-GB"),
          e.voucherNumber || "-",
          e.title,
          e.payeeName || "-",
          e.paymentMethod || "CASH",
          currencyFormatter(Number(e.amount || 0)),
        ]),
      };
    }
    if (reportType === "FUND_CATEGORY") {
      return {
        title: "Fund & Category-Wise Expense Breakdown",
        subtitle: "Consolidated institutional expenditure by fund ledger and expense head",
        headers: ["Category / Fund", "Type", "Allocated / Share", "Actual Spend"],
        rows: [
          ...funds.map((f) => [
            f.name,
            "Institutional Fund",
            currencyFormatter(f.allocatedBalance || 0),
            currencyFormatter(f.spent || 0),
          ]),
          ...(summary.categoryBreakdown || []).map((c: any) => [
            c.name,
            "Expense Category",
            "—",
            currencyFormatter(c.amount || 0),
          ]),
        ],
      };
    }
    return {
      title: "Monthly Income–Expenditure Statement",
      subtitle: "Student fee revenue vs institutional operational expenses",
      headers: ["Statement Line Item", "Classification", "Amount"],
      rows: [
        ["Gross Student Fee Collections", "Income / Inflow", currencyFormatter(summary.feeCollectedTotal)],
        ...(summary.categoryBreakdown || []).map((c: any) => [
          c.name,
          "Expenditure",
          currencyFormatter(c.amount || 0),
        ]),
        ["Total Paid Disbursements", "Total Outflow", currencyFormatter(summary.totalPaidOutflow)],
        [
          summary.surplusDeficit >= 0 ? "Net Institutional Surplus" : "Net Institutional Deficit",
          "Reconciliation",
          currencyFormatter(Math.abs(summary.surplusDeficit)),
        ],
      ],
    };
  }, [reportType, expenses, funds, summary]);

  const filteredAuditLogs = useMemo(() => {
    const q = auditSearch.trim().toLowerCase();
    if (!q) return auditLogs;
    return auditLogs.filter(
      (log) =>
        (log.actorName || "").toLowerCase().includes(q) ||
        (log.action || "").toLowerCase().includes(q) ||
        (log.entityType || "").toLowerCase().includes(q) ||
        (log.note || "").toLowerCase().includes(q)
    );
  }, [auditLogs, auditSearch]);

  const maxCatAmount = useMemo(
    () =>
      Math.max(
        1,
        ...(summary.categoryBreakdown || []).map((c: any) => Number(c.amount || 0))
      ),
    [summary.categoryBreakdown]
  );

  const maxSessionAmount = useMemo(
    () =>
      Math.max(
        1,
        ...(summary.sessionComparison || []).map((s: any) => Number(s.amount || 0))
      ),
    [summary.sessionComparison]
  );

  const totalCatAmount = useMemo(
    () =>
      (summary.categoryBreakdown || []).reduce(
        (acc: number, c: any) => acc + Number(c.amount || 0),
        0
      ),
    [summary.categoryBreakdown]
  );

  const totalSessionAmount = useMemo(
    () =>
      (summary.sessionComparison || []).reduce(
        (acc: number, s: any) => acc + Number(s.amount || 0),
        0
      ),
    [summary.sessionComparison]
  );

  return (
    <div className="space-y-6 animate-in fade-in-50 duration-200">
      <DashboardBanner
        badgeText={
          isSuperAdmin
            ? "Cross-Institution Financial Oversight"
            : isTeacher
            ? "Departmental Expense Claims"
            : "Institutional Expense & Treasury"
        }
        badgeSubtext={branchScope === "ALL" ? "All Branches Consolidated" : activeTenantName}
        title="Expense Tracker & Financial Management"
        description={
          isTeacher
            ? "Submit departmental or event expense claims with digital receipts, track approval status, and monitor department budgets."
            : "Maker-Checker expense approvals, auto-numbered payment vouchers, fund budgets, petty cash, multi-account transfers, and audit-ready statements."
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {isSuperAdmin && tenants.length > 0 && (
              <div className="w-48">
                <ShadcnSelect
                  value={branchScope}
                  onValueChange={setBranchScope}
                  className="bg-card border-primary/25 h-9"
                  options={[
                    { value: "ALL", label: "All Branches (Consolidated)" },
                    ...tenants.map((t: any) => ({ value: t.id, label: t.name })),
                  ]}
                />
              </div>
            )}
            {isAdmin && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setThresholdInput(String(settings.approvalThreshold || 5000));
                  setReceiptLimitInput(String(settings.receiptRequiredAbove || 1000));
                  setShowSettingsModal(true);
                }}
                className="h-9 rounded-lg px-3 text-xs font-medium gap-1.5 cursor-pointer bg-card border-primary/25 text-primary hover:bg-primary/10"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                Thresholds
              </Button>
            )}
            {isFinanceStaff && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setSalStaffId(staffList[0]?.id || "");
                  setSalFundId(funds[0]?.id || "");
                  setSalAccountId(accounts[0]?.id || "");
                  setShowSalaryModal(true);
                }}
                className="h-9 rounded-lg px-3 text-xs font-medium gap-1.5 cursor-pointer bg-card border-chart-5/30 text-chart-5 hover:bg-chart-5/10"
              >
                <Coins className="h-3.5 w-3.5" />
                Staff Payout
              </Button>
            )}
            <Button
              type="button"
              size="sm"
              onClick={openNewExpenseModal}
              className="h-9 rounded-lg px-3.5 text-xs font-semibold gap-1.5 cursor-pointer bg-primary text-primary-foreground hover:bg-primary/90 shadow-xs"
            >
              <Plus className="h-3.5 w-3.5" />
              {isTeacher ? "Submit Expense Claim" : "Record Expense / Claim"}
            </Button>
          </div>
        }
      />

      {/* KPI Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          title={isTeacher ? "My Submitted Claims" : "Paid Outflows"}
          value={
            isTeacher
              ? expenses.length
              : currencyFormatter(summary.totalPaidOutflow)
          }
          description={
            isTeacher
              ? `${summary.pendingApprovalCount} awaiting approval`
              : `Approved unpaid: ${currencyFormatter(summary.totalApprovedUnpaid)}`
          }
          icon={TrendingDown}
          iconColor="text-primary"
          iconBg="bg-primary/15"
          accentClass="border-t-2 border-t-primary bg-gradient-to-br from-primary/[0.06] to-card"
        />
        <MetricCard
          title="Pending Approvals"
          value={`${summary.pendingApprovalCount} (${currencyFormatter(summary.pendingApprovalAmount)})`}
          description={`Auto-approval limit: ${currencyFormatter(settings.approvalThreshold || 5000)}`}
          icon={UimClock}
          iconColor="text-chart-4"
          iconBg="bg-chart-4/15"
          accentClass="border-t-2 border-t-chart-4 bg-gradient-to-br from-chart-4/[0.06] to-card"
        />
        {!isTeacher ? (
          <MetricCard
            title={summary.surplusDeficit >= 0 ? "Cashflow Surplus" : "Cashflow Deficit"}
            value={currencyFormatter(Math.abs(summary.surplusDeficit))}
            description={`Fees collected: ${currencyFormatter(summary.feeCollectedTotal)}`}
            icon={summary.surplusDeficit >= 0 ? TrendingUp : AlertTriangle}
            iconColor={summary.surplusDeficit >= 0 ? "text-chart-2" : "text-destructive"}
            iconBg={summary.surplusDeficit >= 0 ? "bg-chart-2/15" : "bg-destructive/15"}
            accentClass={`border-t-2 ${
              summary.surplusDeficit >= 0
                ? "border-t-chart-2 from-chart-2/[0.06]"
                : "border-t-destructive from-destructive/[0.06]"
            } bg-gradient-to-br to-card`}
          />
        ) : (
          <MetricCard
            title="Department Budgets"
            value={departmentBudgets.length}
            description="Assigned departmental utilization (read-only)"
            icon={Layers}
            iconColor="text-chart-2"
            iconBg="bg-chart-2/15"
            accentClass="border-t-2 border-t-chart-2 bg-gradient-to-br from-chart-2/[0.06] to-card"
          />
        )}
        <MetricCard
          title={isTeacher ? "Mandatory Receipt Above" : "Total Account Liquidity"}
          value={
            isTeacher
              ? currencyFormatter(settings.receiptRequiredAbove || 1000)
              : currencyFormatter(summary.totalLiquidity)
          }
          description={
            isTeacher
              ? "Attach bill photo or PDF above limit"
              : `${accounts.length} active Cash / Bank / MFS accounts`
          }
          icon={Wallet}
          iconColor="text-chart-5"
          iconBg="bg-chart-5/15"
          accentClass="border-t-2 border-t-chart-5 bg-gradient-to-br from-chart-5/[0.06] to-card"
        />
      </div>

      {/* Role-Scoped Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-border pb-3">
        {[
          { id: "overview", label: isTeacher ? "Department Budgets" : "Overview & Budgets", icon: BarChart3, show: true },
          { id: "ledger", label: isTeacher ? "My Claims Ledger" : "Expenses & Approvals", icon: Receipt, show: true },
          { id: "accounts", label: "Petty Cash & Accounts", icon: ArrowLeftRight, show: isFinanceStaff },
          { id: "vendors", label: "Vendors & Recurring Bills", icon: Store, show: isFinanceStaff },
          { id: "reports", label: "Statements & Exports", icon: FileText, show: isFinanceStaff },
          { id: "audit", label: "Immutable Audit Trail", icon: ShieldCheck, show: isFinanceStaff },
        ]
          .filter((t) => t.show)
          .map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <Button
                key={tab.id}
                type="button"
                variant={active ? "default" : "ghost"}
                size="sm"
                onClick={() => setActiveTab(tab.id as any)}
                className="h-9 px-3.5 rounded-lg text-xs font-semibold gap-2 cursor-pointer"
              >
                <Icon className="h-3.5 w-3.5" />
                {tab.label}
                {tab.id === "ledger" && summary.pendingApprovalCount > 0 && (
                  <Badge
                    variant="outline"
                    className={`text-[10px] px-1.5 py-0 ${
                      active
                        ? "bg-primary-foreground/20 border-primary-foreground/35 text-primary-foreground"
                        : "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30"
                    }`}
                  >
                    {summary.pendingApprovalCount}
                  </Badge>
                )}
              </Button>
            );
          })}
      </div>

      {/* TAB 1: OVERVIEW, FUNDS, DEPT BUDGETS & ANALYTICS */}
      {activeTab === "overview" && (
        <div className="space-y-6">
          {!isTeacher && (() => {
            const feeRev = Number(summary.feeCollectedTotal || 0);
            const paidOut = Number(summary.totalPaidOutflow || 0);
            const totalFlow = Math.max(1, feeRev + paidOut);
            const inflowShare = Math.round((feeRev / totalFlow) * 100);
            const outflowShare = Math.round((paidOut / totalFlow) * 100);
            const expenseRatio = feeRev > 0 ? Math.round((paidOut / feeRev) * 100) : 0;
            const isSurplus = summary.surplusDeficit >= 0;

            return (
              <Card className="rounded-2xl border border-border/80 bg-card shadow-xs overflow-hidden">
                <div className={`h-1 w-full ${isSurplus ? "bg-gradient-to-r from-chart-2 via-primary to-chart-5" : "bg-gradient-to-r from-destructive via-amber-500 to-primary"}`} />
                <CardContent className="p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span className="h-10 w-10 rounded-xl bg-primary/10 text-primary border border-primary/20 flex items-center justify-center shrink-0">
                        {isSurplus ? (
                          <TrendingUp className="h-5 w-5 text-chart-2" />
                        ) : (
                          <TrendingDown className="h-5 w-5 text-destructive" />
                        )}
                      </span>
                      <div>
                        <h3 className="text-sm sm:text-base font-bold text-foreground">
                          Fee Collection vs Operational Expenditure Reconciliation
                        </h3>
                        <p className="text-xs text-muted-foreground">
                          Live institutional cashflow health comparing student fee inflows against paid expenses
                        </p>
                      </div>
                    </div>
                    <Badge
                      variant="outline"
                      className={`text-xs font-bold px-3.5 py-1.5 rounded-xl shrink-0 ${
                        isSurplus
                          ? "bg-chart-2/12 text-chart-2 border-chart-2/30"
                          : "bg-destructive/12 text-destructive border-destructive/30"
                      }`}
                    >
                      {isSurplus ? "Net Surplus: " : "Net Deficit: "}
                      {currencyFormatter(Math.abs(summary.surplusDeficit))}
                    </Badge>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                    <div className="p-4 rounded-xl bg-chart-2/[0.04] border border-chart-2/20 flex items-start justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-chart-2">
                          Fee Revenue Collected
                        </span>
                        <p className="text-xl font-extrabold text-foreground truncate">
                          {currencyFormatter(feeRev)}
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          Reconciled tuition &amp; fee inflows
                        </p>
                      </div>
                      <span className="h-8 w-8 rounded-lg bg-chart-2/12 text-chart-2 flex items-center justify-center shrink-0">
                        <TrendingUp className="h-4 w-4" />
                      </span>
                    </div>

                    <div className="p-4 rounded-xl bg-primary/[0.04] border border-primary/20 flex items-start justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-primary">
                          Total Expenses Paid
                        </span>
                        <p className="text-xl font-extrabold text-foreground truncate">
                          {currencyFormatter(paidOut)}
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          Disbursed &amp; approved vouchers
                        </p>
                      </div>
                      <span className="h-8 w-8 rounded-lg bg-primary/12 text-primary flex items-center justify-center shrink-0">
                        <Receipt className="h-4 w-4" />
                      </span>
                    </div>

                    <div className="p-4 rounded-xl bg-chart-5/[0.04] border border-chart-5/20 flex items-start justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-chart-5">
                          Expense-to-Income Ratio
                        </span>
                        <p className="text-xl font-extrabold text-foreground truncate">
                          {expenseRatio}%
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          {expenseRatio > 100
                            ? "Spending exceeds fee revenue"
                            : "Within collected fee revenue"}
                        </p>
                      </div>
                      <span className="h-8 w-8 rounded-lg bg-chart-5/12 text-chart-5 flex items-center justify-center shrink-0">
                        <BarChart3 className="h-4 w-4" />
                      </span>
                    </div>
                  </div>

                  {/* Proportional Cashflow Split Bar */}
                  <div className="p-3 rounded-xl bg-muted/30 border border-border/60 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <span className="font-semibold text-foreground">
                        Cashflow Mix ({inflowShare}% Inflow vs {outflowShare}% Outflow)
                      </span>
                      <div className="flex items-center gap-3 text-muted-foreground">
                        <span className="inline-flex items-center gap-1.5">
                          <span className="h-2 w-2 rounded-full bg-chart-2" />
                          Fees ({currencyFormatter(feeRev)})
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <span className="h-2 w-2 rounded-full bg-primary" />
                          Expenses ({currencyFormatter(paidOut)})
                        </span>
                      </div>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-muted overflow-hidden flex gap-0.5">
                      <div
                        className="h-full bg-chart-2 transition-all duration-500 rounded-l-full"
                        style={{ width: `${Math.max(2, inflowShare)}%` }}
                      />
                      <div
                        className={`h-full transition-all duration-500 rounded-r-full ${isSurplus ? "bg-primary" : "bg-destructive"}`}
                        style={{ width: `${Math.max(2, outflowShare)}%` }}
                      />
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })()}

          {/* Fund Ledgers (Admin / Accountant) */}
          {!isTeacher && (
            <Card className="rounded-2xl border border-border/80 bg-card shadow-xs overflow-hidden">
              <CardHeader className="p-5 pb-4 border-b border-border/70 bg-gradient-to-r from-primary/[0.04] via-card to-chart-5/[0.03] flex flex-row flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="h-8 w-8 rounded-xl bg-primary/12 text-primary border border-primary/20 flex items-center justify-center shrink-0">
                    <Wallet className="h-4 w-4" />
                  </span>
                  <div>
                    <CardTitle className="text-sm font-bold flex items-center gap-2">
                      Fund-Based Accounting Ledgers
                      <Badge variant="outline" className="text-[10px] bg-primary/10 text-primary border-primary/25">
                        {funds.length} Funds
                      </Badge>
                    </CardTitle>
                    <CardDescription className="text-xs">
                      Segregated institutional reserves tracking remaining balances &amp; disbursement utilization
                    </CardDescription>
                  </div>
                </div>
                {isFinanceStaff && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setBName("");
                      setBCode("");
                      setBAmount("100000");
                      setShowBudgetModal("FUND");
                    }}
                    className="h-8 px-3 rounded-xl text-xs font-semibold gap-1.5 cursor-pointer border-primary/25 text-primary hover:bg-primary/8"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Fund
                  </Button>
                )}
              </CardHeader>
              <CardContent className="p-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {funds.map((fund: any, idx: number) => {
                    const pct =
                      fund.allocatedBalance > 0
                        ? Math.min(100, Math.round((fund.spent / fund.allocatedBalance) * 100))
                        : 0;
                    const accentStrips = [
                      "bg-primary",
                      "bg-chart-2",
                      "bg-chart-5",
                      "bg-chart-3",
                      "bg-chart-4",
                    ];
                    const stripCls = accentStrips[idx % accentStrips.length];
                    return (
                      <div
                        key={fund.id}
                        className="rounded-xl border border-border/80 bg-gradient-to-b from-card to-muted/15 overflow-hidden shadow-2xs hover:border-primary/35 transition-colors flex flex-col justify-between"
                      >
                        <div className={`h-1 w-full ${stripCls}`} />
                        <div className="p-4 space-y-3">
                          <div className="flex items-center justify-between gap-2">
                            <Badge
                              variant="outline"
                              className="text-[10px] font-bold bg-primary/10 text-primary border-primary/25 rounded-md"
                            >
                              {fund.code}
                            </Badge>
                            <Badge
                              variant="outline"
                              className={`text-[10px] font-semibold rounded-md ${
                                pct >= 100
                                  ? "bg-destructive/10 text-destructive border-destructive/25"
                                  : pct >= 80
                                  ? "bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/30"
                                  : "bg-muted text-muted-foreground border-border/70"
                              }`}
                            >
                              {pct}% used
                            </Badge>
                          </div>

                          <div>
                            <p className="text-xs font-bold text-foreground truncate">{fund.name}</p>
                            <p className="text-lg font-extrabold text-chart-2 mt-0.5 tracking-tight">
                              {currencyFormatter(fund.remaining)}
                            </p>
                            <p className="text-[10px] text-muted-foreground">
                              Remaining balance
                            </p>
                          </div>

                          <div className="space-y-1.5 pt-1">
                            <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all duration-500 ${
                                  pct >= 100 ? "bg-destructive" : pct >= 80 ? "bg-amber-500" : stripCls
                                }`}
                                style={{ width: `${Math.max(pct > 0 ? 4 : 0, pct)}%` }}
                              />
                            </div>
                            <div className="flex items-center justify-between text-[10px] text-muted-foreground">
                              <span>Allocated: <strong className="text-foreground">{currencyFormatter(fund.allocatedBalance)}</strong></span>
                              <span>Spent: <strong className="text-foreground">{currencyFormatter(fund.spent || 0)}</strong></span>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Departmental Budget Utilization & Event Tracking */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <Card className="rounded-2xl border border-border/80 bg-card shadow-xs overflow-hidden">
              <CardHeader className="p-5 pb-3.5 border-b border-border/70 bg-gradient-to-r from-primary/[0.04] via-card to-transparent flex flex-row flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="h-8 w-8 rounded-xl bg-primary/12 text-primary border border-primary/20 flex items-center justify-center shrink-0">
                    <Building2 className="h-4 w-4" />
                  </span>
                  <div>
                    <CardTitle className="text-sm font-bold">
                      Departmental Budget Utilization
                    </CardTitle>
                    <CardDescription className="text-xs">
                      Automatic threshold alerts at 80% (Amber) and 100% (Red)
                    </CardDescription>
                  </div>
                </div>
                {isFinanceStaff && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setNewDeptName("");
                        setNewDeptInitialBudget("");
                        setDeptError("");
                        setShowNewDeptModal(true);
                      }}
                      className="h-8 px-2.5 rounded-xl text-xs font-medium gap-1 cursor-pointer border-border hover:border-primary/35 hover:text-primary"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add Department
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setBDeptId(departments[0]?.id || "");
                        setBDeptCreateMode(departments.length === 0);
                        setBName("");
                        setBFiscalYear("2026-2027");
                        setBAmount("120000");
                        setShowBudgetModal("DEPT");
                      }}
                      className="h-8 px-3 rounded-xl text-xs font-semibold gap-1 cursor-pointer border-primary/25 text-primary hover:bg-primary/8"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Set Budget
                    </Button>
                  </div>
                )}
              </CardHeader>
              <CardContent className="p-4 sm:p-5 space-y-3">
                {departmentBudgets.length === 0 ? (
                  <p className="text-xs text-muted-foreground py-8 text-center">
                    No departmental budgets configured yet. Click &ldquo;Set Budget&rdquo; to allocate limits.
                  </p>
                ) : (
                  departmentBudgets.map((db: any) => {
                    const remaining = Math.max(0, Number(db.annualLimit || 0) - Number(db.spent || 0));
                    return (
                      <div
                        key={db.id}
                        className="p-3.5 rounded-xl border border-border/75 bg-muted/15 hover:bg-card hover:border-primary/30 transition-colors space-y-2.5 shadow-2xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="h-7 w-7 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                              <Building2 className="h-3.5 w-3.5" />
                            </span>
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-foreground truncate">
                                {db.department?.name || "Department"}
                              </p>
                              <p className="text-[10px] text-muted-foreground">
                                Session {db.fiscalYear}
                              </p>
                            </div>
                          </div>
                          <Badge
                            variant="outline"
                            className={`text-[10px] font-bold shrink-0 ${
                              db.alertLevel === "EXCEEDED_100"
                                ? "bg-destructive/12 text-destructive border-destructive/30"
                                : db.alertLevel === "WARNING_80"
                                ? "bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/30"
                                : "bg-chart-2/12 text-chart-2 border-chart-2/30"
                            }`}
                          >
                            {db.alertLevel === "EXCEEDED_100"
                              ? `100%+ Exceeded (${db.usagePercent}%)`
                              : db.alertLevel === "WARNING_80"
                              ? `80%+ Warning (${db.usagePercent}%)`
                              : `${db.usagePercent}% Used`}
                          </Badge>
                        </div>

                        <div className="relative h-2.5 w-full rounded-full bg-muted overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-500 ${
                              db.alertLevel === "EXCEEDED_100"
                                ? "bg-destructive"
                                : db.alertLevel === "WARNING_80"
                                ? "bg-amber-500"
                                : "bg-chart-2"
                            }`}
                            style={{ width: `${Math.min(100, db.usagePercent)}%` }}
                          />
                          <div
                            title="80% Alert Threshold"
                            className="absolute top-0 bottom-0 left-[80%] w-0.5 bg-amber-500/60"
                          />
                        </div>

                        <div className="grid grid-cols-3 gap-2 pt-0.5 text-[10px]">
                          <div>
                            <span className="text-muted-foreground block">Spent</span>
                            <span className="font-bold text-foreground">{currencyFormatter(db.spent)}</span>
                          </div>
                          <div>
                            <span className="text-muted-foreground block">Remaining</span>
                            <span className="font-bold text-chart-2">{currencyFormatter(remaining)}</span>
                          </div>
                          <div className="text-right">
                            <span className="text-muted-foreground block">Annual Limit</span>
                            <span className="font-bold text-foreground">{currencyFormatter(db.annualLimit)}</span>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </CardContent>
            </Card>

            {/* Event & Project Budgets vs Actual */}
            <Card className="rounded-2xl border border-border/80 bg-card shadow-xs overflow-hidden">
              <CardHeader className="p-5 pb-3.5 border-b border-border/70 bg-gradient-to-r from-chart-5/[0.05] via-card to-transparent flex flex-row flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="h-8 w-8 rounded-xl bg-chart-5/12 text-chart-5 border border-chart-5/20 flex items-center justify-center shrink-0">
                    <Sparkles className="h-4 w-4" />
                  </span>
                  <div>
                    <CardTitle className="text-sm font-bold">
                      Event &amp; Project Spend Tracking
                    </CardTitle>
                    <CardDescription className="text-xs">
                      Budget vs. Actual comparison across tagged campus events
                    </CardDescription>
                  </div>
                </div>
                {isFinanceStaff && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setBName("");
                      setBAmount("50000");
                      setShowBudgetModal("EVENT");
                    }}
                    className="h-8 px-3 rounded-xl text-xs font-semibold gap-1 cursor-pointer border-chart-5/30 text-chart-5 hover:bg-chart-5/10"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    New Event
                  </Button>
                )}
              </CardHeader>
              <CardContent className="p-4 sm:p-5 space-y-3">
                {eventBudgets.length === 0 ? (
                  <p className="text-xs text-muted-foreground py-8 text-center">
                    No event budgets created yet.
                  </p>
                ) : (
                  eventBudgets.map((ev: any) => {
                    const remaining = Math.max(
                      0,
                      Number(ev.allocatedBudget || 0) - Number(ev.actualSpend || 0)
                    );
                    return (
                      <div
                        key={ev.id}
                        className="p-3.5 rounded-xl border border-border/75 bg-muted/15 hover:bg-card hover:border-chart-5/35 transition-colors space-y-2.5 shadow-2xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="h-7 w-7 rounded-lg bg-chart-5/12 text-chart-5 flex items-center justify-center shrink-0">
                              <Sparkles className="h-3.5 w-3.5" />
                            </span>
                            <p className="text-xs font-bold text-foreground truncate">{ev.name}</p>
                          </div>
                          <Badge
                            variant="outline"
                            className={`text-[10px] font-bold shrink-0 ${
                              ev.usagePercent >= 100
                                ? "bg-destructive/12 text-destructive border-destructive/30"
                                : ev.usagePercent >= 80
                                ? "bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/30"
                                : "bg-chart-5/12 text-chart-5 border-chart-5/30"
                            }`}
                          >
                            {ev.usagePercent}% Utilized
                          </Badge>
                        </div>

                        <div className="h-2.5 w-full rounded-full bg-muted overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-500 ${
                              ev.usagePercent >= 100
                                ? "bg-destructive"
                                : ev.usagePercent >= 80
                                ? "bg-amber-500"
                                : "bg-chart-5"
                            }`}
                            style={{ width: `${Math.min(100, ev.usagePercent)}%` }}
                          />
                        </div>

                        <div className="grid grid-cols-3 gap-2 pt-0.5 text-[10px]">
                          <div>
                            <span className="text-muted-foreground block">Actual Spend</span>
                            <span className="font-bold text-foreground">{currencyFormatter(ev.actualSpend)}</span>
                          </div>
                          <div>
                            <span className="text-muted-foreground block">Remaining</span>
                            <span className="font-bold text-chart-2">{currencyFormatter(remaining)}</span>
                          </div>
                          <div className="text-right">
                            <span className="text-muted-foreground block">Allocated</span>
                            <span className="font-bold text-foreground">{currencyFormatter(ev.allocatedBudget)}</span>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </CardContent>
            </Card>
          </div>

          {/* Interactive Analytics Charts: Category Breakdown Donut & Academic Session Comparison */}
          {!isTeacher && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {/* LEFT CHART: Category-Wise Interactive Donut + Breakdown */}
              <Card className="rounded-2xl border border-border/80 bg-card shadow-xs overflow-hidden flex flex-col">
                <CardHeader className="p-5 pb-3.5 border-b border-border/70 bg-gradient-to-r from-primary/[0.04] via-card to-transparent flex flex-row items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="h-8 w-8 rounded-xl bg-primary/12 text-primary border border-primary/20 flex items-center justify-center shrink-0">
                      <Layers className="h-4 w-4" />
                    </span>
                    <div>
                      <CardTitle className="text-sm font-bold">Category-Wise Expense Breakdown</CardTitle>
                      <CardDescription className="text-xs">
                        Interactive share from approved &amp; paid PostgreSQL vouchers
                      </CardDescription>
                    </div>
                  </div>
                  <Badge variant="outline" className="text-[10px] font-semibold bg-card text-primary border-primary/25">
                    {(summary.categoryBreakdown || []).length} Categories
                  </Badge>
                </CardHeader>
                <CardContent className="p-5 flex-1 flex flex-col justify-center">
                  {(summary.categoryBreakdown || []).length === 0 ? (
                    <p className="text-xs text-muted-foreground text-center py-8">
                      No approved/paid expenses recorded yet.
                    </p>
                  ) : (() => {
                    const cats: any[] = summary.categoryBreakdown || [];
                    const palette = [
                      { stroke: "var(--primary)", dot: "bg-primary", text: "text-primary" },
                      { stroke: "var(--chart-2)", dot: "bg-chart-2", text: "text-chart-2" },
                      { stroke: "var(--chart-3)", dot: "bg-chart-3", text: "text-chart-3" },
                      { stroke: "var(--chart-4)", dot: "bg-chart-4", text: "text-chart-4" },
                      { stroke: "var(--chart-5)", dot: "bg-chart-5", text: "text-chart-5" },
                    ];
                    const r = 64;
                    const c = 2 * Math.PI * r;
                    let cumulative = 0;
                    const activeItem =
                      hoveredCatIdx !== null && cats[hoveredCatIdx] ? cats[hoveredCatIdx] : null;

                    return (
                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 items-center">
                        {/* Interactive SVG Donut */}
                        <div className="sm:col-span-5 flex items-center justify-center">
                          <div className="relative h-44 w-44">
                            <svg viewBox="0 0 180 180" className="h-full w-full -rotate-90">
                              <circle
                                cx="90"
                                cy="90"
                                r={r}
                                fill="none"
                                stroke="var(--muted)"
                                strokeWidth="22"
                              />
                              {cats.map((cat: any, idx: number) => {
                                const amt = Number(cat.amount || 0);
                                const frac = totalCatAmount > 0 ? amt / totalCatAmount : 0;
                                const dash = Math.max(2, frac * c);
                                const offset = -cumulative * c;
                                cumulative += frac;
                                const color = palette[idx % palette.length];
                                const isActive = hoveredCatIdx === idx;
                                return (
                                  <circle
                                    key={cat.name}
                                    cx="90"
                                    cy="90"
                                    r={r}
                                    fill="none"
                                    stroke={color.stroke}
                                    strokeWidth={isActive ? 26 : 22}
                                    strokeDasharray={`${dash} ${c - dash}`}
                                    strokeDashoffset={offset}
                                    strokeLinecap="butt"
                                    className="transition-all duration-200 cursor-pointer"
                                    opacity={hoveredCatIdx === null || isActive ? 1 : 0.35}
                                    onMouseEnter={() => setHoveredCatIdx(idx)}
                                    onMouseLeave={() => setHoveredCatIdx(null)}
                                  />
                                );
                              })}
                            </svg>
                            <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-5 pointer-events-none">
                              <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground truncate max-w-full">
                                {activeItem ? activeItem.name : "Total Spend"}
                              </span>
                              <span className="text-sm font-extrabold text-foreground mt-0.5">
                                {currencyFormatter(activeItem ? activeItem.amount : totalCatAmount)}
                              </span>
                              {activeItem && (
                                <span className="text-[10px] font-bold text-primary mt-0.5">
                                  {totalCatAmount > 0
                                    ? Math.round((Number(activeItem.amount) / totalCatAmount) * 100)
                                    : 0}
                                  % share
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Interactive Legend & Progress Bars */}
                        <div className="sm:col-span-7 space-y-2.5">
                          {cats.map((cat: any, idx: number) => {
                            const amt = Number(cat.amount || 0);
                            const sharePct =
                              totalCatAmount > 0 ? Math.round((amt / totalCatAmount) * 100) : 0;
                            const barPct = Math.max(4, Math.round((amt / maxCatAmount) * 100));
                            const color = palette[idx % palette.length];
                            const isActive = hoveredCatIdx === idx;
                            return (
                              <div
                                key={cat.name}
                                onMouseEnter={() => setHoveredCatIdx(idx)}
                                onMouseLeave={() => setHoveredCatIdx(null)}
                                className={`p-2.5 rounded-xl border transition-colors cursor-pointer space-y-1.5 ${
                                  isActive
                                    ? "border-primary/35 bg-primary/[0.04]"
                                    : "border-border/60 bg-muted/15 hover:border-border"
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2 text-xs">
                                  <div className="flex items-center gap-2 min-w-0">
                                    <span className={`h-2.5 w-2.5 rounded-full shrink-0 ${color.dot}`} />
                                    <span className="font-semibold text-foreground truncate">{cat.name}</span>
                                  </div>
                                  <div className="flex items-center gap-2 shrink-0">
                                    <span className="text-[10px] font-semibold text-muted-foreground">
                                      {sharePct}%
                                    </span>
                                    <span className={`font-bold ${color.text}`}>
                                      {currencyFormatter(amt)}
                                    </span>
                                  </div>
                                </div>
                                <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                                  <div
                                    className={`h-full rounded-full transition-all duration-300 ${color.dot}`}
                                    style={{ width: `${barPct}%` }}
                                  />
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })()}
                </CardContent>
              </Card>

              {/* RIGHT CHART: Academic Session Comparison Interactive Bar Chart */}
              <Card className="rounded-2xl border border-border/80 bg-card shadow-xs overflow-hidden flex flex-col">
                <CardHeader className="p-5 pb-3.5 border-b border-border/70 bg-gradient-to-r from-chart-2/[0.05] via-card to-transparent flex flex-row items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="h-8 w-8 rounded-xl bg-chart-2/12 text-chart-2 border border-chart-2/25 flex items-center justify-center shrink-0">
                      <BarChart3 className="h-4 w-4" />
                    </span>
                    <div>
                      <CardTitle className="text-sm font-bold">Academic Session Comparison</CardTitle>
                      <CardDescription className="text-xs">
                        Year-over-year institutional expenditure comparison
                      </CardDescription>
                    </div>
                  </div>
                  <Badge variant="outline" className="text-[10px] font-semibold bg-card text-chart-2 border-chart-2/30">
                    {(summary.sessionComparison || []).length} Session(s)
                  </Badge>
                </CardHeader>
                <CardContent className="p-5 flex-1 flex flex-col justify-between space-y-4">
                  {(summary.sessionComparison || []).length === 0 ? (
                    <p className="text-xs text-muted-foreground text-center py-8">
                      No session expenditure records yet.
                    </p>
                  ) : (() => {
                    const sessions: any[] = summary.sessionComparison || [];
                    const activeIdx =
                      hoveredSessionIdx !== null && sessions[hoveredSessionIdx]
                        ? hoveredSessionIdx
                        : sessions.length - 1;
                    const activeSession = sessions[activeIdx];
                    const peakSession = [...sessions].sort(
                      (a, b) => Number(b.amount || 0) - Number(a.amount || 0)
                    )[0];

                    return (
                      <>
                        {/* Interactive Vertical Column Visualization */}
                        <div className="rounded-xl border border-border/70 bg-muted/20 p-4 space-y-3">
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="font-semibold text-muted-foreground">
                              Session {activeSession?.session}
                            </span>
                            <Badge className="bg-primary text-primary-foreground border-0 text-[11px] font-bold">
                              {currencyFormatter(Number(activeSession?.amount || 0))}
                            </Badge>
                          </div>

                          <div className="h-44 flex items-end justify-around gap-3 pt-6 px-2 border-b border-border/80 relative">
                            {/* Grid lines */}
                            <div className="absolute inset-x-0 top-6 border-t border-dashed border-border/60 pointer-events-none" />
                            <div className="absolute inset-x-0 top-1/2 border-t border-dashed border-border/60 pointer-events-none" />

                            {sessions.map((row: any, idx: number) => {
                              const amt = Number(row.amount || 0);
                              const hPct = Math.max(12, Math.round((amt / maxSessionAmount) * 100));
                              const isActive = idx === activeIdx;
                              return (
                                <div
                                  key={row.session}
                                  onMouseEnter={() => setHoveredSessionIdx(idx)}
                                  onMouseLeave={() => setHoveredSessionIdx(null)}
                                  className="flex-1 max-w-[96px] h-full flex flex-col items-center justify-end gap-2 cursor-pointer group"
                                >
                                  <span
                                    className={`text-[10px] font-bold transition-colors ${
                                      isActive ? "text-primary" : "text-muted-foreground"
                                    }`}
                                  >
                                    {currencyFormatter(amt)}
                                  </span>
                                  <div className="w-full flex-1 flex items-end">
                                    <div
                                      className={`w-full rounded-t-xl transition-all duration-300 ${
                                        isActive
                                          ? "bg-gradient-to-t from-primary to-chart-2 shadow-sm ring-2 ring-primary/20"
                                          : "bg-gradient-to-t from-primary/60 to-chart-2/60 hover:from-primary/85 hover:to-chart-2/85"
                                      }`}
                                      style={{ height: `${hPct}%` }}
                                    />
                                  </div>
                                </div>
                              );
                            })}
                          </div>

                          <div className="flex items-center justify-around gap-3 px-2">
                            {sessions.map((row: any, idx: number) => (
                              <span
                                key={row.session}
                                className={`flex-1 max-w-[96px] text-center text-[11px] font-semibold truncate ${
                                  idx === activeIdx ? "text-foreground" : "text-muted-foreground"
                                }`}
                              >
                                {row.session}
                              </span>
                            ))}
                          </div>
                        </div>

                        {/* Session Summary Footer */}
                        <div className="grid grid-cols-2 gap-3 text-xs">
                          <div className="p-3 rounded-xl bg-muted/25 border border-border/60">
                            <span className="text-[10px] font-bold uppercase text-muted-foreground block">
                              Peak Session Spend
                            </span>
                            <span className="font-bold text-foreground block mt-0.5 truncate">
                              {peakSession?.session} &bull; {currencyFormatter(Number(peakSession?.amount || 0))}
                            </span>
                          </div>
                          <div className="p-3 rounded-xl bg-chart-2/[0.06] border border-chart-2/20">
                            <span className="text-[10px] font-bold uppercase text-chart-2 block">
                              Cumulative Multi-Session
                            </span>
                            <span className="font-extrabold text-chart-2 block mt-0.5">
                              {currencyFormatter(totalSessionAmount)}
                            </span>
                          </div>
                        </div>
                      </>
                    );
                  })()}
                </CardContent>
              </Card>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: EXPENSES & MAKER-CHECKER APPROVAL QUEUE */}
      {activeTab === "ledger" && (
        <Card className="rounded-2xl border border-border/80 bg-card shadow-xs overflow-hidden">
          <CardHeader className="p-5 pb-4 border-b border-border/70 bg-gradient-to-r from-primary/[0.04] via-card to-chart-5/[0.04] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle className="text-base font-bold">
                  {isTeacher ? "My Submitted Expense Claims" : "Expenses, Claims & Approval Queue"}
                </CardTitle>
                <CardDescription className="text-xs">
                  Maker-Checker workflow: DRAFT &rarr; PENDING_APPROVAL &rarr; APPROVED &rarr; PAID
                </CardDescription>
              </div>
              <Button
                type="button"
                size="sm"
                onClick={openNewExpenseModal}
                className="h-8 px-3 rounded-lg text-xs font-semibold gap-1.5 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                New Entry
              </Button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5">
              <div className="relative lg:col-span-4">
                <Search className="h-3.5 w-3.5 text-primary absolute left-2.5 top-1/2 -translate-y-1/2" />
                <Input
                  placeholder="Search voucher no, title, payee, event..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="h-9 pl-8 text-xs bg-background"
                />
              </div>
              <div className="lg:col-span-3">
                <ShadcnSelect
                  value={statusFilter}
                  onValueChange={setStatusFilter}
                  className="bg-background"
                  options={[
                    { value: "ALL", label: "All Statuses" },
                    { value: "PENDING_APPROVAL", label: "Pending Approval" },
                    { value: "APPROVED", label: "Approved" },
                    { value: "PAID", label: "Paid" },
                    { value: "DRAFT", label: "Draft" },
                    { value: "REJECTED", label: "Rejected" },
                  ]}
                />
              </div>
              <div className="lg:col-span-3">
                <ShadcnSelect
                  value={fundFilter}
                  onValueChange={setFundFilter}
                  className="bg-background"
                  options={[
                    { value: "ALL", label: "All Funds" },
                    ...funds.map((f: any) => ({ value: f.id, label: f.name })),
                  ]}
                />
              </div>
              <div className="lg:col-span-2">
                <ShadcnSelect
                  value={categoryFilter}
                  onValueChange={setCategoryFilter}
                  className="bg-background"
                  options={[
                    { value: "ALL", label: "All Categories" },
                    ...categories.map((c: any) => ({ value: c.id, label: c.name })),
                  ]}
                />
              </div>
            </div>
          </CardHeader>

          <CardContent className="p-0">
            {isLoading ? (
              <div className="p-10 text-center text-xs text-muted-foreground">
                Loading expense ledger...
              </div>
            ) : expenses.length === 0 ? (
              <div className="p-10 text-center text-xs text-muted-foreground">
                No expenses or claims match the active filters.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader className="bg-gradient-to-r from-primary/[0.07] via-muted/60 to-chart-5/[0.07]">
                    <TableRow className="border-b border-border hover:bg-transparent">
                      <TableHead className="text-[10.5px] font-bold uppercase tracking-wider pl-5 w-16">
                        Actions
                      </TableHead>
                      <TableHead className="text-[10.5px] font-bold uppercase tracking-wider">
                        Voucher &amp; Date
                      </TableHead>
                      <TableHead className="text-[10.5px] font-bold uppercase tracking-wider">
                        Title &amp; Fund
                      </TableHead>
                      <TableHead className="text-[10.5px] font-bold uppercase tracking-wider">
                        Payee / Submitted By
                      </TableHead>
                      <TableHead className="text-[10.5px] font-bold uppercase tracking-wider">
                        Status
                      </TableHead>
                      <TableHead className="text-[10.5px] font-bold uppercase tracking-wider text-right pr-5">
                        Amount
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {expenses.map((exp: any, idx: number) => {
                      const st = STATUS_STYLE_MAP[exp.status] || STATUS_STYLE_MAP.PAID;
                      return (
                        <TableRow
                          key={exp.id}
                          className={`border-b border-border/50 last:border-none hover:bg-primary/[0.04] ${
                            idx % 2 === 1 ? "bg-muted/20" : "bg-card"
                          }`}
                        >
                          <TableCell className="py-3 pl-5 w-16">
                            <ExpenseRowActionPopover
                              expense={exp}
                              isAdmin={isAdmin}
                              isFinanceStaff={isFinanceStaff}
                              isTeacher={isTeacher}
                              onPrintVoucher={() =>
                                printExpenseVoucher(exp, exp.tenant?.name || activeTenantName)
                              }
                              onSubmitDraft={async () => {
                                await updateAction({ id: exp.id, action: "SUBMIT" }).unwrap();
                                refreshAll();
                              }}
                              onApprove={async () => {
                                await updateAction({ id: exp.id, action: "APPROVE" }).unwrap();
                                refreshAll();
                              }}
                              onOpenReject={() => {
                                setRejectTarget(exp);
                                setRejectReason("");
                                setRejectError("");
                              }}
                              onMarkPaid={async () => {
                                await updateAction({
                                  id: exp.id,
                                  action: "MARK_PAID",
                                  accountId: exp.accountId || accounts[0]?.id,
                                }).unwrap();
                                refreshAll();
                              }}
                              onDeleteDraft={async () => {
                                await deleteDraft({ id: exp.id }).unwrap();
                                refreshAll();
                              }}
                            />
                          </TableCell>
                          <TableCell className="py-3">
                            <div className="font-bold text-xs text-primary">
                              {exp.voucherNumber || "PV-LEGACY"}
                            </div>
                            <div className="text-[11px] text-muted-foreground flex items-center gap-1 mt-0.5">
                              <UimCalender className="h-3 w-3 text-primary/70" />
                              {new Date(exp.date).toLocaleDateString("en-GB")}
                            </div>
                          </TableCell>
                          <TableCell className="py-3">
                            <div className="font-semibold text-xs text-foreground">{exp.title}</div>
                            <div className="flex flex-wrap items-center gap-1.5 mt-1">
                              <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                                {exp.category?.name || "Expense"}
                              </Badge>
                              {exp.fund?.name && (
                                <Badge
                                  variant="outline"
                                  className="text-[10px] px-1.5 py-0 bg-chart-3/10 text-chart-3 border-chart-3/25"
                                >
                                  {exp.fund.name}
                                </Badge>
                              )}
                              {exp.eventTag && (
                                <Badge
                                  variant="outline"
                                  className="text-[10px] px-1.5 py-0 bg-chart-5/10 text-chart-5 border-chart-5/25"
                                >
                                  {exp.eventTag}
                                </Badge>
                              )}
                              {exp.receiptUrl && (
                                <a
                                  href={exp.receiptUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-primary hover:underline"
                                >
                                  <Eye className="h-3 w-3" />
                                  Receipt
                                </a>
                              )}
                            </div>
                          </TableCell>
                          <TableCell className="py-3 text-xs">
                            <div className="font-medium text-foreground">
                              {exp.payeeName || exp.submittedByName || "Institutional"}
                            </div>
                            <span className="text-[10px] text-muted-foreground">
                              {exp.submittedByName
                                ? `${exp.submittedByName} (${exp.submittedByRole || "STAFF"})`
                                : "Accounts Desk"}
                            </span>
                          </TableCell>
                          <TableCell className="py-3">
                            <Badge variant="outline" className={`text-[10px] font-bold ${st.cls}`}>
                              {st.label}
                            </Badge>
                            {exp.rejectionReason && (
                              <p
                                className="text-[10px] text-destructive mt-1 max-w-[180px] truncate"
                                title={exp.rejectionReason}
                              >
                                Note: {exp.rejectionReason}
                              </p>
                            )}
                          </TableCell>
                          <TableCell className="py-3 text-right pr-5 font-extrabold text-xs text-foreground">
                            {currencyFormatter(Number(exp.amount || 0))}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* TAB 3: MULTI-ACCOUNT, INTERNAL TRANSFERS & PETTY CASH REGISTER */}
      {activeTab === "accounts" && isFinanceStaff && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-foreground">
                Cash, Bank &amp; MFS Accounts ({accounts.length})
              </h3>
              <p className="text-xs text-muted-foreground">
                Internal transfers rebalance accounts cleanly without inflating expense totals
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setTrFromId(accounts[0]?.id || "");
                  setTrToId(accounts[1]?.id || "");
                  setShowTransferModal(true);
                }}
                disabled={accounts.length < 2}
                className="h-8 px-3 text-xs font-semibold gap-1.5 cursor-pointer border-chart-3/30 text-chart-3"
              >
                <ArrowLeftRight className="h-3.5 w-3.5" />
                Internal Transfer
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={() => setShowAccountModal(true)}
                className="h-8 px-3 text-xs font-semibold gap-1.5 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Account
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {accounts.map((acc: any) => (
              <Card key={acc.id} className="rounded-xl border border-border/80 bg-card p-4 space-y-2 shadow-xs">
                <div className="flex items-center justify-between">
                  <Badge variant="outline" className="text-[10px] font-bold bg-primary/10 text-primary border-primary/25">
                    {acc.accountType}
                  </Badge>
                  {acc.isDefault && (
                    <Badge variant="outline" className="text-[9px] bg-chart-2/10 text-chart-2 border-chart-2/25">
                      Default
                    </Badge>
                  )}
                </div>
                <p className="text-xs font-bold text-foreground truncate">{acc.name}</p>
                <p className="text-lg font-extrabold text-primary">
                  {currencyFormatter(Number(acc.balance || 0))}
                </p>
                {acc.accountNumber && (
                  <p className="text-[10px] text-muted-foreground">A/C: {acc.accountNumber}</p>
                )}
              </Card>
            ))}
          </div>

          {/* Petty Cash Register */}
          <Card className="rounded-2xl border border-border/80 bg-card shadow-xs overflow-hidden">
            <CardHeader className="p-5 pb-4 border-b border-border/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <CardTitle className="text-sm font-bold">
                  Petty Cash Daily Register • Balance: {currencyFormatter(pettyCashBalance)}
                </CardTitle>
                <CardDescription className="text-xs">
                  Routine daily cash outlays (refreshments, markers, transport, photocopy) &amp; replenishments
                </CardDescription>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setPettyTitle("Petty Cash Replenishment");
                    setPettyAmount("");
                    setShowPettyModal("REPLENISH");
                  }}
                  className="h-8 px-3 text-xs font-semibold gap-1 cursor-pointer border-chart-2/35 text-chart-2"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Replenish Cash
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    setPettyTitle("");
                    setPettyAmount("");
                    setShowPettyModal("EXPENSE");
                  }}
                  className="h-8 px-3 text-xs font-semibold gap-1 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Petty Cash Outlay
                </Button>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader className="bg-muted/40">
                    <TableRow>
                      <TableHead className="pl-5 text-[10.5px] font-bold uppercase">Date</TableHead>
                      <TableHead className="text-[10.5px] font-bold uppercase">Type / Voucher</TableHead>
                      <TableHead className="text-[10.5px] font-bold uppercase">Particulars</TableHead>
                      <TableHead className="text-[10.5px] font-bold uppercase text-right pr-5">Amount</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {pettyCashEntries.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={4} className="text-center py-8 text-xs text-muted-foreground">
                          No petty cash entries yet. Replenish the cashbox or log a daily expense.
                        </TableCell>
                      </TableRow>
                    ) : (
                      pettyCashEntries.map((entry: any) => (
                        <TableRow key={entry.id}>
                          <TableCell className="pl-5 text-xs">
                            {new Date(entry.date).toLocaleDateString("en-GB")}
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant="outline"
                              className={`text-[10px] font-bold ${
                                entry.entryType === "REPLENISH"
                                  ? "bg-chart-2/12 text-chart-2 border-chart-2/30"
                                  : "bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/30"
                              }`}
                            >
                              {entry.entryType === "REPLENISH"
                                ? "Replenishment"
                                : entry.voucherNumber || "PC Voucher"}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-xs font-medium">{entry.title}</TableCell>
                          <TableCell
                            className={`text-right pr-5 font-bold text-xs ${
                              entry.entryType === "REPLENISH" ? "text-chart-2" : "text-destructive"
                            }`}
                          >
                            {entry.entryType === "REPLENISH" ? "+" : "-"}
                            {currencyFormatter(Number(entry.amount || 0))}
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>

          {/* Recent Internal Transfers */}
          {transfers.length > 0 && (
            <Card className="rounded-2xl border border-border/80 bg-card shadow-xs overflow-hidden">
              <CardHeader className="pb-3 border-b border-border/70">
                <CardTitle className="text-sm font-bold">Internal Account Transfers History</CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <Table>
                  <TableHeader className="bg-muted/40">
                    <TableRow>
                      <TableHead className="pl-5 text-[10.5px] font-bold uppercase">Date</TableHead>
                      <TableHead className="text-[10.5px] font-bold uppercase">From Account</TableHead>
                      <TableHead className="text-[10.5px] font-bold uppercase">To Account</TableHead>
                      <TableHead className="text-[10.5px] font-bold uppercase text-right pr-5">Amount</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {transfers.map((tr: any) => (
                      <TableRow key={tr.id}>
                        <TableCell className="pl-5 text-xs">
                          {new Date(tr.transferDate).toLocaleDateString("en-GB")}
                        </TableCell>
                        <TableCell className="text-xs font-medium">{tr.fromAccount?.name}</TableCell>
                        <TableCell className="text-xs font-medium">{tr.toAccount?.name}</TableCell>
                        <TableCell className="text-right pr-5 text-xs font-bold text-primary">
                          {currencyFormatter(Number(tr.amount || 0))}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* TAB 4: VENDORS & RECURRING UTILITY BILLS */}
      {activeTab === "vendors" && isFinanceStaff && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Vendor Ledger */}
          <Card className="rounded-2xl border border-border/80 bg-card shadow-xs overflow-hidden">
            <CardHeader className="pb-3 border-b border-border/70 flex flex-row items-center justify-between gap-2">
              <div>
                <CardTitle className="text-sm font-bold">Vendor &amp; Supplier Ledger</CardTitle>
                <CardDescription className="text-xs">
                  Track publishers, stationery, furniture &amp; dues
                </CardDescription>
              </div>
              <Button
                type="button"
                size="sm"
                onClick={() => setShowVendorModal(true)}
                className="h-8 px-3 text-xs font-semibold gap-1 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Vendor
              </Button>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader className="bg-muted/40">
                  <TableRow>
                    <TableHead className="pl-5 text-[10.5px] font-bold uppercase">Vendor</TableHead>
                    <TableHead className="text-[10.5px] font-bold uppercase text-right">Billed</TableHead>
                    <TableHead className="text-[10.5px] font-bold uppercase text-right">Due</TableHead>
                    <TableHead className="text-right pr-5 text-[10.5px] font-bold uppercase">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {vendors.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={4} className="text-center py-8 text-xs text-muted-foreground">
                        No vendors registered yet.
                      </TableCell>
                    </TableRow>
                  ) : (
                    vendors.map((v: any) => {
                      const billed = Number(v.totalBilled || 0);
                      const paid = Number(v.totalPaid || 0);
                      const due = Math.max(0, billed - paid);
                      return (
                        <TableRow key={v.id}>
                          <TableCell className="pl-5">
                            <div className="text-xs font-bold">{v.name}</div>
                            <span className="text-[10px] text-muted-foreground">{v.category}</span>
                          </TableCell>
                          <TableCell className="text-right text-xs">
                            {currencyFormatter(billed)}
                          </TableCell>
                          <TableCell className="text-right text-xs font-bold text-destructive">
                            {currencyFormatter(due)}
                          </TableCell>
                          <TableCell className="text-right pr-5">
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setVendorPayTarget(v);
                                setVendorPayAmt(due > 0 ? String(due) : "");
                                setVendorPayAccId(accounts[0]?.id || "");
                              }}
                              className="h-7 px-2.5 text-[11px] cursor-pointer"
                            >
                              Pay Due
                            </Button>
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          {/* Recurring Utility Bills */}
          <Card className="rounded-2xl border border-border/80 bg-card shadow-xs overflow-hidden">
            <CardHeader className="pb-3 border-b border-border/70 flex flex-row items-center justify-between gap-2">
              <div>
                <CardTitle className="text-sm font-bold">Recurring Utility &amp; Fixed Bills</CardTitle>
                <CardDescription className="text-xs">
                  Electricity, Gas, Water, Wi-Fi &amp; Rent with one-click payment
                </CardDescription>
              </div>
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  setBillAccountId(accounts[0]?.id || "");
                  setShowBillModal(true);
                }}
                className="h-8 px-3 text-xs font-semibold gap-1 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Schedule Bill
              </Button>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader className="bg-muted/40">
                  <TableRow>
                    <TableHead className="pl-5 text-[10.5px] font-bold uppercase">Bill &amp; Next Due</TableHead>
                    <TableHead className="text-[10.5px] font-bold uppercase text-right">Amount</TableHead>
                    <TableHead className="text-right pr-5 text-[10.5px] font-bold uppercase">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {recurringBills.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={3} className="text-center py-8 text-xs text-muted-foreground">
                        No recurring bills scheduled yet.
                      </TableCell>
                    </TableRow>
                  ) : (
                    recurringBills.map((bill: any) => {
                      const isDueSoon =
                        new Date(bill.nextDueDate).getTime() <= Date.now() + 5 * 86400000;
                      return (
                        <TableRow key={bill.id}>
                          <TableCell className="pl-5">
                            <div className="text-xs font-bold">{bill.title}</div>
                            <div className="flex items-center gap-1.5 mt-0.5">
                              <span className="text-[10px] text-muted-foreground">
                                Next: {new Date(bill.nextDueDate).toLocaleDateString("en-GB")}
                              </span>
                              {isDueSoon && (
                                <Badge variant="outline" className="text-[9px] px-1.5 py-0 bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/30">
                                  Due Reminder
                                </Badge>
                              )}
                            </div>
                          </TableCell>
                          <TableCell className="text-right text-xs font-bold">
                            {currencyFormatter(Number(bill.amount || 0))}
                          </TableCell>
                          <TableCell className="text-right pr-5">
                            <Button
                              type="button"
                              size="sm"
                              disabled={isPostingOp}
                              onClick={async () => {
                                await postOperation({
                                  type: "PAY_RECURRING_BILL",
                                  tenantId:
                                    effectiveTenantParam === "ALL"
                                      ? activeTenantId || "ideal-school"
                                      : effectiveTenantParam,
                                  billId: bill.id,
                                  accountId: bill.accountId || accounts[0]?.id,
                                }).unwrap();
                                refreshAll();
                              }}
                              className="h-7 px-2.5 text-[11px] bg-chart-2 text-white hover:bg-chart-2/90 cursor-pointer"
                            >
                              Mark Paid
                            </Button>
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </div>
      )}

      {/* TAB 5: AUDIT-READY STATEMENTS & EXPORTS */}
      {activeTab === "reports" && isFinanceStaff && (
        <Card className="rounded-2xl border border-border/80 bg-card shadow-xs overflow-hidden">
          <CardHeader className="p-5 pb-4 border-b border-border/70 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div>
              <CardTitle className="text-base font-bold">{activeStatement.title}</CardTitle>
              <CardDescription className="text-xs">{activeStatement.subtitle}</CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="w-52">
                <ShadcnSelect
                  value={reportType}
                  onValueChange={(v) => setReportType(v as any)}
                  className="bg-background h-9"
                  options={[
                    { value: "INCOME_EXPENDITURE", label: "Monthly Income–Expenditure" },
                    { value: "CASHBOOK", label: "Daily Cashbook" },
                    { value: "FUND_CATEGORY", label: "Fund & Category Breakdown" },
                  ]}
                />
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() =>
                  exportExpensesCsv(
                    `${reportType.toLowerCase()}-${new Date().toISOString().split("T")[0]}.csv`,
                    activeStatement.headers,
                    activeStatement.rows
                  )
                }
                className="h-9 px-3 text-xs font-semibold gap-1.5 cursor-pointer"
              >
                <CooliconsDownloadDuocolorRound className="h-3.5 w-3.5" />
                Export Excel / CSV
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={() =>
                  printFinancialStatement({
                    schoolName: activeTenantName || "Ideal International School",
                    title: activeStatement.title,
                    subtitle: activeStatement.subtitle,
                    periodLabel: "Academic Year 2026–2027",
                    summaryItems: [
                      { label: "Fee Revenue", value: currencyFormatter(summary.feeCollectedTotal) },
                      { label: "Total Expenses", value: currencyFormatter(summary.totalPaidOutflow) },
                      {
                        label: summary.surplusDeficit >= 0 ? "Net Surplus" : "Net Deficit",
                        value: currencyFormatter(Math.abs(summary.surplusDeficit)),
                      },
                      { label: "Account Liquidity", value: currencyFormatter(summary.totalLiquidity) },
                    ],
                    headers: activeStatement.headers,
                    rows: activeStatement.rows,
                  })
                }
                className="h-9 px-3.5 text-xs font-semibold gap-1.5 cursor-pointer"
              >
                <KubaiDuotonePrinter className="h-4 w-4" />
                Print PDF Statement
              </Button>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader className="bg-muted/40">
                  <TableRow>
                    {activeStatement.headers.map((h) => (
                      <TableHead key={h} className="text-[10.5px] font-bold uppercase px-4">
                        {h}
                      </TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {activeStatement.rows.map((r: (string | number)[], i: number) => (
                    <TableRow key={i}>
                      {r.map((cell: string | number, ci: number) => (
                        <TableCell key={ci} className="text-xs px-4 py-3">
                          {cell}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* TAB 6: IMMUTABLE READ-ONLY AUDIT TRAIL */}
      {activeTab === "audit" && isFinanceStaff && (
        <Card className="rounded-2xl border border-border/80 bg-card shadow-xs overflow-hidden">
          <CardHeader className="p-5 pb-4 border-b border-border/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <CardTitle className="text-base font-bold">Immutable Financial Audit Trail</CardTitle>
                <Badge variant="outline" className="text-[10px] bg-chart-2/12 text-chart-2 border-chart-2/30">
                  Read-Only &amp; Non-Deletable
                </Badge>
              </div>
              <CardDescription className="text-xs">
                Tamper-proof ledger capturing every create, edit, approval, rejection, and payment transition
              </CardDescription>
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="h-3.5 w-3.5 text-primary absolute left-2.5 top-1/2 -translate-y-1/2" />
              <Input
                placeholder="Filter by actor, action, note..."
                value={auditSearch}
                onChange={(e) => setAuditSearch(e.target.value)}
                className="h-9 pl-8 text-xs bg-background"
              />
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader className="bg-muted/40">
                  <TableRow>
                    <TableHead className="pl-5 text-[10.5px] font-bold uppercase">Timestamp</TableHead>
                    <TableHead className="text-[10.5px] font-bold uppercase">Actor &amp; Role</TableHead>
                    <TableHead className="text-[10.5px] font-bold uppercase">Action</TableHead>
                    <TableHead className="text-[10.5px] font-bold uppercase">Details / State Change</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredAuditLogs.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={4} className="text-center py-8 text-xs text-muted-foreground">
                        No audit events recorded yet.
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredAuditLogs.map((log: any) => (
                      <TableRow key={log.id}>
                        <TableCell className="pl-5 text-[11px] text-muted-foreground whitespace-nowrap">
                          {new Date(log.createdAt).toLocaleString("en-GB")}
                        </TableCell>
                        <TableCell className="text-xs">
                          <span className="font-semibold text-foreground">{log.actorName || "System"}</span>{" "}
                          <Badge variant="outline" className="text-[9px] ml-1">
                            {log.actorRole}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className="text-[10px] font-bold bg-primary/10 text-primary border-primary/25">
                            {log.action} ({log.entityType})
                          </Badge>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {log.note || JSON.stringify(log.newState || {})}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* MODAL: CREATE EXPENSE / TEACHER CLAIM */}
      <FormDialog
        open={showExpenseModal}
        onOpenChange={setShowExpenseModal}
        title={isTeacher ? "Submit Departmental / Event Expense Claim" : "Record Expense / Payment Voucher"}
        description={`Expenses above ${currencyFormatter(
          settings.approvalThreshold || 5000
        )} require Admin approval; receipts required above ${currencyFormatter(
          settings.receiptRequiredAbove || 1000
        )}.`}
        icon={Receipt}
        badgeText={isTeacher ? "Teacher Claim" : "Maker-Checker"}
        maxWidth="2xl"
        footer={
          <div className="flex items-center justify-end gap-2 w-full">
            <Button type="button" variant="outline" onClick={() => setShowExpenseModal(false)} className="h-9 text-xs cursor-pointer">
              Cancel
            </Button>
            <Button type="submit" form="create-expense-tracker-form" disabled={isCreating || isUploadingReceipt} className="h-9 text-xs font-semibold cursor-pointer">
              {isCreating ? "Saving..." : expSaveAsDraft ? "Save Draft" : "Submit Expense"}
            </Button>
          </div>
        }
      >
        <form id="create-expense-tracker-form" onSubmit={handleSubmitExpense} className="space-y-3.5">
          {expError && (
            <div className="p-3 rounded-lg text-xs font-medium flex items-center gap-2 bg-destructive/10 text-destructive border border-destructive/25">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{expError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-[11px] font-semibold">Expense Title *</Label>
              <Input value={expTitle} onChange={(e) => setExpTitle(e.target.value)} placeholder="e.g. Chemistry Lab Glassware" required className="h-9 text-xs" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-[11px] font-semibold">Amount (BDT) *</Label>
              <Input type="number" min="1" step="0.01" value={expAmount} onChange={(e) => setExpAmount(e.target.value)} placeholder="2500" required className="h-9 text-xs" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-[11px] font-semibold">Expense Date *</Label>
              <DatePicker value={expDate} onChange={setExpDate} placeholder="Pick date" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-[11px] font-semibold">Payee / Claimant Name</Label>
              <Input value={expPayee} onChange={(e) => setExpPayee(e.target.value)} placeholder="Vendor or Staff Name" className="h-9 text-xs" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-[11px] font-semibold">Category</Label>
              <ShadcnSelect
                value={expCatId}
                onValueChange={setExpCatId}
                options={categories.map((c: any) => ({ value: c.id, label: c.name }))}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-[11px] font-semibold">Fund Ledger</Label>
              <ShadcnSelect
                value={expFundId}
                onValueChange={setExpFundId}
                options={funds.map((f: any) => ({ value: f.id, label: f.name }))}
              />
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label className="text-[11px] font-semibold">Department</Label>
                {isFinanceStaff && (
                  <button
                    type="button"
                    onClick={() => {
                      setNewDeptName("");
                      setNewDeptInitialBudget("");
                      setDeptError("");
                      setShowNewDeptModal(true);
                    }}
                    className="text-[10px] font-semibold text-primary hover:underline inline-flex items-center gap-0.5 cursor-pointer"
                  >
                    <Plus className="h-3 w-3" />
                    New Dept
                  </button>
                )}
              </div>
              <ShadcnSelect
                value={expDeptId}
                onValueChange={setExpDeptId}
                options={[
                  { value: "", label: "General / None" },
                  ...departments.map((d: any) => ({ value: d.id, label: d.name })),
                ]}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-[11px] font-semibold">Event / Project Tag</Label>
              <ShadcnSelect
                value={expEventTag}
                onValueChange={setExpEventTag}
                options={[
                  { value: "", label: "No Event Tag" },
                  ...eventBudgets.map((ev: any) => ({ value: ev.name, label: ev.name })),
                ]}
              />
            </div>
            {!isTeacher && (
              <>
                <div className="space-y-1.5">
                  <Label className="text-[11px] font-semibold">Payment Account</Label>
                  <ShadcnSelect
                    value={expAccountId}
                    onValueChange={setExpAccountId}
                    options={accounts.map((a: any) => ({ value: a.id, label: a.name }))}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-[11px] font-semibold">Vendor (Optional)</Label>
                  <ShadcnSelect
                    value={expVendorId}
                    onValueChange={setExpVendorId}
                    options={[
                      { value: "", label: "None / Direct Payee" },
                      ...vendors.map((v: any) => ({ value: v.id, label: v.name })),
                    ]}
                  />
                </div>
              </>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-[11px] font-semibold">Academic Session</Label>
              <ShadcnSelect
                value={expSession}
                onValueChange={setExpSession}
                options={[
                  { value: "2026-2027", label: "2026-2027" },
                  { value: "2025-2026", label: "2025-2026" },
                  { value: "2024-2025", label: "2024-2025" },
                ]}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-[11px] font-semibold">
                Receipt / Bill Attachment{" "}
                {Number(expAmount || 0) > Number(settings.receiptRequiredAbove || 1000) && (
                  <span className="text-destructive">* Required</span>
                )}
              </Label>
              <div className="flex items-center gap-2">
                <label className="flex-1 h-9 px-3 rounded-lg border border-dashed border-primary/35 bg-primary/[0.04] flex items-center justify-center gap-1.5 text-xs font-medium text-primary cursor-pointer hover:bg-primary/10">
                  <KubaiDuotoneUpload className="h-3.5 w-3.5" />
                  {isUploadingReceipt
                    ? "Uploading..."
                    : expReceiptUrl
                    ? "Receipt Attached (Replace)"
                    : "Upload Bill (PNG/JPG/PDF)"}
                  <input
                    type="file"
                    accept="image/*,.pdf"
                    className="hidden"
                    onChange={handleUploadReceipt}
                  />
                </label>
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label className="text-[11px] font-semibold">Description / Notes</Label>
            <Textarea
              value={expDescription}
              onChange={(e) => setExpDescription(e.target.value)}
              placeholder="Itemized details, invoice reference, or justification..."
              rows={2}
              className="text-xs"
            />
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs pt-1">
            <label className="flex items-center gap-2 cursor-pointer">
              <Checkbox
                checked={expSaveAsDraft}
                onCheckedChange={(checked) => setExpSaveAsDraft(Boolean(checked))}
              />
              <span>Save as Draft first</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <Checkbox
                checked={expIsPetty}
                onCheckedChange={(checked) => setExpIsPetty(Boolean(checked))}
              />
              <span>Petty Cash Voucher (PC)</span>
            </label>
          </div>
        </form>
      </FormDialog>

      {/* MODAL: MANDATORY REJECTION REASON */}
      <FormDialog
        open={Boolean(rejectTarget)}
        onOpenChange={(open) => !open && setRejectTarget(null)}
        title="Reject Expense Claim"
        description="Maker-Checker policy requires a mandatory rejection reason for audit history."
        icon={XCircle}
        badgeText="Mandatory Note"
        maxWidth="sm"
        footer={
          <div className="flex justify-end gap-2 w-full">
            <Button type="button" variant="outline" onClick={() => setRejectTarget(null)} className="h-9 text-xs cursor-pointer">
              Cancel
            </Button>
            <Button type="submit" form="reject-expense-form" variant="destructive" disabled={isUpdating} className="h-9 text-xs font-semibold cursor-pointer">
              Confirm Rejection
            </Button>
          </div>
        }
      >
        <form id="reject-expense-form" onSubmit={handleConfirmReject} className="space-y-3">
          {rejectError && <p className="text-xs text-destructive">{rejectError}</p>}
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">Rejection Reason *</Label>
            <Textarea
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Explain why this claim is rejected (e.g., missing itemized bill)..."
              required
              rows={3}
              className="text-xs"
            />
          </div>
        </form>
      </FormDialog>

      {/* MODAL: GLOBAL APPROVAL THRESHOLDS */}
      <FormDialog
        open={showSettingsModal}
        onOpenChange={setShowSettingsModal}
        title="Approval & Receipt Threshold Settings"
        description="Configure Maker-Checker approval ceiling and mandatory receipt limits."
        icon={ShieldCheck}
        badgeText="Admin Control"
        maxWidth="sm"
        footer={
          <div className="flex justify-end gap-2 w-full">
            <Button type="button" variant="outline" onClick={() => setShowSettingsModal(false)} className="h-9 text-xs cursor-pointer">
              Cancel
            </Button>
            <Button type="submit" form="finance-settings-form" disabled={isCreating} className="h-9 text-xs font-semibold cursor-pointer">
              Save Thresholds
            </Button>
          </div>
        }
      >
        <form id="finance-settings-form" onSubmit={handleSaveSettings} className="space-y-3">
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">Approval Threshold (BDT)</Label>
            <Input type="number" min="0" value={thresholdInput} onChange={(e) => setThresholdInput(e.target.value)} required className="h-9 text-xs" />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">Receipt Mandatory Above (BDT)</Label>
            <Input type="number" min="0" value={receiptLimitInput} onChange={(e) => setReceiptLimitInput(e.target.value)} required className="h-9 text-xs" />
          </div>
        </form>
      </FormDialog>

      {/* MODAL: STAFF SALARY / ALLOWANCE PAYOUT */}
      <FormDialog
        open={showSalaryModal}
        onOpenChange={setShowSalaryModal}
        title="Record Staff Salary / Duty Allowance"
        description="Integrate staff monthly salaries, bonuses, or exam duty allowances directly into the expense ledger."
        icon={Coins}
        badgeText="Payroll Integration"
        maxWidth="md"
        footer={
          <div className="flex justify-end gap-2 w-full">
            <Button type="button" variant="outline" onClick={() => setShowSalaryModal(false)} className="h-9 text-xs cursor-pointer">
              Cancel
            </Button>
            <Button type="submit" form="salary-expense-form" disabled={isCreating} className="h-9 text-xs font-semibold cursor-pointer">
              Record Payout Voucher
            </Button>
          </div>
        }
      >
        <form id="salary-expense-form" onSubmit={handleRecordSalaryExpense} className="space-y-3">
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">Faculty / Staff Member</Label>
            <ShadcnSelect
              value={salStaffId}
              onValueChange={setSalStaffId}
              options={staffList.map((s: any) => ({
                value: s.id,
                label: `${s.user?.name || "Staff"} (${s.employeeId})`,
              }))}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Payout Type</Label>
              <ShadcnSelect
                value={salType}
                onValueChange={setSalType}
                options={[
                  { value: "Monthly Salary", label: "Monthly Salary" },
                  { value: "Festival Bonus", label: "Festival Bonus" },
                  { value: "Exam Duty Allowance", label: "Exam Duty Allowance" },
                  { value: "Extra Class Stipend", label: "Extra Class Stipend" },
                ]}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Amount (BDT) *</Label>
              <Input type="number" min="1" value={salAmount} onChange={(e) => setSalAmount(e.target.value)} required className="h-9 text-xs" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Payout Date</Label>
              <DatePicker value={salDate} onChange={setSalDate} />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Account</Label>
              <ShadcnSelect
                value={salAccountId}
                onValueChange={setSalAccountId}
                options={accounts.map((a: any) => ({ value: a.id, label: a.name }))}
              />
            </div>
          </div>
        </form>
      </FormDialog>

      {/* MODAL: ADD FUND / DEPT BUDGET / EVENT BUDGET */}
      <FormDialog
        open={Boolean(showBudgetModal)}
        onOpenChange={(open) => !open && setShowBudgetModal(null)}
        title={
          showBudgetModal === "FUND"
            ? "Create / Update Fund"
            : showBudgetModal === "DEPT"
            ? "Configure Department Budget"
            : "Create Event / Project Budget"
        }
        description={
          showBudgetModal === "DEPT"
            ? "Select an existing department or create a new one, then allocate its annual budget."
            : showBudgetModal === "FUND"
            ? "Create or update an institutional accounting fund ledger."
            : "Set a target budget for a specific campus event or renovation project."
        }
        icon={Layers}
        badgeText={
          showBudgetModal === "FUND"
            ? "Fund Ledger"
            : showBudgetModal === "DEPT"
            ? "Dept Budget"
            : "Event Budget"
        }
        maxWidth="lg"
        footer={
          <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-2.5 w-full">
            <span className="text-[11px] text-muted-foreground text-center sm:text-left">
              {showBudgetModal === "DEPT"
                ? `Monthly cap auto-sets to ${currencyFormatter(Math.round((Number(bAmount) || 0) / 12))}`
                : "Changes are logged to the immutable audit trail"}
            </span>
            <div className="flex items-center justify-end gap-2 w-full sm:w-auto">
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowBudgetModal(null)}
                className="flex-1 sm:flex-none h-9 rounded-xl px-4 text-xs cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                form="budget-modal-form"
                disabled={isCreating}
                className="flex-1 sm:flex-none h-9 rounded-xl px-5 text-xs font-semibold cursor-pointer bg-primary text-primary-foreground hover:bg-primary/90 shadow-xs"
              >
                {isCreating ? "Saving..." : "Save Configuration"}
              </Button>
            </div>
          </div>
        }
      >
        <form id="budget-modal-form" onSubmit={handleSaveBudgetOrFund} className="space-y-4">
          {showBudgetModal === "DEPT" && (
            <div className="rounded-2xl border border-primary/20 bg-gradient-to-br from-primary/[0.04] via-card to-chart-5/[0.03] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Label className="text-xs font-bold uppercase tracking-wider text-primary flex items-center gap-1.5 whitespace-nowrap">
                  <Building2 className="h-3.5 w-3.5" />
                  Department Target
                </Label>
                {departments.length > 0 && (
                  <div className="inline-flex items-center rounded-xl bg-muted/70 p-0.5 border border-border/70">
                    <button
                      type="button"
                      onClick={() => {
                        setBDeptCreateMode(false);
                        setBDeptId((prev) => prev || departments[0]?.id || "");
                      }}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                        !bDeptCreateMode
                          ? "bg-card text-foreground shadow-2xs"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      Existing
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setBDeptCreateMode(true);
                        setBName("");
                      }}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors inline-flex items-center gap-1 cursor-pointer ${
                        bDeptCreateMode
                          ? "bg-primary text-primary-foreground shadow-2xs"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      <Plus className="h-3 w-3" />
                      New Dept
                    </button>
                  </div>
                )}
              </div>

              {!bDeptCreateMode && departments.length > 0 ? (
                <div className="space-y-1.5">
                  <Label className="text-[11px] font-semibold text-foreground/85 whitespace-nowrap">
                    Select Department *
                  </Label>
                  <ShadcnSelect
                    value={bDeptId}
                    onValueChange={setBDeptId}
                    placeholder="Select department"
                    className="w-full h-9 bg-card border-border/80"
                    options={departments.map((d: any) => ({ value: d.id, label: d.name }))}
                  />
                </div>
              ) : (
                <div className="space-y-1.5">
                  <Label className="text-[11px] font-semibold text-foreground/85 whitespace-nowrap">
                    New Department Name *
                  </Label>
                  <Input
                    value={bName}
                    onChange={(e) => setBName(e.target.value)}
                    placeholder="e.g. Science Lab, Computer Lab, Library, Sports"
                    required
                    className="h-9 text-xs bg-card border-border/80"
                  />
                </div>
              )}
            </div>
          )}

          {showBudgetModal !== "DEPT" && (
            <div className="rounded-2xl border border-primary/20 bg-gradient-to-br from-primary/[0.04] via-card to-chart-5/[0.03] p-4 space-y-3">
              <div className="space-y-1.5">
                <Label className="text-[11px] font-semibold text-foreground/85 whitespace-nowrap">
                  {showBudgetModal === "FUND"
                    ? "Fund Name *"
                    : "Event / Project Name *"}
                </Label>
                <Input
                  value={bName}
                  onChange={(e) => setBName(e.target.value)}
                  placeholder={
                    showBudgetModal === "FUND"
                      ? "e.g. Development Fund"
                      : "e.g. Annual Sports Day 2026"
                  }
                  required
                  className="h-9 text-xs bg-card border-border/80"
                />
              </div>

              {showBudgetModal === "FUND" && (
                <div className="space-y-1.5">
                  <Label className="text-[11px] font-semibold text-foreground/85 whitespace-nowrap">
                    Fund Code
                  </Label>
                  <Input
                    value={bCode}
                    onChange={(e) => setBCode(e.target.value)}
                    placeholder="e.g. DF-02"
                    className="h-9 text-xs bg-card border-border/80"
                  />
                </div>
              )}
            </div>
          )}

          <div className="rounded-2xl border border-border/80 bg-muted/20 p-4 space-y-3">
            <div className={showBudgetModal === "DEPT" ? "grid grid-cols-1 sm:grid-cols-2 gap-3.5 items-start" : ""}>
              {showBudgetModal === "DEPT" && (
                <div className="space-y-1.5 min-w-0">
                  <Label className="text-[11px] font-semibold text-foreground/85 block whitespace-nowrap leading-none py-0.5">
                    Fiscal Year *
                  </Label>
                  <ShadcnSelect
                    value={bFiscalYear}
                    onValueChange={setBFiscalYear}
                    className="w-full h-9 bg-card border-border/80"
                    options={[
                      { value: "2026-2027", label: "2026-2027" },
                      { value: "2025-2026", label: "2025-2026" },
                      { value: "2027-2028", label: "2027-2028" },
                    ]}
                  />
                </div>
              )}
              <div className="space-y-1.5 min-w-0">
                <Label className="text-[11px] font-semibold text-foreground/85 block whitespace-nowrap leading-none py-0.5">
                  Annual Budget (BDT) *
                </Label>
                <Input
                  type="number"
                  min="0"
                  value={bAmount}
                  onChange={(e) => setBAmount(e.target.value)}
                  placeholder="e.g. 120000"
                  required
                  className="h-9 text-xs font-semibold bg-card border-border/80"
                />
              </div>
            </div>

            {showBudgetModal === "DEPT" && Number(bAmount || 0) > 0 && (
              <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-border/60 text-[11px]">
                <div className="px-3 py-2 rounded-xl bg-card border border-border/60 flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">Monthly Cap</span>
                  <span className="font-bold text-primary">
                    {currencyFormatter(Math.round(Number(bAmount) / 12))}
                  </span>
                </div>
                <div className="px-3 py-2 rounded-xl bg-amber-500/[0.06] border border-amber-500/20 flex items-center justify-between gap-2">
                  <span className="text-amber-700 dark:text-amber-300">80% Alert</span>
                  <span className="font-bold text-amber-700 dark:text-amber-300">
                    {currencyFormatter(Math.round(Number(bAmount) * 0.8))}
                  </span>
                </div>
              </div>
            )}
          </div>
        </form>
      </FormDialog>

      {/* MODAL: CREATE NEW DEPARTMENT */}
      <FormDialog
        open={showNewDeptModal}
        onOpenChange={(open) => {
          setShowNewDeptModal(open);
          if (!open) setDeptError("");
        }}
        title="Add New Department"
        description="Create a campus department (e.g. Science Lab, Computer Lab, Library, Sports) for expense tracking & budgeting."
        icon={Building2}
        badgeText="Department"
        maxWidth="md"
        footer={
          <div className="flex items-center justify-end gap-2 w-full">
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowNewDeptModal(false)}
              className="h-9 rounded-xl px-4 text-xs cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form="create-dept-form"
              disabled={isCreating}
              className="h-9 rounded-xl px-5 text-xs font-semibold cursor-pointer bg-primary text-primary-foreground hover:bg-primary/90 shadow-xs"
            >
              {isCreating ? "Creating..." : "Create Department"}
            </Button>
          </div>
        }
      >
        <form id="create-dept-form" onSubmit={handleCreateDepartment} className="space-y-3.5">
          {deptError && (
            <div className="p-2.5 rounded-xl text-xs font-medium flex items-center gap-2 bg-destructive/10 text-destructive border border-destructive/25">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{deptError}</span>
            </div>
          )}
          <div className="rounded-2xl border border-primary/20 bg-gradient-to-br from-primary/[0.04] via-card to-chart-5/[0.03] p-4 space-y-3.5">
            <div className="space-y-1.5">
              <Label className="text-[11px] font-semibold text-foreground/85 whitespace-nowrap">
                Department Name *
              </Label>
              <Input
                value={newDeptName}
                onChange={(e) => setNewDeptName(e.target.value)}
                placeholder="e.g. Science Lab, Computer Lab, Library"
                required
                className="h-9 text-xs bg-card border-border/80"
              />
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label className="text-[11px] font-semibold text-foreground/85 whitespace-nowrap">
                  Annual Budget (BDT)
                </Label>
                <Badge variant="outline" className="text-[9px] font-medium text-muted-foreground">
                  Optional
                </Badge>
              </div>
              <Input
                type="number"
                min="0"
                value={newDeptInitialBudget}
                onChange={(e) => setNewDeptInitialBudget(e.target.value)}
                placeholder="e.g. 120000 (or leave empty)"
                className="h-9 text-xs bg-card border-border/80"
              />
            </div>
          </div>
        </form>
      </FormDialog>

      {/* MODAL: ADD ACCOUNT */}
      <FormDialog
        open={showAccountModal}
        onOpenChange={setShowAccountModal}
        title="Add Cash / Bank / MFS Account"
        icon={Wallet}
        maxWidth="sm"
        footer={
          <div className="flex justify-end gap-2 w-full">
            <Button type="button" variant="outline" onClick={() => setShowAccountModal(false)} className="h-9 text-xs cursor-pointer">
              Cancel
            </Button>
            <Button type="submit" form="add-account-form" disabled={isPostingOp} className="h-9 text-xs font-semibold cursor-pointer">
              Save Account
            </Button>
          </div>
        }
      >
        <form id="add-account-form" onSubmit={handleCreateAccount} className="space-y-3">
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">Account Name *</Label>
            <Input value={accName} onChange={(e) => setAccName(e.target.value)} placeholder="e.g. Dutch-Bangla Bank A/C" required className="h-9 text-xs" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Type</Label>
              <ShadcnSelect
                value={accType}
                onValueChange={setAccType}
                options={[
                  { value: "CASH", label: "Cash-in-Hand" },
                  { value: "BANK", label: "Bank Account" },
                  { value: "MFS", label: "MFS (bKash/Nagad)" },
                ]}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Opening Balance</Label>
              <Input type="number" min="0" value={accBalance} onChange={(e) => setAccBalance(e.target.value)} className="h-9 text-xs" />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">Account / Wallet Number</Label>
            <Input value={accNumber} onChange={(e) => setAccNumber(e.target.value)} placeholder="Optional" className="h-9 text-xs" />
          </div>
        </form>
      </FormDialog>

      {/* MODAL: INTERNAL TRANSFER */}
      <FormDialog
        open={showTransferModal}
        onOpenChange={setShowTransferModal}
        title="Internal Account Transfer (Non-Expense)"
        description="Move liquidity between Cash, Bank, and MFS wallets without counting it as an expense."
        icon={ArrowLeftRight}
        maxWidth="sm"
        footer={
          <div className="flex justify-end gap-2 w-full">
            <Button type="button" variant="outline" onClick={() => setShowTransferModal(false)} className="h-9 text-xs cursor-pointer">
              Cancel
            </Button>
            <Button type="submit" form="transfer-form" disabled={isPostingOp} className="h-9 text-xs font-semibold cursor-pointer">
              Execute Transfer
            </Button>
          </div>
        }
      >
        <form id="transfer-form" onSubmit={handleExecuteTransfer} className="space-y-3">
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">From Account</Label>
            <ShadcnSelect
              value={trFromId}
              onValueChange={setTrFromId}
              options={accounts.map((a: any) => ({ value: a.id, label: `${a.name} (${currencyFormatter(a.balance)})` }))}
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">To Account</Label>
            <ShadcnSelect
              value={trToId}
              onValueChange={setTrToId}
              options={accounts.map((a: any) => ({ value: a.id, label: `${a.name} (${currencyFormatter(a.balance)})` }))}
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">Transfer Amount (BDT) *</Label>
            <Input type="number" min="1" value={trAmount} onChange={(e) => setTrAmount(e.target.value)} required className="h-9 text-xs" />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">Reference / Note</Label>
            <Input value={trNote} onChange={(e) => setTrNote(e.target.value)} placeholder="e.g. Cash deposit to bank" className="h-9 text-xs" />
          </div>
        </form>
      </FormDialog>

      {/* MODAL: PETTY CASH REPLENISH / OUTLAY */}
      <FormDialog
        open={Boolean(showPettyModal)}
        onOpenChange={(open) => !open && setShowPettyModal(null)}
        title={showPettyModal === "REPLENISH" ? "Replenish Petty Cashbox" : "Log Daily Petty Cash Expense"}
        icon={Coins}
        maxWidth="sm"
        footer={
          <div className="flex justify-end gap-2 w-full">
            <Button type="button" variant="outline" onClick={() => setShowPettyModal(null)} className="h-9 text-xs cursor-pointer">
              Cancel
            </Button>
            <Button type="submit" form="petty-cash-form" disabled={isPostingOp} className="h-9 text-xs font-semibold cursor-pointer">
              Save Entry
            </Button>
          </div>
        }
      >
        <form id="petty-cash-form" onSubmit={handlePettySubmit} className="space-y-3">
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">Particulars *</Label>
            <Input value={pettyTitle} onChange={(e) => setPettyTitle(e.target.value)} placeholder="e.g. Staff meeting tea & markers" required className="h-9 text-xs" />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">Amount (BDT) *</Label>
            <Input type="number" min="1" value={pettyAmount} onChange={(e) => setPettyAmount(e.target.value)} required className="h-9 text-xs" />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">Notes</Label>
            <Input value={pettyNotes} onChange={(e) => setPettyNotes(e.target.value)} className="h-9 text-xs" />
          </div>
        </form>
      </FormDialog>

      {/* MODAL: ADD VENDOR */}
      <FormDialog
        open={showVendorModal}
        onOpenChange={setShowVendorModal}
        title="Add Supplier / Vendor"
        icon={Store}
        maxWidth="sm"
        footer={
          <div className="flex justify-end gap-2 w-full">
            <Button type="button" variant="outline" onClick={() => setShowVendorModal(false)} className="h-9 text-xs cursor-pointer">
              Cancel
            </Button>
            <Button type="submit" form="add-vendor-form" disabled={isPostingOp} className="h-9 text-xs font-semibold cursor-pointer">
              Save Vendor
            </Button>
          </div>
        }
      >
        <form id="add-vendor-form" onSubmit={handleCreateVendor} className="space-y-3">
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">Vendor Name *</Label>
            <Input value={venName} onChange={(e) => setVenName(e.target.value)} placeholder="e.g. Ideal Press & Stationery" required className="h-9 text-xs" />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">Supply Category</Label>
            <Input value={venCat} onChange={(e) => setVenCat(e.target.value)} className="h-9 text-xs" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Phone</Label>
              <Input value={venPhone} onChange={(e) => setVenPhone(e.target.value)} className="h-9 text-xs" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Opening Due (BDT)</Label>
              <Input type="number" min="0" value={venBilled} onChange={(e) => setVenBilled(e.target.value)} className="h-9 text-xs" />
            </div>
          </div>
        </form>
      </FormDialog>

      {/* MODAL: PAY VENDOR DUE */}
      <FormDialog
        open={Boolean(vendorPayTarget)}
        onOpenChange={(open) => !open && setVendorPayTarget(null)}
        title={`Pay Vendor: ${vendorPayTarget?.name || ""}`}
        icon={Coins}
        maxWidth="sm"
        footer={
          <div className="flex justify-end gap-2 w-full">
            <Button type="button" variant="outline" onClick={() => setVendorPayTarget(null)} className="h-9 text-xs cursor-pointer">
              Cancel
            </Button>
            <Button type="submit" form="pay-vendor-form" disabled={isPostingOp} className="h-9 text-xs font-semibold cursor-pointer">
              Pay &amp; Generate Voucher
            </Button>
          </div>
        }
      >
        <form id="pay-vendor-form" onSubmit={handlePayVendorDue} className="space-y-3">
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">Payment Amount (BDT) *</Label>
            <Input type="number" min="1" value={vendorPayAmt} onChange={(e) => setVendorPayAmt(e.target.value)} required className="h-9 text-xs" />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">Disburse From Account</Label>
            <ShadcnSelect
              value={vendorPayAccId}
              onValueChange={setVendorPayAccId}
              options={accounts.map((a: any) => ({ value: a.id, label: a.name }))}
            />
          </div>
        </form>
      </FormDialog>

      {/* MODAL: SCHEDULE RECURRING BILL */}
      <FormDialog
        open={showBillModal}
        onOpenChange={setShowBillModal}
        title="Schedule Recurring Utility / Fixed Bill"
        icon={UimCalender}
        maxWidth="sm"
        footer={
          <div className="flex justify-end gap-2 w-full">
            <Button type="button" variant="outline" onClick={() => setShowBillModal(false)} className="h-9 text-xs cursor-pointer">
              Cancel
            </Button>
            <Button type="submit" form="add-bill-form" disabled={isPostingOp} className="h-9 text-xs font-semibold cursor-pointer">
              Save Schedule
            </Button>
          </div>
        }
      >
        <form id="add-bill-form" onSubmit={handleCreateRecurringBill} className="space-y-3">
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">Bill Title *</Label>
            <Input value={billTitle} onChange={(e) => setBillTitle(e.target.value)} placeholder="e.g. Campus Electricity & Wi-Fi" required className="h-9 text-xs" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Amount (BDT) *</Label>
              <Input type="number" min="1" value={billAmount} onChange={(e) => setBillAmount(e.target.value)} required className="h-9 text-xs" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Frequency</Label>
              <ShadcnSelect
                value={billFreq}
                onValueChange={setBillFreq}
                options={[
                  { value: "MONTHLY", label: "Monthly" },
                  { value: "QUARTERLY", label: "Quarterly" },
                  { value: "YEARLY", label: "Yearly" },
                ]}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Next Due Date</Label>
              <DatePicker value={billDueDate} onChange={setBillDueDate} />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Default Account</Label>
              <ShadcnSelect
                value={billAccountId}
                onValueChange={setBillAccountId}
                options={accounts.map((a: any) => ({ value: a.id, label: a.name }))}
              />
            </div>
          </div>
        </form>
      </FormDialog>
    </div>
  );
}
