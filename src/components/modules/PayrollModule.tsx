"use client";

import { useState, useMemo } from "react";
import toast from "react-hot-toast";
import { useAppSelector } from "@/redux/hooks";
import {
  useGetPayrollQuery,
  useGeneratePayrollMutation,
  useDisbursePayrollMutation,
  useUpdatePayrollMutation,
} from "@/redux/api/baseApi";
import {
  Plus,
  Coins,
  CheckCircle2,
  CreditCard,
  FileText,
  AlertCircle,
  Search,
  SlidersHorizontal,
  X,
  Wallet,
  MoreVertical,
} from "lucide-react";
import { WithiconsEditDuo } from "@/components/icons/EditDuoIcon";
import { KubaiDuotonePrinter } from "@/components/icons/PrinterDuoIcon";
import { UimCalender } from "@/components/icons/UimCalenderIcon";
import { currencyFormatter } from "@/utils/currencyFormatter";
import {
  printPayrollPayslips,
  type PrintablePayrollRecord,
} from "@/lib/print-payroll-payslips";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ShadcnSelect, FormSwitch } from "@/components/ui/form-field";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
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
  const clean = (name || "").trim();
  if (!clean) return "FM";
  return clean
    .split(/\s+/)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function getApiErrorMessage(err: unknown, fallback: string): string {
  if (err && typeof err === "object" && "data" in err) {
    const data = (err as { data?: { message?: string } }).data;
    if (data?.message) return data.message;
  }
  return fallback;
}

export default function PayrollModule() {
  const { activeTenantId, activeTenantName, activeRole } = useAppSelector((state) => state.auth);
  const canManagePayroll =
    activeRole === "SUPER_ADMIN" || activeRole === "SCHOOL_ADMIN" || activeRole === "ACCOUNTANT";

  const currentMonth = new Date().getMonth() + 1;
  const currentYear = new Date().getFullYear();

  const [selectedMonth, setSelectedMonth] = useState(currentMonth.toString());
  const [selectedYear, setSelectedYear] = useState(currentYear.toString());
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [feedback, setFeedback] = useState("");
  const [selectedPayslip, setSelectedPayslip] = useState<PrintablePayrollRecord | null>(null);
  const [openActionRowId, setOpenActionRowId] = useState<string | null>(null);

  // Edit Salary Modal State
  const [editingPayroll, setEditingPayroll] = useState<PrintablePayrollRecord | null>(null);
  const [editBaseSalary, setEditBaseSalary] = useState("");
  const [editAllowances, setEditAllowances] = useState("");
  const [editDeductions, setEditDeductions] = useState("");
  const [syncStaffBaseSalary, setSyncStaffBaseSalary] = useState(true);
  const [editFeedback, setEditFeedback] = useState("");

  const { data: payrollResponse, isLoading, refetch } = useGetPayrollQuery({
    tenantId: activeTenantId,
    month: Number(selectedMonth),
    year: Number(selectedYear),
  });

  const [generatePayroll, { isLoading: isGenerating }] = useGeneratePayrollMutation();
  const [disbursePayroll, { isLoading: isDisbursing }] = useDisbursePayrollMutation();
  const [updatePayroll, { isLoading: isUpdating }] = useUpdatePayrollMutation();

  const payrolls: PrintablePayrollRecord[] = useMemo(
    () => (Array.isArray(payrollResponse?.data) ? payrollResponse.data : []),
    [payrollResponse]
  );

  const filteredPayrolls = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return payrolls.filter((p) => {
      if (statusFilter !== "ALL" && p.status !== statusFilter) return false;
      if (q) {
        const sName = (p.staff?.user?.name || "").toLowerCase();
        const sEmpId = (p.staff?.employeeId || "").toLowerCase();
        const sDept = (p.staff?.department?.name || "").toLowerCase();
        if (!sName.includes(q) && !sEmpId.includes(q) && !sDept.includes(q)) return false;
      }
      return true;
    });
  }, [payrolls, searchQuery, statusFilter]);

  const hasActiveFilters = Boolean(searchQuery.trim()) || statusFilter !== "ALL";

  const totalPayrollAmount = payrolls.reduce(
    (acc: number, curr) => acc + Number(curr.netSalary || 0),
    0
  );
  const paidCount = payrolls.filter((p) => p.status === "PAID").length;
  const pendingCount = payrolls.filter((p) => p.status !== "PAID").length;

  const computedNetPreview = Math.max(
    0,
    (Number(editBaseSalary) || 0) + (Number(editAllowances) || 0) - (Number(editDeductions) || 0)
  );

  const handleGenerate = async () => {
    try {
      const res = await generatePayroll({
        month: Number(selectedMonth),
        year: Number(selectedYear),
        tenantId: activeTenantId || "ideal-school",
      }).unwrap();

      if (res?.success) {
        setFeedback(res.message || "Payroll generated successfully!");
        refetch();
        setTimeout(() => setFeedback(""), 3000);
      }
    } catch (err: unknown) {
      setFeedback(getApiErrorMessage(err, "Failed to generate payroll."));
    }
  };

  const handleDisburse = async (payrollId: string) => {
    try {
      const res = await disbursePayroll({
        payrollId,
        paymentMethod: "BANK_TRANSFER",
        tenantId: activeTenantId || "ideal-school",
      }).unwrap();

      if (res?.success) {
        setFeedback("Salary disbursed and payslip marked PAID!");
        refetch();
        setTimeout(() => setFeedback(""), 3000);
      }
    } catch (err: unknown) {
      setFeedback(getApiErrorMessage(err, "Failed to disburse salary."));
    }
  };

  const handleOpenEditSalary = (p: PrintablePayrollRecord) => {
    setEditingPayroll(p);
    setEditBaseSalary(String(Number(p.baseSalary || 0)));
    setEditAllowances(String(Number(p.allowances || 0)));
    setEditDeductions(String(Number(p.deductions || 0)));
    setSyncStaffBaseSalary(true);
    setEditFeedback("");
  };

  const handlePrintAllPayslips = () => {
    if (filteredPayrolls.length === 0) {
      toast.error("No payslips available to print for the current filter.");
      return;
    }
    printPayrollPayslips(filteredPayrolls, activeTenantName || "Institutional School");
  };

  const handlePrintSinglePayslip = (record: PrintablePayrollRecord | null) => {
    if (!record) return;
    printPayrollPayslips([record], activeTenantName || "Institutional School");
  };

  const handleSaveSalaryEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPayroll) return;

    const base = Number(editBaseSalary);
    const allow = Number(editAllowances);
    const ded = Number(editDeductions);

    if (
      !Number.isFinite(base) ||
      !Number.isFinite(allow) ||
      !Number.isFinite(ded) ||
      base < 0 ||
      allow < 0 ||
      ded < 0
    ) {
      setEditFeedback("Please enter valid non-negative numeric amounts.");
      return;
    }

    try {
      const res = await updatePayroll({
        payrollId: editingPayroll.id,
        baseSalary: base,
        allowances: allow,
        deductions: ded,
        syncStaffBaseSalary,
      }).unwrap();

      if (res?.success) {
        setEditFeedback(res.message || "Salary updated successfully!");
        setFeedback(res.message || "Salary updated successfully!");
        refetch();
        setTimeout(() => {
          setEditingPayroll(null);
          setEditFeedback("");
        }, 900);
        setTimeout(() => setFeedback(""), 3500);
      }
    } catch (err: unknown) {
      setEditFeedback(getApiErrorMessage(err, "Failed to update salary."));
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in-50 duration-200">
      <DashboardBanner
        badgeText="HR & Compensation"
        badgeSubtext={activeTenantName}
        title="Faculty & Staff Payroll Management"
        description={`Calculate monthly institutional salaries, edit salary structures, disburse compensation, and export digital payslips for ${activeTenantName}.`}
        actions={
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={filteredPayrolls.length === 0}
            onClick={handlePrintAllPayslips}
            className="h-9 rounded-lg px-3.5 text-xs font-semibold gap-1.5 cursor-pointer bg-card border-primary/25 text-primary hover:bg-primary/10 shadow-2xs disabled:opacity-50 print:hidden"
          >
            <KubaiDuotonePrinter className="h-4 w-4" />
            Print All Payslips ({filteredPayrolls.length})
          </Button>
        }
        buttonText={canManagePayroll ? "Generate Monthly Payroll" : undefined}
        onButtonClick={canManagePayroll ? handleGenerate : undefined}
      />

      {/* Variable-Color Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          title="Total Monthly Payroll"
          value={currencyFormatter(totalPayrollAmount)}
          description="Net staff compensation"
          icon={Coins}
          iconColor="text-primary"
          iconBg="bg-primary/15"
          accentClass="border-t-2 border-t-primary bg-gradient-to-br from-primary/[0.06] to-card"
        />
        <MetricCard
          title="Disbursed Payslips"
          value={paidCount.toString()}
          description="Transferred via EFT/Bank"
          icon={CheckCircle2}
          iconColor="text-chart-2"
          iconBg="bg-chart-2/15"
          accentClass="border-t-2 border-t-chart-2 bg-gradient-to-br from-chart-2/[0.06] to-card"
        />
        <MetricCard
          title="Pending Dues"
          value={pendingCount.toString()}
          description="Awaiting disbursement"
          icon={CreditCard}
          iconColor="text-chart-4"
          iconBg="bg-chart-4/15"
          accentClass="border-t-2 border-t-chart-4 bg-gradient-to-br from-chart-4/[0.06] to-card"
        />
        <MetricCard
          title="Payroll Period"
          value={`Month ${selectedMonth}/${selectedYear}`}
          description="Active processing cycle"
          icon={UimCalender}
          iconColor="text-chart-5"
          iconBg="bg-chart-5/15"
          accentClass="border-t-2 border-t-chart-5 bg-gradient-to-br from-chart-5/[0.06] to-card"
        />
      </div>

      {/* Filter and Action Bar */}
      <Card className="rounded-xl border border-primary/20 bg-gradient-to-r from-primary/[0.04] via-card to-chart-5/[0.04] p-4 shadow-xs space-y-3">
        <div className="flex flex-col lg:flex-row items-stretch lg:items-end justify-between gap-3">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 flex-1 items-end">
            <div className="sm:col-span-3 space-y-1.5">
              <Label className="text-[11px] font-semibold text-foreground/85">Select Month</Label>
              <ShadcnSelect
                value={selectedMonth}
                onValueChange={setSelectedMonth}
                className="bg-card border-border/80"
                options={[...Array(12)].map((_, i) => ({
                  value: String(i + 1),
                  label: new Date(2026, i, 1).toLocaleString("default", { month: "long" }),
                }))}
              />
            </div>

            <div className="sm:col-span-2 space-y-1.5">
              <Label className="text-[11px] font-semibold text-foreground/85">Select Year</Label>
              <ShadcnSelect
                value={selectedYear}
                onValueChange={setSelectedYear}
                className="bg-card border-border/80"
                options={[
                  { value: "2026", label: "2026" },
                  { value: "2027", label: "2027" },
                ]}
              />
            </div>

            <div className="sm:col-span-4 space-y-1.5">
              <Label className="text-[11px] font-semibold text-foreground/85">
                Search Employee
              </Label>
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-primary" />
                <Input
                  placeholder="Search name, Emp ID, or department..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="h-9 pl-8 text-xs bg-card border-border/80"
                />
              </div>
            </div>

            <div className="sm:col-span-3 space-y-1.5">
              <Label className="text-[11px] font-semibold text-foreground/85">Status Filter</Label>
              <div className="flex items-center gap-2">
                <div className="h-7 w-7 rounded-md bg-chart-5/15 text-chart-5 flex items-center justify-center shrink-0">
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                </div>
                <div className="flex-1 min-w-0">
                  <ShadcnSelect
                    value={statusFilter}
                    onValueChange={setStatusFilter}
                    className="bg-card border-border/80"
                    options={[
                      { value: "ALL", label: "All Status" },
                      { value: "DRAFT", label: "DRAFT (Pending)" },
                      { value: "PAID", label: "PAID (Disbursed)" },
                    ]}
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0 print:hidden">
            {hasActiveFilters && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setSearchQuery("");
                  setStatusFilter("ALL");
                }}
                className="h-9 px-3 text-xs font-medium gap-1 bg-card hover:bg-destructive/10 hover:text-destructive hover:border-destructive/30 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
                Reset
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={filteredPayrolls.length === 0}
              onClick={handlePrintAllPayslips}
              className="h-9 rounded-lg px-3.5 text-xs font-semibold gap-1.5 cursor-pointer bg-card border-primary/25 text-primary hover:bg-primary/10 shadow-2xs disabled:opacity-50"
            >
              <KubaiDuotonePrinter className="h-4 w-4" />
              Print All ({filteredPayrolls.length})
            </Button>
            {canManagePayroll && (
              <Button
                size="sm"
                onClick={handleGenerate}
                disabled={isGenerating}
                className="h-9 rounded-lg px-4 text-xs font-semibold cursor-pointer bg-primary text-primary-foreground hover:bg-primary/90"
              >
                <Plus className="h-3.5 w-3.5 mr-1.5" />
                {isGenerating ? "Processing..." : "Generate Roster Payroll"}
              </Button>
            )}
          </div>
        </div>

        {feedback && (
          <div
            className={`p-3 rounded-lg text-xs font-medium flex items-center gap-2 ${
              feedback.includes("success") ||
              feedback.includes("disbursed") ||
              feedback.includes("Generated") ||
              feedback.includes("Updated")
                ? "bg-chart-2/12 text-chart-2 border border-chart-2/30"
                : "bg-destructive/10 text-destructive border border-destructive/25"
            }`}
          >
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{feedback}</span>
          </div>
        )}
      </Card>

      {/* Colorful Payroll Records Table */}
      <Card className="rounded-xl border border-border bg-card shadow-xs overflow-hidden">
        <CardHeader className="pb-3.5 border-b border-border bg-gradient-to-r from-primary/[0.06] via-card to-chart-2/[0.06] flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-base font-bold text-foreground">
              Institutional Salary Ledger
            </CardTitle>
            <CardDescription className="text-xs text-muted-foreground">
              Salary breakdowns, allowances, tax deductions, salary edits, and payment clearance for{" "}
              {selectedMonth}/{selectedYear}.
            </CardDescription>
          </div>
          <Badge
            variant="outline"
            className="rounded-md px-2.5 py-0.5 text-[11px] bg-primary/12 text-primary border-primary/25"
          >
            {filteredPayrolls.length} / {payrolls.length} Payslips
          </Badge>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader className="bg-gradient-to-r from-primary/[0.08] via-muted/60 to-chart-5/[0.08]">
                <TableRow className="border-b border-border hover:bg-transparent">
                  <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80 pl-5 w-[74px] text-center">
                    Actions
                  </TableHead>
                  <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80">
                    Employee Name
                  </TableHead>
                  <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80">
                    Department
                  </TableHead>
                  <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80">
                    Base Salary
                  </TableHead>
                  <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80">
                    Allowances
                  </TableHead>
                  <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80">
                    Deductions
                  </TableHead>
                  <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80">
                    Net Payable
                  </TableHead>
                  <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80 pr-5">
                    Status
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow>
                    <TableCell
                      colSpan={8}
                      className="text-center py-10 text-xs text-muted-foreground"
                    >
                      Loading staff payroll records...
                    </TableCell>
                  </TableRow>
                ) : filteredPayrolls.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={8}
                      className="text-center py-10 text-xs text-muted-foreground"
                    >
                      {payrolls.length === 0
                        ? 'No payroll records generated for this period yet. Click "Generate Roster Payroll" above.'
                        : "No payroll records match the current search or status filter."}
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredPayrolls.map((p, idx: number) => {
                    const empName = p.staff?.user?.name || "Faculty Member";
                    const empId = p.staff?.employeeId || "EMP-001";
                    const isMenuOpen = openActionRowId === p.id;
                    return (
                      <TableRow
                        key={p.id}
                        className={`border-b border-border/50 transition-colors hover:bg-primary/[0.04] ${
                          idx % 2 === 1 ? "bg-muted/20" : "bg-card"
                        }`}
                      >
                        <TableCell className="py-3 pl-5 text-center">
                          <Popover
                            open={isMenuOpen}
                            onOpenChange={(open) => setOpenActionRowId(open ? p.id : null)}
                          >
                            <PopoverTrigger
                              render={
                                <button
                                  type="button"
                                  aria-label={`Actions for ${empName}`}
                                  title="Payroll actions"
                                  className={cn(
                                    "h-8 w-8 rounded-full border inline-flex items-center justify-center transition-colors duration-150 cursor-pointer shadow-2xs mx-auto",
                                    isMenuOpen
                                      ? "bg-primary text-primary-foreground border-primary shadow-sm"
                                      : "bg-card border-border/90 text-muted-foreground hover:bg-primary/10 hover:border-primary/40 hover:text-primary"
                                  )}
                                >
                                  <MoreVertical className="h-4 w-4" />
                                </button>
                              }
                            />
                            <PopoverContent
                              align="start"
                              sideOffset={8}
                              className="w-64 p-0 overflow-hidden rounded-2xl border border-border/90 bg-popover/95 backdrop-blur-xl shadow-xl text-left"
                            >
                              <div className="px-3.5 py-2.5 bg-gradient-to-r from-primary/10 via-muted/40 to-transparent border-b border-border/80 space-y-1">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-[10px] font-bold uppercase tracking-wider text-primary">
                                    Payroll Actions
                                  </span>
                                  <Badge
                                    variant="outline"
                                    className="text-[9px] px-1.5 py-0 font-semibold bg-card text-foreground"
                                  >
                                    {empId}
                                  </Badge>
                                </div>
                                <div className="flex items-center justify-between gap-2">
                                  <p className="text-xs font-semibold text-foreground truncate">
                                    {empName}
                                  </p>
                                  <Badge
                                    variant="outline"
                                    className={`text-[9px] px-1.5 py-0 font-semibold shrink-0 ${
                                      p.status === "PAID"
                                        ? "bg-chart-2/15 text-chart-2 border-chart-2/30"
                                        : "bg-chart-4/15 text-chart-4 border-chart-4/30"
                                    }`}
                                  >
                                    {p.status}
                                  </Badge>
                                </div>
                              </div>

                              <div className="p-1.5 space-y-0.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenActionRowId(null);
                                    setSelectedPayslip(p);
                                  }}
                                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left hover:bg-primary/10 transition-colors cursor-pointer"
                                >
                                  <div className="h-7 w-7 rounded-lg bg-primary/12 text-primary flex items-center justify-center shrink-0">
                                    <FileText className="h-3.5 w-3.5" />
                                  </div>
                                  <div className="min-w-0">
                                    <p className="text-xs font-semibold text-foreground">
                                      View Payslip
                                    </p>
                                    <p className="text-[10px] text-muted-foreground truncate">
                                      Inspect breakdown ({currencyFormatter(p.netSalary)})
                                    </p>
                                  </div>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenActionRowId(null);
                                    handlePrintSinglePayslip(p);
                                  }}
                                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left hover:bg-chart-3/10 transition-colors cursor-pointer"
                                >
                                  <div className="h-7 w-7 rounded-lg bg-chart-3/12 text-chart-3 flex items-center justify-center shrink-0">
                                    <KubaiDuotonePrinter className="h-3.5 w-3.5" />
                                  </div>
                                  <div className="min-w-0">
                                    <p className="text-xs font-semibold text-foreground">
                                      Print Payslip
                                    </p>
                                    <p className="text-[10px] text-muted-foreground truncate">
                                      Print clean A4 salary slip / PDF
                                    </p>
                                  </div>
                                </button>

                                {canManagePayroll && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpenActionRowId(null);
                                      handleOpenEditSalary(p);
                                    }}
                                    className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left hover:bg-chart-5/10 transition-colors cursor-pointer"
                                  >
                                    <div className="h-7 w-7 rounded-lg bg-chart-5/12 flex items-center justify-center shrink-0">
                                      <WithiconsEditDuo className="h-3.5 w-3.5" />
                                    </div>
                                    <div className="min-w-0">
                                      <p className="text-xs font-semibold text-foreground">
                                        Edit Salary
                                      </p>
                                      <p className="text-[10px] text-muted-foreground truncate">
                                        Base pay, allowances &amp; deductions
                                      </p>
                                    </div>
                                  </button>
                                )}

                                {canManagePayroll && p.status !== "PAID" && (
                                  <div className="pt-1.5 mt-1 border-t border-border/70">
                                    <button
                                      type="button"
                                      disabled={isDisbursing}
                                      onClick={() => {
                                        setOpenActionRowId(null);
                                        handleDisburse(p.id);
                                      }}
                                      className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left hover:bg-chart-2/12 transition-colors cursor-pointer disabled:opacity-50"
                                    >
                                      <div className="h-7 w-7 rounded-lg bg-chart-2/15 text-chart-2 flex items-center justify-center shrink-0">
                                        <CheckCircle2 className="h-3.5 w-3.5" />
                                      </div>
                                      <div className="min-w-0">
                                        <p className="text-xs font-semibold text-chart-2">
                                          Disburse Salary
                                        </p>
                                        <p className="text-[10px] text-muted-foreground truncate">
                                          Transfer via EFT/Bank &amp; mark PAID
                                        </p>
                                      </div>
                                    </button>
                                  </div>
                                )}
                              </div>
                            </PopoverContent>
                          </Popover>
                        </TableCell>
                        <TableCell className="py-3">
                          <div className="flex items-center gap-2.5">
                            <div className="h-8 w-8 rounded-full bg-gradient-to-br from-primary/20 to-chart-5/20 text-primary border border-primary/25 font-bold text-[11px] flex items-center justify-center shrink-0">
                              {getInitials(empName)}
                            </div>
                            <div className="min-w-0">
                              <div className="font-semibold text-xs text-foreground truncate">
                                {empName}
                              </div>
                              <Badge
                                variant="outline"
                                className="mt-0.5 text-[10px] px-1.5 py-0 bg-chart-3/10 text-chart-3 border-chart-3/25"
                              >
                                {empId}
                              </Badge>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="py-3">
                          <Badge
                            variant="outline"
                            className="text-[11px] font-medium bg-chart-5/10 text-chart-5 border-chart-5/25"
                          >
                            {p.staff?.department?.name || "Academic Department"}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-xs font-medium text-foreground py-3">
                          {currencyFormatter(p.baseSalary)}
                        </TableCell>
                        <TableCell className="py-3">
                          <Badge
                            variant="outline"
                            className="text-[11px] font-semibold bg-chart-2/12 text-chart-2 border-chart-2/25"
                          >
                            +{currencyFormatter(p.allowances)}
                          </Badge>
                        </TableCell>
                        <TableCell className="py-3">
                          <Badge
                            variant="outline"
                            className="text-[11px] font-semibold bg-destructive/10 text-destructive border-destructive/25"
                          >
                            -{currencyFormatter(p.deductions)}
                          </Badge>
                        </TableCell>
                        <TableCell className="py-3">
                          <Badge
                            variant="outline"
                            className="text-xs font-bold bg-primary/12 text-primary border-primary/25"
                          >
                            {currencyFormatter(p.netSalary)}
                          </Badge>
                        </TableCell>
                        <TableCell className="py-3 pr-5">
                          <Badge
                            variant="outline"
                            className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                              p.status === "PAID"
                                ? "bg-chart-2/15 text-chart-2 border-chart-2/30"
                                : "bg-chart-4/15 text-chart-4 border-chart-4/30"
                            }`}
                          >
                            {p.status}
                          </Badge>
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

      {/* Edit Salary Breakdown Modal */}
      <FormDialog
        open={Boolean(editingPayroll)}
        onOpenChange={(open) => {
          if (!open) {
            setEditingPayroll(null);
            setEditFeedback("");
          }
        }}
        title="Edit Employee Salary & Payslip"
        description="Adjust base salary, allowances, and tax/PF deductions for this payroll period."
        icon={Wallet}
        badgeText={editingPayroll?.status || "DRAFT"}
        maxWidth="xl"
        footer={
          <div className="flex items-center justify-end gap-2 w-full">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setEditingPayroll(null)}
              className="h-9 rounded-lg px-4 text-xs font-medium cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form="edit-salary-form"
              size="sm"
              disabled={isUpdating}
              className="h-9 rounded-lg px-5 text-xs font-semibold cursor-pointer bg-primary text-primary-foreground hover:bg-primary/90 shadow-xs"
            >
              {isUpdating ? "Saving..." : "Save Salary Changes"}
            </Button>
          </div>
        }
      >
        {editingPayroll && (
          <form id="edit-salary-form" onSubmit={handleSaveSalaryEdit} className="space-y-4">
            {editFeedback && (
              <div
                className={`p-3 rounded-lg text-xs font-medium flex items-center gap-2 ${
                  editFeedback.includes("Updated") || editFeedback.includes("success")
                    ? "bg-chart-2/12 text-chart-2 border border-chart-2/30"
                    : "bg-destructive/10 text-destructive border border-destructive/25"
                }`}
              >
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{editFeedback}</span>
              </div>
            )}

            <div className="p-4 rounded-xl border border-primary/25 bg-gradient-to-r from-primary/[0.06] via-card to-chart-5/[0.06] flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="h-10 w-10 rounded-full bg-gradient-to-br from-primary/20 to-chart-5/20 text-primary border border-primary/25 font-bold text-xs flex items-center justify-center shrink-0">
                  {getInitials(editingPayroll.staff?.user?.name)}
                </div>
                <div className="min-w-0 space-y-0.5">
                  <p className="font-bold text-sm text-foreground truncate">
                    {editingPayroll.staff?.user?.name || "Faculty Member"}
                  </p>
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                    <span className="px-1.5 py-0.5 rounded bg-chart-3/12 text-chart-3 font-semibold">
                      {editingPayroll.staff?.employeeId}
                    </span>
                    <span>&bull;</span>
                    <span>
                      Period: Month {editingPayroll.payrollMonth}/{editingPayroll.payrollYear}
                    </span>
                  </div>
                </div>
              </div>
              <Badge
                variant="outline"
                className="text-[11px] font-semibold bg-chart-5/12 text-chart-5 border-chart-5/25 shrink-0"
              >
                {editingPayroll.staff?.department?.name || "Faculty"}
              </Badge>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div className="p-3.5 rounded-xl border border-primary/25 bg-primary/[0.04] flex flex-col justify-between gap-2.5">
                <div className="space-y-0.5">
                  <Label className="text-[11px] font-bold uppercase tracking-wider text-primary whitespace-nowrap">
                    Base Salary (৳)
                  </Label>
                  <p className="text-[10px] text-muted-foreground">Monthly basic pay</p>
                </div>
                <div className="relative">
                  <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-primary">
                    ৳
                  </span>
                  <Input
                    type="number"
                    min={0}
                    step="1"
                    value={editBaseSalary}
                    onChange={(e) => setEditBaseSalary(e.target.value)}
                    className="h-9 pl-7 text-xs font-semibold bg-card border-border/80"
                    required
                  />
                </div>
              </div>

              <div className="p-3.5 rounded-xl border border-chart-2/25 bg-chart-2/[0.05] flex flex-col justify-between gap-2.5">
                <div className="space-y-0.5">
                  <Label className="text-[11px] font-bold uppercase tracking-wider text-chart-2 whitespace-nowrap">
                    Allowances (+৳)
                  </Label>
                  <p className="text-[10px] text-muted-foreground">Medical &amp; house rent</p>
                </div>
                <div className="relative">
                  <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-chart-2">
                    +
                  </span>
                  <Input
                    type="number"
                    min={0}
                    step="1"
                    value={editAllowances}
                    onChange={(e) => setEditAllowances(e.target.value)}
                    className="h-9 pl-6 text-xs font-semibold bg-card border-border/80 focus-visible:border-chart-2 focus-visible:ring-chart-2/25"
                    required
                  />
                </div>
              </div>

              <div className="p-3.5 rounded-xl border border-destructive/25 bg-destructive/[0.04] flex flex-col justify-between gap-2.5">
                <div className="space-y-0.5">
                  <Label className="text-[11px] font-bold uppercase tracking-wider text-destructive whitespace-nowrap">
                    Deductions (-৳)
                  </Label>
                  <p className="text-[10px] text-muted-foreground">Tax &amp; provident fund</p>
                </div>
                <div className="relative">
                  <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-destructive">
                    &minus;
                  </span>
                  <Input
                    type="number"
                    min={0}
                    step="1"
                    value={editDeductions}
                    onChange={(e) => setEditDeductions(e.target.value)}
                    className="h-9 pl-6 text-xs font-semibold bg-card border-border/80 focus-visible:border-destructive focus-visible:ring-destructive/25"
                    required
                  />
                </div>
              </div>
            </div>

            <div className="p-4 rounded-xl border border-chart-5/25 bg-gradient-to-r from-primary/[0.06] via-card to-chart-5/[0.06] flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                <p className="text-[11px] font-bold uppercase tracking-wider text-foreground/80">
                  Calculated Net Payable
                </p>
                <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                  <span className="text-foreground font-semibold">
                    {currencyFormatter(Number(editBaseSalary) || 0)}
                  </span>
                  <span>+</span>
                  <span className="text-chart-2 font-semibold">
                    {currencyFormatter(Number(editAllowances) || 0)}
                  </span>
                  <span>&minus;</span>
                  <span className="text-destructive font-semibold">
                    {currencyFormatter(Number(editDeductions) || 0)}
                  </span>
                </div>
              </div>
              <div className="px-3.5 py-1.5 rounded-lg bg-primary/12 border border-primary/25">
                <span className="text-xl font-bold text-primary">
                  {currencyFormatter(computedNetPreview)}
                </span>
              </div>
            </div>

            <FormSwitch
              label="Update employee's default base salary"
              description="Also save this revised base salary to their Staff & Faculty profile for future months"
              checked={syncStaffBaseSalary}
              onCheckedChange={setSyncStaffBaseSalary}
            />
          </form>
        )}
      </FormDialog>

      {/* Official Payslip Modal */}
      <FormDialog
        open={Boolean(selectedPayslip)}
        onOpenChange={(open) => !open && setSelectedPayslip(null)}
        title="Official Salary Slip"
        description={`${activeTenantName} • Computer-generated electronic payroll record.`}
        icon={FileText}
        badgeText={selectedPayslip?.status}
        maxWidth="md"
        footer={
          <div className="flex items-center justify-end gap-2 w-full print:hidden">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setSelectedPayslip(null)}
              className="h-9 rounded-lg px-3.5 text-xs font-medium cursor-pointer"
            >
              Close
            </Button>
            <Button
              size="sm"
              onClick={() => handlePrintSinglePayslip(selectedPayslip)}
              className="h-9 rounded-lg px-4 text-xs font-semibold cursor-pointer bg-primary text-primary-foreground hover:bg-primary/90"
            >
              <KubaiDuotonePrinter className="h-4 w-4 mr-1.5" />
              Print / Save PDF
            </Button>
          </div>
        }
      >
        {selectedPayslip && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3 p-3.5 rounded-xl bg-primary/[0.04] border border-primary/20">
              <div>
                <span className="text-[10px] text-muted-foreground uppercase font-semibold">
                  Employee
                </span>
                <p className="font-semibold text-foreground">{selectedPayslip.staff?.user?.name}</p>
              </div>
              <div>
                <span className="text-[10px] text-muted-foreground uppercase font-semibold">
                  Employee ID
                </span>
                <p className="text-primary font-semibold">
                  {selectedPayslip.staff?.employeeId}
                </p>
              </div>
              <div>
                <span className="text-[10px] text-muted-foreground uppercase font-semibold">
                  Department
                </span>
                <p className="text-foreground">
                  {selectedPayslip.staff?.department?.name || "Faculty"}
                </p>
              </div>
              <div>
                <span className="text-[10px] text-muted-foreground uppercase font-semibold">
                  Pay Period
                </span>
                <p className="text-foreground">
                  Month {selectedPayslip.payrollMonth}/{selectedPayslip.payrollYear}
                </p>
              </div>
            </div>

            <div className="space-y-2.5 border border-border rounded-xl p-3.5 bg-card">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Basic Pay:</span>
                <span className="font-semibold text-foreground">
                  {currencyFormatter(selectedPayslip.baseSalary)}
                </span>
              </div>
              <div className="flex justify-between text-chart-2">
                <span>Allowances (Medical/House Rent):</span>
                <span className="font-semibold">
                  +{currencyFormatter(selectedPayslip.allowances)}
                </span>
              </div>
              <div className="flex justify-between text-destructive">
                <span>Deductions (Tax/Provident Fund):</span>
                <span className="font-semibold">
                  -{currencyFormatter(selectedPayslip.deductions)}
                </span>
              </div>
              <div className="border-t border-border pt-2.5 flex justify-between font-bold text-sm text-foreground">
                <span>Net Salary Payable:</span>
                <span className="text-primary">
                  {currencyFormatter(selectedPayslip.netSalary)}
                </span>
              </div>
            </div>

            <p className="text-[10px] text-muted-foreground text-center">
              Computer-generated electronic payroll record. Authenticated by Institutional Finance.
            </p>
          </div>
        )}
      </FormDialog>
    </div>
  );
}
