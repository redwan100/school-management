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
  Upload,
  FileText,
  Image as ImageIcon,
  ExternalLink,
  X,
  FileCheck,
  Eye,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { FormSwitch, ShadcnSelect } from "@/components/ui/form-field";
import { MetricCard } from "@/components/common/MetricCard";
import { DashboardBanner } from "@/components/common/DashboardBanner";
import { FormDialog } from "@/components/common/FormDialog";

export default function NoticesModule() {
  const { activeTenantId, activeTenantName, activeRole, user } = useAppSelector((state) => state.auth);
  const canModify = activeRole === "SUPER_ADMIN" || activeRole === "SCHOOL_ADMIN";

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

  // File Upload States
  const [attachmentUrl, setAttachmentUrl] = useState("");
  const [attachmentName, setAttachmentName] = useState("");
  const [attachmentType, setAttachmentType] = useState<"IMAGE" | "PDF" | "">("");
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [previewAttachment, setPreviewAttachment] = useState<{
    url: string;
    name: string;
    type: "IMAGE" | "PDF";
  } | null>(null);

  const notices = noticesResponse?.data || [];

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate type
    const isImage = file.type.startsWith("image/");
    const isPdf = file.type === "application/pdf";

    if (!isImage && !isPdf) {
      setUploadError("Only images (PNG, JPG, WebP) and PDF documents are allowed.");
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

      const res = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();
      if (data.success && data.url) {
        setAttachmentUrl(data.url);
        setAttachmentName(file.name);
        setAttachmentType(isImage ? "IMAGE" : "PDF");
      } else {
        setUploadError(data.message || "Failed to upload file.");
      }
    } catch (err: any) {
      setUploadError(err.message || "Upload request failed.");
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

  const handlePublishNotice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title || !content) return;

    try {
      const res = await createNotice({
        title,
        content,
        targetAudience,
        isPinned,
        attachmentUrl: attachmentUrl || undefined,
        createdById: user?.id,
        tenantId: activeTenantId || "ideal-school",
      }).unwrap();

      if (res?.success) {
        setFeedback("Notice published successfully!");
        setTitle("");
        setContent("");
        setIsPinned(false);
        setAttachmentUrl("");
        setAttachmentName("");
        setAttachmentType("");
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
        description={`Official circulars, exam schedules, and holiday announcements for ${activeTenantName}.`}
        buttonText={canModify ? "Publish Notice" : undefined}
        onButtonClick={canModify ? () => setShowNoticeModal(true) : undefined}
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

              <CardContent className="pt-4 space-y-3">
                <p className="text-xs text-muted-foreground leading-relaxed whitespace-pre-line">
                  {n.content}
                </p>

                {n.attachmentUrl && (
                  <div className="pt-2 border-t border-border/50">
                    {n.attachmentUrl.toLowerCase().endsWith(".pdf") ? (
                      <a
                        href={n.attachmentUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-border bg-muted/40 hover:bg-muted text-xs font-medium text-foreground transition-colors group cursor-pointer"
                      >
                        <FileText className="h-4 w-4 text-destructive" />
                        <span>View Attached Circular Document (PDF)</span>
                        <ExternalLink className="h-3 w-3 text-muted-foreground group-hover:text-foreground ml-1" />
                      </a>
                    ) : (
                      <div className="space-y-1.5">
                        <span className="text-[11px] font-medium text-muted-foreground flex items-center gap-1.5">
                          <ImageIcon className="h-3.5 w-3.5 text-primary" />
                          Attached Image:
                        </span>
                        <a
                          href={n.attachmentUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="block max-w-sm rounded-lg overflow-hidden border border-border hover:opacity-90 transition-opacity"
                        >
                          <img
                            src={n.attachmentUrl}
                            alt={n.title}
                            className="w-full max-h-56 object-cover"
                          />
                        </a>
                      </div>
                    )}
                  </div>
                )}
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
        <form onSubmit={handlePublishNotice} className="space-y-4 min-w-0 w-full">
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

                  <div className="flex flex-col justify-end">
                    <FormSwitch
                      label="Pin to Top"
                      description="Featured sticky announcement"
                      checked={isPinned}
                      onCheckedChange={(checked) => setIsPinned(Boolean(checked))}
                      className="py-1.5 px-3 rounded-lg"
                    />
                  </div>
                </div>

                {/* Image and PDF Attachment Upload Area */}
                <div className="space-y-2 p-3.5 rounded-xl border border-border bg-muted/30 min-w-0 w-full overflow-hidden">
                  <Label className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                    <Upload className="h-3.5 w-3.5 text-primary" />
                    Attach Document or Image (Optional)
                  </Label>
                  <p className="text-[11px] text-muted-foreground">
                    Supports circular PDF documents, event banner posters (PNG, JPG, WebP) up to 10MB.
                  </p>

                  {uploadError && (
                    <div className="text-[11px] text-destructive flex items-center gap-1 font-medium">
                      <AlertCircle className="h-3 w-3 shrink-0" />
                      <span>{uploadError}</span>
                    </div>
                  )}

                  {!attachmentUrl ? (
                    <div className="flex items-center gap-3 pt-1">
                      <label className="cursor-pointer inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-dashed border-primary/40 bg-primary/5 hover:bg-primary/10 text-xs font-medium text-primary transition-colors">
                        <Upload className="h-3.5 w-3.5" />
                        <span>{isUploading ? "Uploading file..." : "Choose PDF or Image"}</span>
                        <input
                          type="file"
                          accept="image/*,application/pdf"
                          onChange={handleFileUpload}
                          disabled={isUploading}
                          className="hidden"
                        />
                      </label>
                      <span className="text-[11px] text-muted-foreground font-mono">
                        {isUploading ? "Uploading to server storage..." : "No file attached"}
                      </span>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-2 p-2.5 rounded-lg border border-emerald-500/30 bg-card min-w-0 w-full overflow-hidden">
                      <div className="flex items-center gap-2.5 min-w-0 flex-1 overflow-hidden">
                        {attachmentType === "PDF" ? (
                          <div className="p-1.5 rounded-md bg-destructive/10 text-destructive shrink-0">
                            <FileText className="h-4 w-4" />
                          </div>
                        ) : (
                          <div className="p-1.5 rounded-md bg-primary/10 text-primary shrink-0">
                            <ImageIcon className="h-4 w-4" />
                          </div>
                        )}
                        <div className="min-w-0 flex-1 overflow-hidden">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <p className="text-xs font-medium text-foreground truncate">{attachmentName || "Attached File"}</p>
                            <Badge variant="outline" className="text-[9px] px-1.5 py-0 text-emerald-600 dark:text-emerald-400 border-emerald-500/30 bg-emerald-500/10 shrink-0">
                              Uploaded
                            </Badge>
                          </div>
                          <p className="text-[10px] text-muted-foreground font-mono truncate">{attachmentUrl}</p>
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
                          className="h-7 px-2.5 text-[11px] gap-1 border-primary/30 text-primary hover:bg-primary/10 cursor-pointer"
                          title="Preview attached file"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Preview
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={removeAttachment}
                          className="h-7 w-7 p-0 text-muted-foreground hover:text-destructive cursor-pointer"
                          title="Remove attached file"
                        >
                          <X className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  )}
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

      {/* Attachment Preview Dialog (PDF & Image) */}
      <FormDialog
        open={Boolean(previewAttachment)}
        onOpenChange={(open) => !open && setPreviewAttachment(null)}
        title={previewAttachment?.name || "Attachment Preview"}
        description="Live preview of your uploaded circular document or image."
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
              className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Open in New Tab
            </a>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setPreviewAttachment(null)}
              className="h-9 rounded-lg px-4 text-xs font-medium cursor-pointer"
            >
              Close Preview
            </Button>
          </div>
        </div>
      </FormDialog>
    </div>
  );
}
