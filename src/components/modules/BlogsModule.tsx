"use client";

import React, { useMemo, useRef, useState } from "react";
import toast from "react-hot-toast";
import { useAppSelector } from "@/redux/hooks";
import {
  useGetBlogsQuery,
  useGetBlogCategoriesQuery,
  useCreateBlogCategoryMutation,
  useCreateBlogMutation,
  useUpdateBlogMutation,
  useDeleteBlogMutation,
} from "@/redux/api/baseApi";
import {
  Newspaper,
  Plus,
  Search,
  CheckCircle2,
  Clock,
  FileEdit,
  XCircle,
  Eye,
  Upload,
  Sparkles,
  Send,
  Save,
  Image as ImageIcon,
  X,
  Loader2,
  ShieldCheck,
  AlertTriangle,
  Calendar,
  Tag,
} from "lucide-react";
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
        icon: Clock,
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

  const categoryOptions = useMemo(() => {
    const remote: string[] = (categoriesResponse?.data || [])
      .map((c: any) => String(c?.name || "").trim())
      .filter(Boolean);
    const merged = Array.from(new Set([...BLOG_CATEGORIES, ...remote]));
    merged.sort((a, b) => a.localeCompare(b));
    return merged;
  }, [categoriesResponse]);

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

  const handleCreateCategory = async () => {
    const clean = newCategoryName.trim();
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
        setShowNewCategoryInput(false);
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
          icon={Clock}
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
      <div className="rounded-xl border border-primary/20 bg-primary/5 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 text-xs">
          <div className="h-8 w-8 rounded-lg bg-primary/15 text-primary flex items-center justify-center shrink-0">
            <ShieldCheck className="h-4 w-4" />
          </div>
          <div>
            <p className="font-semibold text-foreground">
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
            className="h-8 rounded-lg text-xs font-semibold border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300 hover:bg-amber-500/20 cursor-pointer"
          >
            <Clock className="h-3.5 w-3.5 mr-1.5" />
            Review {counts.pending} Pending Submission{counts.pending > 1 ? "s" : ""}
          </Button>
        )}
      </div>

      {/* Filter Toolbar */}
      <Card className="rounded-2xl border border-border bg-card shadow-xs">
        <CardContent className="p-4 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            {statusTabs.map((tab) => {
              const active = statusFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={cn(
                    "h-8 px-3 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-all cursor-pointer border",
                    active
                      ? "bg-primary text-primary-foreground border-primary shadow-xs"
                      : "bg-background text-muted-foreground border-border hover:text-foreground hover:bg-muted/60"
                  )}
                >
                  <span>{tab.label}</span>
                  <span
                    className={cn(
                      "px-1.5 py-0.2 rounded-full text-[10px] font-bold",
                      active
                        ? "bg-primary-foreground/20 text-primary-foreground"
                        : "bg-muted text-foreground"
                    )}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="md:col-span-2 relative">
              <Search className="h-4 w-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search blog title, author name, or topic..."
                className="h-9 pl-9 text-xs"
              />
            </div>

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
        </CardContent>
      </Card>

      {/* Blog Cards Grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3].map((i) => (
            <Card key={i} className="rounded-2xl border border-border bg-card h-80 animate-pulse" />
          ))}
        </div>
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
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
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
              blog.excerpt || stripBlogPreviewText(blog.content, 130);
            const readMins = estimateReadingTime(blog.content);
            const editable = canEditBlog(blog);

            return (
              <Card
                key={blog.id}
                className="rounded-2xl border border-border/80 bg-card shadow-sm hover:shadow-md hover:-translate-y-0.5 hover:border-primary/40 transition-all duration-200 overflow-hidden flex flex-col justify-between p-0 gap-0 group"
              >
                <div className="flex flex-col flex-1">
                  {/* Edge-to-Edge Cover Media */}
                  <div
                    onClick={() => setReadingBlog(blog)}
                    className="relative h-48 w-full bg-gradient-to-br from-primary/14 via-accent/40 to-chart-5/12 overflow-hidden cursor-pointer border-b border-border/60 shrink-0"
                  >
                    {blog.coverImageUrl ? (
                      <>
                        <img
                          src={blog.coverImageUrl}
                          alt={blog.title}
                          className="w-full h-full object-cover block group-hover:scale-105 transition-transform duration-300"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-black/5 to-transparent pointer-events-none" />
                      </>
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center gap-2.5 px-4 text-center">
                        <div className="h-12 w-12 rounded-2xl bg-card/90 border border-primary/20 shadow-xs flex items-center justify-center text-primary group-hover:scale-105 transition-transform">
                          <Newspaper className="h-6 w-6" />
                        </div>
                        <span className="text-[11px] font-bold uppercase tracking-wider text-primary/80">
                          {blog.category || "Campus Story"}
                        </span>
                      </div>
                    )}

                    <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
                      <Badge
                        variant="outline"
                        className={cn(
                          "text-[10px] font-semibold backdrop-blur-md bg-card/95 shadow-xs gap-1",
                          statusBadge.className
                        )}
                      >
                        <StatusIcon className="h-3 w-3" />
                        {statusBadge.label}
                      </Badge>
                    </div>

                    <div className="absolute top-3 right-3">
                      <Badge
                        variant="outline"
                        className="text-[10px] font-medium backdrop-blur-md bg-card/95 border-border/80 text-foreground shadow-xs"
                      >
                        {readMins} min read
                      </Badge>
                    </div>
                  </div>

                  {/* Body Summary */}
                  <div className="p-5 flex-1 flex flex-col gap-2.5">
                    <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
                      <Badge
                        variant="outline"
                        className="text-[10px] font-semibold bg-primary/8 text-primary border-primary/20"
                      >
                        {blog.category}
                      </Badge>
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3 w-3 text-primary/70" />
                        {new Date(blog.publishedAt || blog.createdAt).toLocaleDateString()}
                      </span>
                    </div>

                    <h3
                      onClick={() => setReadingBlog(blog)}
                      className="text-base font-bold text-foreground line-clamp-2 leading-snug cursor-pointer hover:text-primary transition-colors"
                    >
                      {blog.title}
                    </h3>

                    <p className="text-xs text-muted-foreground line-clamp-3 leading-relaxed">
                      {previewText}
                    </p>

                    {Array.isArray(blog.tags) && blog.tags.length > 0 && (
                      <div className="flex flex-wrap gap-1 pt-0.5">
                        {blog.tags.slice(0, 3).map((tag: string) => (
                          <span
                            key={tag}
                            className="inline-flex items-center gap-0.5 text-[10px] px-2 py-0.5 rounded-full bg-muted/80 text-muted-foreground border border-border/60"
                          >
                            <Tag className="h-2.5 w-2.5 text-primary/70" />
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}

                    {blog.status === "REJECTED" && blog.reviewNotes && (
                      <div className="rounded-xl border border-destructive/25 bg-destructive/8 p-2.5 text-[11px] text-destructive space-y-0.5 mt-auto">
                        <p className="font-bold flex items-center gap-1">
                          <AlertTriangle className="h-3 w-3" />
                          Admin Feedback:
                        </p>
                        <p className="text-foreground/90">{blog.reviewNotes}</p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Flush Footer Author & Actions */}
                <div className="px-5 py-3.5 border-t border-border/70 bg-muted/25 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <Avatar className="h-7 w-7 border border-primary/20 shrink-0">
                        <AvatarFallback className="bg-primary/10 text-primary text-[10px] font-bold">
                          {initials}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0">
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

                    <div className="flex items-center gap-1 shrink-0">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setReadingBlog(blog)}
                        className="h-8 px-2.5 text-[11px] font-medium gap-1 cursor-pointer"
                      >
                        <Eye className="h-3.5 w-3.5 text-primary" />
                        Read
                      </Button>

                      {editable && (
                        <Button
                          type="button"
                          size="icon-sm"
                          variant="outline"
                          title="Edit blog"
                          onClick={() => openEditModal(blog)}
                          className="h-8 w-8 rounded-lg border-primary/25 bg-primary/8 hover:bg-primary/15 cursor-pointer"
                        >
                          <WithiconsEditDuo className="h-4 w-4" />
                        </Button>
                      )}

                      {isAdmin && (
                        <Button
                          type="button"
                          size="icon-sm"
                          variant="outline"
                          title="Delete blog"
                          onClick={() => setDeleteTarget(blog)}
                          className="h-8 w-8 rounded-lg border-destructive/25 bg-destructive/8 hover:bg-destructive/15 cursor-pointer"
                        >
                          <IcTwotoneDelete className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  </div>

                  {/* Admin Quick Accept / Reject Controls for Pending Student Posts */}
                  {isAdmin && blog.status === "PENDING_APPROVAL" && (
                    <div className="flex items-center gap-2 pt-1.5 border-t border-border/60">
                      <Button
                        type="button"
                        size="sm"
                        disabled={isUpdating}
                        onClick={() => handleApproveBlog(blog)}
                        className="flex-1 h-8 text-[11px] font-semibold bg-emerald-600 hover:bg-emerald-700 text-white gap-1 cursor-pointer"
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
                          setRejectTarget(blog);
                          setRejectRemark("");
                        }}
                        className="h-8 px-3 text-[11px] font-semibold border-destructive/30 text-destructive hover:bg-destructive/10 gap-1 cursor-pointer"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Reject
                      </Button>
                    </div>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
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
                <Clock className="h-3.5 w-3.5 shrink-0" />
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
                    onClick={handleCreateCategory}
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
                    <Upload className="h-3.5 w-3.5 text-primary" />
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
    </div>
  );
}
