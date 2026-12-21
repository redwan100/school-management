"use client";

import { History } from "lucide-react";
import { useAppSelector } from "@/redux/hooks";
import { Badge } from "@/components/ui/badge";
import { AuditLogsPanel } from "@/components/modules/AuditLogsPanel";

export default function AuditLogsPage() {
  const { activeRole, activeTenantName } = useAppSelector((state) => state.auth);

  return (
    <div className="space-y-6">
      <div className="p-5 sm:p-6 rounded-2xl border border-border bg-card shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <History className="h-5 w-5 text-primary shrink-0" />
            <h1 className="text-xl font-bold tracking-tight text-foreground">
              Audit Logs &amp; Activity Trail
            </h1>
          </div>
          <p className="text-xs text-muted-foreground">
            Tamper-proof operational &amp; security audit trail with field-level diffing for{" "}
            {activeTenantName || "your institution"}.
          </p>
        </div>
        <Badge className="rounded-lg px-3 py-1 text-xs font-semibold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
          {activeRole === "SUPER_ADMIN" ? "Global & Tenant Audit" : "Append-Only Trail"}
        </Badge>
      </div>

      <AuditLogsPanel />
    </div>
  );
}
