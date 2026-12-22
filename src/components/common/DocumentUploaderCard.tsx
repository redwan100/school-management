"use client";

import { useState, useRef } from "react";
import toast from "react-hot-toast";
import {
  FileText,
  Trash2,
  ExternalLink,
  Loader2,
  FolderOpen,
  Image as ImageIcon,
  Eye,
  X,
} from "lucide-react";
import { KubaiDuotoneUpload } from "@/components/icons/KubaiDuotoneUploadIcon";
import { CooliconsDownloadDuocolorRound } from "@/components/icons/CooliconsDownloadDuocolorRoundIcon";
import {
  useGetDocumentsQuery,
  useAddDocumentsMutation,
  useDeleteDocumentMutation,
} from "@/redux/api/baseApi";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ShadcnSelect } from "@/components/ui/form-field";
import { FormDialog } from "@/components/common/FormDialog";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";

export interface DocumentItem {
  id?: string;
  title: string;
  fileName: string;
  fileUrl: string;
  fileType?: string | null;
  fileSize?: number | null;
  category?: string;
  storage?: string;
  publicId?: string | null;
  createdAt?: string;
}

const DOCUMENT_CATEGORIES = [
  { value: "GENERAL", label: "General Document" },
  { value: "NID_BIRTH_CERT", label: "NID / Birth Certificate" },
  { value: "ACADEMIC", label: "Academic Marksheet / Certificate" },
  { value: "EXPERIENCE", label: "CV / Experience Letter" },
  { value: "MEDICAL", label: "Medical Record" },
  { value: "OTHER", label: "Other Supporting File" },
];

function formatFileSize(bytes?: number | null): string {
  if (!bytes || bytes <= 0) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function getCategoryLabel(category?: string): string {
  const found = DOCUMENT_CATEGORIES.find((c) => c.value === category);
  return found ? found.label : category || "Document";
}

function buildPreviewUrl(doc: DocumentItem, asDownload = false): string {
  const params = new URLSearchParams();
  if (doc.id) {
    params.set("id", doc.id);
  } else {
    params.set("url", doc.fileUrl);
    if (doc.publicId) params.set("publicId", doc.publicId);
    if (doc.fileType) params.set("fileType", doc.fileType);
    if (doc.fileName) params.set("fileName", doc.fileName);
  }
  if (asDownload) params.set("download", "1");
  return `/api/documents/preview?${params.toString()}`;
}

interface DocumentUploaderCardProps {
  mode: "staged" | "persisted";
  userId?: string;
  documents?: DocumentItem[];
  onChange?: (docs: DocumentItem[]) => void;
  canEdit?: boolean;
  title?: string;
  description?: string;
  optionalBadge?: boolean;
}

export function DocumentUploaderCard({
  mode,
  userId,
  documents: stagedDocs = [],
  onChange,
  canEdit = true,
  title = "Documents & Certificates",
  description = "Upload single or multiple files (PDF, JPG, PNG, Word, Excel up to 10MB each).",
  optionalBadge = true,
}: DocumentUploaderCardProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [selectedCategory, setSelectedCategory] = useState("GENERAL");
  const [isUploading, setIsUploading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [previewDoc, setPreviewDoc] = useState<DocumentItem | null>(null);
  const [confirmDeleteDoc, setConfirmDeleteDoc] = useState<DocumentItem | null>(null);

  const {
    data: docsRes,
    isLoading: isLoadingDocs,
    refetch,
  } = useGetDocumentsQuery(
    { userId: userId || "" },
    { skip: mode !== "persisted" || !userId }
  );
  const [addDocuments, { isLoading: isSavingDocs }] = useAddDocumentsMutation();
  const [deleteDocument, { isLoading: isDeletingDoc }] = useDeleteDocumentMutation();

  const items: DocumentItem[] =
    mode === "persisted" ? docsRes?.data || [] : stagedDocs;

  const processFiles = async (fileList: FileList | File[] | null) => {
    if (!fileList || fileList.length === 0) return;
    const files = Array.from(fileList);

    setIsUploading(true);

    try {
      const formData = new FormData();
      formData.append("folder", "documents");
      for (const file of files) {
        if (file.size > 10 * 1024 * 1024) {
          toast.error(`File "${file.name}" exceeds the 10MB size limit.`);
          setIsUploading(false);
          return;
        }
        formData.append("files", file);
      }

      const uploadRes = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });
      const uploadData = await uploadRes.json();

      if (!uploadData?.success) {
        toast.error(uploadData?.message || "Failed to upload document(s).");
        return;
      }

      const uploadedFiles = Array.isArray(uploadData.files)
        ? uploadData.files
        : [
            {
              url: uploadData.url,
              fileName: uploadData.fileName,
              fileType: uploadData.fileType,
              size: uploadData.size,
              storage: uploadData.storage,
              publicId: uploadData.publicId,
            },
          ];

      const preparedDocs: DocumentItem[] = uploadedFiles.map((f: any) => ({
        title: String(f.fileName || "Document").replace(/\.[^.]+$/, ""),
        fileName: f.fileName,
        fileUrl: f.url,
        fileType: f.fileType,
        fileSize: f.size,
        category: selectedCategory,
        storage: f.storage || "local",
        publicId: f.publicId || null,
      }));

      if (mode === "staged") {
        onChange?.([...stagedDocs, ...preparedDocs]);
        toast.success(
          preparedDocs.length > 1
            ? `${preparedDocs.length} documents attached!`
            : "Document attached!"
        );
      } else if (userId) {
        const res = await addDocuments({
          userId,
          documents: preparedDocs,
        }).unwrap();
        if (res?.success) {
          refetch();
        }
      }
    } catch (err: any) {
      toast.error(err?.data?.message || err?.message || "Document upload failed.");
    } finally {
      setIsUploading(false);
    }
  };

  const handleRemoveStaged = (index: number) => {
    if (mode !== "staged") return;
    const next = stagedDocs.filter((_, idx) => idx !== index);
    onChange?.(next);
    toast.success("Document removed.");
  };

  const handleTitleChangeStaged = (index: number, nextTitle: string) => {
    if (mode !== "staged") return;
    const next = stagedDocs.map((doc, idx) =>
      idx === index ? { ...doc, title: nextTitle } : doc
    );
    onChange?.(next);
  };

  const handleConfirmDeletePersisted = async () => {
    const docId = confirmDeleteDoc?.id;
    if (!docId || mode !== "persisted") return;
    try {
      await deleteDocument({ id: docId }).unwrap();
      setConfirmDeleteDoc(null);
      refetch();
    } catch {
      // toastMiddleware handles API error notification
    }
  };

  const busy = isUploading || isSavingDocs;
  const previewIsImage = Boolean(previewDoc?.fileType?.startsWith("image/"));
  const previewIsPdf =
    previewDoc?.fileType === "application/pdf" ||
    previewDoc?.fileName?.toLowerCase().endsWith(".pdf");
  const previewHref = previewDoc ? buildPreviewUrl(previewDoc, false) : "";
  const previewDownloadHref = previewDoc ? buildPreviewUrl(previewDoc, true) : "";

  return (
    <>
      <div className="p-4 rounded-xl border border-chart-3/25 bg-chart-3/[0.04] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="h-7 w-7 rounded-lg bg-chart-3/15 text-chart-3 flex items-center justify-center shrink-0">
              <FolderOpen className="h-3.5 w-3.5" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-wider text-chart-3">
                {title}
              </p>
              <p className="text-[11px] text-muted-foreground">{description}</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {optionalBadge && (
              <Badge
                variant="outline"
                className="text-[10px] font-semibold bg-card text-muted-foreground border-border"
              >
                Optional &bull; Single or Multiple
              </Badge>
            )}
            <Badge
              variant="outline"
              className="text-[10px] font-semibold bg-chart-3/12 text-chart-3 border-chart-3/25"
            >
              {items.length} File{items.length === 1 ? "" : "s"}
            </Badge>
          </div>
        </div>

        {canEdit && (
          <div className="space-y-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
              <div className="sm:col-span-5 flex flex-col gap-1">
                <Label className="text-[11px] font-semibold text-foreground/85">
                  Document Category
                </Label>
                <div className="w-full">
                  <ShadcnSelect
                    value={selectedCategory}
                    onValueChange={setSelectedCategory}
                    options={DOCUMENT_CATEGORIES}
                    className="w-full h-9 rounded-lg bg-card border-border/80 text-xs"
                  />
                </div>
              </div>

              <div className="sm:col-span-7">
                <input
                  ref={inputRef}
                  type="file"
                  multiple
                  accept=".pdf,image/*,.doc,.docx,.xls,.xlsx,.txt,.csv"
                  className="hidden"
                  onChange={(e) => {
                    processFiles(e.target.files);
                    e.target.value = "";
                  }}
                  disabled={busy}
                />
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDragging(false);
                    processFiles(e.dataTransfer.files);
                  }}
                  onClick={() => !busy && inputRef.current?.click()}
                  className={`h-9 px-3 rounded-lg border border-dashed flex items-center justify-center gap-2 text-xs font-semibold cursor-pointer transition-colors ${
                    isDragging
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-primary/35 bg-card text-primary hover:bg-primary/5"
                  } ${busy ? "opacity-60 pointer-events-none" : ""}`}
                >
                  {busy ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>Uploading Document(s)...</span>
                    </>
                  ) : (
                    <>
                      <KubaiDuotoneUpload className="h-3.5 w-3.5" />
                      <span>Select or Drop 1 or Multiple Files</span>
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {isLoadingDocs ? (
          <div className="py-4 text-center text-xs text-muted-foreground">
            Loading uploaded documents...
          </div>
        ) : items.length === 0 ? (
          <div className="py-4 px-3 rounded-lg border border-border/60 bg-card/60 text-center text-[11px] text-muted-foreground">
            No documents uploaded yet. You can select one file or multiple files together.
          </div>
        ) : (
          <div className="space-y-2">
            {items.map((doc, idx) => {
              const isImage = Boolean(doc.fileType?.startsWith("image/"));
              return (
                <div
                  key={doc.id || `${doc.fileUrl}-${idx}`}
                  className="p-2.5 rounded-xl border border-border/80 bg-card flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <div className="h-9 w-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                      {isImage ? (
                        <ImageIcon className="h-4 w-4" />
                      ) : (
                        <FileText className="h-4 w-4" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1 space-y-0.5">
                      {mode === "staged" && canEdit ? (
                        <Input
                          value={doc.title}
                          onChange={(e) => handleTitleChangeStaged(idx, e.target.value)}
                          placeholder="Document title"
                          className="h-7 text-xs bg-background border-border/70 px-2"
                        />
                      ) : (
                        <p className="text-xs font-semibold text-foreground truncate">
                          {doc.title || doc.fileName}
                        </p>
                      )}
                      <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-muted-foreground">
                        <span className="truncate max-w-[180px]">{doc.fileName}</span>
                        {doc.fileSize ? <span>&bull; {formatFileSize(doc.fileSize)}</span> : null}
                        <Badge
                          variant="outline"
                          className="text-[9px] px-1.5 py-0 bg-muted/60 text-foreground border-border"
                        >
                          {getCategoryLabel(doc.category)}
                        </Badge>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setPreviewDoc(doc)}
                      className="h-7 px-2.5 rounded-lg border-primary/25 bg-primary/5 text-primary hover:bg-primary/15 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Eye className="h-3 w-3" />
                      Preview
                    </Button>
                    <a
                      href={buildPreviewUrl(doc, true)}
                      download={doc.fileName}
                      title="Download document"
                      className="h-7 w-7 rounded-lg border border-border/80 bg-card text-foreground hover:bg-muted inline-flex items-center justify-center transition-colors"
                    >
                      <CooliconsDownloadDuocolorRound className="h-3.5 w-3.5" />
                    </a>
                    {canEdit && (
                      <Button
                        type="button"
                        size="icon-sm"
                        variant="outline"
                        disabled={isDeletingDoc}
                        onClick={() =>
                          mode === "staged"
                            ? handleRemoveStaged(idx)
                            : setConfirmDeleteDoc(doc)
                        }
                        title="Remove document"
                        className="h-7 w-7 rounded-lg border-destructive/25 bg-destructive/5 text-destructive hover:bg-destructive/15 cursor-pointer"
                      >
                        {mode === "staged" ? (
                          <X className="h-3.5 w-3.5" />
                        ) : (
                          <Trash2 className="h-3.5 w-3.5" />
                        )}
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Document Preview Modal */}
      <FormDialog
        open={Boolean(previewDoc)}
        onOpenChange={(open) => !open && setPreviewDoc(null)}
        title={previewDoc?.title || previewDoc?.fileName || "Document Preview"}
        description={`${previewDoc?.fileName || ""}${
          previewDoc?.fileSize ? ` • ${formatFileSize(previewDoc.fileSize)}` : ""
        }`}
        icon={FileText}
        badgeText={getCategoryLabel(previewDoc?.category)}
        maxWidth="4xl"
        footer={
          <div className="flex flex-wrap items-center justify-end gap-2 w-full">
            <a
              href={previewHref}
              target="_blank"
              rel="noopener noreferrer"
              className="h-9 px-3.5 rounded-lg border border-border bg-card text-foreground hover:bg-muted text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Open in New Tab
            </a>
            <a
              href={previewDownloadHref}
              download={previewDoc?.fileName}
              className="h-9 px-3.5 rounded-lg border border-primary/30 bg-primary/10 text-primary hover:bg-primary/15 text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <CooliconsDownloadDuocolorRound className="h-3.5 w-3.5" />
              Download
            </a>
            <Button
              type="button"
              size="sm"
              onClick={() => setPreviewDoc(null)}
              className="h-9 px-4 rounded-lg text-xs font-semibold cursor-pointer"
            >
              Close
            </Button>
          </div>
        }
      >
        {previewDoc && (
          <div className="w-full">
            {previewIsImage ? (
              <div className="rounded-xl border border-border bg-muted/20 p-3 flex items-center justify-center max-h-[68vh] overflow-auto">
                <img
                  src={previewHref}
                  alt={previewDoc.title || previewDoc.fileName}
                  className="max-w-full max-h-[62vh] rounded-lg object-contain"
                />
              </div>
            ) : previewIsPdf ? (
              <div className="rounded-xl border border-border overflow-hidden bg-muted/20">
                <iframe
                  src={previewHref}
                  title={previewDoc.title || previewDoc.fileName}
                  className="w-full h-[68vh] border-0 bg-white"
                />
              </div>
            ) : (
              <div className="py-10 px-6 rounded-xl border border-border bg-muted/20 text-center space-y-3">
                <FileText className="h-10 w-10 text-primary mx-auto opacity-80" />
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-foreground">
                    {previewDoc.fileName}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Inline preview is available for PDFs and images. Use Download or Open in New Tab to inspect this file.
                  </p>
                </div>
              </div>
            )}
          </div>
        )}
      </FormDialog>

      <ConfirmDialog
        open={Boolean(confirmDeleteDoc)}
        onOpenChange={(open) => {
          if (!open) setConfirmDeleteDoc(null);
        }}
        onConfirm={handleConfirmDeletePersisted}
        title="Delete Document"
        description="Are you sure you want to permanently remove this document from the profile?"
        itemName={confirmDeleteDoc?.title || confirmDeleteDoc?.fileName}
        itemMeta={
          confirmDeleteDoc
            ? [confirmDeleteDoc.fileName, formatFileSize(confirmDeleteDoc.fileSize)]
                .filter(Boolean)
                .join(" • ")
            : undefined
        }
        warningText="This document will be permanently removed from the user's records."
        confirmLabel="Delete Document"
        isLoading={isDeletingDoc}
        badgeText="Permanent Removal"
      />
    </>
  );
}
