"use client";

import { useState, useEffect } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { useAppSelector } from "@/redux/hooks";
import AppSidebar from "@/components/layout/AppSidebar";
import AppHeader from "@/components/layout/AppHeader";
import SuperAdminView from "./SuperAdminView";
import SchoolAdminView from "./SchoolAdminView";
import TeacherView from "./TeacherView";
import StudentParentView from "./StudentParentView";

// Dynamic Feature Modules
import StudentsModule from "@/components/modules/StudentsModule";
import StaffModule from "@/components/modules/StaffModule";
import AcademicsModule from "@/components/modules/AcademicsModule";
import FinanceModule from "@/components/modules/FinanceModule";
import ExamsModule from "@/components/modules/ExamsModule";
import AttendanceModule from "@/components/modules/AttendanceModule";
import HomeworkModule from "@/components/modules/HomeworkModule";
import LibraryTransportModule from "@/components/modules/LibraryTransportModule";
import NoticesModule from "@/components/modules/NoticesModule";
import PayrollModule from "@/components/modules/PayrollModule";
import LeaveModule from "@/components/modules/LeaveModule";
import CommunicationModule from "@/components/modules/CommunicationModule";
import LessonPlanModule from "@/components/modules/LessonPlanModule";
import ProfileModule from "@/components/modules/ProfileModule";

import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ShieldCheck, Lock, Key, Database, ShieldAlert, ArrowLeft, LogIn } from "lucide-react";

interface SchoolDashboardProps {
  initialTab?: string;
}

// Role-Based Access Control Permissions Matrix (Single Institution)
const ROLE_PERMISSIONS: Record<string, string[]> = {
  STUDENT: [
    "overview",
    "profile",
    "routine",
    "attendance",
    "homework",
    "exams",
    "finance",
    "fees",
    "messages",
    "notices",
    "library",
  ],
  PARENT: [
    "overview",
    "profile",
    "routine",
    "attendance",
    "homework",
    "exams",
    "finance",
    "fees",
    "messages",
    "notices",
    "library",
  ],
  TEACHER: [
    "overview",
    "profile",
    "routine",
    "attendance",
    "homework",
    "exams",
    "marks",
    "leaves",
    "payroll",
    "lessons",
    "messages",
    "notices",
    "library",
  ],
  SCHOOL_ADMIN: [
    "overview",
    "profile",
    "students",
    "staff",
    "attendance",
    "payroll",
    "leaves",
    "academics",
    "routine",
    "exams",
    "marks",
    "finance",
    "fees",
    "library",
    "transport",
    "notices",
    "messages",
    "lessons",
    "security",
  ],
  ACCOUNTANT: [
    "overview",
    "profile",
    "finance",
    "fees",
    "payroll",
    "notices",
    "messages",
  ],
  LIBRARIAN: [
    "overview",
    "profile",
    "library",
    "transport",
    "notices",
    "messages",
  ],
  SUPER_ADMIN: [
    "overview",
    "profile",
    "students",
    "staff",
    "attendance",
    "payroll",
    "leaves",
    "academics",
    "routine",
    "exams",
    "marks",
    "finance",
    "fees",
    "library",
    "transport",
    "notices",
    "messages",
    "lessons",
    "security",
  ],
};

export default function SchoolDashboard({ initialTab }: SchoolDashboardProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const tabFromQuery = searchParams?.get("tab") || initialTab || "overview";
  const [currentTab, setCurrentTab] = useState(tabFromQuery);
  const { activeRole, activeTenantName, isAuthenticated, hydrated } = useAppSelector(
    (state) => state.auth
  );

  // Private Route Authentication Guard
  useEffect(() => {
    if (hydrated && !isAuthenticated) {
      router.replace("/login");
    }
  }, [hydrated, isAuthenticated, router]);

  useEffect(() => {
    if (initialTab) {
      setCurrentTab(initialTab);
    }
  }, [initialTab]);

  // Block rendering private dashboard content until authentication is verified
  if (!hydrated || !isAuthenticated) {
    return (
      <div className="h-screen w-full flex flex-col items-center justify-center bg-background text-foreground gap-3">
        <div className="h-10 w-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center animate-pulse">
          <Lock className="h-5 w-5" />
        </div>
        <p className="text-xs font-medium text-muted-foreground">
          {!hydrated ? "Verifying session..." : "Redirecting to login portal..."}
        </p>
      </div>
    );
  }

  const handleTabChange = (tab: string) => {
    setCurrentTab(tab);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("tab", tab);
      window.history.pushState({}, "", url.toString());
    }
  };

  // Check RBAC permission for current tab
  const allowedTabs = ROLE_PERMISSIONS[activeRole] || ["overview", "profile"];
  const isAuthorized = allowedTabs.includes(currentTab);

  const renderActiveRoleOverview = () => {
    switch (activeRole) {
      case "SUPER_ADMIN":
        return <SuperAdminView onNavigate={handleTabChange} />;
      case "TEACHER":
        return <TeacherView onNavigate={handleTabChange} />;
      case "STUDENT":
      case "PARENT":
        return <StudentParentView onNavigate={handleTabChange} />;
      case "SCHOOL_ADMIN":
      case "ACCOUNTANT":
      case "LIBRARIAN":
      default:
        return <SchoolAdminView onNavigate={handleTabChange} />;
    }
  };

  const renderTabContent = () => {
    // 403 Forbidden RBAC Guard
    if (!isAuthorized) {
      return (
        <div className="py-12 flex flex-col items-center justify-center text-center max-w-lg mx-auto space-y-4">
          <div className="h-14 w-14 rounded-2xl bg-destructive/10 text-destructive flex items-center justify-center">
            <ShieldAlert className="h-8 w-8" />
          </div>
          <div className="space-y-1">
            <h2 className="text-xl font-bold text-foreground">403 &mdash; Access Restricted</h2>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Your active role <Badge variant="outline" className="text-xs font-mono">{activeRole}</Badge> does not have sufficient permission to access the <code className="font-mono text-primary font-bold">/{currentTab}</code> module.
            </p>
          </div>
          <div className="p-3.5 rounded-xl border border-border bg-card text-xs text-muted-foreground w-full space-y-2">
            <div className="flex justify-between">
              <span>Required Clearance:</span>
              <span className="font-semibold text-foreground">
                SUPER_ADMIN / SCHOOL_ADMIN
              </span>
            </div>
            <div className="flex justify-between">
              <span>Your Current Role:</span>
              <span className="font-mono text-primary font-semibold">{activeRole}</span>
            </div>
          </div>
          <div className="flex items-center gap-2 pt-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => handleTabChange("overview")}
              className="h-9 px-4 text-xs font-medium cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5 mr-1.5" />
              Return to My Portal
            </Button>
            <Button
              size="sm"
              onClick={() => router.push("/login")}
              className="h-9 px-4 text-xs font-medium cursor-pointer"
            >
              <LogIn className="h-3.5 w-3.5 mr-1.5" />
              Switch Account
            </Button>
          </div>
        </div>
      );
    }

    switch (currentTab) {
      case "overview":
        return renderActiveRoleOverview();
      case "profile":
        return <ProfileModule />;
      case "students":
        return <StudentsModule />;
      case "staff":
        return <StaffModule />;
      case "payroll":
        return <PayrollModule />;
      case "leaves":
        return <LeaveModule />;
      case "academics":
      case "routine":
        return <AcademicsModule />;
      case "lessons":
        return <LessonPlanModule />;
      case "exams":
      case "marks":
        return <ExamsModule />;
      case "finance":
      case "fees":
        return <FinanceModule />;
      case "attendance":
        return <AttendanceModule />;
      case "homework":
        return <HomeworkModule />;
      case "library":
      case "transport":
        return <LibraryTransportModule />;
      case "notices":
        return <NoticesModule />;
      case "messages":
        return <CommunicationModule />;
      case "security":
        return (
          <div className="space-y-6">
            <div className="p-6 rounded-xl border border-border bg-card shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                  <h1 className="text-xl font-bold tracking-tight text-foreground">
                    Role-Based Access Control &amp; Institutional Security
                  </h1>
                </div>
                <p className="text-xs text-muted-foreground">
                  Access governance, private route protection, and role permission boundaries for {activeTenantName}.
                </p>
              </div>
              <Badge className="rounded-md px-2.5 py-1 text-xs font-semibold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
                Single Institution Mode
              </Badge>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Card className="rounded-xl border border-border bg-card p-5 space-y-3">
                <div className="flex items-center gap-2 text-foreground font-semibold text-sm">
                  <Database className="h-4 w-4 text-primary" />
                  Super Admin Authority
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Super Admin has full create, edit, and delete authority over students, faculty, attendance, academics, exams, payroll, and finances.
                </p>
                <div className="pt-2 border-t border-border/60 text-[11px] font-mono text-foreground">
                  Institution: {activeTenantName}
                </div>
              </Card>

              <Card className="rounded-xl border border-border bg-card p-5 space-y-3">
                <div className="flex items-center gap-2 text-foreground font-semibold text-sm">
                  <Key className="h-4 w-4 text-primary" />
                  Teacher &amp; Student Boundaries
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Teachers can only update their own personal profile via <code className="font-mono text-primary">/api/profile</code>. Students have strictly read-only access to view all their academic &amp; fee information.
                </p>
                <div className="pt-2 border-t border-border/60 text-[11px] font-mono text-foreground">
                  Active Role: {activeRole}
                </div>
              </Card>

              <Card className="rounded-xl border border-border bg-card p-5 space-y-3">
                <div className="flex items-center gap-2 text-foreground font-semibold text-sm">
                  <Lock className="h-4 w-4 text-primary" />
                  Private Route Protection
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Public routes (<code className="font-mono text-primary">/</code>, <code className="font-mono text-primary">/login</code>) are open to visitors, while all dashboard routes redirect unauthenticated sessions to <code className="font-mono text-primary">/login</code>.
                </p>
                <div className="pt-2 border-t border-border/60 text-[11px] font-mono text-emerald-600 dark:text-emerald-400 font-semibold">
                  Session Guard Active
                </div>
              </Card>
            </div>
          </div>
        );
      default:
        return renderActiveRoleOverview();
    }
  };

  return (
    <div className="flex h-screen w-full bg-background text-foreground overflow-hidden font-sans">
      {/* Sidebar Navigation */}
      <AppSidebar currentTab={currentTab} onTabChange={handleTabChange} />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top Header */}
        <AppHeader onNavigate={handleTabChange} />

        {/* Dynamic Role & Module View Container */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 md:p-8 space-y-6 bg-background">
          {renderTabContent()}
        </main>
      </div>
    </div>
  );
}
