"use client";

import { useState } from "react";
import { useAppSelector } from "@/redux/hooks";
import {
  useGetStaffQuery,
  useCreateStaffMutation,
} from "@/redux/api/baseApi";
import {
  Users,
  Plus,
  Briefcase,
  BadgePercent,
  Coins,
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

export default function StaffModule() {
  const { activeTenantId, activeTenantName } = useAppSelector((state) => state.auth);
  const [showAddModal, setShowAddModal] = useState(false);

  const { data: staffResponse } = useGetStaffQuery({
    tenantId: activeTenantId,
  });

  const [createStaff, { isLoading: isCreating }] = useCreateStaffMutation();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [employeeId, setEmployeeId] = useState("");
  const [designation, setDesignation] = useState("");
  const [salary, setSalary] = useState("65000");
  const [role, setRole] = useState("TEACHER");
  const [feedback, setFeedback] = useState("");

  const staffList = staffResponse?.data || [];

  const handleAddStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !email || !employeeId || !designation) return;

    try {
      await createStaff({
        name,
        email,
        phone,
        role,
        employeeId,
        designation,
        baseSalary: Number(salary),
        tenantId: activeTenantId || "ideal-school",
      }).unwrap();

      setFeedback(`Successfully added faculty member ${name}!`);
      setName("");
      setEmail("");
      setPhone("");
      setEmployeeId("");
      setDesignation("");
      setTimeout(() => {
        setShowAddModal(false);
        setFeedback("");
      }, 1500);
    } catch (err: any) {
      setFeedback(err?.data?.message || "Failed to add faculty member");
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in-50 duration-200">
      <DashboardBanner
        badgeText="Human Resources & Faculty"
        badgeSubtext={activeTenantName}
        title="Faculty & Staff Management"
        description="Faculty directory, departmental allocations, designation hierarchy, and monthly base payroll structures."
        actions={
          <Button onClick={() => setShowAddModal(!showAddModal)}>
            <Plus className="h-4 w-4" />
            Appoint Faculty / Staff
          </Button>
        }
      />

      {/* Appoint Staff Form Dialog */}
      <FormDialog
        open={showAddModal}
        onOpenChange={setShowAddModal}
        title="Appoint New Faculty or Staff Member"
        description="Creates staff record with employee ID, designation, and base salary in PostgreSQL."
        icon={Users}
        maxWidth="xl"
      >
        <form onSubmit={handleAddStaff} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
            <div className="space-y-1">
              <Label>Full Name *</Label>
              <Input placeholder="e.g. Dr. Mahmudul Hasan" value={name} onChange={(e) => setName(e.target.value)} required />
            </div>
            <div className="space-y-1">
              <Label>Email *</Label>
              <Input type="email" placeholder="faculty@school.edu" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </div>
            <div className="space-y-1">
              <Label>Employee ID *</Label>
              <Input placeholder="EMP-2026-105" value={employeeId} onChange={(e) => setEmployeeId(e.target.value)} required />
            </div>
            <div className="space-y-1">
              <Label>Role Type</Label>
              <NativeSelect
                value={role}
                onChange={(e) => setRole(e.target.value)}
              >
                <option value="TEACHER">Teacher / Faculty</option>
                <option value="ACCOUNTANT">Accountant</option>
                <option value="LIBRARIAN">Librarian</option>
                <option value="SCHOOL_ADMIN">School Administrator</option>
              </NativeSelect>
            </div>
            <div className="md:col-span-2 space-y-1">
              <Label>Designation *</Label>
              <Input placeholder="e.g. Senior Lecturer in Physics" value={designation} onChange={(e) => setDesignation(e.target.value)} required />
            </div>
            <div className="space-y-1">
              <Label>Base Monthly Salary (BDT) *</Label>
              <Input type="number" placeholder="65000" value={salary} onChange={(e) => setSalary(e.target.value)} required />
            </div>
            <div className="space-y-1">
              <Label>Phone Number</Label>
              <Input placeholder="+8801700112233" value={phone} onChange={(e) => setPhone(e.target.value)} />
            </div>
          </div>

          {feedback && (
            <p className="text-xs font-medium text-primary">{feedback}</p>
          )}

          <div className="flex justify-end gap-2 pt-2 border-t border-border/80">
            <Button type="button" variant="outline" size="sm" onClick={() => setShowAddModal(false)}>
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={isCreating}>
              {isCreating ? "Saving..." : "Save Appointment"}
            </Button>
          </div>
        </form>
      </FormDialog>

      {/* Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <MetricCard
          title="Total Faculty & Staff"
          value={staffList.length}
          subtitle="All departments"
          icon={Users}
        />
        <MetricCard
          title="Teaching Faculty"
          value={staffList.filter((s: any) => s.user?.role === "TEACHER").length || 1}
          subtitle="Active lecturers"
          icon={Briefcase}
        />
        <MetricCard
          title="Monthly Payroll Expense"
          value={`৳ ${staffList.reduce((acc: number, s: any) => acc + Number(s.baseSalary || 0), 0).toLocaleString()}`}
          subtitle="Base salary disbursement"
          icon={Coins}
        />
      </div>

      {/* Staff Table */}
      <Card className="rounded-xl border border-border bg-card text-card-foreground shadow-xs">
        <CardHeader className="p-5 pb-3">
          <CardTitle className="text-sm font-semibold">Faculty & Staff Directory</CardTitle>
          <CardDescription className="text-xs">
            Assigned roles, employee credentials, and departments from PostgreSQL
          </CardDescription>
        </CardHeader>
        <CardContent className="p-5 pt-0">
          <div className="rounded-lg border border-border overflow-hidden">
            <Table>
              <TableHeader className="bg-muted/50">
                <TableRow className="border-b border-border">
                  <TableHead className="text-xs font-semibold h-10">Employee</TableHead>
                  <TableHead className="text-xs font-semibold h-10">Emp ID</TableHead>
                  <TableHead className="text-xs font-semibold h-10">Designation</TableHead>
                  <TableHead className="text-xs font-semibold h-10">Role</TableHead>
                  <TableHead className="text-xs font-semibold h-10">Base Salary</TableHead>
                  <TableHead className="text-xs font-semibold h-10">Contact</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {staffList.map((st: any) => (
                  <TableRow key={st.id} className="hover:bg-muted/40 border-b border-border last:border-none">
                    <TableCell className="font-medium text-xs text-foreground py-3">
                      <div>
                        <p className="font-semibold text-xs text-foreground">{st.user?.name}</p>
                        <p className="text-[10px] text-muted-foreground">{st.user?.email}</p>
                      </div>
                    </TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground py-3">
                      {st.employeeId}
                    </TableCell>
                    <TableCell className="text-xs py-3">
                      {st.designation}
                    </TableCell>
                    <TableCell className="py-3">
                      <Badge variant="outline" className="text-[10px]">
                        {st.user?.role}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-mono text-xs font-semibold text-foreground py-3">
                      ৳ {Number(st.baseSalary).toLocaleString()}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground py-3">
                      {st.user?.phone || "+8801711002233"}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
