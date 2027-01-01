"use client";

import { useAppSelector } from "@/redux/hooks";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DashboardBanner } from "@/components/common/DashboardBanner";
import { AuditLogsPanel } from "@/components/modules/AuditLogsPanel";
import { BackupExportPanel } from "@/components/modules/BackupExportPanel";
import { ShieldCheck, Database, Key, Lock, Activity, CheckCircle2, Archive } from "lucide-react";

type SecurityTabKey = "audit-logs" | "backups" | "security-policy";

export default function SecurityModule({
  initialTab = "audit-logs",
}: {
  initialTab?: SecurityTabKey;
}) {
  const { activeRole, activeTenantName } = useAppSelector((state) => state.auth);

  return (
    <div className="space-y-6">
      <DashboardBanner
        badgeText="Access & Security Governance"
        badgeSubtext={activeTenantName || "Institution Security"}
        title="Access Governance, Backups & Audit Logs"
        description={`Enterprise tamper-proof activity trail, automated weekly backups, 1-click school exports, and RBAC boundaries for ${
          activeTenantName || "your institution"
        }.`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Badge
              variant="outline"
              className="h-8 px-3 rounded-lg text-xs font-semibold bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 gap-1.5"
            >
              <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
              {activeRole === "SUPER_ADMIN" ? "Cross-Tenant Governance" : "Institution Guard Active"}
            </Badge>
          </div>
        }
      />

      <Tabs defaultValue={initialTab} className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <TabsList className="h-11 rounded-xl bg-muted/60 p-1 border border-border/70 shadow-xs">
            <TabsTrigger
              value="audit-logs"
              className="rounded-lg px-4 text-xs font-semibold gap-2 cursor-pointer"
            >
              <Activity className="h-3.5 w-3.5 text-primary" />
              Audit Logs
            </TabsTrigger>
            <TabsTrigger
              value="backups"
              className="rounded-lg px-4 text-xs font-semibold gap-2 cursor-pointer"
            >
              <Archive className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
              Backup &amp; Data Export
            </TabsTrigger>
            <TabsTrigger
              value="security-policy"
              className="rounded-lg px-4 text-xs font-semibold gap-2 cursor-pointer"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              RBAC &amp; Security Policy
            </TabsTrigger>
          </TabsList>

          <div className="hidden sm:flex items-center gap-2 text-[11px] font-medium text-muted-foreground bg-card border border-border/70 rounded-xl px-3 py-1.5">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
            <span>Append-Only &bull; Auto-Redacted</span>
          </div>
        </div>

        <TabsContent value="audit-logs" className="mt-0">
          <AuditLogsPanel />
        </TabsContent>

        <TabsContent value="backups" className="mt-0">
          <BackupExportPanel />
        </TabsContent>

        <TabsContent value="security-policy" className="mt-0">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Card className="rounded-2xl border border-border/80 bg-gradient-to-br from-primary/[0.04] via-card to-card p-5 space-y-3 shadow-xs">
              <div className="flex items-center gap-2.5 text-foreground font-semibold text-sm">
                <div className="h-8 w-8 rounded-lg bg-primary/12 text-primary flex items-center justify-center shrink-0">
                  <Database className="h-4 w-4" />
                </div>
                Super Admin Authority
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Super Admin has full create, edit, and delete authority over students, faculty,
                attendance, academics, exams, payroll, finances, and cross-tenant audit inspection.
              </p>
              <div className="pt-2.5 border-t border-border/60 text-[11px] font-medium text-foreground">
                Institution: {activeTenantName}
              </div>
            </Card>

            <Card className="rounded-2xl border border-border/80 bg-gradient-to-br from-chart-2/[0.05] via-card to-card p-5 space-y-3 shadow-xs">
              <div className="flex items-center gap-2.5 text-foreground font-semibold text-sm">
                <div className="h-8 w-8 rounded-lg bg-chart-2/12 text-chart-2 flex items-center justify-center shrink-0">
                  <Key className="h-4 w-4" />
                </div>
                Teacher &amp; Student Boundaries
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Teachers can manage classroom activities and update their own personal profile via{" "}
                <code className="text-primary font-sans">/api/profile</code>. Students have
                strictly read-only access to view academic &amp; fee information.
              </p>
              <div className="pt-2.5 border-t border-border/60 text-[11px] font-medium text-foreground">
                Active Role: {activeRole}
              </div>
            </Card>

            <Card className="rounded-2xl border border-border/80 bg-gradient-to-br from-emerald-500/[0.05] via-card to-card p-5 space-y-3 shadow-xs">
              <div className="flex items-center gap-2.5 text-foreground font-semibold text-sm">
                <div className="h-8 w-8 rounded-lg bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                  <Lock className="h-4 w-4" />
                </div>
                Tamper-Proof Audit Integrity
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Audit logs are immutable (no PUT/PATCH editing allowed), automatically redact
                secrets, enforce tenant isolation, and restrict deletion exclusively to Super Admin.
              </p>
              <div className="pt-2.5 border-t border-border/60 text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold">
                Session &amp; Audit Guard Active
              </div>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
