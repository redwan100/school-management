"use client";

import React from "react";
import { TransitionLink as Link } from "@/components/providers/PageTransitionProvider";
import { useAppSelector } from "@/redux/hooks";
import { useGetBlogByIdQuery, useUpdateBlogMutation } from "@/redux/api/baseApi";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Newspaper,
  Sparkles,
  AlertTriangle,
} from "lucide-react";
import { UimClock } from "@/components/icons/UimClockIcon";
import { UimCalender } from "@/components/icons/UimCalenderIcon";
import {
  BlogArticleReader,
  estimateReadingTime,
  stripBlogPreviewText,
} from "@/components/blogs/BlogContentRenderer";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";

interface BlogDetailViewProps {
  blogId: string;
  mode?: "public" | "dashboard";
}

export function BlogDetailView({ blogId, mode = "public" }: BlogDetailViewProps) {
  const { activeTenantId, activeRole, user } = useAppSelector((state) => state.auth);
  const isAdmin =
    mode === "dashboard" &&
    (activeRole === "SUPER_ADMIN" || activeRole === "SCHOOL_ADMIN");

  const { data, isLoading, isError } = useGetBlogByIdQuery({
    id: blogId,
    tenantId: mode === "public" ? "ideal-school" : activeTenantId,
    publicOnly: mode === "public",
  });

  const [updateBlog, { isLoading: isUpdating }] = useUpdateBlogMutation();

  const blog = data?.data;
  const relatedBlogs: any[] = data?.relatedBlogs || [];
  const isFallbackRelated = Boolean(data?.isFallbackRelated);

  const backHref = mode === "public" ? "/#blogs" : "/dashboard/blogs";
  const backLabel = mode === "public" ? "Back to School Website" : "Back to Campus Blogs";
  const detailPrefix = mode === "public" ? "/blogs" : "/dashboard/blogs";

  const handleApprove = async () => {
    if (!blog) return;
    try {
      await updateBlog({
        id: blog.id,
        action: "APPROVE",
        tenantId: activeTenantId || "ideal-school",
        userId: user?.id,
        email: user?.email,
        role: activeRole,
      }).unwrap();
    } catch {
      // Handled globally by rtkQueryToastMiddleware
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="h-9 w-44 rounded-lg bg-muted animate-pulse" />
        <Card className="rounded-2xl border border-border bg-card p-8 space-y-4">
          <div className="h-64 rounded-xl bg-muted animate-pulse" />
          <div className="h-8 w-2/3 rounded-lg bg-muted animate-pulse" />
          <div className="h-4 w-full rounded bg-muted animate-pulse" />
          <div className="h-4 w-5/6 rounded bg-muted animate-pulse" />
        </Card>
      </div>
    );
  }

  if (isError || !blog) {
    return (
      <Card className="rounded-2xl border border-border bg-card p-10 text-center space-y-4 max-w-xl mx-auto my-8">
        <div className="h-12 w-12 rounded-2xl bg-destructive/10 text-destructive flex items-center justify-center mx-auto">
          <AlertTriangle className="h-6 w-6" />
        </div>
        <div className="space-y-1">
          <h2 className="text-lg font-bold text-foreground">Blog Article Unavailable</h2>
          <p className="text-xs text-muted-foreground">
            This post may have been removed or is currently awaiting Admin approval.
          </p>
        </div>
        <div className="flex justify-center">
          <Link href={backHref}>
            <Button size="sm" variant="outline" className="h-9 px-4 text-xs gap-1.5 cursor-pointer">
              <ArrowLeft className="h-3.5 w-3.5" />
              {backLabel}
            </Button>
          </Link>
        </div>
      </Card>
    );
  }

  return (
    <div className="space-y-8">
      {/* Top Breadcrumb & Quick Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href={backHref}>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-9 rounded-lg px-3.5 text-xs font-medium gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {backLabel}
          </Button>
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          {blog.status !== "PUBLISHED" && (
            <Badge
              variant="outline"
              className="text-[11px] bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/25 gap-1"
            >
              <UimClock className="h-3 w-3" />
              {blog.status.replace("_", " ")}
            </Badge>
          )}

          {isAdmin && blog.status === "PENDING_APPROVAL" && (
            <Button
              type="button"
              size="sm"
              disabled={isUpdating}
              onClick={handleApprove}
              className="h-9 rounded-lg px-4 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5 cursor-pointer"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Accept &amp; Publish
            </Button>
          )}
        </div>
      </div>

      {/* Main Full Article Surface */}
      <Card className="rounded-2xl border border-border/80 bg-card shadow-xs p-5 sm:p-8">
        {blog.status === "REJECTED" && blog.reviewNotes && (
          <div className="mb-5 rounded-xl border border-destructive/25 bg-destructive/8 p-3.5 text-xs text-destructive space-y-1">
            <p className="font-bold flex items-center gap-1.5">
              <AlertTriangle className="h-3.5 w-3.5" />
              Admin Moderation Remark:
            </p>
            <p className="text-foreground/90">{blog.reviewNotes}</p>
          </div>
        )}

        <BlogArticleReader blog={blog} />
      </Card>

      {/* Top 10 Same-Category or Fallback Other-Category Blogs */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary">
              <Sparkles className="h-3.5 w-3.5" />
              {isFallbackRelated ? "Explore More Campus Stories" : "Related Category Stories"}
            </div>
            <h2 className="text-lg sm:text-xl font-bold tracking-tight text-foreground">
              {isFallbackRelated
                ? "More Published Campus Blogs"
                : `Top 10 Blogs in ${blog.category}`}
            </h2>
            <p className="text-xs text-muted-foreground">
              {isFallbackRelated ? (
                <>
                  No other published blogs in{" "}
                  <span className="font-semibold text-foreground">{blog.category}</span> yet
                  &mdash; showing latest published articles from other categories.
                </>
              ) : (
                <>
                  Explore more published articles from the{" "}
                  <span className="font-semibold text-foreground">{blog.category}</span> category.
                </>
              )}
            </p>
          </div>
          <Badge variant="outline" className="text-[11px] bg-primary/8 text-primary border-primary/20">
            {isFallbackRelated
              ? `${relatedBlogs.length} latest stories`
              : `${relatedBlogs.length} / 10 in ${blog.category}`}
          </Badge>
        </div>

        {relatedBlogs.length === 0 ? (
          <Card className="rounded-2xl border border-dashed border-border bg-card p-8 text-center text-xs text-muted-foreground">
            No other published campus blogs available yet.
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {relatedBlogs.map((item) => {
              const preview = item.excerpt || stripBlogPreviewText(item.content, 120);
              const readMins = estimateReadingTime(item.content);
              const authorName = item.author?.name || "Campus Author";
              const initials = authorName
                .split(" ")
                .map((p: string) => p[0])
                .join("")
                .slice(0, 2)
                .toUpperCase();

              return (
                <Link key={item.id} href={`${detailPrefix}/${item.id}`} className="block h-full">
                  <Card className="h-full rounded-2xl border border-border/80 bg-card shadow-sm hover:shadow-md hover:-translate-y-0.5 hover:border-primary/40 transition-all duration-200 overflow-hidden flex flex-col justify-between p-0 gap-0 group cursor-pointer">
                    <div className="flex flex-col flex-1">
                      <div className="relative h-40 w-full bg-gradient-to-br from-primary/14 via-accent/40 to-chart-5/12 overflow-hidden border-b border-border/60 shrink-0">
                        {item.coverImageUrl ? (
                          <>
                            <img
                              src={item.coverImageUrl}
                              alt={item.title}
                              className="w-full h-full object-cover block group-hover:scale-105 transition-transform duration-300"
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-black/5 to-transparent pointer-events-none" />
                          </>
                        ) : (
                          <div className="w-full h-full flex flex-col items-center justify-center gap-2">
                            <div className="h-11 w-11 rounded-2xl bg-card/90 border border-primary/20 shadow-xs flex items-center justify-center text-primary">
                              <Newspaper className="h-5 w-5" />
                            </div>
                            <span className="text-[10px] font-bold uppercase tracking-wider text-primary/80">
                              {item.category}
                            </span>
                          </div>
                        )}
                        <div className="absolute top-3 right-3">
                          <Badge
                            variant="outline"
                            className="text-[10px] font-medium backdrop-blur-md bg-card/95 border-border/80 text-foreground shadow-xs"
                          >
                            {readMins} min read
                          </Badge>
                        </div>
                      </div>

                      <div className="p-4 flex-1 flex flex-col gap-2">
                        <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
                          <Badge
                            variant="outline"
                            className="text-[10px] font-semibold bg-primary/8 text-primary border-primary/20"
                          >
                            {item.category}
                          </Badge>
                          <span className="inline-flex items-center gap-1">
                            <UimCalender className="h-3 w-3 text-primary/70" />
                            {new Date(item.publishedAt || item.createdAt).toLocaleDateString()}
                          </span>
                        </div>
                        <h3 className="text-sm font-bold text-foreground line-clamp-2 leading-snug group-hover:text-primary transition-colors">
                          {item.title}
                        </h3>
                        <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">
                          {preview}
                        </p>
                      </div>
                    </div>

                    <div className="px-4 py-3 border-t border-border/70 bg-muted/25 flex items-center justify-between text-[11px]">
                      <div className="flex items-center gap-2 min-w-0">
                        <Avatar className="h-6 w-6 border border-primary/20 shrink-0">
                          <AvatarFallback className="bg-primary/10 text-primary text-[9px] font-bold">
                            {initials}
                          </AvatarFallback>
                        </Avatar>
                        <span className="font-semibold text-foreground truncate">{authorName}</span>
                      </div>
                      <span className="text-primary font-semibold inline-flex items-center gap-1 shrink-0">
                        Read <ArrowRight className="h-3 w-3" />
                      </span>
                    </div>
                  </Card>
                </Link>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
