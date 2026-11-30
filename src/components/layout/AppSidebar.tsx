"use client";

import { useAppSelector } from "@/redux/hooks";
import {
  LayoutDashboard,
  Building2,
  GraduationCap,
  Users,
  BookOpen,
  CalendarCheck,
  Receipt,
  Library,
  ShieldCheck,
  Sparkles,
  CalendarDays,
  Coins,
  MessageSquare,
  Bell,
  Bus,
} from "lucide-react";
import { ThemeSwitcher } from "@/components/common/ThemeSwitcher";

interface AppSidebarProps {
  currentTab: string;
  onTabChange: (tab: string) => void;
}

export default function AppSidebar({ currentTab, onTabChange }: AppSidebarProps) {
  const { activeRole, activeTenantName, activeTenantSlug } = useAppSelector(
    (state) => state.auth
  );

  const getNavItems = () => {
    const common = [
      { id: "overview", label: "Dashboard", icon: LayoutDashboard },
    ];

    if (activeRole === "SUPER_ADMIN") {
      return [
        ...common,
        { id: "tenants", label: "Schools & Tenants", icon: Building2 },
        { id: "finance", label: "Subscriptions & Billing", icon: Receipt },
        { id: "notices", label: "Platform Circulars", icon: Bell },
        { id: "security", label: "Security & RBAC", icon: ShieldCheck },
      ];
    }

    if (activeRole === "SCHOOL_ADMIN") {
      return [
        ...common,
        { id: "students", label: "Students & Admissions", icon: GraduationCap },
        { id: "staff", label: "Staff & Faculty", icon: Users },
        { id: "attendance", label: "Attendance Management", icon: CalendarCheck },
        { id: "payroll", label: "HR & Staff Payroll", icon: Coins },
        { id: "leaves", label: "Leave Approvals", icon: CalendarDays },
        { id: "academics", label: "Classes & Routine", icon: BookOpen },
        { id: "exams", label: "Exams & Marksheet", icon: CalendarCheck },
        { id: "finance", label: "Fees & Invoices", icon: Receipt },
        { id: "library", label: "Library & Transport", icon: Library },
        { id: "notices", label: "Notice Board", icon: Bell },
        { id: "messages", label: "Consultation & Chat", icon: MessageSquare },
        { id: "security", label: "School Settings", icon: ShieldCheck },
      ];
    }

    if (activeRole === "TEACHER") {
      return [
        ...common,
        { id: "routine", label: "Class Timetable", icon: BookOpen },
        { id: "attendance", label: "Student Attendance", icon: CalendarCheck },
        { id: "homework", label: "Homework Review", icon: GraduationCap },
        { id: "lessons", label: "Lesson Planning", icon: BookOpen },
        { id: "exams", label: "Marks Entry & GPA", icon: CalendarCheck },
        { id: "leaves", label: "Leave Application", icon: CalendarDays },
        { id: "payroll", label: "My Payslips", icon: Coins },
        { id: "messages", label: "Parent Consultation", icon: MessageSquare },
        { id: "notices", label: "Notice Board", icon: Bell },
      ];
    }

    if (activeRole === "STUDENT" || activeRole === "PARENT") {
      return [
        ...common,
        { id: "routine", label: "Class Routine", icon: BookOpen },
        { id: "attendance", label: "My Attendance", icon: CalendarCheck },
        { id: "homework", label: "Submit Homework", icon: GraduationCap },
        { id: "exams", label: "Exam Marksheet", icon: CalendarCheck },
        { id: "finance", label: "Fee Invoices & Pay", icon: Receipt },
        { id: "messages", label: "Teacher Chat", icon: MessageSquare },
        { id: "notices", label: "Notice Board", icon: Bell },
        { id: "library", label: "Library Catalog", icon: Library },
      ];
    }

    return [
      ...common,
      { id: "finance", label: "Accounts & Fees", icon: Receipt },
      { id: "payroll", label: "Staff Payroll", icon: Coins },
      { id: "library", label: "Library & Transport", icon: Library },
      { id: "notices", label: "Notices", icon: Bell },
    ];
  };

  const navItems = getNavItems();

  return (
    <aside className="w-64 border-r border-border bg-sidebar text-sidebar-foreground flex flex-col justify-between shrink-0 select-none">
      <div className="flex-1 overflow-y-auto">
        {/* Brand Header */}
        <div className="h-16 flex items-center gap-3 px-6 border-b border-border sticky top-0 bg-sidebar z-10">
          <div className="h-8 w-8 rounded-lg bg-primary text-primary-foreground flex items-center justify-center shadow-xs font-bold text-sm">
            S
          </div>
          <div className="flex flex-col min-w-0">
            <span className="font-semibold text-sm tracking-tight text-foreground truncate">
              EduSaaS Platform
            </span>
            <span className="text-[11px] text-muted-foreground flex items-center gap-1">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
              {activeRole === "SUPER_ADMIN" ? "Global SaaS Control" : activeTenantSlug}
            </span>
          </div>
        </div>

        {/* Current Tenant Badge (if not super admin) */}
        {activeRole !== "SUPER_ADMIN" && (
          <div className="px-4 pt-4">
            <div className="px-3 py-2 rounded-lg bg-sidebar-accent/50 border border-sidebar-border flex items-center justify-between">
              <div className="flex flex-col truncate">
                <span className="text-[10px] uppercase font-bold tracking-wider text-muted-foreground">
                  Current Tenant
                </span>
                <span className="text-xs font-medium text-foreground truncate">
                  {activeTenantName}
                </span>
              </div>
              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-primary/10 text-primary font-medium">
                Tenant
              </span>
            </div>
          </div>
        )}

        {/* Navigation Section */}
        <div className="p-3 space-y-1 mt-2">
          <p className="px-3 text-[11px] font-medium text-muted-foreground uppercase tracking-wider mb-2">
            Navigation
          </p>
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = currentTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onTabChange(item.id)}
                className={`w-full h-9 flex items-center gap-2.5 px-3 rounded-lg text-xs font-medium transition-all duration-150 cursor-pointer ${
                  isActive
                    ? "bg-primary/10 text-primary font-semibold"
                    : "text-muted-foreground hover:bg-sidebar-accent hover:text-foreground"
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    isActive ? "text-primary" : "text-muted-foreground"
                  }`}
                />
                <span className="flex-1 text-left truncate">{item.label}</span>
                {isActive && (
                  <div className="h-1.5 w-1.5 rounded-full bg-primary"></div>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Footer Info & Multi-tenant status */}
      <div className="p-4 border-t border-border space-y-3 bg-sidebar">
        <div className="p-3 rounded-xl bg-sidebar-accent/40 border border-sidebar-border text-xs space-y-1">
          <div className="flex items-center justify-between font-medium text-foreground">
            <span className="flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-amber-500" />
              SaaS Isolation
            </span>
            <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold">
              PostgreSQL
            </span>
          </div>
          <p className="text-[11px] text-muted-foreground leading-tight">
            Multi-tenant data isolated by <code className="font-mono text-[10px]">tenantId</code>
          </p>
        </div>

        <div className="flex items-center justify-between pt-1">
          <span className="text-[11px] text-muted-foreground font-medium">Theme</span>
          <ThemeSwitcher />
        </div>
      </div>
    </aside>
  );
}
