"use client";

import { useState } from "react";
import Link from "next/link";
import { useAppSelector } from "@/redux/hooks";
import {
  LayoutDashboard,
  GraduationCap,
  Users,
  BookOpen,
  CalendarCheck,
  CalendarClock,
  Receipt,
  Library,
  ShieldCheck,
  CalendarDays,
  Coins,
  MessageSquare,
  Bell,
  UserCircle,
  ExternalLink,
  Award,
  Plus,
  FileSpreadsheet,
  Layers,
  Wallet,
  Newspaper,
} from "lucide-react";
import { ThemeSwitcher } from "@/components/common/ThemeSwitcher";
import { Button } from "@/components/ui/button";
import { CreateClassModal } from "@/components/modules/CreateClassModal";
import { getRouteForTab } from "@/lib/portal-routes";

interface AppSidebarProps {
  currentTab: string;
  onTabChange?: (tab: string) => void;
}

export default function AppSidebar({ currentTab, onTabChange }: AppSidebarProps) {
  const { activeRole, activeTenantName } = useAppSelector(
    (state) => state.auth
  );

  const getNavItems = () => {
    const common = [
      { id: "overview", label: "Dashboard", icon: LayoutDashboard },
    ];

    if (activeRole === "SUPER_ADMIN" || activeRole === "SCHOOL_ADMIN") {
      return [
        ...common,
        { id: "students", label: "Students & Admissions", icon: GraduationCap },
        { id: "staff", label: "Staff & Faculty", icon: Users },
        { id: "attendance", label: "Attendance Management", icon: CalendarCheck },
        { id: "payroll", label: "HR & Staff Payroll", icon: Coins },
        { id: "leaves", label: "Leave Approvals", icon: CalendarDays },
        { id: "academics", label: "Classes & Routine", icon: BookOpen },
        { id: "subjects", label: "Classes & Subjects", icon: Layers },
        { id: "lessons", label: "Lesson Planning", icon: BookOpen },
        { id: "exams", label: "Exams & Marksheet", icon: Award },
        { id: "exam-routine", label: "Exam Routine", icon: CalendarClock },
        { id: "results", label: "Result Sheets", icon: FileSpreadsheet },
        { id: "fees", label: "Class Fees", icon: Wallet },
        { id: "finance", label: "Fees & Invoices", icon: Receipt },
        { id: "library", label: "Library & Transport", icon: Library },
        { id: "notices", label: "Notice Board", icon: Bell },
        { id: "blogs", label: "Campus Blogs", icon: Newspaper },
        { id: "messages", label: "Consultation & Chat", icon: MessageSquare },
        { id: "profile", label: "My Profile", icon: UserCircle },
        { id: "security", label: "Access & Security", icon: ShieldCheck },
      ];
    }

    if (activeRole === "TEACHER") {
      return [
        ...common,
        { id: "profile", label: "My Profile (Edit)", icon: UserCircle },
        { id: "routine", label: "Class Timetable", icon: BookOpen },
        { id: "attendance", label: "Student Attendance", icon: CalendarCheck },
        { id: "homework", label: "Homework", icon: GraduationCap },
        { id: "lessons", label: "Lesson Planning", icon: BookOpen },
        { id: "exams", label: "Exams & Results", icon: Award },
        { id: "exam-routine", label: "Exam Routine", icon: CalendarClock },
        { id: "results", label: "Result Sheets", icon: FileSpreadsheet },
        { id: "leaves", label: "Leave Status", icon: CalendarDays },
        { id: "payroll", label: "My Payslips", icon: Coins },
        { id: "messages", label: "Parent Consultation", icon: MessageSquare },
        { id: "notices", label: "Notice Board", icon: Bell },
        { id: "blogs", label: "Campus Blogs", icon: Newspaper },
      ];
    }

    if (activeRole === "STUDENT" || activeRole === "PARENT") {
      return [
        ...common,
        { id: "profile", label: "My Information", icon: UserCircle },
        { id: "routine", label: "Class Routine", icon: BookOpen },
        { id: "attendance", label: "My Attendance", icon: CalendarCheck },
        { id: "homework", label: "Homework", icon: GraduationCap },
        { id: "exams", label: "Exam Marksheet", icon: Award },
        { id: "exam-routine", label: "Exam Routine", icon: CalendarClock },
        { id: "results", label: "My Result Sheets", icon: FileSpreadsheet },
        { id: "fees", label: "My Class Fees", icon: Wallet },
        { id: "finance", label: "Fee Statements", icon: Receipt },
        ...(activeRole === "PARENT"
          ? [{ id: "messages", label: "Teacher Chat", icon: MessageSquare }]
          : []),
        { id: "notices", label: "Notice Board", icon: Bell },
        { id: "blogs", label: "Campus Blogs", icon: Newspaper },
        { id: "library", label: "Library Catalog", icon: Library },
      ];
    }

    return [
      ...common,
      { id: "profile", label: "My Profile", icon: UserCircle },
      { id: "fees", label: "Class Fees", icon: Wallet },
      { id: "finance", label: "Accounts & Fees", icon: Receipt },
      { id: "payroll", label: "Staff Payroll", icon: Coins },
      { id: "library", label: "Library & Transport", icon: Library },
      { id: "notices", label: "Notices", icon: Bell },
      { id: "blogs", label: "Campus Blogs", icon: Newspaper },
    ];
  };

  const navItems = getNavItems();
  const schoolName = activeTenantName || "Ideal International School";
  const canCreateClass = activeRole === "SUPER_ADMIN" || activeRole === "SCHOOL_ADMIN";
  const [showCreateClass, setShowCreateClass] = useState(false);

  return (
    <aside className="w-64 border-r border-border bg-sidebar text-sidebar-foreground flex flex-col justify-between shrink-0 select-none">
      <div className="flex-1 overflow-y-auto">
        {/* Brand Header */}
        <div className="h-16 flex items-center gap-3 px-5 border-b border-border sticky top-0 bg-sidebar z-10">
          <div className="h-8 w-8 rounded-lg bg-primary text-primary-foreground flex items-center justify-center shadow-xs font-bold text-sm shrink-0">
            <GraduationCap className="h-4 w-4" />
          </div>
          <div className="flex flex-col min-w-0">
            <span className="font-semibold text-xs tracking-tight text-foreground truncate">
              {schoolName}
            </span>
            <span className="text-[10px] text-muted-foreground flex items-center gap-1">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
              Institutional Portal
            </span>
          </div>
        </div>

        {/* Role Clearance Badge */}
        <div className="px-4 pt-4 space-y-2.5">
          <div className="px-3 py-2 rounded-lg bg-sidebar-accent/50 border border-sidebar-border flex items-center justify-between">
            <div className="flex flex-col truncate">
              <span className="text-[10px] uppercase font-bold tracking-wider text-muted-foreground">
                Access Level
              </span>
              <span className="text-xs font-medium text-foreground truncate">
                {activeRole === "SUPER_ADMIN"
                  ? "Full Admin Control"
                  : activeRole === "TEACHER"
                  ? "Faculty (Profile Edit)"
                  : activeRole === "STUDENT" || activeRole === "PARENT"
                  ? "Student (Read-Only)"
                  : activeRole.replace("_", " ")}
              </span>
            </div>
            <span className="text-[9px] px-1.5 py-0.5 rounded bg-primary/10 text-primary font-semibold">
              {activeRole}
            </span>
          </div>

          {canCreateClass && (
            <Button
              type="button"
              size="sm"
              onClick={() => setShowCreateClass(true)}
              className="w-full h-8 rounded-lg text-xs font-medium justify-center gap-1.5 shadow-xs cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Create Class
            </Button>
          )}
        </div>

        {/* Navigation Section */}
        <div className="p-3 space-y-1 mt-2">
          <p className="px-3 text-[11px] font-medium text-muted-foreground uppercase tracking-wider mb-2">
            Navigation
          </p>
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = currentTab === item.id;
            const href = getRouteForTab(item.id);
            return (
              <Link
                key={item.id}
                href={href}
                aria-current={isActive ? "page" : undefined}
                onClick={() => onTabChange?.(item.id)}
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
              </Link>
            );
          })}
        </div>
      </div>

      {/* Footer Info */}
      <div className="p-4 border-t border-border space-y-3 bg-sidebar">
        <Link
          href="/"
          className="flex items-center justify-between px-3 py-2 rounded-lg border border-border bg-card hover:bg-muted text-xs font-medium text-foreground transition-colors"
        >
          <span>Public School Website</span>
          <ExternalLink className="h-3.5 w-3.5 text-muted-foreground" />
        </Link>

        <div className="flex items-center justify-between pt-1">
          <span className="text-[11px] text-muted-foreground font-medium">Theme</span>
          <ThemeSwitcher />
        </div>
      </div>

      {canCreateClass && (
        <CreateClassModal open={showCreateClass} onOpenChange={setShowCreateClass} />
      )}
    </aside>
  );
}
