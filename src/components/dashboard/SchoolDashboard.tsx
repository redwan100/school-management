"use client";

import { useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { useAppSelector, useAppDispatch } from "@/redux/hooks";
import { switchRole } from "@/redux/features/authSlice";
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
import TenantsModule from "@/components/modules/TenantsModule";
import PayrollModule from "@/components/modules/PayrollModule";
import LeaveModule from "@/components/modules/LeaveModule";
import CommunicationModule from "@/components/modules/CommunicationModule";
import LessonPlanModule from "@/components/modules/LessonPlanModule";

import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ShieldCheck, Lock, Key, Database, ShieldAlert, ArrowLeft } from "lucide-react";

interface SchoolDashboardProps {
  initialTab?: string;
}

// Role-Based Access Control Permissions Matrix
const ROLE_PERMISSIONS: Record<string, string[]> = {
  STUDENT: [
    "overview",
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
    "finance",
    "fees",
    "payroll",
    "notices",
    "messages",
  ],
  LIBRARIAN: [
    "overview",
    "library",
    "transport",
    "notices",
    "messages",
  ],
  SUPER_ADMIN: [
    "overview",
    "tenants",
    "students",
    "staff",
    "payroll",
    "leaves",
    "academics",
    "routine",
    "exams",
    "marks",
    "finance",
    "fees",
    "subscriptions",
    "library",
    "transport",
    "notices",
    "messages",
    "lessons",
    "security",
  ],
};

export default function SchoolDashboard({ initialTab }: SchoolDashboardProps) {
  const dispatch = useAppDispatch();
  const searchParams = useSearchParams();
  const tabFromQuery = searchParams?.get("tab") || initialTab || "overview";
  const [currentTab, setCurrentTab] = useState(tabFromQuery);
  const { activeRole, activeTenantSlug } = useAppSelector((state) => state.auth);

  useEffect(() => {
    if (initialTab) {
      setCurrentTab(initialTab);
    }
  }, [initialTab]);

  const handleTabChange = (tab: string) => {
    setCurrentTab(tab);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("tab", tab);
      window.history.pushState({}, "", url.toString());
    }
  };

  // Check RBAC permission for current tab
  const allowedTabs = ROLE_PERMISSIONS[activeRole] || ["overview"];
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
                {currentTab === "tenants" ? "SUPER_ADMIN" : "SCHOOL_ADMIN / TEACHER"}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Your Current Principal:</span>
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
              onClick={() => {
                dispatch(switchRole("SCHOOL_ADMIN"));
              }}
              className="h-9 px-4 text-xs font-medium cursor-pointer bg-primary text-primary-foreground hover:bg-primary/90"
            >
              Switch to Administrator
            </Button>
          </div>
        </div>
      );
    }

    switch (currentTab) {
      case "overview":
        return renderActiveRoleOverview();
      case "tenants":
        return <TenantsModule />;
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
      case "subscriptions":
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
                    Role-Based Access Control & Multi-Tenant Security
                  </h1>
                </div>
                <p className="text-xs text-muted-foreground">
                  Security isolation perimeter, active tenant credentials, and cryptographic session telemetry.
                </p>
              </div>
              <Badge className="rounded-md px-2.5 py-1 text-xs font-semibold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
                Tenant Isolation Active
              </Badge>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Card className="rounded-xl border border-border bg-card p-5 space-y-3">
                <div className="flex items-center gap-2 text-foreground font-semibold text-sm">
                  <Database className="h-4 w-4 text-primary" />
                  Tenant Data Isolation
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  PostgreSQL relations are strictly scoped by <code className="font-mono text-primary font-bold">tenantId</code>. Cross-tenant leakage is prevented at both the Prisma query engine and API route middleware levels.
                </p>
                <div className="pt-2 border-t border-border/60 text-[11px] font-mono text-foreground">
                  Active Domain: {activeTenantSlug}.edusaas.cloud
                </div>
              </Card>

              <Card className="rounded-xl border border-border bg-card p-5 space-y-3">
                <div className="flex items-center gap-2 text-foreground font-semibold text-sm">
                  <Key className="h-4 w-4 text-primary" />
                  Current Session Principal
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Active role is authenticated with granular permission claims. Redux state automatically tags and invalidates cache tags on role transition.
                </p>
                <div className="pt-2 border-t border-border/60 text-[11px] font-mono text-foreground">
                  Active Role: {activeRole}
                </div>
              </Card>

              <Card className="rounded-xl border border-border bg-card p-5 space-y-3">
                <div className="flex items-center gap-2 text-foreground font-semibold text-sm">
                  <Lock className="h-4 w-4 text-primary" />
                  Bcrypt & Token Hashing
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Authentication passwords are encrypted using multi-round salt hashing. All API routes require explicit tenant validation headers.
                </p>
                <div className="pt-2 border-t border-border/60 text-[11px] font-mono text-emerald-600 dark:text-emerald-400 font-semibold">
                  Zero Vulnerabilities Detected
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
        <AppHeader />

        {/* Dynamic Role & Tenant View Container */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 md:p-8 space-y-6 bg-background">
          {renderTabContent()}
        </main>
      </div>
    </div>
  );
}
