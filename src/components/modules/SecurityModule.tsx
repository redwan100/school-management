"use client";

import { useAppSelector } from "@/redux/hooks";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AuditLogsPanel } from "@/components/modules/AuditLogsPanel";
import { ShieldCheck, Database, Key, Lock, Activity } from "lucide-react";

export default function SecurityModule() {
  const { activeRole, activeTenantName } = useAppSelector((state) => state.auth);

  return (
    <div className="space-y-6">
      <div className="p-5 sm:p-6 rounded-2xl border border-border bg-card shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <h1 className="text-xl font-bold tracking-tight text-foreground">
              Access Governance &amp; Audit Logs
            </h1>
          </div>
          <p className="text-xs text-muted-foreground">
            Enterprise audit trail, RBAC policy boundaries, and tamper-proof security monitoring for{" "}
            {activeTenantName || "your institution"}.
          </p>
        </div>
        <Badge className="rounded-lg px-3 py-1 text-xs font-semibold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
          {activeRole === "SUPER_ADMIN" ? "Cross-Tenant Governance" : "Institution Guard Active"}
        </Badge>
      </div>

      <Tabs defaultValue="audit-logs" className="space-y-5">
        <TabsList className="h-10 rounded-xl bg-muted/70 p-1 border border-border/70">
          <TabsTrigger
            value="audit-logs"
            className="rounded-lg px-3.5 text-xs font-semibold gap-1.5 cursor-pointer"
          >
            <Activity className="h-3.5 w-3.5 text-primary" />
            Audit Logs
          </TabsTrigger>
          <TabsTrigger
            value="security-policy"
            className="rounded-lg px-3.5 text-xs font-semibold gap-1.5 cursor-pointer"
          >
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
            RBAC &amp; Security Policy
          </TabsTrigger>
        </TabsList>

        <TabsContent value="audit-logs" className="mt-0">
          <AuditLogsPanel />
        </TabsContent>

        <TabsContent value="security-policy" className="mt-0">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Card className="rounded-xl border border-border bg-card p-5 space-y-3">
              <div className="flex items-center gap-2 text-foreground font-semibold text-sm">
                <Database className="h-4 w-4 text-primary" />
                Super Admin Authority
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Super Admin has full create, edit, and delete authority over students, faculty,
                attendance, academics, exams, payroll, finances, and cross-tenant audit inspection.
              </p>
              <div className="pt-2 border-t border-border/60 text-[11px] text-foreground">
                Institution: {activeTenantName}
              </div>
            </Card>

            <Card className="rounded-xl border border-border bg-card p-5 space-y-3">
              <div className="flex items-center gap-2 text-foreground font-semibold text-sm">
                <Key className="h-4 w-4 text-primary" />
                Teacher &amp; Student Boundaries
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Teachers can manage classroom activities and update their own personal profile via{" "}
                <code className="text-primary font-sans">/api/profile</code>. Students have
                strictly read-only access to view academic &amp; fee information.
              </p>
              <div className="pt-2 border-t border-border/60 text-[11px] text-foreground">
                Active Role: {activeRole}
              </div>
            </Card>

            <Card className="rounded-xl border border-border bg-card p-5 space-y-3">
              <div className="flex items-center gap-2 text-foreground font-semibold text-sm">
                <Lock className="h-4 w-4 text-primary" />
                Tamper-Proof Audit Integrity
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Audit logs are strictly append-only at the API layer (no PUT/PATCH/DELETE routes),
                redact secrets automatically, and enforce tenant-level isolation.
              </p>
              <div className="pt-2 border-t border-border/60 text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold">
                Session &amp; Audit Guard Active
              </div>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
