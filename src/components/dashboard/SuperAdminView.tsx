"use client";

import { useState } from "react";
import { useAppSelector } from "@/redux/hooks";
import {
  useGetDashboardStatsQuery,
  useGetStudentsQuery,
  useGetStaffQuery,
  useGetNoticesQuery,
  useGetInvoicesQuery,
} from "@/redux/api/baseApi";
import {
  ShieldCheck,
  Users,
  GraduationCap,
  Receipt,
  BookOpen,
  Bell,
  Coins,
  ArrowRight,
  Library,
  Award,
  CheckCircle2,
  Plus,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { MetricCard } from "@/components/common/MetricCard";
import { UimCalender } from "@/components/icons/UimCalenderIcon";
import { DashboardBanner } from "@/components/common/DashboardBanner";
import { CreateClassModal } from "@/components/modules/CreateClassModal";
import { currencyFormatter } from "@/utils/currencyFormatter";

interface SuperAdminViewProps {
  onNavigate?: (tab: string) => void;
}

export default function SuperAdminView({ onNavigate }: SuperAdminViewProps) {
  const { activeTenantId, activeTenantName, user } = useAppSelector((state) => state.auth);
  const [showCreateClass, setShowCreateClass] = useState(false);

  const { data: statsData } = useGetDashboardStatsQuery({
    tenantId: activeTenantId,
    role: "SUPER_ADMIN",
  });
  const { data: studentsRes } = useGetStudentsQuery({ tenantId: activeTenantId });
  const { data: staffRes } = useGetStaffQuery({ tenantId: activeTenantId });
  const { data: noticesRes } = useGetNoticesQuery({ tenantId: activeTenantId });
  const { data: invoicesRes } = useGetInvoicesQuery({ tenantId: activeTenantId });

  const students = studentsRes?.data || [];
  const staff = staffRes?.data || [];
  const notices = noticesRes?.data || [];
  const invoices = invoicesRes?.data || [];
  const stats = statsData?.stats || {};

  const invoiceCollectedSum = invoices.reduce(
    (sum: number, inv: { paidAmount?: number | string }) =>
      sum + Number(inv.paidAmount || 0),
    0
  );

  const totalStudents = studentsRes?.data
    ? studentsRes?.pagination?.total ?? students.length
    : stats.totalStudents ?? 0;
  const totalStaff = staffRes?.data
    ? staff.length
    : stats.totalStaff ?? stats.totalTeachers ?? 0;
  const totalRevenue =
    invoicesRes?.data
      ? Math.max(
          invoiceCollectedSum,
          Number(stats.collectedRevenue ?? stats.collectedFees ?? 0)
        )
      : Number(stats.collectedRevenue ?? stats.collectedFees ?? stats.totalRevenue ?? 0);
  const totalNotices = noticesRes?.data
    ? notices.length
    : stats.publishedNoticesCount ?? 0;

  const quickModules = [
    {
      id: "students",
      title: "Students & Admissions",
      desc: "Add, edit, promote, or remove student records and roll assignments.",
      icon: GraduationCap,
      action: "Manage Students",
    },
    {
      id: "staff",
      title: "Faculty & Staff Directory",
      desc: "Appoint teachers, edit designations/salaries, or remove staff.",
      icon: Users,
      action: "Manage Faculty",
    },
    {
      id: "attendance",
      title: "Attendance Administration",
      desc: "Mark, edit, or delete daily student and teacher attendance logs.",
      icon: UimCalender,
      action: "Manage Attendance",
    },
    {
      id: "academics",
      title: "Classes, Subjects & Routine",
      desc: "Create classes, sections, subjects, and timetable period slots.",
      icon: BookOpen,
      action: "Manage Academics",
    },
    {
      id: "exams",
      title: "Exams & Marksheet",
      desc: "Record marks, manage schedules, and generate student report cards.",
      icon: Award,
      action: "Manage Exams",
    },
    {
      id: "finance",
      title: "Fees & Invoices",
      desc: "Generate student invoices, process payments, and track pending dues.",
      icon: Receipt,
      action: "Manage Fees & Invoices",
    },
    {
      id: "payroll",
      title: "HR & Monthly Payroll",
      desc: "Generate and disburse faculty and staff monthly salary sheets.",
      icon: Coins,
      action: "Manage Payroll",
    },
    {
      id: "notices",
      title: "Notice Board & Circulars",
      desc: "Publish campus notices with PDF/image attachments and pinning.",
      icon: Bell,
      action: "Manage Notices",
    },
    {
      id: "library",
      title: "Library & Transport Fleet",
      desc: "Catalog library books, track issues, and manage transport routes.",
      icon: Library,
      action: "Manage Operations",
    },
  ];

  return (
    <div className="space-y-6 animate-in fade-in-50 duration-200">
      <DashboardBanner
        badgeText="Super Admin Full Authority"
        badgeSubtext={activeTenantName || "Ideal International School"}
        title={`Welcome, ${user?.name || "Super Admin"}`}
        description="Full institutional control to create, edit, and delete any student, faculty, academic, attendance, financial, or circular record."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="outline" onClick={() => setShowCreateClass(true)} className="cursor-pointer">
              <Plus className="h-3.5 w-3.5 mr-1" />
              Create Class
            </Button>
            <Button size="sm" onClick={() => onNavigate?.("students")} className="cursor-pointer">
              Manage Students
            </Button>
            <Button size="sm" variant="outline" onClick={() => onNavigate?.("staff")} className="cursor-pointer">
              Manage Faculty
            </Button>
          </div>
        }
      />

      {/* Institutional KPI Overview */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          title="Enrolled Students"
          value={totalStudents}
          subtitle="Active institutional learners"
          icon={GraduationCap}
        />
        <MetricCard
          title="Faculty & Staff"
          value={totalStaff}
          subtitle="Teaching & admin personnel"
          icon={Users}
        />
        <MetricCard
          title="Fee Collections"
          value={currencyFormatter(totalRevenue || 0)}
          subtitle="Recorded tuition revenue"
          icon={Receipt}
        />
        <MetricCard
          title="Published Notices"
          value={totalNotices}
          subtitle="Active campus circulars"
          icon={Bell}
        />
      </div>

      {/* Role Governance Summary */}
      <Card className="rounded-xl border border-primary/20 bg-primary/5 shadow-xs">
        <CardContent className="p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-primary/10 text-primary">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-bold text-foreground">
                Institutional Access Policy Active
              </p>
              <p className="text-[11px] text-muted-foreground">
                Super Admin has full modify permissions &bull; Teachers can update only their own profile &bull; Students have read-only information access.
              </p>
            </div>
          </div>
          <Badge variant="outline" className="text-[10px] text-emerald-600 border-emerald-500/30 bg-emerald-500/10 gap-1 shrink-0">
            <CheckCircle2 className="h-3 w-3" />
            RBAC Enforced
          </Badge>
        </CardContent>
      </Card>

      {/* Full Data Modification Modules Grid */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-foreground">All Institutional Modules (Full Modify Access)</h2>
            <p className="text-xs text-muted-foreground">Select any module to inspect or modify records in PostgreSQL</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {quickModules.map((mod) => {
            const Icon = mod.icon;
            return (
              <Card
                key={mod.id}
                className="rounded-xl border border-border bg-card hover:border-primary/40 transition-all shadow-xs flex flex-col justify-between"
              >
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between">
                    <div className="p-2 rounded-lg bg-primary/10 text-primary">
                      <Icon className="h-4 w-4" />
                    </div>
                    <Badge variant="outline" className="text-[9px] text-muted-foreground">
                      Read / Write / Delete
                    </Badge>
                  </div>
                  <CardTitle className="text-sm font-semibold pt-2">{mod.title}</CardTitle>
                  <CardDescription className="text-xs leading-relaxed">{mod.desc}</CardDescription>
                </CardHeader>
                <CardContent className="pt-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => onNavigate?.(mod.id)}
                    className="w-full h-8 text-xs font-medium justify-between cursor-pointer"
                  >
                    <span>{mod.action}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </div>

      <CreateClassModal open={showCreateClass} onOpenChange={setShowCreateClass} />
    </div>
  );
}
