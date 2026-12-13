"use client";

import { useState } from "react";
import { useAppSelector, useAppDispatch } from "@/redux/hooks";
import { currencyFormatter } from "@/utils/currencyFormatter";
import {
  useGetTenantsQuery,
  useCreateTenantMutation,
} from "@/redux/api/baseApi";
import { switchTenant } from "@/redux/features/authSlice";
import {
  Building2,
  Plus,
  Globe,
  Users,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  ShieldCheck,
  CreditCard,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FormSwitch, ShadcnSelect } from "@/components/ui/form-field";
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

export default function TenantsModule() {
  const dispatch = useAppDispatch();
  const { activeTenantId } = useAppSelector((state) => state.auth);

  const { data: tenantsResponse, isLoading } = useGetTenantsQuery();
  const [createTenant, { isLoading: isCreating }] = useCreateTenantMutation();

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [customDomain, setCustomDomain] = useState("");
  const [plan, setPlan] = useState("ENTERPRISE");
  const [adminName, setAdminName] = useState("");
  const [adminEmail, setAdminEmail] = useState("");
  const [adminPassword, setAdminPassword] = useState("admin123");
  const [feedback, setFeedback] = useState("");

  const tenants = tenantsResponse?.data || [];

  const handleNameChange = (val: string) => {
    setName(val);
    setSlug(
      val
        .toLowerCase()
        .replace(/[^a-z0-9]/g, "-")
        .replace(/-+/g, "-")
        .slice(0, 30)
    );
  };

  const handleCreateTenant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !slug) return;

    try {
      const res = await createTenant({
        name,
        slug,
        customDomain: customDomain || undefined,
        plan,
        adminName: adminName || `${name} Admin`,
        adminEmail: adminEmail || `admin@${slug}.edu.bd`,
        adminPassword,
      }).unwrap();

      if (res?.success) {
        setFeedback(`Tenant "${name}" successfully provisioned with dedicated database schema isolation!`);
        setName("");
        setSlug("");
        setCustomDomain("");
        setAdminName("");
        setAdminEmail("");
        setTimeout(() => {
          setShowCreateModal(false);
          setFeedback("");
        }, 1500);
      }
    } catch (err: any) {
      setFeedback(err?.data?.message || "Failed to provision school tenant.");
    }
  };

  const handleSwitchTenant = (tenant: any) => {
    dispatch(
      switchTenant({
        id: tenant.id,
        name: tenant.name,
        slug: tenant.slug,
      })
    );
  };

  return (
    <div className="space-y-6">
      <DashboardBanner
        badgeText="SaaS Multi-Tenancy"
        title="Multi-School Tenant Onboarding & Orchestration"
        description="Provision, isolate, and manage school institutions with dedicated tenantId domains and enterprise plans."
        buttonText="Onboard New School"
        onButtonClick={() => setShowCreateModal(true)}
      />

      {/* Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          title="Total Onboarded Schools"
          value={tenants.length.toString()}
          description="Provisioned institutional tenants"
          icon={Building2}
        />
        <MetricCard
          title="Active Subscriptions"
          value={tenants.filter((t: any) => t.status === "ACTIVE").length.toString()}
          description="Licensed SaaS institutions"
          icon={CreditCard}
        />
        <MetricCard
          title="Total Users Across Tenants"
          value={tenants.reduce((acc: number, curr: any) => acc + (curr._count?.users || 0), 0).toString()}
          description="Isolated across databases"
          icon={Users}
        />
        <MetricCard
          title="Platform Health"
          value="100% SLA"
          description="High-availability isolation"
          icon={ShieldCheck}
        />
      </div>

      {/* Tenants Table */}
      <Card className="rounded-xl border border-border bg-card shadow-xs">
        <CardHeader className="pb-3 border-b border-border flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-base font-semibold text-foreground">
              Registered Institutional Tenants
            </CardTitle>
            <CardDescription className="text-xs text-muted-foreground">
              All schools onboarded to the SaaS platform. Click 'Switch Context' to inspect an isolated tenant.
            </CardDescription>
          </div>
          <Button
            size="sm"
            onClick={() => setShowCreateModal(true)}
            className="h-9 rounded-lg px-3.5 text-xs font-medium cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5 mr-1.5" />
            Provision Tenant
          </Button>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader className="bg-muted/40">
                <TableRow className="border-b border-border hover:bg-transparent">
                  <TableHead className="text-xs font-semibold text-muted-foreground">School Name & Domain</TableHead>
                  <TableHead className="text-xs font-semibold text-muted-foreground">Tenant Slug</TableHead>
                  <TableHead className="text-xs font-semibold text-muted-foreground">Plan Tier</TableHead>
                  <TableHead className="text-xs font-semibold text-muted-foreground">Users</TableHead>
                  <TableHead className="text-xs font-semibold text-muted-foreground">Status</TableHead>
                  <TableHead className="text-xs font-semibold text-muted-foreground text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-8 text-xs text-muted-foreground">
                      Loading provisioned institutions...
                    </TableCell>
                  </TableRow>
                ) : tenants.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-8 text-xs text-muted-foreground">
                      No school institutions provisioned yet.
                    </TableCell>
                  </TableRow>
                ) : (
                  tenants.map((t: any) => {
                    const isCurrent = activeTenantId === t.id;
                    return (
                      <TableRow key={t.id} className="border-b border-border/50 hover:bg-muted/30">
                        <TableCell>
                          <div className="font-semibold text-xs text-foreground flex items-center gap-2">
                            <Building2 className="h-4 w-4 text-primary shrink-0" />
                            {t.name}
                            {isCurrent && (
                              <Badge variant="outline" className="text-[10px] bg-primary/10 text-primary border-primary/20">
                                Active Context
                              </Badge>
                            )}
                          </div>
                          <div className="text-[10px] text-muted-foreground flex items-center gap-1 mt-0.5">
                            <Globe className="h-3 w-3" />
                            {t.customDomain || `${t.slug}.edusaas.cloud`}
                          </div>
                        </TableCell>
                        <TableCell className="font-mono text-xs text-muted-foreground">
                          {t.slug}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className="rounded-md px-2 py-0.5 text-[11px] font-semibold bg-primary/5 text-primary">
                            {t.plan || "ENTERPRISE"}
                          </Badge>
                        </TableCell>
                        <TableCell className="font-mono text-xs text-foreground">
                          {t._count?.users || 0}
                        </TableCell>
                        <TableCell>
                          <Badge
                            className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                              t.status === "ACTIVE"
                                ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30"
                                : "bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30"
                            }`}
                          >
                            {t.status || "ACTIVE"}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            size="sm"
                            variant={isCurrent ? "outline" : "default"}
                            onClick={() => handleSwitchTenant(t)}
                            className={`h-8 rounded-lg px-2.5 text-xs font-medium cursor-pointer ${
                              isCurrent
                                ? "border-primary text-primary"
                                : "bg-primary text-primary-foreground hover:bg-primary/90"
                            }`}
                          >
                            {isCurrent ? "Selected" : "Switch Context"}
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Provision Tenant Modal */}
      <FormDialog
        open={showCreateModal}
        onOpenChange={setShowCreateModal}
        title="Provision New School Tenant"
        description="Set up an isolated institutional workspace with automatic database tenantId mapping."
        icon={Building2}
        badgeText="Multi-Tenant"
        maxWidth="lg"
      >
        <form onSubmit={handleCreateTenant} className="space-y-4">
          {feedback && (
            <div className={`p-3 rounded-lg text-xs font-medium flex items-center gap-2 ${
              feedback.includes("success") || feedback.includes("provisioned")
                ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20"
                : "bg-destructive/10 text-destructive border border-destructive/20"
            }`}>
              {feedback.includes("success") ? <CheckCircle2 className="h-4 w-4 shrink-0" /> : <AlertCircle className="h-4 w-4 shrink-0" />}
              <span>{feedback}</span>
            </div>
          )}

          <div className="space-y-1.5">
            <Label>Institution / School Name *</Label>
            <Input
              placeholder="e.g. St. Joseph Higher Secondary School"
              value={name}
              onChange={(e) => handleNameChange(e.target.value)}
              className="h-9 rounded-lg text-xs"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Subdomain Slug *</Label>
              <Input
                placeholder="e.g. st-joseph"
                value={slug}
                onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))}
                className="h-9 rounded-lg text-xs font-mono"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label>Custom Domain (Optional)</Label>
              <Input
                placeholder="e.g. portal.josephite.edu.bd"
                value={customDomain}
                onChange={(e) => setCustomDomain(e.target.value)}
                className="h-9 rounded-lg text-xs font-mono"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Subscription Tier</Label>
            <ShadcnSelect
              value={plan}
              onValueChange={setPlan}
              options={[
                { value: "STARTER", label: `Starter Tier (${currencyFormatter(49, "USD")}/mo)` },
                { value: "PROFESSIONAL", label: `Professional Tier (${currencyFormatter(149, "USD")}/mo)` },
                { value: "ENTERPRISE", label: `Enterprise Multi-Campus (${currencyFormatter(299, "USD")}/mo)` },
              ]}
            />
          </div>

          {/* Shadcn Reusable Switch for Tenant Activation */}
          <FormSwitch
            label="Instant Tenant Activation"
            description="Immediately provision multi-tenant PostgreSQL schema and grant live login access."
            checked={true}
            disabled={true}
          />

          <div className="p-3 rounded-lg bg-muted/40 border border-border space-y-3">
            <p className="text-xs font-semibold text-foreground">
              Initial School Admin Account (Auto-Created)
            </p>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label className="text-[10px] text-muted-foreground uppercase font-semibold">Admin Name</Label>
                <Input
                  placeholder="Principal / Admin"
                  value={adminName}
                  onChange={(e) => setAdminName(e.target.value)}
                  className="h-8 rounded-md text-xs"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-[10px] text-muted-foreground uppercase font-semibold">Admin Email</Label>
                <Input
                  type="email"
                  placeholder={`admin@${slug || "school"}.edu.bd`}
                  value={adminEmail}
                  onChange={(e) => setAdminEmail(e.target.value)}
                  className="h-8 rounded-md text-xs"
                />
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-border flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowCreateModal(false)}
              className="h-9 rounded-lg px-3.5 text-xs font-medium cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isCreating}
              className="h-9 rounded-lg px-3.5 text-xs font-medium cursor-pointer bg-primary text-primary-foreground hover:bg-primary/90"
            >
              {isCreating ? "Provisioning..." : "Provision Tenant"}
            </Button>
          </div>
        </form>
      </FormDialog>
    </div>
  );
}
