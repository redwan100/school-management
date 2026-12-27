"use client";

import { useMemo, useState } from "react";
import { useAppSelector } from "@/redux/hooks";
import {
  useGetNoticesQuery,
  useCreateNoticeMutation,
  useUpdateNoticeMutation,
  useDeleteNoticeMutation,
} from "@/redux/api/baseApi";
import {
  Bell,
  Pin,
  Plus,
  Users,
  AlertCircle,
  Megaphone,
  FileText,
  Image as ImageIcon,
  ExternalLink,
  X,
  Eye,
  Search,
  Sparkles,
  Paperclip,
  MoreVertical,
  ArrowRight,
  Clock,
} from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { KubaiDuotoneUpload } from "@/components/icons/KubaiDuotoneUploadIcon";
import { CooliconsDownloadDuocolorRound } from "@/components/icons/CooliconsDownloadDuocolorRoundIcon";
import { cn } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { FormSwitch, ShadcnSelect } from "@/components/ui/form-field";
import { FormDialog } from "@/components/common/FormDialog";
import { AnimatedNumber } from "@/components/common/AnimatedNumber";
import { RichTextEditor } from "@/components/blogs/RichTextEditor";
import { stripBlogPreviewText } from "@/components/blogs/BlogContentRenderer";
import { WithiconsEditDuo } from "@/components/icons/EditDuoIcon";
import { IcTwotoneDelete } from "@/components/icons/TrashDuoIcon";
import { NoticeAnalyticsCharts } from "@/components/modules/NoticeAnalyticsCharts";
import { UimCalender } from "@/components/icons/UimCalenderIcon";

const AUDIENCE_BADGE_MAP: Record<string, { label: string; cls: string }> = {
  ALL: {
    label: "All Campus",
    cls: "bg-primary/12 text-primary border-primary/25",
  },
  TEACHERS: {
    label: "Teachers Only",
    cls: "bg-chart-5/12 text-chart-5 border-chart-5/25",
  },
  STUDENTS: {
    label: "Students Only",
    cls: "bg-chart-2/12 text-chart-2 border-chart-2/25",
  },
  PARENTS: {
    label: "Parents Only",
    cls: "bg-chart-4/15 text-chart-4 border-chart-4/30",
  },
};

function getInitials(name?: string | null): string {
  const clean = String(name || "").trim();
  if (!clean) return "AD";
  return clean
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

function isPdfAttachment(url?: string | null): boolean {
  if (!url) return false;
  return url.toLowerCase().split("?")[0].endsWith(".pdf");
}

function getFileNameFromUrl(url?: string | null): string {
  if (!url) return "Attached Circular";
  const raw = url.split("?")[0].split("/").pop() || "Attached Circular";
  return raw.replace(/^\d+-/, "");
}

function formatNoticeHtml(rawContent?: string | null): string {
  const text = String(rawContent || "").trim();
  if (!text) return "";
  if (/<[a-z][\s\S]*>/i.test(text)) {
    return text;
  }
  const escaped = text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
  return `<p>${escaped.replace(/\n/g, "<br />")}</p>`;
}

export default function NoticesModule() {
  const { activeTenantId, activeTenantName, activeRole, user } = useAppSelector(
    (state) => state.auth
  );
  const canModify = activeRole === "SUPER_ADMIN" || activeRole === "SCHOOL_ADMIN";

  const { data: noticesResponse, isLoading } = useGetNoticesQuery({
    tenantId: activeTenantId,
  });

  const [createNotice, { isLoading: isPublishing }] = useCreateNoticeMutation();
  const [updateNotice, { isLoading: isUpdating }] = useUpdateNoticeMutation();
  const [deleteNotice, { isLoading: isDeleting }] = useDeleteNoticeMutation();

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [audienceFilter, setAudienceFilter] = useState("ALL_FILTER");
  const [pinnedOnly, setPinnedOnly] = useState(false);

  // Compose / Edit Modal State
  const [showNoticeModal, setShowNoticeModal] = useState(false);
  const [editingNotice, setEditingNotice] = useState<any | null>(null);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [targetAudience, setTargetAudience] = useState("ALL");
  const [isPinned, setIsPinned] = useState(false);
  const [formError, setFormError] = useState("");

  // File Upload States (PDF & Image)
  const [attachmentUrl, setAttachmentUrl] = useState("");
  const [attachmentName, setAttachmentName] = useState("");
  const [attachmentType, setAttachmentType] = useState<"IMAGE" | "PDF" | "">("");
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");

  // View / Preview / Delete Modals
  const [viewingNotice, setViewingNotice] = useState<any | null>(null);
  const [deletingNotice, setDeletingNotice] = useState<any | null>(null);
  const [previewAttachment, setPreviewAttachment] = useState<{
    url: string;
    name: string;
    type: "IMAGE" | "PDF";
  } | null>(null);

  const notices: any[] = noticesResponse?.data || [];

  const pinnedCount = useMemo(
    () => notices.filter((n) => Boolean(n.isPinned)).length,
    [notices]
  );
  const allCampusCount = useMemo(
    () => notices.filter((n) => n.targetAudience === "ALL").length,
    [notices]
  );
  const targetedCount = useMemo(
    () => notices.filter((n) => n.targetAudience !== "ALL").length,
    [notices]
  );

  const filteredNotices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return notices.filter((n) => {
      if (pinnedOnly && !n.isPinned) return false;
      if (audienceFilter !== "ALL_FILTER" && n.targetAudience !== audienceFilter) {
        return false;
      }
      if (!q) return true;
      const t = String(n.title || "").toLowerCase();
      const bodyText = stripBlogPreviewText(n.content || "", 5000).toLowerCase();
      const author = String(n.createdBy?.name || "").toLowerCase();
      return t.includes(q) || bodyText.includes(q) || author.includes(q);
    });
  }, [notices, searchQuery, audienceFilter, pinnedOnly]);

  const hasActiveFilters =
    searchQuery.trim() !== "" || audienceFilter !== "ALL_FILTER" || pinnedOnly;

  const resetComposeForm = () => {
    setEditingNotice(null);
    setTitle("");
    setContent("");
    setTargetAudience("ALL");
    setIsPinned(false);
    setAttachmentUrl("");
    setAttachmentName("");
    setAttachmentType("");
    setUploadError("");
    setFormError("");
  };

  const openCreateModal = () => {
    resetComposeForm();
    setShowNoticeModal(true);
  };

  const openEditModal = (notice: any) => {
    setEditingNotice(notice);
    setTitle(notice.title || "");
    setContent(formatNoticeHtml(notice.content));
    setTargetAudience(notice.targetAudience || "ALL");
    setIsPinned(Boolean(notice.isPinned));
    const url = notice.attachmentUrl || "";
    setAttachmentUrl(url);
    setAttachmentName(url ? getFileNameFromUrl(url) : "");
    setAttachmentType(url ? (isPdfAttachment(url) ? "PDF" : "IMAGE") : "");
    setUploadError("");
    setFormError("");
    setShowNoticeModal(true);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const isImage = file.type.startsWith("image/");
    const isPdf =
      file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");

    if (!isImage && !isPdf) {
      setUploadError("Only PDF documents and images (PNG, JPG, WebP) are allowed.");
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setUploadError("File size exceeds 10MB limit.");
      return;
    }

    setUploadError("");
    setIsUploading(true);

    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("folder", "notices");

      const res = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();
      if (data.success && data.url) {
        setAttachmentUrl(data.url);
        setAttachmentName(file.name);
        setAttachmentType(isPdf ? "PDF" : "IMAGE");
      } else {
        setUploadError(data.message || "Failed to upload file.");
      }
    } catch (err: any) {
      setUploadError(err?.message || "Upload request failed.");
    } finally {
      setIsUploading(false);
    }
  };

  const removeAttachment = () => {
    setAttachmentUrl("");
    setAttachmentName("");
    setAttachmentType("");
    setUploadError("");
  };

  const handleSaveNotice = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");

    const cleanTitle = title.trim();
    const plainBody = stripBlogPreviewText(content, 5000).trim();

    if (!cleanTitle) {
      setFormError("Please enter a notice title.");
      return;
    }
    if (!plainBody) {
      setFormError("Please write the notice details in the editor.");
      return;
    }

    try {
      const res = editingNotice
        ? await updateNotice({
            id: editingNotice.id,
            title: cleanTitle,
            content,
            targetAudience,
            isPinned,
            attachmentUrl: attachmentUrl || null,
          }).unwrap()
        : await createNotice({
            title: cleanTitle,
            content,
            targetAudience,
            isPinned,
            attachmentUrl: attachmentUrl || undefined,
            createdById: user?.id,
            tenantId: activeTenantId || "ideal-school",
          }).unwrap();

      if (res?.success) {
        setShowNoticeModal(false);
        resetComposeForm();
      }
    } catch (err: any) {
      setFormError(err?.data?.message || "Failed to save notice.");
    }
  };

  const handleTogglePin = async (notice: any) => {
    if (!canModify) return;
    try {
      await updateNotice({
        id: notice.id,
        isPinned: !notice.isPinned,
      }).unwrap();
    } catch {
      // Handled via global toast middleware
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingNotice) return;
    try {
      await deleteNotice({ id: deletingNotice.id }).unwrap();
      if (viewingNotice?.id === deletingNotice.id) {
        setViewingNotice(null);
      }
      setDeletingNotice(null);
    } catch {
      // Handled via global toast middleware
    }
  };

  const isSaving = isPublishing || isUpdating;

  return (
    <div className="space-y-6 animate-in fade-in-50 duration-200">
      {/* Modern Hero Banner */}
      <div className="relative overflow-hidden rounded-2xl border border-primary/20 bg-gradient-to-br from-primary/[0.09] via-card to-chart-2/[0.08] p-5 sm:p-6 shadow-xs">
        <div className="pointer-events-none absolute -right-14 -top-14 h-44 w-44 rounded-full bg-primary/10 blur-2xl" />
        <div className="pointer-events-none absolute -bottom-16 left-1/3 h-40 w-40 rounded-full bg-chart-2/10 blur-2xl" />

        <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="flex items-start gap-4 max-w-2xl">
            <div className="hidden sm:flex h-12 w-12 rounded-2xl bg-gradient-to-br from-primary to-primary/80 text-primary-foreground items-center justify-center shrink-0 shadow-sm ring-4 ring-primary/10">
              <Megaphone className="h-6 w-6" />
            </div>
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <Badge
                  variant="outline"
                  className="text-[11px] font-semibold bg-primary/12 text-primary border-primary/25 px-2.5 py-0.5 rounded-full gap-1.5"
                >
                  <Sparkles className="h-3 w-3" />
                  Communication
                </Badge>
                {activeTenantName && (
                  <span className="text-[11px] font-medium text-muted-foreground">
                    {activeTenantName}
                  </span>
                )}
              </div>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
                Institutional Notice Board &amp; Bulletins
              </h1>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Official circulars, exam schedules, PDF bulletins, and campus announcements with rich formatting.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 lg:shrink-0">
            {canModify ? (
              <Button
                onClick={openCreateModal}
                className="h-9.5 rounded-xl px-4 text-xs font-semibold cursor-pointer bg-primary text-primary-foreground hover:bg-primary/90 shadow-sm transition-all"
              >
                <Plus className="h-4 w-4 mr-1.5" />
                Publish Notice
              </Button>
            ) : (
              <Badge
                variant="outline"
                className="text-xs py-1.5 px-3 font-semibold bg-primary/10 text-primary border-primary/25 gap-1.5 rounded-xl"
              >
                <Bell className="h-3.5 w-3.5" />
                Official Circular Feed
              </Badge>
            )}
          </div>
        </div>
      </div>

      {/* Variable-Color Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="group relative overflow-hidden rounded-2xl border border-border/80 bg-gradient-to-br from-primary/[0.07] via-card to-card p-5 shadow-xs hover:border-primary/40 hover:shadow-sm transition-all">
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-primary via-primary/70 to-transparent" />
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-muted-foreground">Published Notices</p>
              <div className="text-3xl font-extrabold tracking-tight text-foreground">
                <AnimatedNumber value={notices.length} />
              </div>
            </div>
            <div className="h-10 w-10 rounded-xl bg-primary/15 text-primary border border-primary/20 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
              <Bell className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-3 text-[11px] text-muted-foreground">Active circulars</p>
        </div>

        <div className="group relative overflow-hidden rounded-2xl border border-border/80 bg-gradient-to-br from-chart-4/[0.08] via-card to-card p-5 shadow-xs hover:border-chart-4/40 hover:shadow-sm transition-all">
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-chart-4 via-chart-4/70 to-transparent" />
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-muted-foreground">Pinned High-Priority</p>
              <div className="text-3xl font-extrabold tracking-tight text-foreground">
                <AnimatedNumber value={pinnedCount} />
              </div>
            </div>
            <div className="h-10 w-10 rounded-xl bg-chart-4/15 text-chart-4 border border-chart-4/30 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
              <Pin className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-3 text-[11px] text-muted-foreground">Sticky board alerts</p>
        </div>

        <div className="group relative overflow-hidden rounded-2xl border border-border/80 bg-gradient-to-br from-chart-2/[0.07] via-card to-card p-5 shadow-xs hover:border-chart-2/40 hover:shadow-sm transition-all">
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-chart-2 via-chart-2/70 to-transparent" />
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-muted-foreground">All-Campus Reach</p>
              <div className="text-3xl font-extrabold tracking-tight text-foreground">
                <AnimatedNumber value={allCampusCount} />
              </div>
            </div>
            <div className="h-10 w-10 rounded-xl bg-chart-2/15 text-chart-2 border border-chart-2/25 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
              <Megaphone className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-3 text-[11px] text-muted-foreground">Broadcast to everyone</p>
        </div>

        <div className="group relative overflow-hidden rounded-2xl border border-border/80 bg-gradient-to-br from-chart-5/[0.07] via-card to-card p-5 shadow-xs hover:border-chart-5/40 hover:shadow-sm transition-all">
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-chart-5 via-chart-5/70 to-transparent" />
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-muted-foreground">Role Targeted</p>
              <div className="text-3xl font-extrabold tracking-tight text-foreground">
                <AnimatedNumber value={targetedCount} />
              </div>
            </div>
            <div className="h-10 w-10 rounded-xl bg-chart-5/15 text-chart-5 border border-chart-5/25 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
              <Users className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-3 text-[11px] text-muted-foreground">Faculty / Guardian / Student</p>
        </div>
      </div>

      {/* Interactive Modern Notice Analytics Charts */}
      <NoticeAnalyticsCharts notices={notices} />

      {/* Search & Audience Filter Bar */}
      <div className="rounded-2xl border border-border/80 bg-card/90 p-3.5 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="h-3.5 w-3.5 text-primary absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            placeholder="Search circulars by title, details, or publisher..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="h-9 pl-9 pr-8 text-xs rounded-xl bg-background border-border/80"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              aria-label="Clear notice search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl border border-border/80 bg-muted/50">
            {[
              { value: "ALL_FILTER", label: "All" },
              { value: "ALL", label: "All Campus" },
              { value: "TEACHERS", label: "Teachers" },
              { value: "STUDENTS", label: "Students" },
              { value: "PARENTS", label: "Parents" },
            ].map((item) => (
              <button
                key={item.value}
                type="button"
                onClick={() => setAudienceFilter(item.value)}
                className={cn(
                  "px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all cursor-pointer",
                  audienceFilter === item.value
                    ? "bg-primary text-primary-foreground shadow-2xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {item.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setPinnedOnly((p) => !p)}
            className={cn(
              "inline-flex items-center gap-1.5 h-8 px-3 rounded-xl text-[11px] font-semibold border transition-all cursor-pointer",
              pinnedOnly
                ? "bg-chart-4/15 text-chart-4 border-chart-4/35 shadow-2xs"
                : "bg-card text-muted-foreground border-border/80 hover:text-foreground"
            )}
          >
            <Pin className="h-3 w-3" />
            Pinned ({pinnedCount})
          </button>

          {hasActiveFilters && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => {
                setSearchQuery("");
                setAudienceFilter("ALL_FILTER");
                setPinnedOnly(false);
              }}
              className="h-8 px-2.5 rounded-xl text-[11px] text-destructive hover:bg-destructive/10 cursor-pointer"
            >
              <X className="h-3.5 w-3.5 mr-1" />
              Reset
            </Button>
          )}
        </div>
      </div>

      {/* Notices Feed Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {isLoading ? (
          <div className="col-span-full grid grid-cols-1 lg:grid-cols-2 gap-5">
            {[0, 1].map((idx) => (
              <div
                key={idx}
                className="rounded-2xl border border-border/70 bg-card p-6 space-y-4 animate-pulse"
              >
                <div className="flex items-center justify-between">
                  <div className="h-5 w-36 rounded-full bg-muted" />
                  <div className="h-7 w-7 rounded-lg bg-muted" />
                </div>
                <div className="h-5 w-3/4 rounded-lg bg-muted" />
                <div className="space-y-2">
                  <div className="h-3.5 w-full rounded bg-muted/70" />
                  <div className="h-3.5 w-5/6 rounded bg-muted/70" />
                </div>
                <div className="pt-4 border-t border-border/60 flex items-center justify-between">
                  <div className="h-6 w-32 rounded-full bg-muted" />
                  <div className="h-8 w-28 rounded-xl bg-muted" />
                </div>
              </div>
            ))}
          </div>
        ) : filteredNotices.length === 0 ? (
          <Card className="col-span-full rounded-2xl border border-dashed border-border bg-card/70 p-12 text-center space-y-3">
            <div className="h-11 w-11 rounded-2xl bg-primary/10 text-primary border border-primary/20 flex items-center justify-center mx-auto">
              <Megaphone className="h-5 w-5" />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-bold text-foreground">
                {notices.length === 0 ? "No Circulars Posted Yet" : "No Matching Notices Found"}
              </p>
              <p className="text-xs text-muted-foreground">
                {notices.length === 0
                  ? "Publish your first announcement with rich formatting or PDF attachments."
                  : "Try clearing your search or audience filters."}
              </p>
            </div>
            {notices.length === 0 && canModify && (
              <Button size="sm" onClick={openCreateModal} className="h-8.5 rounded-xl text-xs cursor-pointer">
                <Plus className="h-3.5 w-3.5 mr-1.5" />
                Publish First Notice
              </Button>
            )}
          </Card>
        ) : (
          filteredNotices.map((n: any) => {
            const audience = AUDIENCE_BADGE_MAP[n.targetAudience] || AUDIENCE_BADGE_MAP.ALL;
            const authorName = n.createdBy?.name || "School Administration";
            const isPdf = isPdfAttachment(n.attachmentUrl);
            const attachmentLabel = getFileNameFromUrl(n.attachmentUrl);
            const previewSnippet = stripBlogPreviewText(n.content, 200);
            const formattedDate = new Date(n.createdAt).toLocaleDateString("en-GB", {
              day: "2-digit",
              month: "short",
              year: "numeric",
            });

            return (
              <Card
                key={n.id}
                className={cn(
                  "group relative overflow-hidden rounded-2xl border bg-card shadow-xs transition-all duration-200 hover:shadow-md hover:-translate-y-0.5 flex flex-col",
                  n.isPinned
                    ? "border-primary/35 ring-1 ring-primary/10 hover:border-primary/55"
                    : "border-border/80 hover:border-primary/35"
                )}
              >
                {/* Top Accent Strip */}
                <div
                  className={cn(
                    "h-1 w-full",
                    n.isPinned
                      ? "bg-gradient-to-r from-primary via-amber-500/80 to-chart-2/70"
                      : "bg-gradient-to-r from-primary/65 via-chart-3/45 to-transparent"
                  )}
                />

                {/* Card Header: Badges + 3-Dot Admin Action Popover */}
                <div className="px-5 pt-4 pb-3 border-b border-border/60 bg-gradient-to-br from-muted/35 via-card to-card flex items-start justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {n.isPinned && (
                      <Badge
                        variant="outline"
                        className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/30 gap-1"
                      >
                        <Pin className="h-2.5 w-2.5 fill-current" />
                        Pinned
                      </Badge>
                    )}
                    <Badge
                      variant="outline"
                      className={cn("text-[10px] font-semibold px-2.5 py-0.5 rounded-full", audience.cls)}
                    >
                      {audience.label}
                    </Badge>
                    {n.attachmentUrl && (
                      <Badge
                        variant="outline"
                        className={cn(
                          "text-[10px] font-semibold px-2.5 py-0.5 rounded-full gap-1",
                          isPdf
                            ? "bg-destructive/10 text-destructive border-destructive/25"
                            : "bg-chart-2/12 text-chart-2 border-chart-2/25"
                        )}
                      >
                        <Paperclip className="h-2.5 w-2.5" />
                        {isPdf ? "PDF Circular" : "Image"}
                      </Badge>
                    )}
                  </div>

                  {canModify && (
                    <Popover>
                      <PopoverTrigger
                        aria-label={`Actions for ${n.title}`}
                        className="h-8 w-8 rounded-xl border border-border/70 bg-background/80 hover:bg-muted text-muted-foreground hover:text-foreground inline-flex items-center justify-center transition-colors cursor-pointer shrink-0"
                      >
                        <MoreVertical className="h-4 w-4" />
                      </PopoverTrigger>
                      <PopoverContent
                        align="end"
                        sideOffset={6}
                        className="w-48 p-1.5 rounded-xl border border-border/90 bg-popover shadow-lg space-y-1"
                      >
                        <button
                          type="button"
                          onClick={() => handleTogglePin(n)}
                          className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium text-foreground hover:bg-amber-500/10 hover:text-amber-700 dark:hover:text-amber-300 transition-colors cursor-pointer"
                        >
                          <span className="h-6 w-6 rounded-md bg-amber-500/12 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                            <Pin className="h-3.5 w-3.5" />
                          </span>
                          <span>{n.isPinned ? "Unpin Notice" : "Pin to Top"}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(n)}
                          className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium text-foreground hover:bg-primary/10 hover:text-primary transition-colors cursor-pointer"
                        >
                          <span className="h-6 w-6 rounded-md bg-primary/12 text-primary flex items-center justify-center shrink-0">
                            <WithiconsEditDuo className="h-3.5 w-3.5" />
                          </span>
                          <span>Edit Notice</span>
                        </button>
                        <div className="h-px bg-border/70 my-1" />
                        <button
                          type="button"
                          onClick={() => setDeletingNotice(n)}
                          className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium text-destructive hover:bg-destructive/10 transition-colors cursor-pointer"
                        >
                          <span className="h-6 w-6 rounded-md bg-destructive/12 text-destructive flex items-center justify-center shrink-0">
                            <IcTwotoneDelete className="h-3.5 w-3.5" />
                          </span>
                          <span>Delete Notice</span>
                        </button>
                      </PopoverContent>
                    </Popover>
                  )}
                </div>

                {/* Card Body: Icon + Title + Excerpt + Optional Attachment */}
                <CardContent className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-3">
                    <div
                      onClick={() => setViewingNotice(n)}
                      className="flex items-start gap-3 cursor-pointer"
                    >
                      <div
                        className={cn(
                          "h-10 w-10 rounded-xl flex items-center justify-center shrink-0 border transition-transform duration-200 group-hover:scale-105",
                          n.isPinned
                            ? "bg-primary/12 text-primary border-primary/25"
                            : "bg-muted/60 text-primary border-border/80"
                        )}
                      >
                        <Megaphone className="h-4.5 w-4.5" />
                      </div>
                      <div className="min-w-0 flex-1 space-y-1">
                        <h3 className="text-[15.5px] font-bold text-foreground leading-snug group-hover:text-primary transition-colors line-clamp-2">
                          {n.title}
                        </h3>
                        <p className="text-[11px] text-muted-foreground flex items-center gap-1.5">
                          <Clock className="h-3 w-3 text-primary/70 shrink-0" />
                          <span>Published {formattedDate}</span>
                        </p>
                      </div>
                    </div>

                    {previewSnippet && (
                      <p
                        onClick={() => setViewingNotice(n)}
                        className="text-xs text-muted-foreground leading-relaxed line-clamp-3 cursor-pointer pl-0.5"
                      >
                        {previewSnippet}
                      </p>
                    )}

                    {n.attachmentUrl && (
                      <div>
                        {isPdf ? (
                          <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl border border-destructive/20 bg-destructive/[0.04]">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div className="h-8 w-8 rounded-lg bg-destructive/15 text-destructive flex items-center justify-center shrink-0">
                                <FileText className="h-4 w-4" />
                              </div>
                              <div className="min-w-0">
                                <p className="text-xs font-semibold text-foreground truncate">
                                  {attachmentLabel}
                                </p>
                                <p className="text-[10px] text-muted-foreground">
                                  Official PDF Circular Attachment
                                </p>
                              </div>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() =>
                                  setPreviewAttachment({
                                    url: n.attachmentUrl,
                                    name: attachmentLabel,
                                    type: "PDF",
                                  })
                                }
                                className="h-7 px-2.5 text-[11px] font-semibold rounded-lg border-primary/25 text-primary hover:bg-primary/10 cursor-pointer"
                              >
                                <Eye className="h-3 w-3 mr-1" />
                                View PDF
                              </Button>
                              <a
                                href={n.attachmentUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                download
                                title="Download PDF"
                                className="h-7 w-7 rounded-lg border border-border/80 bg-card hover:bg-muted inline-flex items-center justify-center text-muted-foreground hover:text-foreground"
                              >
                                <CooliconsDownloadDuocolorRound className="h-3.5 w-3.5" />
                              </a>
                            </div>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              setPreviewAttachment({
                                url: n.attachmentUrl,
                                name: attachmentLabel,
                                type: "IMAGE",
                              })
                            }
                            className="group/img relative block w-full rounded-xl overflow-hidden border border-border/80 bg-muted/20 cursor-pointer"
                          >
                            <img
                              src={n.attachmentUrl}
                              alt={n.title}
                              className="w-full h-40 object-cover transition-transform duration-200 group-hover/img:scale-[1.02]"
                            />
                            <span className="absolute inset-0 bg-foreground/45 opacity-0 group-hover/img:opacity-100 transition-opacity flex items-center justify-center text-background text-xs font-semibold gap-1.5">
                              <Eye className="h-4 w-4" />
                              View Attached Image
                            </span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Clean Modern Footer: Author Profile & Read Circular CTA */}
                  <div className="pt-3.5 border-t border-border/65 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Avatar className="h-7 w-7 border border-primary/25 shrink-0">
                        <AvatarFallback className="bg-primary/10 text-primary text-[10px] font-bold">
                          {getInitials(authorName)}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0">
                        <span className="text-xs font-semibold text-foreground block truncate leading-tight">
                          {authorName}
                        </span>
                        <span className="text-[10px] text-muted-foreground flex items-center gap-1 leading-tight mt-0.5">
                          <UimCalender className="h-2.5 w-2.5 text-primary/75" />
                          {formattedDate}
                        </span>
                      </div>
                    </div>

                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setViewingNotice(n)}
                      className="h-8 px-3.5 rounded-xl text-xs font-semibold border-primary/25 bg-primary/[0.06] text-primary hover:bg-primary hover:text-primary-foreground transition-all cursor-pointer gap-1.5 shrink-0"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      <span>Read Notice</span>
                      <ArrowRight className="h-3 w-3 opacity-80" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })
        )}
      </div>

      {/* Publish / Edit Notice Modal (with Blog RichTextEditor & PDF Upload) */}
      <FormDialog
        open={showNoticeModal}
        onOpenChange={(open) => {
          setShowNoticeModal(open);
          if (!open) resetComposeForm();
        }}
        title={editingNotice ? "Edit Institutional Notice" : "Publish Institutional Announcement"}
        description="Format notices with Rich Text Studio, attach official PDF circulars or images, and broadcast to portals."
        icon={Megaphone}
        badgeText={editingNotice ? "Edit Notice" : "Rich Text Notice Studio"}
        maxWidth="4xl"
      >
        <form onSubmit={handleSaveNotice} className="space-y-4 min-w-0 w-full">
          {formError && (
            <div className="p-3 rounded-xl text-xs font-medium bg-destructive/10 text-destructive border border-destructive/25 flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5 items-end">
            <div className="md:col-span-6 space-y-1.5">
              <Label className="text-xs font-semibold">Notice Title *</Label>
              <Input
                placeholder="e.g. Schedule for Final Examination & Circular 2026"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="h-9.5 rounded-xl text-xs"
                required
              />
            </div>

            <div className="md:col-span-3 space-y-1.5">
              <Label className="text-xs font-semibold">Target Audience</Label>
              <ShadcnSelect
                value={targetAudience}
                onValueChange={setTargetAudience}
                options={[
                  { value: "ALL", label: "Entire Campus (All Users)" },
                  { value: "TEACHERS", label: "Teachers Only" },
                  { value: "STUDENTS", label: "Students Only" },
                  { value: "PARENTS", label: "Parents Only" },
                ]}
              />
            </div>

            <div className="md:col-span-3">
              <FormSwitch
                label="Pin to Top"
                description="Sticky alert"
                checked={isPinned}
                onCheckedChange={(checked) => setIsPinned(Boolean(checked))}
                className="py-1.5 px-3 rounded-xl"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">
              Notice Body &amp; Details (Rich Text Editor) *
            </Label>
            <RichTextEditor
              value={content}
              onChange={setContent}
              placeholder="Write official notice details, formatted headings, schedules, links, or highlights..."
              minHeight="220px"
            />
          </div>

          {/* PDF & Image Attachment Upload Area */}
          <div className="space-y-2.5 p-4 rounded-xl border border-primary/20 bg-primary/[0.03] min-w-0 w-full overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Label className="flex items-center gap-1.5 text-xs font-bold text-foreground">
                <Paperclip className="h-3.5 w-3.5 text-primary" />
                Attach PDF Circular or Image Poster (Optional)
              </Label>
              <span className="text-[11px] text-muted-foreground">
                Supports PDF, PNG, JPG, WebP (Max 10MB)
              </span>
            </div>

            {uploadError && (
              <div className="text-[11px] text-destructive flex items-center gap-1.5 font-medium">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                <span>{uploadError}</span>
              </div>
            )}

            {!attachmentUrl ? (
              <div className="flex flex-wrap items-center gap-3 pt-0.5">
                <label className="cursor-pointer inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-dashed border-primary/40 bg-card hover:bg-primary/10 text-xs font-semibold text-primary transition-colors shadow-2xs">
                  <KubaiDuotoneUpload className="h-3.5 w-3.5" />
                  <span>{isUploading ? "Uploading file..." : "Attach PDF or Image"}</span>
                  <input
                    type="file"
                    accept="application/pdf,image/*"
                    onChange={handleFileUpload}
                    disabled={isUploading}
                    className="hidden"
                  />
                </label>
                <span className="text-[11px] text-muted-foreground">
                  {isUploading ? "Uploading to server storage..." : "No PDF or image attached yet"}
                </span>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-2 p-3 rounded-xl border border-chart-2/35 bg-card min-w-0 w-full overflow-hidden shadow-2xs">
                <div className="flex items-center gap-2.5 min-w-0 flex-1 overflow-hidden">
                  {attachmentType === "PDF" ? (
                    <div className="p-2 rounded-lg bg-destructive/12 text-destructive shrink-0">
                      <FileText className="h-4 w-4" />
                    </div>
                  ) : (
                    <div className="p-2 rounded-lg bg-primary/12 text-primary shrink-0">
                      <ImageIcon className="h-4 w-4" />
                    </div>
                  )}
                  <div className="min-w-0 flex-1 overflow-hidden">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <p className="text-xs font-semibold text-foreground truncate">
                        {attachmentName || "Attached File"}
                      </p>
                      <Badge
                        variant="outline"
                        className="text-[9px] px-1.5 py-0 text-chart-2 border-chart-2/30 bg-chart-2/12 shrink-0"
                      >
                        {attachmentType === "PDF" ? "PDF Ready" : "Image Ready"}
                      </Badge>
                    </div>
                    <p className="text-[10px] text-muted-foreground truncate">{attachmentUrl}</p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      setPreviewAttachment({
                        url: attachmentUrl,
                        name: attachmentName || "Attached Document",
                        type: attachmentType === "PDF" ? "PDF" : "IMAGE",
                      })
                    }
                    className="h-7.5 px-2.5 text-[11px] gap-1 rounded-lg border-primary/30 text-primary hover:bg-primary/10 cursor-pointer"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Preview
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={removeAttachment}
                    className="h-7.5 w-7.5 p-0 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 cursor-pointer"
                    title="Remove attached file"
                  >
                    <X className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-border/80">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setShowNoticeModal(false);
                resetComposeForm();
              }}
              className="h-9 rounded-xl px-4 text-xs font-medium cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isSaving || isUploading}
              className="h-9 rounded-xl px-5 text-xs font-semibold cursor-pointer bg-primary text-primary-foreground hover:bg-primary/90 shadow-xs"
            >
              {isSaving
                ? editingNotice
                  ? "Updating..."
                  : "Publishing..."
                : editingNotice
                ? "Update Notice"
                : "Broadcast Notice"}
            </Button>
          </div>
        </form>
      </FormDialog>

      {/* Full Notice Reader Modal */}
      <FormDialog
        open={Boolean(viewingNotice)}
        onOpenChange={(open) => !open && setViewingNotice(null)}
        title={viewingNotice?.title || "Notice Details"}
        description="Full circular details and downloadable official attachments."
        icon={Megaphone}
        badgeText={
          viewingNotice
            ? (AUDIENCE_BADGE_MAP[viewingNotice.targetAudience] || AUDIENCE_BADGE_MAP.ALL).label
            : "Circular"
        }
        maxWidth="2xl"
      >
        {viewingNotice && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 py-2.5 px-3.5 rounded-xl border border-border/80 bg-muted/30">
              <div className="flex items-center gap-2.5">
                <Avatar className="h-8 w-8 border border-primary/20">
                  <AvatarFallback className="bg-primary/10 text-primary text-xs font-bold">
                    {getInitials(viewingNotice.createdBy?.name)}
                  </AvatarFallback>
                </Avatar>
                <div>
                  <p className="text-xs font-bold text-foreground">
                    {viewingNotice.createdBy?.name || "School Administration"}
                  </p>
                  <p className="text-[11px] text-muted-foreground flex items-center gap-1">
                    <UimCalender className="h-3 w-3 text-primary" />
                    Published {new Date(viewingNotice.createdAt).toLocaleDateString()}
                  </p>
                </div>
              </div>

              {viewingNotice.isPinned && (
                <Badge
                  variant="outline"
                  className="text-[10px] font-bold bg-chart-4/15 text-chart-4 border-chart-4/30 gap-1"
                >
                  <Pin className="h-3 w-3 fill-current" />
                  Pinned Circular
                </Badge>
              )}
            </div>

            <div
              className="blog-prose text-sm leading-relaxed"
              dangerouslySetInnerHTML={{ __html: formatNoticeHtml(viewingNotice.content) }}
            />

            {viewingNotice.attachmentUrl && (
              <div className="pt-3 border-t border-border/80 space-y-2">
                {isPdfAttachment(viewingNotice.attachmentUrl) ? (
                  <div className="rounded-xl border border-border overflow-hidden bg-muted/20">
                    <div className="px-3.5 py-2.5 bg-muted/40 border-b border-border flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-foreground flex items-center gap-2 truncate">
                        <FileText className="h-4 w-4 text-destructive shrink-0" />
                        {getFileNameFromUrl(viewingNotice.attachmentUrl)}
                      </span>
                      <a
                        href={viewingNotice.attachmentUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        download
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary hover:underline shrink-0"
                      >
                        <CooliconsDownloadDuocolorRound className="h-3.5 w-3.5" />
                        Download PDF
                      </a>
                    </div>
                    <iframe
                      src={viewingNotice.attachmentUrl}
                      title={viewingNotice.title}
                      className="w-full h-[48vh]"
                    />
                  </div>
                ) : (
                  <div className="rounded-xl border border-border bg-muted/20 p-2 flex justify-center">
                    <img
                      src={viewingNotice.attachmentUrl}
                      alt={viewingNotice.title}
                      className="max-h-80 rounded-lg object-contain"
                    />
                  </div>
                )}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-border/80">
              {canModify && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const target = viewingNotice;
                    setViewingNotice(null);
                    openEditModal(target);
                  }}
                  className="h-9 rounded-xl px-3.5 text-xs font-semibold cursor-pointer gap-1.5"
                >
                  <WithiconsEditDuo className="h-3.5 w-3.5" />
                  Edit Notice
                </Button>
              )}
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setViewingNotice(null)}
                className="h-9 rounded-xl px-4 text-xs font-medium cursor-pointer"
              >
                Close
              </Button>
            </div>
          </div>
        )}
      </FormDialog>

      {/* Attachment Preview Dialog (PDF & Image) */}
      <FormDialog
        open={Boolean(previewAttachment)}
        onOpenChange={(open) => !open && setPreviewAttachment(null)}
        title={previewAttachment?.name || "Attachment Preview"}
        description="Live preview of your circular PDF document or image attachment."
        icon={previewAttachment?.type === "PDF" ? FileText : ImageIcon}
        badgeText={previewAttachment?.type === "PDF" ? "PDF Document" : "Image Preview"}
        maxWidth="2xl"
      >
        <div className="space-y-4">
          {previewAttachment?.type === "PDF" ? (
            <div className="rounded-xl border border-border overflow-hidden bg-muted/20">
              <iframe
                src={previewAttachment.url}
                title={previewAttachment.name}
                className="w-full h-[65vh]"
              />
            </div>
          ) : previewAttachment ? (
            <div className="flex items-center justify-center rounded-xl border border-border bg-muted/20 p-3 max-h-[65vh] overflow-hidden">
              <img
                src={previewAttachment.url}
                alt={previewAttachment.name}
                className="max-w-full max-h-[60vh] object-contain rounded-lg shadow-xs"
              />
            </div>
          ) : null}

          <div className="flex items-center justify-between pt-2 border-t border-border/80">
            <a
              href={previewAttachment?.url || "#"}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Open in New Tab
            </a>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setPreviewAttachment(null)}
              className="h-9 rounded-xl px-4 text-xs font-medium cursor-pointer"
            >
              Close Preview
            </Button>
          </div>
        </div>
      </FormDialog>

      {/* Delete Notice Confirmation Dialog */}
      <FormDialog
        open={Boolean(deletingNotice)}
        onOpenChange={(open) => !open && setDeletingNotice(null)}
        title="Delete Notice Circular"
        description="This permanently removes the circular from the institutional notice board."
        icon={IcTwotoneDelete}
        badgeText="Destructive Action"
        maxWidth="sm"
      >
        <div className="space-y-4">
          <div className="p-3 rounded-xl border border-destructive/25 bg-destructive/5 text-xs space-y-1">
            <p className="font-semibold text-foreground">{deletingNotice?.title}</p>
            <p className="text-[11px] text-muted-foreground">
              Audience: {deletingNotice?.targetAudience || "ALL"}
            </p>
          </div>
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-border/80">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setDeletingNotice(null)}
              className="h-8.5 rounded-xl text-xs cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={isDeleting}
              onClick={handleConfirmDelete}
              className="h-8.5 rounded-xl text-xs cursor-pointer"
            >
              {isDeleting ? "Deleting..." : "Confirm Delete"}
            </Button>
          </div>
        </div>
      </FormDialog>
    </div>
  );
}
