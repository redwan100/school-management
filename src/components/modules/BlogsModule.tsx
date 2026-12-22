"use client";

import React, { useMemo, useRef, useState } from "react";
import toast from "react-hot-toast";
import { useAppSelector } from "@/redux/hooks";
import {
  useGetBlogsQuery,
  useGetBlogCategoriesQuery,
  useCreateBlogCategoryMutation,
  useDeleteBlogCategoryMutation,
  useCreateBlogMutation,
  useUpdateBlogMutation,
  useDeleteBlogMutation,
} from "@/redux/api/baseApi";
import {
  Newspaper,
  Plus,
  Search,
  CheckCircle2,
  FileEdit,
  XCircle,
  Eye,
  Sparkles,
  Send,
  Save,
  Image as ImageIcon,
  X,
  Loader2,
  ShieldCheck,
  AlertTriangle,
  Tag,
  Tags,
  MoreVertical,
} from "lucide-react";
import { KubaiDuotoneUpload } from "@/components/icons/KubaiDuotoneUploadIcon";
import { UimClock } from "@/components/icons/UimClockIcon";
import { UimCalender } from "@/components/icons/UimCalenderIcon";
import { DashboardBanner } from "@/components/common/DashboardBanner";
import { MetricCard } from "@/components/common/MetricCard";
import { FormDialog } from "@/components/common/FormDialog";
import { WithiconsEditDuo } from "@/components/icons/EditDuoIcon";
import { IcTwotoneDelete } from "@/components/icons/TrashDuoIcon";
import { RichTextEditor } from "@/components/blogs/RichTextEditor";
import {
  BlogArticleReader,
  estimateReadingTime,
  stripBlogPreviewText,
} from "@/components/blogs/BlogContentRenderer";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { ShadcnSelect } from "@/components/ui/form-field";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";

const BLOG_CATEGORIES = [
  "Campus Life",
  "Academics & Study",
  "Science & Innovation",
  "Sports & Culture",
  "Faculty Insights",
  "Student Stories",
  "Events & Announcements",
];

type BlogStatusType = "DRAFT" | "PENDING_APPROVAL" | "PUBLISHED" | "REJECTED";

function getCategoryBadgeClass(category: string): string {
  const key = String(category || "").toLowerCase();
  if (key.includes("science") || key.includes("stem")) {
    return "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/25";
  }
  if (key.includes("academ") || key.includes("study")) {
    return "bg-sky-500/12 text-sky-700 dark:text-sky-300 border-sky-500/25";
  }
  if (key.includes("sport") || key.includes("cultur")) {
    return "bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/25";
  }
  if (key.includes("student") || key.includes("story")) {
    return "bg-violet-500/12 text-violet-700 dark:text-violet-300 border-violet-500/25";
  }
  if (key.includes("event") || key.includes("announce")) {
    return "bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/25";
  }
  return "bg-primary/10 text-primary border-primary/25";
}

function getStatusBadge(status: BlogStatusType) {
  switch (status) {
    case "PUBLISHED":
      return {
        label: "Published",
        className:
          "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/25",
        icon: CheckCircle2,
      };
    case "PENDING_APPROVAL":
      return {
        label: "Pending Admin Approval",
        className:
          "bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/25",
        icon: UimClock,
      };
    case "REJECTED":
      return {
        label: "Needs Revision",
        className:
          "bg-destructive/12 text-destructive border-destructive/25",
        icon: XCircle,
      };
    default:
      return {
        label: "Draft",
        className:
          "bg-muted text-muted-foreground border-border",
        icon: FileEdit,
      };
  }
}

export default function BlogsModule() {
  const { activeTenantId, activeTenantName, activeRole, user } = useAppSelector(
    (state) => state.auth
  );

  const isAdmin = activeRole === "SUPER_ADMIN" || activeRole === "SCHOOL_ADMIN";
  const isTeacher = activeRole === "TEACHER";
  const isStudent = activeRole === "STUDENT";
  const canWrite = isAdmin || isTeacher || isStudent;
  const canCreateCategory = isAdmin || isTeacher;

  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [categoryFilter, setCategoryFilter] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  const { data: blogsResponse, isLoading } = useGetBlogsQuery({
    tenantId: activeTenantId,
    status: statusFilter,
    category: categoryFilter,
    search: searchQuery,
  });

  const { data: categoriesResponse } = useGetBlogCategoriesQuery({
    tenantId: activeTenantId,
  });

  const [createBlog, { isLoading: isCreating }] = useCreateBlogMutation();
  const [updateBlog, { isLoading: isUpdating }] = useUpdateBlogMutation();
  const [deleteBlog, { isLoading: isDeleting }] = useDeleteBlogMutation();
  const [createBlogCategory, { isLoading: isCreatingCategory }] =
    useCreateBlogCategoryMutation();
  const [deleteBlogCategory, { isLoading: isDeletingCategory }] =
    useDeleteBlogCategoryMutation();

  const categoryItems: Array<{ id: string; name: string }> = useMemo(() => {
    if (Array.isArray(categoriesResponse?.data)) {
      return categoriesResponse.data
        .map((c: any) => ({
          id: String(c?.id || c?.name || ""),
          name: String(c?.name || "").trim(),
        }))
        .filter((c: { id: string; name: string }) => Boolean(c.name));
    }
    return BLOG_CATEGORIES.map((name) => ({ id: name, name }));
  }, [categoriesResponse]);

  const categoryOptions = useMemo(
    () => categoryItems.map((c) => c.name),
    [categoryItems]
  );

  // Category Manager Modal State
  const [categoriesModalOpen, setCategoriesModalOpen] = useState(false);
  const [managerCategoryInput, setManagerCategoryInput] = useState("");
  const [openActionRowId, setOpenActionRowId] = useState<string | null>(null);

  const blogs: any[] = blogsResponse?.data || [];
  const counts = blogsResponse?.counts || {
    total: blogs.length,
    published: blogs.filter((b) => b.status === "PUBLISHED").length,
    pending: blogs.filter((b) => b.status === "PENDING_APPROVAL").length,
    draft: blogs.filter((b) => b.status === "DRAFT").length,
    rejected: blogs.filter((b) => b.status === "REJECTED").length,
    mine: 0,
  };
  const viewerId = blogsResponse?.viewerId || user?.id;

  // Editor Modal States
  const [composerOpen, setComposerOpen] = useState(false);
  const [editingBlog, setEditingBlog] = useState<any | null>(null);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Campus Life");
  const [showNewCategoryInput, setShowNewCategoryInput] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [tagsInput, setTagsInput] = useState("");
  const [excerpt, setExcerpt] = useState("");
  const [coverImageUrl, setCoverImageUrl] = useState("");
  const [contentHtml, setContentHtml] = useState("");
  const [isUploadingCover, setIsUploadingCover] = useState(false);
  const coverInputRef = useRef<HTMLInputElement | null>(null);

  // Dashboard Reader Modal State
  const [readingBlog, setReadingBlog] = useState<any | null>(null);

  // Admin Reject Modal State
  const [rejectTarget, setRejectTarget] = useState<any | null>(null);
  const [rejectRemark, setRejectRemark] = useState("");

  // Admin Delete Confirmation State
  const [deleteTarget, setDeleteTarget] = useState<any | null>(null);

  const resetComposer = () => {
    setEditingBlog(null);
    setTitle("");
    setCategory("Campus Life");
    setShowNewCategoryInput(false);
    setNewCategoryName("");
    setTagsInput("");
    setExcerpt("");
    setCoverImageUrl("");
    setContentHtml("");
  };

  const openCreateModal = () => {
    resetComposer();
    setComposerOpen(true);
  };

  const openEditModal = (blog: any) => {
    setEditingBlog(blog);
    setTitle(blog.title || "");
    setCategory(blog.category || "Campus Life");
    setTagsInput(Array.isArray(blog.tags) ? blog.tags.join(", ") : "");
    setExcerpt(blog.excerpt || "");
    setCoverImageUrl(blog.coverImageUrl || "");
    setContentHtml(blog.content || "");
    setComposerOpen(true);
  };

  const handleUploadCover = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Please select an image file (PNG, JPG, WebP).");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error("Cover image exceeds 10MB limit.");
      return;
    }

    setIsUploadingCover(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("folder", "blogs");

      const res = await fetch("/api/upload", { method: "POST", body: formData });
      const data = await res.json();
      if (data.success && data.url) {
        setCoverImageUrl(data.url);
        toast.success("Cover photo uploaded!");
      } else {
        toast.error(data.message || "Failed to upload cover photo.");
      }
    } catch (err: any) {
      toast.error(err?.message || "Cover upload failed.");
    } finally {
      setIsUploadingCover(false);
      if (coverInputRef.current) coverInputRef.current.value = "";
    }
  };

  const handleSaveBlog = async (targetStatus: "DRAFT" | "PUBLISHED" | "PENDING_APPROVAL") => {
    const cleanTitle = title.trim();
    const plain = stripBlogPreviewText(contentHtml, 10000);
    const hasImage = /<img\s/i.test(contentHtml);

    if (!cleanTitle) {
      toast.error("Please enter a blog title.");
      return;
    }
    if (!plain && !hasImage) {
      toast.error("Please write some content or attach a photo in your blog.");
      return;
    }

    const effectiveTarget =
      isStudent && targetStatus === "PUBLISHED" ? "PENDING_APPROVAL" : targetStatus;

    try {
      const payload = {
        id: editingBlog?.id,
        title: cleanTitle,
        category,
        tags: tagsInput,
        excerpt: excerpt.trim(),
        coverImageUrl: coverImageUrl.trim() || null,
        content: contentHtml,
        status: effectiveTarget,
        tenantId: activeTenantId || "ideal-school",
        authorId: user?.id,
        userId: user?.id,
        email: user?.email,
        role: activeRole,
      };

      const res = editingBlog
        ? await updateBlog(payload).unwrap()
        : await createBlog(payload).unwrap();

      if (res?.success) {
        setComposerOpen(false);
        resetComposer();
      }
    } catch {
      // Handled globally by rtkQueryToastMiddleware (prevents double notifications)
    }
  };

  const handleCreateCategory = async (customInput?: string) => {
    const clean = (customInput ?? newCategoryName).trim();
    if (clean.length < 2) {
      toast.error("Category name must be at least 2 characters.");
      return;
    }

    try {
      const res = await createBlogCategory({
        name: clean,
        tenantId: activeTenantId || "ideal-school",
        role: activeRole,
        userId: user?.id,
        email: user?.email,
      }).unwrap();

      if (res?.success && res?.data?.name) {
        setCategory(res.data.name);
        setNewCategoryName("");
        setManagerCategoryInput("");
        setShowNewCategoryInput(false);
      }
    } catch {
      // Handled globally by rtkQueryToastMiddleware
    }
  };

  const handleDeleteCategory = async (cat: { id: string; name: string }) => {
    try {
      const res = await deleteBlogCategory({
        id: cat.id,
        name: cat.name,
        tenantId: activeTenantId || "ideal-school",
      }).unwrap();

      if (res?.success) {
        if (categoryFilter.toLowerCase() === cat.name.toLowerCase()) {
          setCategoryFilter("ALL");
        }
        if (category.toLowerCase() === cat.name.toLowerCase()) {
          setCategory("Campus Life");
        }
      }
    } catch {
      // Handled globally by rtkQueryToastMiddleware
    }
  };

  const handleApproveBlog = async (blog: any) => {
    try {
      const res = await updateBlog({
        id: blog.id,
        action: "APPROVE",
        tenantId: activeTenantId || "ideal-school",
        userId: user?.id,
        email: user?.email,
        role: activeRole,
      }).unwrap();

      if (res?.success && readingBlog?.id === blog.id) {
        setReadingBlog(res.data);
      }
    } catch {
      // Handled globally by rtkQueryToastMiddleware
    }
  };

  const handleConfirmReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectTarget) return;
    if (!rejectRemark.trim()) {
      toast.error("Please enter a rejection remark for the author.");
      return;
    }

    try {
      const res = await updateBlog({
        id: rejectTarget.id,
        action: "REJECT",
        reviewNotes: rejectRemark.trim(),
        tenantId: activeTenantId || "ideal-school",
        userId: user?.id,
        email: user?.email,
        role: activeRole,
      }).unwrap();

      if (res?.success) {
        if (readingBlog?.id === rejectTarget.id) {
          setReadingBlog(res.data);
        }
        setRejectTarget(null);
        setRejectRemark("");
      }
    } catch {
      // Handled globally by rtkQueryToastMiddleware
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      const res = await deleteBlog({
        id: deleteTarget.id,
        tenantId: activeTenantId || "ideal-school",
      }).unwrap();

      if (res?.success) {
        if (readingBlog?.id === deleteTarget.id) {
          setReadingBlog(null);
        }
        setDeleteTarget(null);
      }
    } catch {
      // Handled globally by rtkQueryToastMiddleware
    }
  };

  const canEditBlog = (blog: any) => {
    if (isAdmin) return true;
    const isOwner = Boolean(viewerId && blog.authorId === viewerId);
    if (!isOwner) return false;
    return isTeacher || isStudent;
  };

  const statusTabs = useMemo(() => {
    const base = [
      { id: "ALL", label: "All Visible", count: counts.total },
      { id: "PUBLISHED", label: "Published", count: counts.published },
    ];
    if (isAdmin || isStudent) {
      base.push({
        id: "PENDING_APPROVAL",
        label: isAdmin ? "Approval Queue" : "My Pending",
        count: counts.pending,
      });
    }
    if (canWrite) {
      base.push({ id: "DRAFT", label: "My Drafts", count: counts.draft });
    }
    if (isAdmin || isStudent) {
      base.push({
        id: "REJECTED",
        label: isAdmin ? "Rejected" : "Needs Revision",
        count: counts.rejected,
      });
    }
    return base;
  }, [counts, isAdmin, isStudent, canWrite]);

  return (
    <div className="space-y-6">
      <DashboardBanner
        badgeText="Editorial & Stories"
        title="Institutional Blog & Creative Studio"
        description={
          isStudent
            ? `Write rich campus stories, save drafts, and submit articles for Admin approval at ${activeTenantName}.`
            : isAdmin
            ? `Publish official stories, moderate student blog submissions, and curate campus voices for ${activeTenantName}.`
            : `Author formatted academic articles, attach photos and links, and publish directly or save drafts.`
        }
        buttonText={
          canWrite ? (isStudent ? "Write & Submit Blog" : "Write New Blog") : undefined
        }
        onButtonClick={canWrite ? openCreateModal : undefined}
      />

      {/* Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          title="Published Articles"
          value={String(counts.published)}
          description="Live on portal & school site"
          icon={Newspaper}
        />
        <MetricCard
          title={isAdmin ? "Pending Student Approvals" : "Awaiting Approval"}
          value={String(counts.pending)}
          description={
            isAdmin ? "Waiting for admin acceptance" : "Submitted for admin review"
          }
          icon={UimClock}
        />
        <MetricCard
          title="Saved Drafts"
          value={String(counts.draft)}
          description="Private work-in-progress"
          icon={FileEdit}
        />
        <MetricCard
          title={isAdmin ? "Total Articles" : "My Contributions"}
          value={String(isAdmin ? counts.total : counts.mine)}
          description={isAdmin ? "Across all roles & statuses" : "Articles authored by you"}
          icon={Sparkles}
        />
      </div>

      {/* Role Policy Notice Strip */}
      <div className="rounded-2xl border border-primary/25 bg-gradient-to-r from-primary/8 via-card to-chart-5/8 px-4 py-3.5 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 text-xs">
          <div className="h-9 w-9 rounded-xl bg-primary text-primary-foreground shadow-xs flex items-center justify-center shrink-0">
            <ShieldCheck className="h-4 w-4" />
          </div>
          <div className="space-y-0.5">
            <p className="font-bold text-foreground">
              {isAdmin
                ? "Administrator Moderation Controls Active"
                : isTeacher
                ? "Faculty Publishing Access"
                : isStudent
                ? "Student Publishing Workflow (Admin Approval Required)"
                : "Campus Reader Access"}
            </p>
            <p className="text-[11px] text-muted-foreground">
              {isAdmin
                ? "You can write, publish, edit, or delete any blog, and accept or reject student submissions."
                : isTeacher
                ? "You can create, save drafts, publish directly, and edit your own blog articles."
                : isStudent
                ? "You can draft and submit rich blog articles. Student blogs publish only after an Admin accepts them."
                : "Read published articles from teachers, admins, and approved student contributors."}
            </p>
          </div>
        </div>

        {isAdmin && counts.pending > 0 && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setStatusFilter("PENDING_APPROVAL")}
            className="h-8 rounded-xl text-xs font-semibold border-amber-500/40 bg-amber-500/12 text-amber-700 dark:text-amber-300 hover:bg-amber-500/20 cursor-pointer shadow-2xs"
          >
            <UimClock className="h-3.5 w-3.5 mr-1.5 animate-pulse" />
            Review {counts.pending} Pending Submission{counts.pending > 1 ? "s" : ""}
          </Button>
        )}
      </div>

      {/* Filter Toolbar */}
      <Card className="rounded-2xl border border-border/90 bg-card shadow-xs overflow-hidden p-0 gap-0">
        <div className="p-4 sm:p-5 space-y-3.5 bg-gradient-to-b from-muted/25 to-transparent">
          <div className="inline-flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-muted/65 border border-border/80">
            {statusTabs.map((tab) => {
              const active = statusFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={cn(
                    "h-8 px-3 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-all cursor-pointer",
                    active
                      ? "bg-primary text-primary-foreground shadow-xs font-semibold"
                      : "text-muted-foreground hover:text-foreground hover:bg-card/70"
                  )}
                >
                  <span>{tab.label}</span>
                  <span
                    className={cn(
                      "px-1.5 py-0.2 rounded-full text-[10px] font-bold",
                      active
                        ? "bg-primary-foreground/20 text-primary-foreground"
                        : "bg-card text-foreground border border-border/70"
                    )}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
            <div className={cn("relative", canCreateCategory ? "md:col-span-6" : "md:col-span-8")}>
              <Search className="h-4 w-4 text-primary/70 absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search blog title, author name, or topic..."
                className="h-9 pl-9 text-xs bg-background/90 rounded-xl"
              />
            </div>

            <div className={cn(canCreateCategory ? "md:col-span-4" : "md:col-span-4")}>
              <ShadcnSelect
                value={categoryFilter}
                onValueChange={setCategoryFilter}
                options={[
                  { value: "ALL", label: "All Categories" },
                  ...categoryOptions.map((c) => ({ value: c, label: c })),
                ]}
                placeholder="Filter Category"
              />
            </div>

            {canCreateCategory && (
              <div className="md:col-span-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setCategoriesModalOpen(true)}
                  className="w-full h-9 rounded-xl text-xs font-semibold gap-1.5 border-primary/30 bg-primary/8 text-primary hover:bg-primary/15 cursor-pointer shadow-2xs"
                >
                  <Tags className="h-3.5 w-3.5" />
                  Categories
                </Button>
              </div>
            )}
          </div>
        </div>
      </Card>

      {/* Blog Table List */}
      {isLoading ? (
        <Card className="rounded-2xl border border-border bg-card p-6 space-y-3">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-14 rounded-xl bg-muted/60 animate-pulse" />
          ))}
        </Card>
      ) : blogs.length === 0 ? (
        <Card className="rounded-2xl border border-dashed border-border bg-card p-10 text-center space-y-3">
          <div className="h-12 w-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mx-auto">
            <Newspaper className="h-6 w-6" />
          </div>
          <div className="space-y-1 max-w-md mx-auto">
            <h3 className="text-sm font-bold text-foreground">No matching blog posts found</h3>
            <p className="text-xs text-muted-foreground">
              {canWrite
                ? "Launch the Rich Text Studio to craft a beautifully formatted article with photos, styled headings, and links."
                : "No published campus blogs match the current filter."}
            </p>
          </div>
          {canWrite && (
            <div className="flex justify-center pt-1">
              <Button
                type="button"
                size="sm"
                onClick={openCreateModal}
                className="h-8 w-fit rounded-lg px-3.5 text-xs font-medium gap-1.5 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                {isStudent ? "Write & Submit Your First Blog" : "Create First Blog"}
              </Button>
            </div>
          )}
        </Card>
      ) : (
        <Card className="rounded-2xl border border-border/90 bg-card shadow-sm overflow-hidden p-0 gap-0">
          <div className="px-5 py-4 border-b border-border bg-gradient-to-r from-primary/8 via-accent/30 to-chart-5/8 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <div className="h-9 w-9 rounded-xl bg-primary text-primary-foreground shadow-xs flex items-center justify-center">
                <Newspaper className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-foreground tracking-tight">
                  Institutional Blog Directory
                </h3>
                <p className="text-[11px] text-muted-foreground">
                  Use the 3-dot action menu on the left to view, approve, edit, or manage any post.
                </p>
              </div>
            </div>
            <Badge
              variant="outline"
              className="text-[11px] font-semibold bg-card/90 text-primary border-primary/25 shadow-2xs px-2.5 py-1"
            >
              {blogs.length} Article{blogs.length === 1 ? "" : "s"}
            </Badge>
          </div>

          <Table className="table-fixed min-w-[820px]">
            <TableHeader>
              <TableRow className="bg-muted/40 hover:bg-muted/40 border-b border-border">
                <TableHead className="w-[74px] px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-muted-foreground text-center">
                  Menu
                </TableHead>
                <TableHead className="w-[39%] px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                  Article &amp; Preview
                </TableHead>
                <TableHead className="w-[21%] px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                  Author
                </TableHead>
                <TableHead className="w-[16%] px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                  Category
                </TableHead>
                <TableHead className="px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                  Status &amp; Date
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {blogs.map((blog) => {
                const statusBadge = getStatusBadge(blog.status);
                const StatusIcon = statusBadge.icon;
                const authorName = blog.author?.name || "Campus Author";
                const authorRole = blog.author?.role || "MEMBER";
                const initials = authorName
                  .split(" ")
                  .map((p: string) => p[0])
                  .join("")
                  .slice(0, 2)
                  .toUpperCase();
                const previewText =
                  blog.excerpt || stripBlogPreviewText(blog.content, 90);
                const readMins = estimateReadingTime(blog.content);
                const editable = canEditBlog(blog);
                const isPopoverOpen = openActionRowId === blog.id;

                return (
                  <TableRow
                    key={blog.id}
                    className={cn(
                      "border-b border-border/70 transition-colors",
                      isPopoverOpen ? "bg-primary/[0.05]" : "hover:bg-primary/[0.03]"
                    )}
                  >
                    {/* First Column: Modern 3-Dots Action Popover */}
                    <TableCell className="px-3 py-3.5 text-center">
                      <Popover
                        open={isPopoverOpen}
                        onOpenChange={(open) =>
                          setOpenActionRowId(open ? blog.id : null)
                        }
                      >
                        <PopoverTrigger
                          render={
                            <button
                              type="button"
                              aria-label="Open blog actions"
                              title="Actions"
                              className={cn(
                                "h-8 w-8 rounded-xl border inline-flex items-center justify-center transition-all duration-150 cursor-pointer mx-auto shadow-2xs",
                                isPopoverOpen
                                  ? "bg-primary text-primary-foreground border-primary shadow-sm scale-105"
                                  : "bg-card border-border/90 text-muted-foreground hover:bg-primary/10 hover:border-primary/40 hover:text-primary"
                              )}
                            >
                              <MoreVertical className="h-4 w-4" />
                            </button>
                          }
                        />
                        <PopoverContent
                          align="start"
                          sideOffset={8}
                          className="w-60 p-0 overflow-hidden rounded-2xl border border-border/90 bg-popover/95 backdrop-blur-xl shadow-xl"
                        >
                          {/* Modern Popover Header */}
                          <div className="px-3.5 py-2.5 bg-gradient-to-r from-primary/10 via-muted/40 to-transparent border-b border-border/80 space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[10px] font-bold uppercase tracking-wider text-primary">
                                Post Actions
                              </span>
                              <Badge
                                variant="outline"
                                className={cn("text-[9px] px-1.5 py-0 font-semibold", statusBadge.className)}
                              >
                                {statusBadge.label}
                              </Badge>
                            </div>
                            <p className="text-xs font-semibold text-foreground truncate">
                              {blog.title}
                            </p>
                          </div>

                          {/* Action Items */}
                          <div className="p-1.5 space-y-0.5">
                            <button
                              type="button"
                              onClick={() => {
                                setOpenActionRowId(null);
                                setReadingBlog(blog);
                              }}
                              className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left hover:bg-primary/10 transition-colors cursor-pointer group/item"
                            >
                              <div className="h-7 w-7 rounded-lg bg-primary/12 text-primary flex items-center justify-center shrink-0 group-hover/item:scale-105 transition-transform">
                                <Eye className="h-3.5 w-3.5" />
                              </div>
                              <div className="min-w-0">
                                <p className="text-xs font-semibold text-foreground">
                                  View Full Article
                                </p>
                                <p className="text-[10px] text-muted-foreground truncate">
                                  Open formatted reader modal
                                </p>
                              </div>
                            </button>

                            {isAdmin && blog.status === "PENDING_APPROVAL" && (
                              <>
                                <button
                                  type="button"
                                  disabled={isUpdating}
                                  onClick={() => {
                                    setOpenActionRowId(null);
                                    handleApproveBlog(blog);
                                  }}
                                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left hover:bg-emerald-500/12 transition-colors cursor-pointer group/item"
                                >
                                  <div className="h-7 w-7 rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 group-hover/item:scale-105 transition-transform">
                                    <CheckCircle2 className="h-3.5 w-3.5" />
                                  </div>
                                  <div className="min-w-0">
                                    <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                                      Accept &amp; Publish
                                    </p>
                                    <p className="text-[10px] text-muted-foreground truncate">
                                      Approve for campus &amp; public
                                    </p>
                                  </div>
                                </button>

                                <button
                                  type="button"
                                  disabled={isUpdating}
                                  onClick={() => {
                                    setOpenActionRowId(null);
                                    setRejectTarget(blog);
                                    setRejectRemark("");
                                  }}
                                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left hover:bg-amber-500/12 transition-colors cursor-pointer group/item"
                                >
                                  <div className="h-7 w-7 rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0 group-hover/item:scale-105 transition-transform">
                                    <XCircle className="h-3.5 w-3.5" />
                                  </div>
                                  <div className="min-w-0">
                                    <p className="text-xs font-semibold text-amber-700 dark:text-amber-300">
                                      Reject Submission
                                    </p>
                                    <p className="text-[10px] text-muted-foreground truncate">
                                      Return with review remark
                                    </p>
                                  </div>
                                </button>
                              </>
                            )}

                            {editable && (
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenActionRowId(null);
                                  openEditModal(blog);
                                }}
                                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left hover:bg-primary/10 transition-colors cursor-pointer group/item"
                              >
                                <div className="h-7 w-7 rounded-lg bg-primary/12 flex items-center justify-center shrink-0 group-hover/item:scale-105 transition-transform">
                                  <WithiconsEditDuo className="h-3.5 w-3.5" />
                                </div>
                                <div className="min-w-0">
                                  <p className="text-xs font-semibold text-foreground">
                                    Edit Article
                                  </p>
                                  <p className="text-[10px] text-muted-foreground truncate">
                                    Update text, media or status
                                  </p>
                                </div>
                              </button>
                            )}

                            {isAdmin && (
                              <div className="pt-1.5 mt-1 border-t border-border/70">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenActionRowId(null);
                                    setDeleteTarget(blog);
                                  }}
                                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left hover:bg-destructive/12 transition-colors cursor-pointer group/item"
                                >
                                  <div className="h-7 w-7 rounded-lg bg-destructive/12 flex items-center justify-center shrink-0 group-hover/item:scale-105 transition-transform">
                                    <IcTwotoneDelete className="h-3.5 w-3.5" />
                                  </div>
                                  <div className="min-w-0">
                                    <p className="text-xs font-semibold text-destructive">
                                      Delete Blog
                                    </p>
                                    <p className="text-[10px] text-muted-foreground truncate">
                                      Permanently remove post
                                    </p>
                                  </div>
                                </button>
                              </div>
                            )}
                          </div>
                        </PopoverContent>
                      </Popover>
                    </TableCell>

                    {/* Article & Thumbnail */}
                    <TableCell className="px-4 py-3.5 overflow-hidden">
                      <div className="flex items-center gap-3 min-w-0">
                        <button
                          type="button"
                          onClick={() => setReadingBlog(blog)}
                          className="h-12 w-16 rounded-xl overflow-hidden border border-border/80 ring-1 ring-border/40 bg-gradient-to-br from-primary/15 via-accent/40 to-chart-5/15 shrink-0 flex items-center justify-center cursor-pointer group shadow-2xs"
                          title="View article"
                        >
                          {blog.coverImageUrl ? (
                            <img
                              src={blog.coverImageUrl}
                              alt={blog.title}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                            />
                          ) : (
                            <Newspaper className="h-4 w-4 text-primary/80" />
                          )}
                        </button>

                        <div className="min-w-0 flex-1 overflow-hidden space-y-1">
                          <button
                            type="button"
                            title={blog.title}
                            onClick={() => setReadingBlog(blog)}
                            className="w-full text-left text-xs sm:text-sm font-bold text-foreground hover:text-primary transition-colors truncate cursor-pointer block"
                          >
                            {blog.title}
                          </button>
                          <p className="text-[11px] text-muted-foreground truncate">
                            {previewText}
                          </p>
                          {blog.status === "REJECTED" && blog.reviewNotes && (
                            <p className="text-[10px] text-destructive font-medium flex items-center gap-1 truncate">
                              <AlertTriangle className="h-3 w-3 shrink-0" />
                              <span className="truncate">Feedback: {blog.reviewNotes}</span>
                            </p>
                          )}
                        </div>
                      </div>
                    </TableCell>

                    {/* Author */}
                    <TableCell className="px-4 py-3.5 overflow-hidden">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Avatar className="h-8 w-8 border border-primary/25 shrink-0 shadow-2xs">
                          <AvatarFallback className="bg-primary/10 text-primary text-[10px] font-bold">
                            {initials}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0 flex-1 overflow-hidden">
                          <p className="text-xs font-semibold text-foreground truncate">
                            {authorName}
                          </p>
                          <p className="text-[10px] text-muted-foreground truncate">
                            {authorRole.replace("_", " ")}
                            {blog.author?.studentProfile?.gradeLevel?.name
                              ? ` • ${blog.author.studentProfile.gradeLevel.name}`
                              : ""}
                          </p>
                        </div>
                      </div>
                    </TableCell>

                    {/* Category */}
                    <TableCell className="px-4 py-3.5 overflow-hidden">
                      <Badge
                        variant="outline"
                        className={cn(
                          "text-[10px] font-semibold max-w-full truncate",
                          getCategoryBadgeClass(blog.category)
                        )}
                      >
                        {blog.category}
                      </Badge>
                    </TableCell>

                    {/* Status & Read Time */}
                    <TableCell className="px-4 py-3.5">
                      <div className="space-y-1">
                        <Badge
                          variant="outline"
                          className={cn("text-[10px] font-semibold gap-1", statusBadge.className)}
                        >
                          <StatusIcon
                            className={cn(
                              "h-3 w-3",
                              blog.status === "PENDING_APPROVAL" && "animate-pulse"
                            )}
                          />
                          {statusBadge.label}
                        </Badge>
                        <div className="flex items-center gap-2 text-[10px] text-muted-foreground">
                          <span className="inline-flex items-center gap-1">
                            <UimCalender className="h-2.5 w-2.5 text-primary/70" />
                            {new Date(blog.publishedAt || blog.createdAt).toLocaleDateString()}
                          </span>
                          <span>&bull; {readMins} min read</span>
                        </div>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </Card>
      )}

      {/* Rich Blog Composer / Edit Modal */}
      <FormDialog
        open={composerOpen}
        onOpenChange={(open) => {
          setComposerOpen(open);
          if (!open) resetComposer();
        }}
        title={editingBlog ? "Edit Blog Article" : "Blog Writing Studio"}
        description={
          isStudent
            ? "Design your article with headings, colors, links & photos. Save as draft or submit for Admin approval."
            : "Craft a rich, publication-ready institutional blog with formatted styles, links, and embedded photos."
        }
        icon={Newspaper}
        badgeText={isStudent ? "Student Submission" : "Direct Publishing"}
        maxWidth="4xl"
        footer={
          <div className="w-full flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            {isStudent ? (
              <p className="text-[11px] text-amber-600 dark:text-amber-400 flex items-center gap-1.5 font-medium">
                <UimClock className="h-3.5 w-3.5 shrink-0" />
                Your submission goes live only after an Admin accepts it.
              </p>
            ) : (
              <p className="text-[11px] text-muted-foreground">
                Save as draft anytime or publish immediately to campus &amp; public showcase.
              </p>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setComposerOpen(false);
                  resetComposer();
                }}
                className="h-9 rounded-lg px-4 text-xs font-medium cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isCreating || isUpdating}
                onClick={() => handleSaveBlog("DRAFT")}
                className="h-9 rounded-lg px-4 text-xs font-medium gap-1.5 border-primary/30 text-primary hover:bg-primary/10 cursor-pointer"
              >
                <Save className="h-3.5 w-3.5" />
                Save Draft
              </Button>
              {isStudent ? (
                <Button
                  type="button"
                  size="sm"
                  disabled={isCreating || isUpdating}
                  onClick={() => handleSaveBlog("PENDING_APPROVAL")}
                  className="h-9 rounded-lg px-5 text-xs font-semibold gap-1.5 cursor-pointer"
                >
                  {isCreating || isUpdating ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Send className="h-3.5 w-3.5" />
                  )}
                  Submit for Admin Approval
                </Button>
              ) : (
                <Button
                  type="button"
                  size="sm"
                  disabled={isCreating || isUpdating}
                  onClick={() => handleSaveBlog("PUBLISHED")}
                  className="h-9 rounded-lg px-5 text-xs font-semibold gap-1.5 cursor-pointer"
                >
                  {isCreating || isUpdating ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5" />
                  )}
                  {editingBlog?.status === "PUBLISHED" ? "Update & Keep Published" : "Publish Blog"}
                </Button>
              )}
            </div>
          </div>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            <div className="md:col-span-2 space-y-1.5">
              <Label className="text-xs font-semibold">Article Title *</Label>
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Highlights from Our Annual Science & Robotics Expo 2026"
                className="h-9 text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label className="text-xs font-semibold">Category</Label>
                {canCreateCategory && (
                  <button
                    type="button"
                    onClick={() => setShowNewCategoryInput((v) => !v)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary hover:underline cursor-pointer"
                  >
                    <Plus className="h-3 w-3" />
                    {showNewCategoryInput ? "Close" : "New Category"}
                  </button>
                )}
              </div>
              <ShadcnSelect
                value={category}
                onValueChange={setCategory}
                options={categoryOptions.map((c) => ({ value: c, label: c }))}
              />
              {canCreateCategory && showNewCategoryInput && (
                <div className="flex items-center gap-1.5 pt-1">
                  <Input
                    value={newCategoryName}
                    onChange={(e) => setNewCategoryName(e.target.value)}
                    placeholder="e.g. Robotics & AI"
                    className="h-8 text-xs flex-1"
                  />
                  <Button
                    type="button"
                    size="sm"
                    disabled={isCreatingCategory}
                    onClick={() => handleCreateCategory()}
                    className="h-8 px-3 text-[11px] font-semibold cursor-pointer shrink-0"
                  >
                    {isCreatingCategory ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      "Add"
                    )}
                  </Button>
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Short Excerpt / Intro (Optional)</Label>
              <Input
                value={excerpt}
                onChange={(e) => setExcerpt(e.target.value)}
                placeholder="Brief 1-2 line summary shown on blog cards..."
                className="h-9 text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Tags (comma-separated, optional)</Label>
              <Input
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                placeholder="e.g. science, robotics, achievement"
                className="h-9 text-xs"
              />
            </div>
          </div>

          {/* Cover Photo Attachment */}
          <div className="rounded-xl border border-border bg-muted/20 p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ImageIcon className="h-4 w-4 text-primary" />
                <Label className="text-xs font-semibold">Cover Banner Photo (Optional)</Label>
              </div>
              <div className="flex items-center gap-2">
                <input
                  ref={coverInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleUploadCover}
                  className="hidden"
                />
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={isUploadingCover}
                  onClick={() => coverInputRef.current?.click()}
                  className="h-8 px-3 text-[11px] font-medium gap-1.5 cursor-pointer"
                >
                  {isUploadingCover ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <KubaiDuotoneUpload className="h-3.5 w-3.5 text-primary" />
                  )}
                  Upload Cover Photo
                </Button>
                {coverImageUrl && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setCoverImageUrl("")}
                    className="h-8 px-2.5 text-[11px] text-destructive border-destructive/25 hover:bg-destructive/10 cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </Button>
                )}
              </div>
            </div>

            <Input
              value={coverImageUrl}
              onChange={(e) => setCoverImageUrl(e.target.value)}
              placeholder="Or paste cover image URL (https://...)"
              className="h-8 text-xs bg-background"
            />

            {coverImageUrl && (
              <div className="rounded-xl overflow-hidden border border-border bg-background max-h-40 flex items-center justify-center">
                <img
                  src={coverImageUrl}
                  alt="Blog cover preview"
                  className="w-full max-h-40 object-cover"
                />
              </div>
            )}
          </div>

          {/* Rich Text Editor */}
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">Article Body (Rich Text Studio) *</Label>
            <RichTextEditor
              value={contentHtml}
              onChange={setContentHtml}
              minHeight="260px"
            />
          </div>
        </div>
      </FormDialog>

      {/* Dashboard Blog Reader Modal */}
      <FormDialog
        open={Boolean(readingBlog)}
        onOpenChange={(open) => !open && setReadingBlog(null)}
        title="Campus Blog Reader"
        icon={Newspaper}
        badgeText={readingBlog ? getStatusBadge(readingBlog.status).label : undefined}
        maxWidth="4xl"
      >
        {readingBlog && (
          <BlogArticleReader
            blog={readingBlog}
            extraActions={
              <>
                <div className="flex flex-wrap items-center gap-2">
                  {isAdmin && readingBlog.status === "PENDING_APPROVAL" && (
                    <>
                      <Button
                        type="button"
                        size="sm"
                        disabled={isUpdating}
                        onClick={() => handleApproveBlog(readingBlog)}
                        className="h-9 px-4 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5 cursor-pointer"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Accept &amp; Publish
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={isUpdating}
                        onClick={() => {
                          setRejectTarget(readingBlog);
                          setRejectRemark("");
                        }}
                        className="h-9 px-4 text-xs font-semibold border-destructive/30 text-destructive hover:bg-destructive/10 gap-1.5 cursor-pointer"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Reject
                      </Button>
                    </>
                  )}

                  {canEditBlog(readingBlog) && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        const target = readingBlog;
                        setReadingBlog(null);
                        openEditModal(target);
                      }}
                      className="h-9 px-3.5 text-xs font-medium gap-1.5 cursor-pointer"
                    >
                      <WithiconsEditDuo className="h-3.5 w-3.5" />
                      Edit Article
                    </Button>
                  )}

                  {isAdmin && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setDeleteTarget(readingBlog)}
                      className="h-9 px-3.5 text-xs font-medium border-destructive/30 text-destructive hover:bg-destructive/10 gap-1.5 cursor-pointer"
                    >
                      <IcTwotoneDelete className="h-3.5 w-3.5" />
                      Delete
                    </Button>
                  )}
                </div>

                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setReadingBlog(null)}
                  className="h-9 px-4 text-xs font-medium cursor-pointer ml-auto"
                >
                  Close Reader
                </Button>
              </>
            }
          />
        )}
      </FormDialog>

      {/* Admin Reject with Remark Modal */}
      <FormDialog
        open={Boolean(rejectTarget)}
        onOpenChange={(open) => {
          if (!open) {
            setRejectTarget(null);
            setRejectRemark("");
          }
        }}
        title="Reject Student Blog Submission"
        description={`Provide constructive feedback for "${rejectTarget?.title || ""}" so the author can revise and resubmit.`}
        icon={XCircle}
        badgeText="Moderation Remark Required"
        maxWidth="md"
      >
        <form onSubmit={handleConfirmReject} className="space-y-4">
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">Rejection Remark / Revision Note *</Label>
            <Textarea
              value={rejectRemark}
              onChange={(e) => setRejectRemark(e.target.value)}
              placeholder="e.g. Please expand the conclusion and verify event dates before resubmitting."
              rows={3}
              required
              className="text-xs"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-border/80">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setRejectTarget(null);
                setRejectRemark("");
              }}
              className="h-9 px-4 text-xs cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={isUpdating}
              className="h-9 px-4 text-xs font-semibold bg-destructive text-destructive-foreground hover:bg-destructive/90 cursor-pointer"
            >
              Confirm Reject
            </Button>
          </div>
        </form>
      </FormDialog>

      {/* Admin Delete Confirmation Modal */}
      <FormDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Delete Blog Post"
        description="This action permanently removes the blog article and cannot be undone."
        icon={AlertTriangle}
        badgeText="Admin Only"
        maxWidth="sm"
      >
        <div className="space-y-4">
          <div className="rounded-xl border border-destructive/25 bg-destructive/8 p-3 text-xs text-foreground">
            Are you sure you want to delete{" "}
            <span className="font-bold">&ldquo;{deleteTarget?.title}&rdquo;</span>?
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-border/80">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setDeleteTarget(null)}
              className="h-9 px-4 text-xs cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={isDeleting}
              onClick={handleConfirmDelete}
              className="h-9 px-4 text-xs font-semibold bg-destructive text-destructive-foreground hover:bg-destructive/90 gap-1.5 cursor-pointer"
            >
              <IcTwotoneDelete className="h-3.5 w-3.5" />
              Delete Permanently
            </Button>
          </div>
        </div>
      </FormDialog>

      {/* Manage Blog Categories Modal (Admin Create & Delete / Teacher Create) */}
      <FormDialog
        open={categoriesModalOpen}
        onOpenChange={setCategoriesModalOpen}
        title="Manage Blog Categories"
        description={
          isAdmin
            ? "Create new blog categories or delete unused/test categories. Posts in deleted categories safely move to Campus Life."
            : "Create new blog categories for institutional articles."
        }
        icon={Tags}
        badgeText={`${categoryItems.length} Categories`}
        maxWidth="md"
      >
        <div className="space-y-4">
          {canCreateCategory && (
            <div className="flex items-center gap-2">
              <Input
                value={managerCategoryInput}
                onChange={(e) => setManagerCategoryInput(e.target.value)}
                placeholder="Enter new category name..."
                className="h-9 text-xs flex-1"
              />
              <Button
                type="button"
                size="sm"
                disabled={isCreatingCategory}
                onClick={() => handleCreateCategory(managerCategoryInput)}
                className="h-9 px-4 text-xs font-semibold gap-1.5 cursor-pointer shrink-0"
              >
                {isCreatingCategory ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Plus className="h-3.5 w-3.5" />
                )}
                Add Category
              </Button>
            </div>
          )}

          <div className="rounded-xl border border-border divide-y divide-border/70 max-h-72 overflow-y-auto">
            {categoryItems.map((cat) => {
              const isDefault = cat.name.toLowerCase() === "campus life";
              return (
                <div
                  key={cat.id}
                  className="px-3.5 py-2.5 flex items-center justify-between gap-2 hover:bg-muted/30 transition-colors"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Tag className="h-3.5 w-3.5 text-primary shrink-0" />
                    <span className="text-xs font-semibold text-foreground truncate">
                      {cat.name}
                    </span>
                    {isDefault && (
                      <Badge variant="outline" className="text-[9px] px-1.5 py-0">
                        Default
                      </Badge>
                    )}
                  </div>

                  {isAdmin && !isDefault && (
                    <Button
                      type="button"
                      size="icon-sm"
                      variant="outline"
                      disabled={isDeletingCategory}
                      title={`Delete ${cat.name}`}
                      onClick={() => handleDeleteCategory(cat)}
                      className="h-7 w-7 rounded-lg border-destructive/25 bg-destructive/8 hover:bg-destructive/15 cursor-pointer shrink-0"
                    >
                      <IcTwotoneDelete className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </FormDialog>
    </div>
  );
}
