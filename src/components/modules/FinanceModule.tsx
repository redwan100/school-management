"use client";

import { useMemo, useState } from "react";
import { useAppSelector } from "@/redux/hooks";
import { currencyFormatter } from "@/utils/currencyFormatter";
import {
  useGetInvoicesQuery,
  usePayInvoiceMutation,
  useCreateInvoiceMutation,
  useGetStudentsQuery,
  useGetClassesQuery,
  useGetClassFeesQuery,
} from "@/redux/api/baseApi";
import {
  Receipt,
  CreditCard,
  CheckCircle2,
  Plus,
  DollarSign,
  AlertCircle,
  Coins,
  ArrowUpRight,
  Wallet,
  Layers,
  Sparkles,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { isClassFeePaid } from "@/lib/fee-matching";
import { UimClock } from "@/components/icons/UimClockIcon";
import { UimCalender } from "@/components/icons/UimCalenderIcon";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DatePicker } from "@/components/ui/date-picker";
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
    { tenantId: activeTenantId, role: activeRole, activeOnly: true },
    { skip: isStudentOrParent }
  );

  const [payInvoice, { isLoading: isPaying }] = usePayInvoiceMutation();
  const [createInvoice, { isLoading: isCreatingInv }] = useCreateInvoiceMutation();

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

  const [feedback, setFeedback] = useState("");

  const invoices = invoicesResponse?.data || [];
  const students = studentsResponse?.data || [];
  const classes = useMemo(() => {
    const raw = classesResponse?.data || [];
    return [...raw].sort((a: any, b: any) => (a.orderIndex ?? 0) - (b.orderIndex ?? 0));
  }, [classesResponse?.data]);
  const allClassFees = (classFeesResponse?.data || []).filter(
    (f: any) => f.isActive !== false
  );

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

  return (
    <div className="space-y-6 animate-in fade-in-50 duration-200">
      <DashboardBanner
        badgeText={isStudentOrParent ? "Personal Fee Ledger" : "Fees & Collections"}
        badgeSubtext={activeTenantName}
        title={isStudentOrParent ? "My Fee Statements & Payment History" : "Student Fee Invoices & Collections"}
        description={
          isStudentOrParent
            ? "View your personal tuition invoices, cleared payments, and remaining dues (Read-Only)."
            : "Student fee invoicing, payment gateway reconciliation (bKash/Nagad/Cards), and dues tracking."
        }
        buttonText={canModify ? "Generate Student Invoice" : undefined}
        onButtonClick={canModify ? handleOpenCreateInvoiceModal : undefined}
      />

      {/* Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          title={isStudentOrParent ? "My Total Billed" : "Total Billed"}
          value={currencyFormatter(totalBilled)}
          description={isStudentOrParent ? "Total invoiced to your account" : "Gross student receivables"}
          icon={Receipt}
          iconColor="text-primary"
          iconBg="bg-primary/10"
        />
        <MetricCard
          title={isStudentOrParent ? "Total Paid" : "Collected Revenue"}
          value={currencyFormatter(totalPaid)}
          description={isStudentOrParent ? "Verified cleared payments" : "Reconciled collections"}
          icon={CheckCircle2}
          iconColor="text-chart-2"
          iconBg="bg-chart-2/15"
        />
        <MetricCard
          title={isStudentOrParent ? "Pending Balance" : "Outstanding Dues"}
          value={currencyFormatter(totalDue)}
          description={isStudentOrParent ? "Remaining payable dues" : "Pending tuition fee"}
          icon={UimClock}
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
            title="Cleared Invoices"
            value={`${invoices.filter((i: any) => i.status === "PAID").length} / ${invoices.length}`}
            description="Paid student fee invoices"
            icon={Coins}
            iconColor="text-chart-5"
            iconBg="bg-chart-5/15"
          />
        )}
      </div>

      {feedback && (
        <div className={`p-3 rounded-lg text-xs font-medium flex items-center gap-2 ${
          feedback.includes("success") || feedback.includes("generated") || feedback.includes("processed") || feedback.includes("recorded")
            ? "bg-chart-2/15 text-chart-2 border border-chart-2/25"
            : "bg-destructive/10 text-destructive border border-destructive/20"
        }`}>
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {/* Student Invoices Table */}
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
                    className="text-[11px] bg-primary/10 text-primary border-primary/25"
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
                      className="h-9 text-xs bg-background border-border/80"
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
                        <TableCell className="py-3.5 pl-5 text-xs font-medium text-foreground">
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
                              <span className="inline-block text-[10px] text-muted-foreground">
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
                        <TableCell className="py-3.5 text-xs text-muted-foreground">
                          {new Date(inv.dueDate).toLocaleDateString()}
                        </TableCell>
                        <TableCell className="py-3.5 text-xs font-bold text-foreground">
                          {currencyFormatter(inv.totalAmount)}
                        </TableCell>
                        <TableCell className="py-3.5 text-xs text-chart-2 font-bold">
                          {currencyFormatter(inv.paidAmount)}
                        </TableCell>
                        <TableCell className="py-3.5">
                          <Badge
                            variant="outline"
                            className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${
                              inv.status === "PAID"
                                ? "bg-chart-2/15 text-chart-2 border-chart-2/30"
                                : inv.status === "PARTIALLY_PAID"
                                ? "bg-chart-4/15 text-chart-4 border-chart-4/30"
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
                                className="h-7 px-2.5 text-[11px] rounded-md font-semibold cursor-pointer bg-primary text-primary-foreground hover:bg-primary/90 shadow-xs"
                              >
                                Collect Fee
                              </Button>
                            ) : (
                              <span className="text-[11px] text-chart-4 font-medium">
                                Pay at Accounts Office
                              </span>
                            )
                          ) : (
                            <span className="text-[11px] text-chart-2 font-semibold">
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

      {/* Create Invoice Modal */}
      <FormDialog
        open={showCreateInvModal}
        onOpenChange={(open) => {
          setShowCreateInvModal(open);
          if (!open) setInvoiceError("");
        }}
        title="Generate Student Fee Invoice"
        description="Select a class and student to load pending active fee categories with automatic billing details."
        icon={Receipt}
        badgeText="Class & Fee Linked"
        maxWidth="2xl"
        footer={
          <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-2.5 w-full">
            <div className="text-[11px] text-muted-foreground flex items-center justify-center sm:justify-start gap-1.5">
              {Number(invAmount) > 0 && selectedStudentObj ? (
                <>
                  <span>Billed to</span>
                  <span className="font-semibold text-foreground truncate max-w-[160px]">
                    {selectedStudentObj.user?.name}
                  </span>
                  <span>&bull;</span>
                  <span className="font-bold text-primary">
                    {currencyFormatter(Number(invAmount))}
                  </span>
                </>
              ) : (
                <span>Select class, student &amp; fee category</span>
              )}
            </div>
            <div className="flex items-center justify-end gap-2 w-full sm:w-auto">
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowCreateInvModal(false)}
                className="flex-1 sm:flex-none h-9 rounded-xl px-4 text-xs font-medium cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                form="generate-invoice-form"
                disabled={isCreatingInv || classStudents.length === 0 || !selectedStudentId}
                className="flex-1 sm:flex-none h-9 rounded-xl px-5 text-xs font-semibold cursor-pointer bg-primary text-primary-foreground hover:bg-primary/90 shadow-xs"
              >
                {isCreatingInv ? "Creating..." : "Create Invoice"}
              </Button>
            </div>
          </div>
        }
      >
        <form id="generate-invoice-form" onSubmit={handleCreateInvoice} className="space-y-4">
          {invoiceError && (
            <div className="p-3 rounded-xl text-xs font-medium flex items-center gap-2 bg-destructive/10 text-destructive border border-destructive/25">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{invoiceError}</span>
            </div>
          )}

          {/* STEP 1: CLASS & STUDENT SELECTION */}
          <div className="rounded-2xl border border-primary/20 bg-gradient-to-br from-primary/[0.04] via-card to-chart-5/[0.03] p-3.5 sm:p-4 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="h-7 w-7 rounded-lg bg-primary/12 text-primary flex items-center justify-center shrink-0">
                  <Layers className="h-3.5 w-3.5" />
                </span>
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-primary">
                    Class &amp; Student Selection
                  </h4>
                  <p className="text-[11px] text-muted-foreground">
                    Choose a class to load enrolled students
                  </p>
                </div>
              </div>
              <Badge
                variant="outline"
                className="text-[10px] font-semibold bg-card text-primary border-primary/25 shrink-0"
              >
                Step 1 of 3
              </Badge>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-[11px] font-semibold text-foreground/85">
                  Select Class *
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
                <Label className="text-[11px] font-semibold text-foreground/85">
                  Student Name *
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

            {/* Selected Student Summary Card */}
            {selectedStudentObj ? (
              <div className="p-3 rounded-xl border border-primary/20 bg-card/90 shadow-2xs space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="h-9 w-9 rounded-full bg-primary/12 text-primary border border-primary/25 flex items-center justify-center text-xs font-bold shrink-0">
                      {getInitials(selectedStudentObj.user?.name)}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-foreground truncate">
                        {selectedStudentObj.user?.name}
                      </p>
                      <p className="text-[11px] text-muted-foreground truncate">
                        {selectedStudentObj.gradeLevel?.name}
                        {selectedStudentObj.section?.name
                          ? ` • Section ${selectedStudentObj.section.name}`
                          : ""}{" "}
                        &bull; Roll: {selectedStudentObj.rollNumber}
                      </p>
                    </div>
                  </div>
                  <Badge
                    variant="outline"
                    className="text-[10px] font-semibold bg-primary/8 text-primary border-primary/25 shrink-0"
                  >
                    {selectedStudentFeeSummary.count} existing invoice(s)
                  </Badge>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-border/60 text-[11px]">
                  <div className="px-2.5 py-2 rounded-lg bg-muted/40 border border-border/60 flex sm:block items-center justify-between">
                    <span className="text-muted-foreground block text-[10px] font-medium">
                      Total Billed
                    </span>
                    <span className="font-bold text-foreground text-xs">
                      {currencyFormatter(selectedStudentFeeSummary.billed)}
                    </span>
                  </div>
                  <div className="px-2.5 py-2 rounded-lg bg-chart-2/[0.06] border border-chart-2/20 flex sm:block items-center justify-between">
                    <span className="text-muted-foreground block text-[10px] font-medium">
                      Paid Amount
                    </span>
                    <span className="font-bold text-chart-2 text-xs">
                      {currencyFormatter(selectedStudentFeeSummary.paid)}
                    </span>
                  </div>
                  <div className="px-2.5 py-2 rounded-lg bg-destructive/[0.05] border border-destructive/20 flex sm:block items-center justify-between">
                    <span className="text-muted-foreground block text-[10px] font-medium">
                      Due Balance
                    </span>
                    <span className="font-bold text-destructive text-xs">
                      {currencyFormatter(selectedStudentFeeSummary.due)}
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              selectedClassId && (
                <div className="p-3 rounded-xl border border-chart-4/30 bg-chart-4/10 text-xs text-chart-4 flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>
                    No students enrolled in this class yet. Select another class to generate an invoice.
                  </span>
                </div>
              )
            )}
          </div>

          {/* STEP 2: PENDING ACTIVE FEES */}
          <div className="rounded-2xl border border-border/80 bg-muted/20 p-3.5 sm:p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="h-7 w-7 rounded-lg bg-chart-5/12 text-chart-5 flex items-center justify-center shrink-0">
                  <Wallet className="h-3.5 w-3.5" />
                </span>
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-foreground">
                    Pending Active Fees
                  </h4>
                  <p className="text-[11px] text-muted-foreground">
                    Click a scheduled fee to auto-fill description, amount &amp; due date
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge
                  variant="outline"
                  className="text-[10px] font-semibold bg-card text-primary border-primary/25"
                >
                  {unpaidStudentFees.length} due
                </Badge>
                {paidStudentFees.length > 0 && !allActiveFeesPaidForStudent && (
                  <Badge
                    variant="outline"
                    className="text-[10px] font-semibold bg-chart-2/12 text-chart-2 border-chart-2/30"
                  >
                    <CheckCircle2 className="h-3 w-3 mr-1" />
                    {paidStudentFees.length} paid
                  </Badge>
                )}
              </div>
            </div>

            {classActiveFees.length === 0 ? (
              <div className="p-3 rounded-xl border border-dashed border-border bg-card/70 text-xs text-muted-foreground">
                No active class fees assigned to this class yet. Enter a custom fee description and amount in Step 3 below.
              </div>
            ) : allActiveFeesPaidForStudent ? (
              <div className="p-3.5 rounded-xl border border-chart-2/30 bg-gradient-to-br from-chart-2/12 via-primary/5 to-chart-5/5 space-y-2.5">
                <div className="flex items-start gap-3">
                  <div className="h-9 w-9 rounded-xl bg-chart-2/20 text-chart-2 flex items-center justify-center shrink-0">
                    <CheckCircle2 className="h-5 w-5" />
                  </div>
                  <div className="space-y-1 flex-1 min-w-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-bold text-chart-2 flex items-center gap-1">
                        <Sparkles className="h-3.5 w-3.5" />
                        All Active Class Fees Paid!
                      </p>
                      <Badge className="text-[10px] bg-chart-2 text-primary-foreground border-0">
                        100% Cleared
                      </Badge>
                    </div>
                    <p className="text-[11px] text-muted-foreground">
                      {selectedStudentObj?.user?.name} has already paid all {paidStudentFees.length} active fee schedule(s) for {selectedStudentObj?.gradeLevel?.name}. You can still create a custom manual invoice below if needed.
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {paidStudentFees.map((pf: any) => (
                    <Badge
                      key={pf.id}
                      variant="outline"
                      className="text-[10px] font-semibold bg-card/85 text-chart-2 border-chart-2/30 gap-1"
                    >
                      <CheckCircle2 className="h-3 w-3" />
                      {pf.title} &bull; {currencyFormatter(pf.amount || 0)} Paid
                    </Badge>
                  ))}
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {unpaidStudentFees.map((fee: any) => {
                  const isSelected = selectedFeeId === fee.id;
                  return (
                    <button
                      key={fee.id}
                      type="button"
                      onClick={() => applyFeeCategoryToForm(fee)}
                      className={`text-left p-3 rounded-xl border transition-colors cursor-pointer space-y-2 ${
                        isSelected
                          ? "border-primary bg-primary/[0.08] shadow-xs ring-1 ring-primary/30"
                          : "border-border/80 bg-card hover:border-primary/40 hover:bg-primary/[0.03]"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-xs font-bold text-foreground truncate">
                          {fee.title}
                        </p>
                        <span className="text-xs font-bold text-primary shrink-0">
                          {currencyFormatter(fee.amount || 0)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2 text-[10px]">
                        <Badge
                          variant="outline"
                          className="text-[9px] font-semibold px-1.5 py-0 bg-muted/60 text-muted-foreground border-border/70"
                        >
                          {fee.frequency}
                        </Badge>
                        {fee.dueDate && (
                          <span className="text-muted-foreground inline-flex items-center gap-1 whitespace-nowrap">
                            <UimCalender className="h-3 w-3 text-primary/70" />
                            Due {new Date(fee.dueDate).toLocaleDateString("en-GB")}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* STEP 3: CATEGORY, DESCRIPTION, AMOUNT & DUE DATE */}
          <div className="rounded-2xl border border-chart-2/20 bg-chart-2/[0.025] p-3.5 sm:p-4 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="h-7 w-7 rounded-lg bg-chart-2/12 text-chart-2 flex items-center justify-center shrink-0">
                  <Receipt className="h-3.5 w-3.5" />
                </span>
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-chart-2">
                    Fee Category &amp; Billing Details
                  </h4>
                  <p className="text-[11px] text-muted-foreground">
                    Confirm category or customize invoice description, amount &amp; due date
                  </p>
                </div>
              </div>
              {selectedFeeObj && (
                <Badge
                  variant="outline"
                  className="text-[10px] font-semibold bg-primary/10 text-primary border-primary/25 shrink-0"
                >
                  Auto-filled from fee
                </Badge>
              )}
            </div>

            <div className="space-y-1.5">
              <Label className="text-[11px] font-semibold text-foreground/85">
                Fee / Fee Category *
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
                    label: `${f.title} (${f.frequency}) — ${currencyFormatter(f.amount || 0)}`,
                  })),
                  { value: "CUSTOM", label: "Custom / Manual Fee Entry" },
                ]}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="sm:col-span-5 space-y-1.5">
                <Label className="text-[11px] font-semibold text-foreground/85 whitespace-nowrap">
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

              <div className="sm:col-span-3 space-y-1.5">
                <Label className="text-[11px] font-semibold text-foreground/85 whitespace-nowrap">
                  Amount (BDT) *
                </Label>
                <Input
                  type="number"
                  min="1"
                  step="0.01"
                  placeholder="e.g. 2500"
                  value={invAmount}
                  onChange={(e) => setInvAmount(e.target.value)}
                  className="h-9 rounded-lg text-xs font-semibold bg-card border-border/80"
                  required
                />
              </div>

              <div className="sm:col-span-4 space-y-1.5">
                <Label className="text-[11px] font-semibold text-foreground/85 whitespace-nowrap">
                  Due Date
                </Label>
                <DatePicker
                  value={invDueDate}
                  onChange={setInvDueDate}
                  placeholder="Select due date"
                  className="h-9 text-xs bg-card border-border/80"
                />
              </div>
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
                <span className="font-bold text-foreground">{selectedInvoice.invoiceNumber}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Student:</span>
                <span className="font-medium text-foreground">{selectedInvoice.student?.user?.name}</span>
              </div>
              <div className="flex justify-between border-t border-border pt-1 font-semibold">
                <span>Due Amount:</span>
                <span className="text-primary text-sm">
                  {currencyFormatter(Number(selectedInvoice.totalAmount) - Number(selectedInvoice.paidAmount))}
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
                className="h-9 rounded-lg px-3.5 text-xs font-medium cursor-pointer bg-primary hover:bg-primary/90 text-primary-foreground"
              >
                {isPaying ? "Recording..." : "Record Payment Receipt"}
              </Button>
            </div>
          </form>
        )}
      </FormDialog>
    </div>
  );
}
