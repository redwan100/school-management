"use client";

import { useAppSelector } from "@/redux/hooks";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ShieldCheck, Database, Key, Lock } from "lucide-react";

export default function SecurityModule() {
  const { activeRole, activeTenantName } = useAppSelector((state) => state.auth);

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
            Teachers can create &amp; update classroom activities and update their own personal profile via{" "}
            <code className="font-mono text-primary">/api/profile</code>. Students have strictly read-only access to view all their academic &amp; fee information.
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
            Public routes (<code className="font-mono text-primary">/</code>,{" "}
            <code className="font-mono text-primary">/login</code>) are open to visitors, while all{" "}
            <code className="font-mono text-primary">/dashboard/*</code> routes redirect unauthenticated sessions to{" "}
            <code className="font-mono text-primary">/login</code>.
          </p>
          <div className="pt-2 border-t border-border/60 text-[11px] font-mono text-emerald-600 dark:text-emerald-400 font-semibold">
            Session Guard Active
          </div>
        </Card>
      </div>
    </div>
  );
}
