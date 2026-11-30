"use client";

import { useState } from "react";
import { useGetDashboardStatsQuery, useGetTenantsQuery, useCreateTenantMutation } from "@/redux/api/baseApi";
import {
  Building2,
  Users,
  GraduationCap,
  TrendingUp,
  Plus,
  ExternalLink,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ShadcnSelect } from "@/components/ui/form-field";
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

interface SuperAdminViewProps {
  onNavigate?: (tab: string) => void;
}

export default function SuperAdminView({ onNavigate }: SuperAdminViewProps) {
  const { data: statsData } = useGetDashboardStatsQuery({
    role: "SUPER_ADMIN",
  });
  const { data: tenantsData } = useGetTenantsQuery();
  const [createTenant, { isLoading: isCreating }] = useCreateTenantMutation();

  const [showAddModal, setShowAddModal] = useState(false);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [email, setEmail] = useState("");
  const [plan, setPlan] = useState("PRO");
  const [feedbackMsg, setFeedbackMsg] = useState("");

  const stats = statsData?.stats || {
    totalTenants: 2,
    totalUsers: 6,
    totalStudents: 2,
    totalTeachers: 1,
    mrr: 25000,
  };

  const tenants = tenantsData?.data || [];

  const handleCreateTenant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !slug || !email) return;

    try {
      const res = await createTenant({
        name,
        slug,
        email,
        subscriptionPlan: plan,
      }).unwrap();

      if (res?.success) {
        setFeedbackMsg(`Successfully onboarded school: ${name}`);
        setName("");
        setSlug("");
        setEmail("");
        setTimeout(() => {
          setShowAddModal(false);
          setFeedbackMsg("");
        }, 1500);
      }
    } catch (err: any) {
      setFeedbackMsg(err?.data?.message || "Failed to create tenant");
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in-50 duration-200">
      {/* Top Banner */}
      <DashboardBanner
        badgeText="SaaS Multi-Tenant Control Center"
        badgeSubtext="PostgreSQL Schema Isolated"
        title="Super Admin SaaS Platform"
        description="Global management of registered school tenants, subscription licenses, cloud storage quotas, and platform scalability."
        actions={
          <Button
            onClick={() => setShowAddModal(!showAddModal)}
            className="shadow-xs"
          >
            <Plus className="h-4 w-4" />
            Onboard New School
          </Button>
        }
      />

      {/* Onboard Tenant Form Dialog */}
      <FormDialog
        open={showAddModal}
        onOpenChange={setShowAddModal}
        title="Provision New School Tenant"
        description="Creates a dedicated tenant domain slug, default academic year, and initial schema isolation."
        icon={Building2}
        maxWidth="xl"
      >
        <form onSubmit={handleCreateTenant} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>School Name *</Label>
              <Input
                placeholder="e.g. St. Joseph Academy"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (!slug) {
                    setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9]/g, "-"));
                  }
                }}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label>Subdomain Slug *</Label>
              <Input
                placeholder="e.g. st-joseph"
                value={slug}
                onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-"))}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label>Official Email *</Label>
              <Input
                type="email"
                placeholder="admin@school.edu"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label>SaaS Plan</Label>
              <ShadcnSelect
                value={plan}
                onValueChange={setPlan}
                options={[
                  { value: "BASIC", label: "Basic (Up to 500 Students)" },
                  { value: "PRO", label: "Pro (Up to 2,000 Students)" },
                  { value: "ENTERPRISE", label: "Enterprise (Unlimited)" },
                ]}
              />
            </div>
          </div>

          {feedbackMsg && (
            <p className="text-xs font-medium text-primary">
              {feedbackMsg}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2 border-t border-border/80">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowAddModal(false)}
            >
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={isCreating}>
              {isCreating ? "Provisioning..." : "Create Tenant"}
            </Button>
          </div>
        </form>
      </FormDialog>

      {/* 4 Standardized Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          title="Onboarded Schools"
          value={stats.totalTenants}
          subtitle="All active tenants"
          icon={Building2}
          trend="+100%"
          trendPositive={true}
        />
        <MetricCard
          title="Total Platform Users"
          value={stats.totalUsers}
          subtitle="Across 6 RBAC roles"
          icon={Users}
          trend="+18%"
          trendPositive={true}
        />
        <MetricCard
          title="Total Students Enrolled"
          value={stats.totalStudents}
          subtitle="Active campus learners"
          icon={GraduationCap}
        />
        <MetricCard
          title="Monthly Recurring (MRR)"
          value={`৳ ${Number(stats.mrr).toLocaleString()}`}
          subtitle="Enterprise subscriptions"
          icon={TrendingUp}
          trend="+24%"
          trendPositive={true}
        />
      </div>

      {/* Tenants Table */}
      <Card className="rounded-xl border border-border bg-card text-card-foreground shadow-xs">
        <CardHeader className="p-5 pb-3">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-sm font-semibold">Active Tenant Organizations</CardTitle>
              <CardDescription className="text-xs">
                List of registered schools with their domain mapping and database isolation metrics
              </CardDescription>
            </div>
            <Badge variant="outline" className="font-mono text-xs">
              {tenants.length} Tenants Found
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="p-5 pt-0">
          <div className="rounded-lg border border-border overflow-hidden">
            <Table>
              <TableHeader className="bg-muted/50">
                <TableRow className="border-b border-border">
                  <TableHead className="text-xs font-semibold h-10">School Name</TableHead>
                  <TableHead className="text-xs font-semibold h-10">Subdomain Slug</TableHead>
                  <TableHead className="text-xs font-semibold h-10">Plan</TableHead>
                  <TableHead className="text-xs font-semibold h-10">Status</TableHead>
                  <TableHead className="text-xs font-semibold h-10">Students</TableHead>
                  <TableHead className="text-xs font-semibold h-10">Staff</TableHead>
                  <TableHead className="text-xs font-semibold h-10 text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {tenants.map((t: any) => (
                  <TableRow key={t.id} className="hover:bg-muted/40 border-b border-border last:border-none">
                    <TableCell className="font-medium text-xs text-foreground py-3">
                      <div className="flex items-center gap-2.5">
                        <div className="h-8 w-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center font-bold text-xs shrink-0">
                          {t.name.slice(0, 1)}
                        </div>
                        <div className="truncate">
                          <p className="font-semibold text-xs text-foreground truncate">{t.name}</p>
                          <p className="text-[10px] text-muted-foreground truncate">{t.email}</p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground py-3">
                      {t.slug}.domain.com
                    </TableCell>
                    <TableCell className="py-3">
                      <Badge variant="outline" className="text-[10px] uppercase font-bold">
                        {t.subscriptionPlan}
                      </Badge>
                    </TableCell>
                    <TableCell className="py-3">
                      <Badge variant="success" className="text-[10px]">
                        {t.subscriptionStatus}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground py-3">
                      {t._count?.studentProfiles ?? 0}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground py-3">
                      {t._count?.staffProfiles ?? 0}
                    </TableCell>
                    <TableCell className="text-right py-3">
                      <Button variant="ghost" size="sm" className="h-8 text-xs gap-1 text-primary">
                        Manage
                        <ExternalLink className="h-3 w-3" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
