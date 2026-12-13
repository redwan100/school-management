"use client";

import { useMemo, useState } from "react";
import { useAppSelector } from "@/redux/hooks";
import {
  useGetInvoicesQuery,
  usePayInvoiceMutation,
  useCreateInvoiceMutation,
  useGetStudentsQuery,
  useGetClassesQuery,
  useGetClassFeesQuery,
  useGetExpensesQuery,
  useCreateExpenseMutation,
} from "@/redux/api/baseApi";
import {
  Receipt,
  CreditCard,
  CheckCircle2,
  Clock,
  Plus,
  TrendingDown,
  DollarSign,
  AlertCircle,
  Coins,
  ArrowUpRight,
  Wallet,
  GraduationCap,
  Layers,
  Sparkles,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { isClassFeePaid } from "@/lib/fee-matching";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { ShadcnSelect } from "@/components/ui/form-field";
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

export default function FinanceModule() {
  const { activeTenantId, activeTenantName, activeRole, user } = useAppSelector((state) => state.auth);
  const isStudentOrParent = activeRole === "STUDENT" || activeRole === "PARENT";
  const canModify = activeRole === "SUPER_ADMIN" || activeRole === "SCHOOL_ADMIN" || activeRole === "ACCOUNTANT";

  const [activeTab, setActiveTab] = useState<"invoices" | "expenses">("invoices");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [classFilter, setClassFilter] = useState("ALL");
  const [rollFilter, setRollFilter] = useState("");
  const [searchQuery, setSearchQuery] = useState("");

  const { data: invoicesResponse, refetch: refetchInvoices } = useGetInvoicesQuery({
    tenantId: activeTenantId,
    userId: user?.id,
    email: user?.email,
    role: activeRole,
  });

  const { data: studentsResponse } = useGetStudentsQuery(
    { tenantId: activeTenantId },
    { skip: isStudentOrParent }
  );

  const { data: classesResponse } = useGetClassesQuery(
    { tenantId: activeTenantId },
    { skip: isStudentOrParent }
  );

  const { data: classFeesResponse } = useGetClassFeesQuery(
    { tenantId: activeTenantId, role: activeRole },
    { skip: isStudentOrParent }
  );

  const { data: expensesResponse, refetch: refetchExpenses } = useGetExpensesQuery(
    { tenantId: activeTenantId },
    { skip: isStudentOrParent }
  );

  const [payInvoice, { isLoading: isPaying }] = usePayInvoiceMutation();
  const [createInvoice, { isLoading: isCreatingInv }] = useCreateInvoiceMutation();
  const [createExpense, { isLoading: isCreatingExp }] = useCreateExpenseMutation();

  // Modals & form state
  const [showCreateInvModal, setShowCreateInvModal] = useState(false);
  const [selectedClassId, setSelectedClassId] = useState("");
  const [selectedStudentId, setSelectedStudentId] = useState("");
  const [selectedFeeId, setSelectedFeeId] = useState("");
  const [invAmount, setInvAmount] = useState("");
  const [invTitle, setInvTitle] = useState("");
  const [invDueDate, setInvDueDate] = useState("");
  const [invoiceError, setInvoiceError] = useState("");

  const [showPayModal, setShowPayModal] = useState(false);
  const [selectedInvoice, setSelectedInvoice] = useState<any>(null);
  const [paymentMethod, setPaymentMethod] = useState<"BKASH" | "NAGAD" | "CREDIT_CARD">("BKASH");

  const [showExpenseModal, setShowExpenseModal] = useState(false);
  const [expenseTitle, setExpenseTitle] = useState("");
  const [expenseAmount, setExpenseAmount] = useState("");
  const [expenseDesc, setExpenseDesc] = useState("");

  const [feedback, setFeedback] = useState("");

  const invoices = invoicesResponse?.data || [];
  const students = studentsResponse?.data || [];
  const classes = useMemo(() => {
    const raw = classesResponse?.data || [];
    return [...raw].sort((a: any, b: any) => (a.orderIndex ?? 0) - (b.orderIndex ?? 0));
  }, [classesResponse?.data]);
  const allClassFees = classFeesResponse?.data || [];
  const expenses = expensesResponse?.data || [];
  const totalExpenses = expensesResponse?.totalExpense || 0;

  // Cascading lists inside Generate Student Fee Invoice modal
  const classStudents = useMemo(
    () =>
      students.filter(
        (st: any) =>
          (st.gradeLevelId || st.gradeLevel?.id) === selectedClassId
      ),
    [students, selectedClassId]
  );

  const classActiveFees = useMemo(
    () =>
      allClassFees.filter(
        (f: any) =>
          (f.gradeLevelId || f.gradeLevel?.id) === selectedClassId
      ),
    [allClassFees, selectedClassId]
  );

  const selectedStudentObj = useMemo(
    () => classStudents.find((st: any) => st.id === selectedStudentId) || null,
    [classStudents, selectedStudentId]
  );

  const selectedStudentInvoices = useMemo(
    () =>
      selectedStudentId
        ? invoices.filter((inv: any) => inv.studentId === selectedStudentId)
        : [],
    [invoices, selectedStudentId]
  );

  const unpaidStudentFees = useMemo(
    () =>
      selectedStudentId
        ? classActiveFees.filter(
            (f: any) => !isClassFeePaid(f, selectedStudentInvoices)
          )
        : classActiveFees,
    [classActiveFees, selectedStudentId, selectedStudentInvoices]
  );

  const paidStudentFees = useMemo(
    () =>
      selectedStudentId
        ? classActiveFees.filter((f: any) =>
            isClassFeePaid(f, selectedStudentInvoices)
          )
        : [],
    [classActiveFees, selectedStudentId, selectedStudentInvoices]
  );

  const allActiveFeesPaidForStudent = Boolean(
    selectedStudentId &&
      classActiveFees.length > 0 &&
      unpaidStudentFees.length === 0
  );

  const selectedStudentFeeSummary = useMemo(() => {
    if (!selectedStudentId) return { billed: 0, paid: 0, due: 0, count: 0 };
    const billed = selectedStudentInvoices.reduce(
      (acc: number, inv: any) => acc + Number(inv.totalAmount || 0),
      0
    );
    const paid = selectedStudentInvoices.reduce(
      (acc: number, inv: any) => acc + Number(inv.paidAmount || 0),
      0
    );
    return {
      billed,
      paid,
      due: Math.max(0, billed - paid),
      count: selectedStudentInvoices.length,
    };
  }, [selectedStudentId, selectedStudentInvoices]);

  const selectedFeeObj = useMemo(
    () => unpaidStudentFees.find((f: any) => f.id === selectedFeeId) || null,
    [unpaidStudentFees, selectedFeeId]
  );

  const applyFeeCategoryToForm = (fee: any | null) => {
    if (fee) {
      setSelectedFeeId(fee.id);
      setInvTitle(fee.title || "");
      setInvAmount(String(Number(fee.amount || 0)));
      setInvDueDate(
        fee.dueDate ? new Date(fee.dueDate).toISOString().split("T")[0] : ""
      );
    } else {
      setSelectedFeeId("CUSTOM");
      setInvTitle("");
      setInvAmount("");
      setInvDueDate("");
    }
  };

  const getUnpaidFeesForStudentAndClass = (classId: string, studentId: string) => {
    const classFeesList = allClassFees.filter(
      (f: any) => (f.gradeLevelId || f.gradeLevel?.id) === classId
    );
    if (!studentId) return classFeesList;
    const studentInvs = invoices.filter((inv: any) => inv.studentId === studentId);
    return classFeesList.filter((f: any) => !isClassFeePaid(f, studentInvs));
  };

  const handleClassSelectionChange = (classId: string) => {
    setSelectedClassId(classId);
    setInvoiceError("");

    const matchingStudents = students.filter(
      (st: any) => (st.gradeLevelId || st.gradeLevel?.id) === classId
    );
    const firstStudent = matchingStudents[0];
    const nextStudentId = firstStudent?.id || "";
    setSelectedStudentId(nextStudentId);

    const remainingFees = getUnpaidFeesForStudentAndClass(classId, nextStudentId);
    if (remainingFees.length > 0) {
      applyFeeCategoryToForm(remainingFees[0]);
    } else {
      applyFeeCategoryToForm(null);
    }
  };

  const handleStudentSelectionChange = (studentId: string) => {
    setSelectedStudentId(studentId);
    setInvoiceError("");

    const remainingFees = getUnpaidFeesForStudentAndClass(
      selectedClassId,
      studentId
    );
    const keepSelected = remainingFees.find((f: any) => f.id === selectedFeeId);
    if (keepSelected) {
      applyFeeCategoryToForm(keepSelected);
    } else if (remainingFees.length > 0) {
      applyFeeCategoryToForm(remainingFees[0]);
    } else {
      applyFeeCategoryToForm(null);
    }
  };

  const handleOpenCreateInvoiceModal = () => {
    setInvoiceError("");
    const defaultClass =
      classes.find((c: any) =>
        students.some((s: any) => (s.gradeLevelId || s.gradeLevel?.id) === c.id)
      ) || classes[0];

    if (defaultClass) {
      handleClassSelectionChange(defaultClass.id);
    } else {
      setSelectedClassId("");
      setSelectedStudentId("");
      applyFeeCategoryToForm(null);
    }
    setShowCreateInvModal(true);
  };

  const totalBilled = invoices.reduce((acc: number, inv: any) => acc + Number(inv.totalAmount || 0), 0);
  const totalPaid = invoices.reduce((acc: number, inv: any) => acc + Number(inv.paidAmount || 0), 0);
  const totalDue = Math.max(0, totalBilled - totalPaid);

  const invoiceClassOptions = useMemo(() => {
    const classNames = new Set<string>();
    classes.forEach((c: any) => {
      if (c.name) classNames.add(c.name);
    });
    invoices.forEach((inv: any) => {
      const name = inv.student?.gradeLevel?.name;
      if (name) classNames.add(name);
    });
    return Array.from(classNames).map((name) => ({ value: name, label: name }));
  }, [classes, invoices]);

  const filteredInvoices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const r = rollFilter.trim().toLowerCase();

    return invoices.filter((inv: any) => {
      if (statusFilter && statusFilter !== "ALL" && inv.status !== statusFilter) {
        return false;
      }
      if (!isStudentOrParent && classFilter && classFilter !== "ALL") {
        const clsName = String(inv.student?.gradeLevel?.name || "");
        if (clsName !== classFilter) return false;
      }
      if (!isStudentOrParent && r) {
        const roll = String(inv.student?.rollNumber || "").toLowerCase();
        if (!roll.includes(r)) return false;
      }
      if (q) {
        const invNo = String(inv.invoiceNumber || "").toLowerCase();
        const stName = String(inv.student?.user?.name || "").toLowerCase();
        const roll = String(inv.student?.rollNumber || "").toLowerCase();
        const clsName = String(inv.student?.gradeLevel?.name || "").toLowerCase();
        const itemDesc = String(inv.items?.[0]?.description || "").toLowerCase();
        if (
          !invNo.includes(q) &&
          !stName.includes(q) &&
          !roll.includes(q) &&
          !clsName.includes(q) &&
          !itemDesc.includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [invoices, statusFilter, classFilter, rollFilter, searchQuery, isStudentOrParent]);

  const hasActiveFilters =
    statusFilter !== "ALL" ||
    (!isStudentOrParent && classFilter !== "ALL") ||
    (!isStudentOrParent && rollFilter.trim() !== "") ||
    searchQuery.trim() !== "";

  const resetInvoiceFilters = () => {
    setStatusFilter("ALL");
    setClassFilter("ALL");
    setRollFilter("");
    setSearchQuery("");
  };

  const handleCreateInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    setInvoiceError("");

    if (!selectedClassId) {
      setInvoiceError("Please select a class first.");
      return;
    }
    if (!selectedStudentId) {
      setInvoiceError("Please select a student from this class.");
      return;
    }
    if (!invTitle.trim()) {
      setInvoiceError("Please select a fee category or enter an invoice description.");
      return;
    }
    const numericAmount = Number(invAmount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setInvoiceError("Invoice amount must be greater than 0.");
      return;
    }

    try {
      const res = await createInvoice({
        studentId: selectedStudentId,
        subTotal: numericAmount,
        description: invTitle.trim(),
        classFeeId: selectedFeeObj?.id || undefined,
        dueDate: invDueDate || undefined,
        invoiceNumber: `INV-${Date.now().toString().slice(-6)}`,
        tenantId: activeTenantId || "ideal-school",
      }).unwrap();

      if (res?.success) {
        setFeedback("Student fee invoice generated!");
        setShowCreateInvModal(false);
        refetchInvoices();
        setTimeout(() => setFeedback(""), 2500);
      }
    } catch (err: any) {
      setInvoiceError(err?.data?.message || "Failed to create invoice.");
    }
  };

  const handleProcessPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedInvoice) return;

    try {
      const remainingDue = Number(selectedInvoice.totalAmount) - Number(selectedInvoice.paidAmount);
      const res = await payInvoice({
        invoiceId: selectedInvoice.id,
        amount: remainingDue,
        paymentMethod,
        tenantId: activeTenantId || "ideal-school",
      }).unwrap();

      if (res?.success) {
        setFeedback(res.message || "Payment processed successfully!");
        setShowPayModal(false);
        refetchInvoices();
        setTimeout(() => setFeedback(""), 3000);
      }
    } catch (err: any) {
      setFeedback(err?.data?.message || "Failed to process payment.");
    }
  };

  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!expenseTitle || !expenseAmount) return;

    try {
      const res = await createExpense({
        title: expenseTitle,
        amount: Number(expenseAmount),
        description: expenseDesc,
        tenantId: activeTenantId || "ideal-school",
      }).unwrap();

      if (res?.success) {
        setFeedback("Campus expense recorded!");
        setExpenseTitle("");
        setExpenseAmount("");
        setExpenseDesc("");
        setShowExpenseModal(false);
        refetchExpenses();
        setTimeout(() => setFeedback(""), 2500);
      }
    } catch (err: any) {
      setFeedback(err?.data?.message || "Failed to record expense.");
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in-50 duration-200">
      <DashboardBanner
        badgeText={isStudentOrParent ? "Personal Fee Ledger" : "Accounts & Treasury"}
        badgeSubtext={activeTenantName}
        title={isStudentOrParent ? "My Fee Statements & Payment History" : "Finance, Fees & Outflow Management"}
        description={
          isStudentOrParent
            ? "View your personal tuition invoices, cleared payments, and remaining dues (Read-Only)."
            : "Student fee invoicing, payment gateway reconciliation (bKash/Nagad/Cards), and institutional expense auditing."
        }
        buttonText={canModify ? (activeTab === "invoices" ? "Generate Student Invoice" : "Record Campus Expense") : undefined}
        onButtonClick={
          canModify
            ? () => {
                if (activeTab === "invoices") handleOpenCreateInvoiceModal();
                else setShowExpenseModal(true);
              }
            : undefined
        }
      />

      {/* Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          title={isStudentOrParent ? "My Total Billed" : "Total Billed"}
          value={`৳${totalBilled.toLocaleString()}`}
          description={isStudentOrParent ? "Total invoiced to your account" : "Gross student receivables"}
          icon={Receipt}
          iconColor="text-primary"
          iconBg="bg-primary/10"
        />
        <MetricCard
          title={isStudentOrParent ? "Total Paid" : "Collected Revenue"}
          value={`৳${totalPaid.toLocaleString()}`}
          description={isStudentOrParent ? "Verified cleared payments" : "Reconciled collections"}
          icon={CheckCircle2}
          iconColor="text-chart-2"
          iconBg="bg-chart-2/15"
        />
        <MetricCard
          title={isStudentOrParent ? "Pending Balance" : "Outstanding Dues"}
          value={`৳${totalDue.toLocaleString()}`}
          description={isStudentOrParent ? "Remaining payable dues" : "Pending tuition fee"}
          icon={Clock}
          iconColor="text-chart-3"
          iconBg="bg-chart-3/15"
        />
        {isStudentOrParent ? (
          <MetricCard
            title="Clearance Status"
            value={
              totalDue === 0 && invoices.length > 0
                ? "All Paid"
                : `${invoices.filter((i: any) => i.status !== "PAID").length} Pending`
            }
            description={`${invoices.length} personal statement(s)`}
            icon={Wallet}
            iconColor="text-chart-5"
            iconBg="bg-chart-5/15"
          />
        ) : (
          <MetricCard
            title="Institutional Outflow"
            value={`৳${Number(totalExpenses).toLocaleString()}`}
            description="Operational campus expenses"
            icon={TrendingDown}
            iconColor="text-destructive"
            iconBg="bg-destructive/10"
          />
        )}
      </div>

      {/* Tabs Switcher */}
      {!isStudentOrParent && (
        <div className="flex items-center gap-2 border-b border-border pb-3">
          <Button
            variant={activeTab === "invoices" ? "default" : "ghost"}
            size="sm"
            onClick={() => setActiveTab("invoices")}
            className="h-9 px-4 rounded-lg text-xs font-semibold flex items-center gap-2"
          >
            <Receipt className="h-4 w-4" />
            Student Fee Invoices ({invoices.length})
          </Button>
          <Button
            variant={activeTab === "expenses" ? "default" : "ghost"}
            size="sm"
            onClick={() => setActiveTab("expenses")}
            className="h-9 px-4 rounded-lg text-xs font-semibold flex items-center gap-2"
          >
            <TrendingDown className="h-4 w-4" />
            Campus Expenses & Outflows ({expenses.length})
          </Button>
        </div>
      )}

      {feedback && (
        <div className={`p-3 rounded-lg text-xs font-medium flex items-center gap-2 ${
          feedback.includes("success") || feedback.includes("generated") || feedback.includes("processed") || feedback.includes("recorded")
            ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20"
            : "bg-destructive/10 text-destructive border border-destructive/20"
        }`}>
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {/* Content based on Tab */}
      {isStudentOrParent || activeTab === "invoices" ? (
        <Card className="rounded-2xl border border-border/80 bg-card shadow-xs overflow-hidden">
          <CardHeader className="p-5 pb-4 border-b border-border/70 bg-gradient-to-r from-primary/[0.06] via-card to-chart-5/[0.05] space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <CardTitle className="text-base font-bold text-foreground">
                    {isStudentOrParent ? "My Fee Statements" : "Student Invoices"}
                  </CardTitle>
                  <Badge
                    variant="outline"
                    className="text-[11px] font-mono bg-primary/10 text-primary border-primary/25"
                  >
                    {filteredInvoices.length} / {invoices.length} invoices
                  </Badge>
                </div>
                <CardDescription className="text-xs mt-0.5">
                  {isStudentOrParent
                    ? "Your personal fee invoices and verified payment statuses"
                    : "Filter by class name, student roll, status, or search invoice & fee details"}
                </CardDescription>
              </div>
              <div className="flex items-center gap-2 self-start sm:self-center">
                {hasActiveFilters && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={resetInvoiceFilters}
                    className="h-9 px-3 rounded-lg text-xs font-medium gap-1 bg-card hover:bg-destructive/10 hover:text-destructive hover:border-destructive/30 cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                    Reset Filters
                  </Button>
                )}
                {canModify && (
                  <Button
                    size="sm"
                    onClick={handleOpenCreateInvoiceModal}
                    className="h-9 rounded-lg px-3.5 text-xs font-semibold cursor-pointer bg-primary text-primary-foreground hover:bg-primary/90"
                  >
                    <Plus className="h-3.5 w-3.5 mr-1.5" />
                    New Invoice
                  </Button>
                )}
              </div>
            </div>

            {/* Filter Bar (Class Name, Roll, Status & Search) */}
            <div className="w-full p-3 rounded-xl border border-primary/20 bg-card/90 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center">
              <div className={`relative ${isStudentOrParent ? "sm:col-span-8" : "sm:col-span-4"}`}>
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-primary" />
                <Input
                  placeholder={
                    isStudentOrParent
                      ? "Search invoice no or fee title..."
                      : "Search invoice, name, or fee..."
                  }
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="h-9 pl-8 text-xs bg-background border-border/80"
                />
              </div>

              {!isStudentOrParent && (
                <>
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
                          ...invoiceClassOptions,
                        ]}
                      />
                    </div>
                  </div>

                  <div className="sm:col-span-2">
                    <Input
                      placeholder="Roll No (e.g. 01)"
                      value={rollFilter}
                      onChange={(e) => setRollFilter(e.target.value)}
                      className="h-9 text-xs font-mono bg-background border-border/80"
                    />
                  </div>
                </>
              )}

              <div className={`${isStudentOrParent ? "sm:col-span-4" : "sm:col-span-3"} flex items-center gap-2`}>
                <div className="h-7 w-7 rounded-md bg-chart-5/15 text-chart-5 flex items-center justify-center shrink-0">
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                </div>
                <div className="flex-1 min-w-0">
                  <ShadcnSelect
                    value={statusFilter}
                    onValueChange={setStatusFilter}
                    className="bg-background border-border/80"
                    options={[
                      { value: "ALL", label: "All Statuses" },
                      { value: "PAID", label: "Paid" },
                      { value: "UNPAID", label: "Unpaid" },
                      { value: "PARTIALLY_PAID", label: "Partially Paid" },
                    ]}
                  />
                </div>
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader className="bg-gradient-to-r from-primary/[0.08] via-muted/60 to-chart-2/[0.08]">
                  <TableRow className="border-b border-border hover:bg-transparent">
                    <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80 pl-5">
                      Invoice No
                    </TableHead>
                    <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80">
                      Student
                    </TableHead>
                    <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80">
                      Class &amp; Sec
                    </TableHead>
                    <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80">
                      Due Date
                    </TableHead>
                    <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80">
                      Total Amount
                    </TableHead>
                    <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80">
                      Paid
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
                  {filteredInvoices.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={8} className="text-center py-10 text-xs text-muted-foreground">
                        {invoices.length === 0
                          ? "No student invoices generated yet."
                          : "No invoices match the active class, roll, or status filter."}
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredInvoices.map((inv: any, idx: number) => {
                      const stName = inv.student?.user?.name || "Student";
                      return (
                      <TableRow
                        key={inv.id}
                        className={`border-b border-border/50 transition-colors hover:bg-primary/[0.04] ${
                          idx % 2 === 1 ? "bg-muted/20" : "bg-card"
                        }`}
                      >
                        <TableCell className="py-3.5 pl-5 font-mono text-xs font-medium text-foreground">
                          <div className="font-semibold text-foreground">{inv.invoiceNumber}</div>
                          {inv.items?.[0]?.description && (
                            <div className="text-[11px] font-sans text-primary font-semibold truncate max-w-[170px]">
                              {inv.items[0].description}
                            </div>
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
                              <span className="inline-block text-[10px] text-muted-foreground font-mono">
                                Roll: {inv.student?.rollNumber || "01"}
                              </span>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="py-3.5">
                          <Badge
                            variant="outline"
                            className="text-[11px] font-semibold bg-chart-5/10 text-chart-5 border-chart-5/25"
                          >
                            {inv.student?.gradeLevel?.name || "Class 10"} &bull; {inv.student?.section?.name || "A"}
                          </Badge>
                        </TableCell>
                        <TableCell className="py-3.5 text-xs font-mono text-muted-foreground">
                          {new Date(inv.dueDate).toLocaleDateString()}
                        </TableCell>
                        <TableCell className="py-3.5 font-mono text-xs font-bold text-foreground">
                          ৳{Number(inv.totalAmount).toLocaleString()}
                        </TableCell>
                        <TableCell className="py-3.5 font-mono text-xs text-emerald-600 dark:text-emerald-400 font-bold">
                          ৳{Number(inv.paidAmount).toLocaleString()}
                        </TableCell>
                        <TableCell className="py-3.5">
                          <Badge
                            variant="outline"
                            className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${
                              inv.status === "PAID"
                                ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
                                : inv.status === "PARTIALLY_PAID"
                                ? "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30"
                                : "bg-destructive/15 text-destructive border-destructive/30"
                            }`}
                          >
                            {inv.status}
                          </Badge>
                        </TableCell>
                        <TableCell className="py-3.5 text-right pr-5">
                          {inv.status !== "PAID" ? (
                            canModify ? (
                              <Button
                                size="sm"
                                onClick={() => {
                                  setSelectedInvoice(inv);
                                  setShowPayModal(true);
                                }}
                                className="h-7 px-2.5 text-[11px] rounded-md font-semibold cursor-pointer bg-emerald-600 text-white hover:bg-emerald-700 shadow-xs"
                              >
                                Collect Fee
                              </Button>
                            ) : (
                              <span className="text-[11px] text-amber-600 dark:text-amber-400 font-medium">
                                Pay at Accounts Office
                              </span>
                            )
                          ) : (
                            <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-mono font-semibold">
                              Paid in Full
                            </span>
                          )}
                        </TableCell>
                      </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card className="rounded-xl border border-border bg-card shadow-xs">
          <CardHeader className="p-5 pb-3 border-b border-border flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-base font-semibold">Campus Operational Expenses</CardTitle>
              <CardDescription className="text-xs">
                Audited outflows including utilities, lab consumables, maintenance, and administrative supplies
              </CardDescription>
            </div>
            <Button
              size="sm"
              onClick={() => setShowExpenseModal(true)}
              className="h-8 rounded-lg px-2.5 text-xs font-medium cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5 mr-1" />
              Add Expense
            </Button>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader className="bg-muted/40">
                  <TableRow className="border-b border-border">
                    <TableHead className="text-xs font-semibold">Expense Title</TableHead>
                    <TableHead className="text-xs font-semibold">Category</TableHead>
                    <TableHead className="text-xs font-semibold">Date</TableHead>
                    <TableHead className="text-xs font-semibold">Description</TableHead>
                    <TableHead className="text-xs font-semibold text-right">Amount</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {expenses.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={5} className="text-center py-8 text-xs text-muted-foreground">
                        No expenses recorded yet. Click &quot;Add Expense&quot; above.
                      </TableCell>
                    </TableRow>
                  ) : (
                    expenses.map((e: any) => (
                      <TableRow key={e.id} className="border-b border-border/50 hover:bg-muted/30">
                        <TableCell className="font-semibold text-xs text-foreground">
                          {e.title}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className="text-[10px] text-primary">
                            {e.category?.name || "General"}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {new Date(e.date).toLocaleDateString()}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground max-w-[200px] truncate">
                          {e.description || "N/A"}
                        </TableCell>
                        <TableCell className="font-mono text-xs font-bold text-destructive text-right">
                          -৳{Number(e.amount).toLocaleString()}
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

      {/* Create Invoice Modal */}
      <FormDialog
        open={showCreateInvModal}
        onOpenChange={(open) => {
          setShowCreateInvModal(open);
          if (!open) setInvoiceError("");
        }}
        title="Generate Student Fee Invoice"
        description="Select a class to load its students and active fee categories with automatic fee amounts."
        icon={Receipt}
        badgeText="Class & Fee Linked"
        maxWidth="lg"
        footer={
          <div className="flex items-center justify-end gap-2 w-full">
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowCreateInvModal(false)}
              className="h-9 rounded-lg px-4 text-xs font-medium cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form="generate-invoice-form"
              disabled={isCreatingInv || classStudents.length === 0 || !selectedStudentId}
              className="h-9 rounded-lg px-5 text-xs font-semibold cursor-pointer bg-primary text-primary-foreground hover:bg-primary/90"
            >
              {isCreatingInv ? "Creating..." : "Create Invoice"}
            </Button>
          </div>
        }
      >
        <form id="generate-invoice-form" onSubmit={handleCreateInvoice} className="space-y-4">
          {invoiceError && (
            <div className="p-3 rounded-lg text-xs font-medium flex items-center gap-2 bg-destructive/10 text-destructive border border-destructive/25">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{invoiceError}</span>
            </div>
          )}

          {/* 1. First: Class & Student Name */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-[11px] font-semibold text-foreground/85 flex items-center gap-1.5">
                <Layers className="h-3.5 w-3.5 text-primary" />
                1. Select Class *
              </Label>
              <ShadcnSelect
                value={selectedClassId}
                onValueChange={handleClassSelectionChange}
                placeholder="Select class"
                className="bg-card border-border/80"
                options={classes.map((c: any) => ({
                  value: c.id,
                  label: `${c.name} (${
                    students.filter(
                      (s: any) => (s.gradeLevelId || s.gradeLevel?.id) === c.id
                    ).length
                  } students)`,
                }))}
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-[11px] font-semibold text-foreground/85 flex items-center gap-1.5">
                <GraduationCap className="h-3.5 w-3.5 text-primary" />
                2. Student Name *
              </Label>
              <ShadcnSelect
                value={selectedStudentId}
                onValueChange={handleStudentSelectionChange}
                disabled={classStudents.length === 0}
                placeholder={
                  classStudents.length === 0
                    ? "No students in this class"
                    : "Select student"
                }
                className="bg-card border-border/80"
                options={classStudents.map((st: any) => ({
                  value: st.id,
                  label: `${st.user?.name} (Roll: ${st.rollNumber}${
                    st.section?.name ? ` • ${st.section.name}` : ""
                  })`,
                }))}
              />
            </div>
          </div>

          {/* Selected Student & Their Current Fees Summary */}
          {selectedStudentObj ? (
            <div className="p-3.5 rounded-xl border border-primary/25 bg-primary/[0.04] space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-bold text-foreground">
                    {selectedStudentObj.user?.name}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {selectedStudentObj.gradeLevel?.name}
                    {selectedStudentObj.section?.name
                      ? ` • ${selectedStudentObj.section.name}`
                      : ""}{" "}
                    &bull; Roll: {selectedStudentObj.rollNumber}
                  </p>
                </div>
                <Badge
                  variant="outline"
                  className="text-[10px] font-mono bg-card text-primary border-primary/25"
                >
                  {selectedStudentFeeSummary.count} existing invoice(s)
                </Badge>
              </div>
              <div className="grid grid-cols-3 gap-2 pt-1.5 border-t border-primary/15 text-[11px]">
                <div className="p-2 rounded-lg bg-card border border-border/60">
                  <span className="text-muted-foreground block text-[10px]">Total Billed</span>
                  <span className="font-mono font-bold text-foreground">
                    ৳{selectedStudentFeeSummary.billed.toLocaleString()}
                  </span>
                </div>
                <div className="p-2 rounded-lg bg-card border border-border/60">
                  <span className="text-muted-foreground block text-[10px]">Paid</span>
                  <span className="font-mono font-bold text-chart-2">
                    ৳{selectedStudentFeeSummary.paid.toLocaleString()}
                  </span>
                </div>
                <div className="p-2 rounded-lg bg-card border border-border/60">
                  <span className="text-muted-foreground block text-[10px]">Due Balance</span>
                  <span className="font-mono font-bold text-destructive">
                    ৳{selectedStudentFeeSummary.due.toLocaleString()}
                  </span>
                </div>
              </div>
            </div>
          ) : (
            selectedClassId && (
              <div className="p-3 rounded-xl border border-amber-500/30 bg-amber-500/10 text-xs text-amber-700 dark:text-amber-300 flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>No students enrolled in this class yet. Select another class to generate an invoice.</span>
              </div>
            )
          )}

          {/* 3. Active Fees List for Selected Class (Unpaid for selected student) */}
          <div className="space-y-2.5 p-3.5 rounded-xl border border-border bg-muted/20">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Label className="text-[11px] font-semibold text-foreground/90 flex items-center gap-1.5">
                <Wallet className="h-3.5 w-3.5 text-primary" />
                3. Pending Active Fees ({unpaidStudentFees.length} due for student)
              </Label>
              {paidStudentFees.length > 0 && !allActiveFeesPaidForStudent && (
                <Badge
                  variant="outline"
                  className="text-[10px] font-semibold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
                >
                  <CheckCircle2 className="h-3 w-3 mr-1" />
                  {paidStudentFees.length} already paid (hidden)
                </Badge>
              )}
              {!allActiveFeesPaidForStudent && unpaidStudentFees.length > 0 && (
                <Badge variant="outline" className="text-[10px] font-medium text-muted-foreground">
                  Click a fee to auto-fill amount
                </Badge>
              )}
            </div>

            {classActiveFees.length === 0 ? (
              <p className="text-xs text-muted-foreground py-1">
                No active class fees assigned to this class yet. You can enter a custom fee description and amount below.
              </p>
            ) : allActiveFeesPaidForStudent ? (
              <div className="p-4 rounded-xl border border-emerald-500/30 bg-gradient-to-br from-emerald-500/12 via-chart-2/10 to-primary/5 space-y-2.5">
                <div className="flex items-start gap-3">
                  <div className="h-9 w-9 rounded-xl bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                    <CheckCircle2 className="h-5 w-5" />
                  </div>
                  <div className="space-y-1 flex-1 min-w-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-1">
                        <Sparkles className="h-3.5 w-3.5" />
                        All Active Class Fees Paid!
                      </p>
                      <Badge className="text-[10px] bg-emerald-600 text-white border-0">
                        100% Cleared
                      </Badge>
                    </div>
                    <p className="text-[11px] text-emerald-700/85 dark:text-emerald-300/85">
                      {selectedStudentObj?.user?.name} has already paid all {paidStudentFees.length} active fee schedule(s) for {selectedStudentObj?.gradeLevel?.name}. You can still create a custom manual invoice below if needed.
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {paidStudentFees.map((pf: any) => (
                    <Badge
                      key={pf.id}
                      variant="outline"
                      className="text-[10px] font-semibold bg-card/80 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 gap-1"
                    >
                      <CheckCircle2 className="h-3 w-3" />
                      {pf.title} &bull; ৳{Number(pf.amount || 0).toLocaleString()} Paid
                    </Badge>
                  ))}
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {unpaidStudentFees.map((fee: any) => {
                  const isSelected = selectedFeeId === fee.id;
                  return (
                    <button
                      key={fee.id}
                      type="button"
                      onClick={() => applyFeeCategoryToForm(fee)}
                      className={`text-left p-2.5 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-2 ${
                        isSelected
                          ? "border-primary bg-primary/10 shadow-xs ring-1 ring-primary/30"
                          : "border-border bg-card hover:border-primary/40 hover:bg-primary/[0.04]"
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-foreground truncate">
                          {fee.title}
                        </p>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <span className="text-[10px] font-medium text-muted-foreground">
                            {fee.frequency}
                          </span>
                          {fee.dueDate && (
                            <span className="text-[10px] font-mono text-muted-foreground">
                              &bull; Due {new Date(fee.dueDate).toLocaleDateString()}
                            </span>
                          )}
                        </div>
                      </div>
                      <span className="font-mono text-xs font-bold text-primary shrink-0">
                        ৳{Number(fee.amount || 0).toLocaleString()}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* 4. Fee Category Dropdown & Auto-Populated Description / Amount */}
          <div className="space-y-1.5">
            <Label className="text-[11px] font-semibold text-foreground/85">
              4. Which Fee / Fee Category *
            </Label>
            <ShadcnSelect
              value={selectedFeeId}
              onValueChange={(val) => {
                if (val === "CUSTOM") {
                  applyFeeCategoryToForm(null);
                } else {
                  const found = unpaidStudentFees.find((f: any) => f.id === val);
                  applyFeeCategoryToForm(found || null);
                }
              }}
              placeholder="Select pending fee category"
              className="bg-card border-border/80"
              options={[
                ...unpaidStudentFees.map((f: any) => ({
                  value: f.id,
                  label: `${f.title} (${f.frequency}) — ৳${Number(f.amount || 0).toLocaleString()}`,
                })),
                { value: "CUSTOM", label: "Custom / Manual Fee Entry" },
              ]}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-[11px] font-semibold text-foreground/85">
                Invoice Description *
              </Label>
              <Input
                placeholder="e.g. Monthly Tuition Fee"
                value={invTitle}
                onChange={(e) => setInvTitle(e.target.value)}
                className="h-9 rounded-lg text-xs bg-card border-border/80"
                required
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label className="text-[11px] font-semibold text-foreground/85">
                  Invoice Amount (BDT) *
                </Label>
                {selectedFeeObj && (
                  <span className="text-[10px] font-semibold text-primary">
                    Auto-filled from fee
                  </span>
                )}
              </div>
              <Input
                type="number"
                min="1"
                step="0.01"
                placeholder="e.g. 2500"
                value={invAmount}
                onChange={(e) => setInvAmount(e.target.value)}
                className="h-9 rounded-lg text-xs font-mono bg-card border-border/80"
                required
              />
            </div>
          </div>
        </form>
      </FormDialog>

      {/* Collect Fee Modal */}
      <FormDialog
        open={showPayModal && Boolean(selectedInvoice)}
        onOpenChange={setShowPayModal}
        title="Collect Tuition Fee"
        description="Record verified tuition payment receipt in PostgreSQL ledger."
        icon={CreditCard}
        maxWidth="md"
      >
        {selectedInvoice && (
          <form onSubmit={handleProcessPayment} className="space-y-4">
            <div className="p-3 rounded-lg bg-muted/40 border border-border text-xs space-y-1">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Invoice:</span>
                <span className="font-mono font-bold text-foreground">{selectedInvoice.invoiceNumber}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Student:</span>
                <span className="font-medium text-foreground">{selectedInvoice.student?.user?.name}</span>
              </div>
              <div className="flex justify-between border-t border-border pt-1 font-semibold">
                <span>Due Amount:</span>
                <span className="text-primary font-mono text-sm">
                  ৳{(Number(selectedInvoice.totalAmount) - Number(selectedInvoice.paidAmount)).toLocaleString()}
                </span>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Collection Channel</Label>
              <ShadcnSelect
                value={paymentMethod}
                onValueChange={(val) => setPaymentMethod(val as any)}
                options={[
                  { value: "BKASH", label: "bKash Merchant Pay" },
                  { value: "NAGAD", label: "Nagad Online" },
                  { value: "CREDIT_CARD", label: "POS / Card Terminal" },
                  { value: "BANK_TRANSFER", label: "Bank Deposit / EFT" },
                  { value: "CASH", label: "Cash at Campus Cashier" },
                ]}
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-border/80">
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowPayModal(false)}
                className="h-9 rounded-lg px-3.5 text-xs font-medium cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isPaying}
                className="h-9 rounded-lg px-3.5 text-xs font-medium cursor-pointer bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                {isPaying ? "Recording..." : "Record Payment Receipt"}
              </Button>
            </div>
          </form>
        )}
      </FormDialog>

      {/* Record Expense Modal */}
      <FormDialog
        open={showExpenseModal}
        onOpenChange={setShowExpenseModal}
        title="Record Campus Expenditure"
        description="Record operational expense vouchers with fiscal categorization."
        icon={TrendingDown}
        maxWidth="md"
      >
        <form onSubmit={handleAddExpense} className="space-y-4">
          <div className="space-y-1.5">
            <Label>Expense Item / Title *</Label>
            <Input
              placeholder="e.g. Science Lab Chemical Reagents"
              value={expenseTitle}
              onChange={(e) => setExpenseTitle(e.target.value)}
              className="h-9 rounded-lg text-xs"
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label>Amount (BDT) *</Label>
            <Input
              type="number"
              placeholder="e.g. 15000"
              value={expenseAmount}
              onChange={(e) => setExpenseAmount(e.target.value)}
              className="h-9 rounded-lg text-xs font-mono"
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label>Remarks / Description</Label>
            <Textarea
              rows={2}
              placeholder="Voucher or invoice reference details..."
              value={expenseDesc}
              onChange={(e) => setExpenseDesc(e.target.value)}
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-border/80">
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowExpenseModal(false)}
              className="h-9 rounded-lg px-3.5 text-xs font-medium cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isCreatingExp}
              className="h-9 rounded-lg px-3.5 text-xs font-medium cursor-pointer bg-primary text-primary-foreground hover:bg-primary/90"
            >
              {isCreatingExp ? "Recording..." : "Save Expense Entry"}
            </Button>
          </div>
        </form>
      </FormDialog>
    </div>
  );
}
