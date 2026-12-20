"use client";

import React from "react";
import { UimClock } from "@/components/icons/UimClockIcon";
import { UimCalender } from "@/components/icons/UimCalenderIcon";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";

export function estimateReadingTime(html: string): number {
  const plain = String(html || "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const words = plain ? plain.split(/\s+/).filter(Boolean).length : 0;
  return Math.max(1, Math.ceil(words / 180));
}

export function stripBlogPreviewText(html: string, maxLength = 150): string {
  const plain = String(html || "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!plain) return "";
  return plain.length > maxLength ? `${plain.slice(0, maxLength - 3)}...` : plain;
}

interface BlogArticleReaderProps {
  blog: any;
  extraActions?: React.ReactNode;
}

export function BlogArticleReader({ blog, extraActions }: BlogArticleReaderProps) {
  if (!blog) return null;

  const authorName = blog.author?.name || "Campus Author";
  const authorRole = blog.author?.role || "MEMBER";
  const initials = authorName
    .split(" ")
    .map((p: string) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  const readMins = estimateReadingTime(blog.content);
  const dateStr = blog.publishedAt
    ? new Date(blog.publishedAt).toLocaleDateString(undefined, {
        year: "numeric",
        month: "short",
        day: "numeric",
      })
    : new Date(blog.createdAt).toLocaleDateString(undefined, {
        year: "numeric",
        month: "short",
        day: "numeric",
      });

  return (
    <article className="space-y-5">
      {blog.coverImageUrl && (
        <div className="rounded-2xl overflow-hidden border border-border bg-muted/20 max-h-72 flex items-center justify-center">
          <img
            src={blog.coverImageUrl}
            alt={blog.title}
            className="w-full max-h-72 object-cover"
          />
        </div>
      )}

      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge className="text-[10px] bg-primary/10 text-primary border border-primary/20">
            {blog.category || "Campus Life"}
          </Badge>
          {Array.isArray(blog.tags) &&
            blog.tags.map((tag: string) => (
              <Badge key={tag} variant="outline" className="text-[10px]">
                #{tag}
              </Badge>
            ))}
          <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground ml-auto">
            <UimClock className="h-3 w-3 text-primary" />
            {readMins} min read
          </span>
        </div>

        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground leading-snug">
          {blog.title}
        </h1>

        <div className="flex flex-wrap items-center justify-between gap-3 py-3 border-y border-border/80">
          <div className="flex items-center gap-2.5">
            <Avatar className="h-9 w-9 border border-primary/20">
              <AvatarFallback className="bg-primary/10 text-primary text-xs font-bold">
                {initials}
              </AvatarFallback>
            </Avatar>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-bold text-foreground">{authorName}</span>
                <Badge variant="outline" className="text-[9px] px-1.5 py-0">
                  {authorRole.replace("_", " ")}
                </Badge>
              </div>
              <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
                <span className="inline-flex items-center gap-1">
                  <UimCalender className="h-3 w-3" />
                  {dateStr}
                </span>
                {blog.author?.studentProfile?.gradeLevel?.name && (
                  <span>
                    &bull; {blog.author.studentProfile.gradeLevel.name} (Roll{" "}
                    {blog.author.studentProfile.rollNumber})
                  </span>
                )}
                {blog.author?.staffProfile?.designation && (
                  <span>&bull; {blog.author.staffProfile.designation}</span>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div
        className="blog-prose pt-1"
        dangerouslySetInnerHTML={{ __html: blog.content || "" }}
      />

      {extraActions && (
        <div className="pt-4 border-t border-border/80 flex flex-wrap items-center justify-between gap-2">
          {extraActions}
        </div>
      )}
    </article>
  );
}
