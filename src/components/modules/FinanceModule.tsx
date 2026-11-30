"use client";

import { useState } from "react";
import { useAppSelector } from "@/redux/hooks";
import {
  useGetInvoicesQuery,
  usePayInvoiceMutation,
  useCreateInvoiceMutation,
  useGetStudentsQuery,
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
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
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

export default function FinanceModule() {
  const { activeTenantId, activeTenantName } = useAppSelector((state) => state.auth);
  const [activeTab, setActiveTab] = useState<"invoices" | "expenses">("invoices");
  const [statusFilter, setStatusFilter] = useState("");

  const { data: invoicesResponse, refetch: refetchInvoices } = useGetInvoicesQuery({
    tenantId: activeTenantId,
    status: statusFilter || undefined,
  });

  const { data: studentsResponse } = useGetStudentsQuery({
    tenantId: activeTenantId,
  });

  const { data: expensesResponse, refetch: refetchExpenses } = useGetExpensesQuery({
    tenantId: activeTenantId,
  });

  const [payInvoice, { isLoading: isPaying }] = usePayInvoiceMutation();
  const [createInvoice, { isLoading: isCreatingInv }] = useCreateInvoiceMutation();
  const [createExpense, { isLoading: isCreatingExp }] = useCreateExpenseMutation();

  // Modals & form state
  const [showCreateInvModal, setShowCreateInvModal] = useState(false);
  const [selectedStudentId, setSelectedStudentId] = useState("");
  const [invAmount, setInvAmount] = useState("4500");
  const [invTitle, setInvTitle] = useState("Monthly Tuition Fee");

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
  const expenses = expensesResponse?.data || [];
  const totalExpenses = expensesResponse?.totalExpense || 0;

  const totalBilled = invoices.reduce((acc: number, inv: any) => acc + Number(inv.totalAmount || 0), 0);
  const totalPaid = invoices.reduce((acc: number, inv: any) => acc + Number(inv.paidAmount || 0), 0);
  const totalDue = Math.max(0, totalBilled - totalPaid);

  const handleCreateInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!invAmount) return;

    try {
      const chosenStudent = selectedStudentId || students[0]?.id;
      const res = await createInvoice({
        studentId: chosenStudent,
        subTotal: Number(invAmount),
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
      setFeedback(err?.data?.message || "Failed to create invoice.");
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
        badgeText="Accounts & Treasury"
        badgeSubtext={activeTenantName}
        title="Finance, Fees & Outflow Management"
        description="Student fee invoicing, payment gateway reconciliation (bKash/Nagad/Cards), and institutional expense auditing."
        buttonText={activeTab === "invoices" ? "Generate Student Invoice" : "Record Campus Expense"}
        onButtonClick={() => {
          if (activeTab === "invoices") setShowCreateInvModal(true);
          else setShowExpenseModal(true);
        }}
      />

      {/* Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          title="Total Billed"
          value={`৳${totalBilled.toLocaleString()}`}
          description="Gross student receivables"
          icon={Receipt}
        />
        <MetricCard
          title="Collected Revenue"
          value={`৳${totalPaid.toLocaleString()}`}
          description="Reconciled collections"
          icon={CheckCircle2}
        />
        <MetricCard
          title="Outstanding Dues"
          value={`৳${totalDue.toLocaleString()}`}
          description="Pending tuition fee"
          icon={Clock}
        />
        <MetricCard
          title="Institutional Outflow"
          value={`৳${Number(totalExpenses).toLocaleString()}`}
          description="Operational campus expenses"
          icon={TrendingDown}
        />
      </div>

      {/* Tabs Switcher */}
      <div className="flex items-center gap-2 border-b border-border pb-3">
        <button
          onClick={() => setActiveTab("invoices")}
          className={`h-9 px-4 rounded-lg text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer ${
            activeTab === "invoices"
              ? "bg-primary text-primary-foreground shadow-xs"
              : "text-muted-foreground hover:bg-muted hover:text-foreground"
          }`}
        >
          <Receipt className="h-4 w-4" />
          Student Fee Invoices ({invoices.length})
        </button>
        <button
          onClick={() => setActiveTab("expenses")}
          className={`h-9 px-4 rounded-lg text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer ${
            activeTab === "expenses"
              ? "bg-primary text-primary-foreground shadow-xs"
              : "text-muted-foreground hover:bg-muted hover:text-foreground"
          }`}
        >
          <TrendingDown className="h-4 w-4" />
          Campus Expenses & Outflows ({expenses.length})
        </button>
      </div>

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
      {activeTab === "invoices" ? (
        <Card className="rounded-xl border border-border bg-card shadow-xs">
          <CardHeader className="p-5 pb-3 border-b border-border flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-base font-semibold">Student Invoices</CardTitle>
              <CardDescription className="text-xs">
                Real-time fee billing records and payment gateway transaction statuses
              </CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <NativeSelect
                className="h-8 rounded-lg border border-input bg-background px-2.5 text-xs text-foreground w-36"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="">All Statuses</option>
                <option value="PAID">Paid</option>
                <option value="UNPAID">Unpaid</option>
                <option value="PARTIALLY_PAID">Partially Paid</option>
              </NativeSelect>
              <Button
                size="sm"
                onClick={() => setShowCreateInvModal(true)}
                className="h-8 rounded-lg px-2.5 text-xs font-medium cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5 mr-1" />
                New Invoice
              </Button>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader className="bg-muted/40">
                  <TableRow className="border-b border-border">
                    <TableHead className="text-xs font-semibold">Invoice No</TableHead>
                    <TableHead className="text-xs font-semibold">Student</TableHead>
                    <TableHead className="text-xs font-semibold">Class & Sec</TableHead>
                    <TableHead className="text-xs font-semibold">Due Date</TableHead>
                    <TableHead className="text-xs font-semibold">Total Amount</TableHead>
                    <TableHead className="text-xs font-semibold">Paid</TableHead>
                    <TableHead className="text-xs font-semibold">Status</TableHead>
                    <TableHead className="text-xs font-semibold text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {invoices.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={8} className="text-center py-8 text-xs text-muted-foreground">
                        No invoices match the specified criteria.
                      </TableCell>
                    </TableRow>
                  ) : (
                    invoices.map((inv: any) => (
                      <TableRow key={inv.id} className="border-b border-border/50 hover:bg-muted/30">
                        <TableCell className="font-mono text-xs font-medium text-foreground">
                          {inv.invoiceNumber}
                        </TableCell>
                        <TableCell className="text-xs font-semibold text-foreground">
                          {inv.student?.user?.name || "Student"}
                          <span className="block text-[10px] text-muted-foreground font-mono">
                            Roll: {inv.student?.rollNumber || "01"}
                          </span>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {inv.student?.gradeLevel?.name || "Class 10"} &bull; {inv.student?.section?.name || "A"}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {new Date(inv.dueDate).toLocaleDateString()}
                        </TableCell>
                        <TableCell className="font-mono text-xs font-semibold text-foreground">
                          ৳{Number(inv.totalAmount).toLocaleString()}
                        </TableCell>
                        <TableCell className="font-mono text-xs text-emerald-600 dark:text-emerald-400 font-semibold">
                          ৳{Number(inv.paidAmount).toLocaleString()}
                        </TableCell>
                        <TableCell>
                          <Badge
                            className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                              inv.status === "PAID"
                                ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30"
                                : "bg-destructive/15 text-destructive border border-destructive/30"
                            }`}
                          >
                            {inv.status}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          {inv.status !== "PAID" ? (
                            <Button
                              size="sm"
                              onClick={() => {
                                setSelectedInvoice(inv);
                                setShowPayModal(true);
                              }}
                              className="h-7 px-2.5 text-[11px] rounded-md font-medium cursor-pointer bg-emerald-600 text-white hover:bg-emerald-700"
                            >
                              Collect Fee
                            </Button>
                          ) : (
                            <span className="text-[11px] text-muted-foreground font-mono">
                              Paid in Full
                            </span>
                          )}
                        </TableCell>
                      </TableRow>
                    ))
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
        onOpenChange={setShowCreateInvModal}
        title="Generate Student Fee Invoice"
        description="Creates an official fee invoice record for tuition collection."
        icon={Receipt}
        maxWidth="md"
      >
        <form onSubmit={handleCreateInvoice} className="space-y-4">
          <div className="space-y-1.5">
            <Label>Select Student *</Label>
            <NativeSelect
              value={selectedStudentId}
              onChange={(e) => setSelectedStudentId(e.target.value)}
            >
              {students.map((st: any) => (
                <option key={st.id} value={st.id}>
                  {st.user?.name} (Roll: {st.rollNumber}) &mdash; {st.gradeLevel?.name}
                </option>
              ))}
            </NativeSelect>
          </div>
          <div className="space-y-1.5">
            <Label>Invoice Description</Label>
            <Input
              value={invTitle}
              onChange={(e) => setInvTitle(e.target.value)}
              className="h-9 rounded-lg text-xs"
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label>Invoice Amount (BDT) *</Label>
            <Input
              type="number"
              value={invAmount}
              onChange={(e) => setInvAmount(e.target.value)}
              className="h-9 rounded-lg text-xs font-mono"
              required
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-border/80">
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowCreateInvModal(false)}
              className="h-9 rounded-lg px-3.5 text-xs font-medium cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isCreatingInv}
              className="h-9 rounded-lg px-3.5 text-xs font-medium cursor-pointer bg-primary text-primary-foreground hover:bg-primary/90"
            >
              {isCreatingInv ? "Creating..." : "Create Invoice"}
            </Button>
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
              <NativeSelect
                value={paymentMethod}
                onChange={(e: any) => setPaymentMethod(e.target.value)}
              >
                <option value="BKASH">bKash Merchant Pay</option>
                <option value="NAGAD">Nagad Online</option>
                <option value="CREDIT_CARD">POS / Card Terminal</option>
                <option value="BANK_TRANSFER">Bank Deposit / EFT</option>
                <option value="CASH">Cash at Campus Cashier</option>
              </NativeSelect>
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
