"use client";

import { useState } from "react";
import { useAppSelector } from "@/redux/hooks";
import {
  useGetNoticesQuery,
  useCreateNoticeMutation,
} from "@/redux/api/baseApi";
import {
  Bell,
  Pin,
  Plus,
  Users,
  Calendar,
  CheckCircle2,
  AlertCircle,
  Megaphone,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Checkbox } from "@/components/ui/checkbox";
import { MetricCard } from "@/components/common/MetricCard";
import { DashboardBanner } from "@/components/common/DashboardBanner";
import { FormDialog } from "@/components/common/FormDialog";

export default function NoticesModule() {
  const { activeTenantId, activeTenantName, user } = useAppSelector((state) => state.auth);

  const { data: noticesResponse, isLoading } = useGetNoticesQuery({
    tenantId: activeTenantId,
  });

  const [createNotice, { isLoading: isPublishing }] = useCreateNoticeMutation();

  const [showNoticeModal, setShowNoticeModal] = useState(false);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [targetAudience, setTargetAudience] = useState("ALL");
  const [isPinned, setIsPinned] = useState(false);
  const [feedback, setFeedback] = useState("");

  const notices = noticesResponse?.data || [];

  const handlePublishNotice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title || !content) return;

    try {
      const res = await createNotice({
        title,
        content,
        targetAudience,
        isPinned,
        createdById: user?.id,
        tenantId: activeTenantId || "ideal-school",
      }).unwrap();

      if (res?.success) {
        setFeedback("Notice published successfully!");
        setTitle("");
        setContent("");
        setIsPinned(false);
        setTimeout(() => {
          setShowNoticeModal(false);
          setFeedback("");
        }, 1500);
      }
    } catch (err: any) {
      setFeedback(err?.data?.message || "Failed to publish notice.");
    }
  };

  return (
    <div className="space-y-6">
      <DashboardBanner
        badgeText="Communication"
        title="Institutional Notice Board & Bulletins"
        description={`Broadcast official circulars, exam schedules, and holiday announcements to all stakeholders in ${activeTenantName}.`}
        buttonText="Publish Notice"
        onButtonClick={() => setShowNoticeModal(true)}
      />

      {/* Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          title="Published Notices"
          value={notices.length.toString()}
          description="Active circulars"
          icon={Bell}
        />
        <MetricCard
          title="Pinned High-Priority"
          value={notices.filter((n: any) => n.isPinned).length.toString()}
          description="Sticky board alerts"
          icon={Pin}
        />
        <MetricCard
          title="All-Campus Reach"
          value={notices.filter((n: any) => n.targetAudience === "ALL").length.toString()}
          description="Broadcast to everyone"
          icon={Megaphone}
        />
        <MetricCard
          title="Role Targeted"
          value={notices.filter((n: any) => n.targetAudience !== "ALL").length.toString()}
          description="Faculty / Guardian only"
          icon={Users}
        />
      </div>

      {/* Notices Feed */}
      <div className="space-y-4">
        {isLoading ? (
          <Card className="rounded-xl border border-border bg-card p-12 text-center text-sm text-muted-foreground">
            Loading announcements...
          </Card>
        ) : notices.length === 0 ? (
          <Card className="rounded-xl border border-border bg-card p-12 text-center space-y-3">
            <p className="text-sm font-medium text-foreground">No circulars posted yet.</p>
            <p className="text-xs text-muted-foreground">Publish your first announcement to notify staff, students, and parents.</p>
          </Card>
        ) : (
          notices.map((n: any) => (
            <Card
              key={n.id}
              className={`rounded-xl border transition-all ${
                n.isPinned
                  ? "border-primary/40 bg-card/95 shadow-sm"
                  : "border-border bg-card shadow-xs"
              }`}
            >
              <CardHeader className="pb-3 border-b border-border/60 flex flex-row items-start justify-between">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    {n.isPinned && (
                      <span className="flex items-center gap-1 text-[11px] font-semibold text-primary">
                        <Pin className="h-3.5 w-3.5 fill-primary" />
                        Pinned
                      </span>
                    )}
                    <CardTitle className="text-base font-semibold text-foreground">
                      {n.title}
                    </CardTitle>
                  </div>
                  <CardDescription className="text-xs text-muted-foreground flex items-center gap-2">
                    <span>By {n.createdBy?.name || "School Administration"}</span>
                    <span>&bull;</span>
                    <span className="flex items-center gap-1">
                      <Calendar className="h-3 w-3" />
                      {new Date(n.createdAt).toLocaleDateString()}
                    </span>
                  </CardDescription>
                </div>

                <Badge
                  variant="outline"
                  className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                    n.targetAudience === "ALL"
                      ? "bg-primary/10 text-primary border-primary/20"
                      : "bg-muted text-foreground border-border"
                  }`}
                >
                  {n.targetAudience}
                </Badge>
              </CardHeader>

              <CardContent className="pt-4">
                <p className="text-xs text-muted-foreground leading-relaxed whitespace-pre-line">
                  {n.content}
                </p>
              </CardContent>
            </Card>
          ))
        )}
      </div>

      {/* Publish Notice Modal */}
      <FormDialog
        open={showNoticeModal}
        onOpenChange={setShowNoticeModal}
        title="Publish Institutional Announcement"
        description="Circulate notices across all portals or select a specific stakeholder audience."
        icon={Megaphone}
        maxWidth="lg"
      >
        <form onSubmit={handlePublishNotice} className="space-y-4">
                {feedback && (
                  <div className={`p-3 rounded-lg text-xs font-medium flex items-center gap-2 ${
                    feedback.includes("success")
                      ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20"
                      : "bg-destructive/10 text-destructive border border-destructive/20"
                  }`}>
                    {feedback.includes("success") ? <CheckCircle2 className="h-4 w-4 shrink-0" /> : <AlertCircle className="h-4 w-4 shrink-0" />}
                    <span>{feedback}</span>
                  </div>
                )}

                <div className="space-y-1.5">
                  <Label>Notice Title *</Label>
                  <Input
                    placeholder="e.g. Schedule for First Term Mid-Exam 2026"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="h-9 rounded-lg text-xs"
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label>Notice Body & Details *</Label>
                  <Textarea
                    rows={4}
                    placeholder="Write official announcement details here..."
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    required
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label>Target Audience</Label>
                    <NativeSelect
                      value={targetAudience}
                      onChange={(e) => setTargetAudience(e.target.value)}
                    >
                      <option value="ALL">Entire Campus (All Users)</option>
                      <option value="TEACHERS">Teachers Only</option>
                      <option value="STUDENTS">Students Only</option>
                      <option value="PARENTS">Parents Only</option>
                    </NativeSelect>
                  </div>

                  <div className="space-y-1.5 flex flex-col justify-end">
                    <div className="flex items-center gap-2 text-xs font-medium text-foreground h-9">
                      <Checkbox
                        checked={isPinned}
                        onCheckedChange={(checked) => setIsPinned(Boolean(checked))}
                      />
                      <span>Pin to top of notice board</span>
                    </div>
                  </div>
                </div>
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-border/80">
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowNoticeModal(false)}
              className="h-9 rounded-lg px-3.5 text-xs font-medium cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isPublishing}
              className="h-9 rounded-lg px-3.5 text-xs font-medium cursor-pointer bg-primary text-primary-foreground hover:bg-primary/90"
            >
              {isPublishing ? "Publishing..." : "Broadcast Notice"}
            </Button>
          </div>
        </form>
      </FormDialog>
    </div>
  );
}
