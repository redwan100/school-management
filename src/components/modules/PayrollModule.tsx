"use client";

import { useState } from "react";
import { useAppSelector } from "@/redux/hooks";
import {
  useGetPayrollQuery,
  useGeneratePayrollMutation,
  useDisbursePayrollMutation,
} from "@/redux/api/baseApi";
import {
  Receipt,
  Plus,
  Coins,
  CheckCircle2,
  Calendar,
  Building2,
  CreditCard,
  FileText,
  AlertCircle,
  Download,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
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

export default function PayrollModule() {
  const { activeTenantId, activeTenantName, activeRole } = useAppSelector((state) => state.auth);

  const currentMonth = new Date().getMonth() + 1;
  const currentYear = new Date().getFullYear();

  const [selectedMonth, setSelectedMonth] = useState(currentMonth.toString());
  const [selectedYear, setSelectedYear] = useState(currentYear.toString());
  const [feedback, setFeedback] = useState("");
  const [selectedPayslip, setSelectedPayslip] = useState<any>(null);

  const { data: payrollResponse, isLoading, refetch } = useGetPayrollQuery({
    tenantId: activeTenantId,
    month: Number(selectedMonth),
    year: Number(selectedYear),
  });

  const [generatePayroll, { isLoading: isGenerating }] = useGeneratePayrollMutation();
  const [disbursePayroll, { isLoading: isDisbursing }] = useDisbursePayrollMutation();

  const payrolls = payrollResponse?.data || [];

  const totalPayrollAmount = payrolls.reduce((acc: number, curr: any) => acc + Number(curr.netSalary), 0);
  const paidCount = payrolls.filter((p: any) => p.status === "PAID").length;
  const pendingCount = payrolls.filter((p: any) => p.status !== "PAID").length;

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
    } catch (err: any) {
      setFeedback(err?.data?.message || "Failed to generate payroll.");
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
    } catch (err: any) {
      setFeedback(err?.data?.message || "Failed to disburse salary.");
    }
  };

  return (
    <div className="space-y-6">
      <DashboardBanner
        badgeText="HR & Compensation"
        title="Faculty & Staff Payroll Management"
        description={`Calculate monthly institutional salaries, disburse compensation, and export digital payslips for ${activeTenantName}.`}
        buttonText={activeRole === "TEACHER" ? undefined : "Generate Monthly Payroll"}
        onButtonClick={activeRole === "TEACHER" ? undefined : handleGenerate}
      />

      {/* Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          title="Total Monthly Payroll"
          value={`৳${totalPayrollAmount.toLocaleString()}`}
          description="Net staff compensation"
          icon={Coins}
        />
        <MetricCard
          title="Disbursed Payslips"
          value={paidCount.toString()}
          description="Transferred via EFT/Bank"
          icon={CheckCircle2}
        />
        <MetricCard
          title="Pending Dues"
          value={pendingCount.toString()}
          description="Awaiting disbursement"
          icon={CreditCard}
        />
        <MetricCard
          title="Payroll Period"
          value={`Month ${selectedMonth}/${selectedYear}`}
          description="Active processing cycle"
          icon={Calendar}
        />
      </div>

      {/* Filter and Action Bar */}
      <Card className="rounded-xl border border-border bg-card p-4 shadow-xs">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="space-y-1">
              <Label>Select Month</Label>
              <NativeSelect
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
              >
                {[...Array(12)].map((_, i) => (
                  <option key={i + 1} value={i + 1}>
                    {new Date(2026, i, 1).toLocaleString("default", { month: "long" })}
                  </option>
                ))}
              </NativeSelect>
            </div>

            <div className="space-y-1">
              <Label>Select Year</Label>
              <NativeSelect
                value={selectedYear}
                onChange={(e) => setSelectedYear(e.target.value)}
              >
                <option value="2026">2026</option>
                <option value="2027">2027</option>
              </NativeSelect>
            </div>
          </div>

          {activeRole !== "TEACHER" && (
            <Button
              size="sm"
              onClick={handleGenerate}
              disabled={isGenerating}
              className="h-9 rounded-lg px-3.5 text-xs font-medium cursor-pointer bg-primary text-primary-foreground hover:bg-primary/90 self-end sm:self-center"
            >
              <Plus className="h-3.5 w-3.5 mr-1.5" />
              {isGenerating ? "Processing..." : "Generate Roster Payroll"}
            </Button>
          )}
        </div>

        {feedback && (
          <div className={`mt-3 p-3 rounded-lg text-xs font-medium flex items-center gap-2 ${
            feedback.includes("success") || feedback.includes("disbursed") || feedback.includes("Generated")
              ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20"
              : "bg-destructive/10 text-destructive border border-destructive/20"
          }`}>
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{feedback}</span>
          </div>
        )}
      </Card>

      {/* Payroll Records Table */}
      <Card className="rounded-xl border border-border bg-card shadow-xs">
        <CardHeader className="pb-3 border-b border-border flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-base font-semibold text-foreground">
              Institutional Salary Ledger
            </CardTitle>
            <CardDescription className="text-xs text-muted-foreground">
              Salary breakdowns, allowances, tax deductions, and payment clearance for {selectedMonth}/{selectedYear}.
            </CardDescription>
          </div>
          <Badge variant="outline" className="rounded-md px-2 py-0.5 text-[11px] font-mono">
            {payrolls.length} Payslips
          </Badge>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader className="bg-muted/40">
                <TableRow className="border-b border-border hover:bg-transparent">
                  <TableHead className="text-xs font-semibold text-muted-foreground">Employee Name</TableHead>
                  <TableHead className="text-xs font-semibold text-muted-foreground">Department</TableHead>
                  <TableHead className="text-xs font-semibold text-muted-foreground">Base Salary</TableHead>
                  <TableHead className="text-xs font-semibold text-muted-foreground">Allowances</TableHead>
                  <TableHead className="text-xs font-semibold text-muted-foreground">Deductions</TableHead>
                  <TableHead className="text-xs font-semibold text-muted-foreground">Net Payable</TableHead>
                  <TableHead className="text-xs font-semibold text-muted-foreground">Status</TableHead>
                  <TableHead className="text-xs font-semibold text-muted-foreground text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center py-8 text-xs text-muted-foreground">
                      Loading staff payroll records...
                    </TableCell>
                  </TableRow>
                ) : payrolls.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center py-8 text-xs text-muted-foreground">
                      No payroll records generated for this period yet. Click &quot;Generate Roster Payroll&quot; above.
                    </TableCell>
                  </TableRow>
                ) : (
                  payrolls.map((p: any) => (
                    <TableRow key={p.id} className="border-b border-border/50 hover:bg-muted/30">
                      <TableCell>
                        <div className="font-semibold text-xs text-foreground">
                          {p.staff?.user?.name || "Faculty Member"}
                        </div>
                        <div className="text-[10px] text-muted-foreground font-mono">
                          ID: {p.staff?.employeeId || "EMP-001"}
                        </div>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {p.staff?.department?.name || "Academic Department"}
                      </TableCell>
                      <TableCell className="font-mono text-xs text-foreground">
                        ৳{Number(p.baseSalary).toLocaleString()}
                      </TableCell>
                      <TableCell className="font-mono text-xs text-emerald-600 dark:text-emerald-400">
                        +৳{Number(p.allowances).toLocaleString()}
                      </TableCell>
                      <TableCell className="font-mono text-xs text-destructive">
                        -৳{Number(p.deductions).toLocaleString()}
                      </TableCell>
                      <TableCell className="font-mono text-xs font-bold text-foreground">
                        ৳{Number(p.netSalary).toLocaleString()}
                      </TableCell>
                      <TableCell>
                        <Badge
                          className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                            p.status === "PAID"
                              ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30"
                              : "bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30"
                          }`}
                        >
                          {p.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setSelectedPayslip(p)}
                            className="h-8 rounded-lg px-2.5 text-xs font-medium cursor-pointer"
                          >
                            <FileText className="h-3 w-3 mr-1" />
                            Payslip
                          </Button>
                          {activeRole !== "TEACHER" && p.status !== "PAID" && (
                            <Button
                              size="sm"
                              onClick={() => handleDisburse(p.id)}
                              disabled={isDisbursing}
                              className="h-8 rounded-lg px-2.5 text-xs font-medium cursor-pointer bg-primary text-primary-foreground hover:bg-primary/90"
                            >
                              Disburse
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Official Payslip Modal */}
      <FormDialog
        open={Boolean(selectedPayslip)}
        onOpenChange={(open) => !open && setSelectedPayslip(null)}
        title="Official Salary Slip"
        description={`${activeTenantName} • Computer-generated electronic payroll record.`}
        icon={FileText}
        badgeText={selectedPayslip?.status}
        maxWidth="md"
      >
        {selectedPayslip && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-2 p-3 rounded-lg bg-muted/40 border border-border">
              <div>
                <span className="text-[10px] text-muted-foreground uppercase font-semibold">Employee</span>
                <p className="font-semibold text-foreground">{selectedPayslip.staff?.user?.name}</p>
              </div>
              <div>
                <span className="text-[10px] text-muted-foreground uppercase font-semibold">Employee ID</span>
                <p className="font-mono text-foreground">{selectedPayslip.staff?.employeeId}</p>
              </div>
              <div className="pt-2">
                <span className="text-[10px] text-muted-foreground uppercase font-semibold">Department</span>
                <p className="text-foreground">{selectedPayslip.staff?.department?.name || "Faculty"}</p>
              </div>
              <div className="pt-2">
                <span className="text-[10px] text-muted-foreground uppercase font-semibold">Pay Period</span>
                <p className="text-foreground">Month {selectedPayslip.payrollMonth}/{selectedPayslip.payrollYear}</p>
              </div>
            </div>

            <div className="space-y-2 border border-border rounded-lg p-3">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Basic Pay:</span>
                <span className="font-mono font-medium">৳{Number(selectedPayslip.baseSalary).toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                <span>Allowances (Medical/House Rent):</span>
                <span className="font-mono">+৳{Number(selectedPayslip.allowances).toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-destructive">
                <span>Deductions (Tax/Provident Fund):</span>
                <span className="font-mono">-৳{Number(selectedPayslip.deductions).toLocaleString()}</span>
              </div>
              <div className="border-t border-border pt-2 flex justify-between font-bold text-sm text-foreground">
                <span>Net Salary Payable:</span>
                <span className="font-mono text-primary">৳{Number(selectedPayslip.netSalary).toLocaleString()}</span>
              </div>
            </div>

            <p className="text-[10px] text-muted-foreground text-center">
              Computer-generated electronic payroll record. Authenticated by SaaS Institutional Finance.
            </p>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-border/80">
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
                onClick={() => window.print()}
                className="h-9 rounded-lg px-3.5 text-xs font-medium cursor-pointer bg-primary text-primary-foreground hover:bg-primary/90"
              >
                <Download className="h-3.5 w-3.5 mr-1.5" />
                Print / Save PDF
              </Button>
            </div>
          </div>
        )}
      </FormDialog>
    </div>
  );
}
