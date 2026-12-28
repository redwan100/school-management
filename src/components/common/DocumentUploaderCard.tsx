"use client";

import { useEffect, useState, useRef } from "react";
import toast from "react-hot-toast";
import {
  FileText,
  ExternalLink,
  Loader2,
  FolderOpen,
  Image as ImageIcon,
  Eye,
  X,
  AlertTriangle,
} from "lucide-react";
import { KubaiDuotoneUpload } from "@/components/icons/KubaiDuotoneUploadIcon";
import { CooliconsDownloadDuocolorRound } from "@/components/icons/CooliconsDownloadDuocolorRoundIcon";
import { IcTwotoneDelete } from "@/components/icons/TrashDuoIcon";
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

      const preparedDocs: DocumentItem[] = (
        uploadedFiles as Array<{
          url: string;
          fileName: string;
          fileType?: string;
          size?: number;
          storage?: string;
          publicId?: string | null;
        }>
      ).map((f) => ({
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
    } catch (err: unknown) {
      const apiErr = err as { data?: { message?: string }; message?: string } | null;
      toast.error(apiErr?.data?.message || apiErr?.message || "Document upload failed.");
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

  const previewAbortRef = useRef<AbortController | null>(null);
  const previewBlobRef = useRef<string | null>(null);
  const [previewBlobUrl, setPreviewBlobUrl] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);

  const closePreview = () => {
    previewAbortRef.current?.abort();
    previewAbortRef.current = null;
    if (previewBlobRef.current) {
      URL.revokeObjectURL(previewBlobRef.current);
      previewBlobRef.current = null;
    }
    setPreviewDoc(null);
    setPreviewBlobUrl(null);
    setPreviewError(null);
    setPreviewLoading(false);
  };

  const openPreview = (doc: DocumentItem) => {
    previewAbortRef.current?.abort();
    if (previewBlobRef.current) {
      URL.revokeObjectURL(previewBlobRef.current);
      previewBlobRef.current = null;
    }

    const isImg = Boolean(doc.fileType?.startsWith("image/"));
    const isPdf =
      doc.fileType === "application/pdf" ||
      doc.fileName?.toLowerCase().endsWith(".pdf");

    setPreviewDoc(doc);
    setPreviewBlobUrl(null);
    setPreviewError(null);

    if (!isImg && !isPdf) {
      setPreviewLoading(false);
      return;
    }

    const controller = new AbortController();
    previewAbortRef.current = controller;
    setPreviewLoading(true);

    const url = buildPreviewUrl(doc, false);
    fetch(url, { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) {
          const ct = res.headers.get("content-type") || "";
          if (ct.includes("application/json")) {
            const payload = await res.json().catch(() => null);
            throw new Error(
              payload?.message || `Document could not be loaded (HTTP ${res.status}).`
            );
          }
          throw new Error(`Document could not be loaded (HTTP ${res.status}).`);
        }
        return res.blob();
      })
      .then((blob) => {
        if (controller.signal.aborted) return;
        const objectUrl = URL.createObjectURL(blob);
        previewBlobRef.current = objectUrl;
        setPreviewBlobUrl(objectUrl);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted || (err instanceof DOMException && err.name === "AbortError")) {
          return;
        }
        setPreviewError(
          err instanceof Error
            ? err.message
            : "Unable to preview this document right now."
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setPreviewLoading(false);
      });
  };

  useEffect(() => {
    return () => {
      previewAbortRef.current?.abort();
      if (previewBlobRef.current) {
        URL.revokeObjectURL(previewBlobRef.current);
      }
    };
  }, []);

  return (
    <>
      <div className="rounded-2xl border border-border/75 bg-card shadow-2xs overflow-hidden h-full flex flex-col">
        <div className="px-5 pt-5 pb-3.5 border-b border-border/50 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="h-8 w-8 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <FolderOpen className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-foreground leading-tight">
                {title}
              </p>
              <p className="text-xs text-muted-foreground mt-0.5 truncate">{description}</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {optionalBadge && (
              <Badge
                variant="outline"
                className="text-[10px] font-medium bg-muted/40 text-muted-foreground border-border/80"
              >
                Optional &bull; Multi-file
              </Badge>
            )}
            <Badge
              variant="outline"
              className="text-[10px] font-semibold bg-primary/8 text-primary border-primary/20"
            >
              {items.length} File{items.length === 1 ? "" : "s"}
            </Badge>
          </div>
        </div>

        <div className="p-5 space-y-4 flex-1 flex flex-col">
          {canEdit && (
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
              <div className="sm:col-span-5 flex flex-col gap-1.5">
                <Label className="text-[11px] font-medium text-muted-foreground">
                  Category
                </Label>
                <div className="w-full">
                  <ShadcnSelect
                    value={selectedCategory}
                    onValueChange={setSelectedCategory}
                    options={DOCUMENT_CATEGORIES}
                    className="w-full h-9.5 rounded-xl bg-muted/20 border-border/80 text-xs"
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
                  className={`h-9.5 px-3 rounded-xl border border-dashed flex items-center justify-center gap-2 text-xs font-medium cursor-pointer transition-colors ${
                    isDragging
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border bg-muted/20 text-foreground hover:border-primary/50 hover:bg-primary/[0.04] hover:text-primary"
                  } ${busy ? "opacity-60 pointer-events-none" : ""}`}
                >
                  {busy ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
                      <span>Uploading Document(s)...</span>
                    </>
                  ) : (
                    <>
                      <KubaiDuotoneUpload className="h-3.5 w-3.5 text-primary" />
                      <span>Select or Drop Files (PDF, Img, Doc)</span>
                    </>
                  )}
                </div>
              </div>
            </div>
          )}

          {isLoadingDocs ? (
            <div className="py-6 text-center text-xs text-muted-foreground">
              Loading uploaded documents...
            </div>
          ) : items.length === 0 ? (
            <div className="py-6 px-4 rounded-xl border border-dashed border-border/70 bg-muted/15 text-center text-xs text-muted-foreground flex-1 flex items-center justify-center">
              No documents uploaded yet. Select one or multiple files to store them here.
            </div>
          ) : (
            <div className="divide-y divide-border/50 rounded-xl border border-border/70 bg-background/60 overflow-hidden">
              {items.map((doc, idx) => {
                const isImage = Boolean(doc.fileType?.startsWith("image/"));
                return (
                  <div
                    key={doc.id || `${doc.fileUrl}-${idx}`}
                    className="p-3 hover:bg-muted/25 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <div className="h-8 w-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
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
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                          <span className="truncate max-w-[160px]">{doc.fileName}</span>
                          {doc.fileSize ? <span>&bull; {formatFileSize(doc.fileSize)}</span> : null}
                          <span className="px-1.5 py-0.5 rounded bg-muted text-[10px] font-medium text-foreground/80">
                            {getCategoryLabel(doc.category)}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => openPreview(doc)}
                        className="h-7.5 px-2.5 rounded-lg text-primary hover:bg-primary/10 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        Preview
                      </Button>
                      <a
                        href={buildPreviewUrl(doc, true)}
                        download={doc.fileName}
                        title="Download document"
                        className="h-7.5 w-7.5 rounded-lg border border-border/70 bg-card text-foreground hover:bg-muted inline-flex items-center justify-center transition-colors"
                      >
                        <CooliconsDownloadDuocolorRound className="h-3.5 w-3.5" />
                      </a>
                      {canEdit && (
                        <Button
                          type="button"
                          size="icon-sm"
                          variant="ghost"
                          disabled={isDeletingDoc}
                          onClick={() =>
                            mode === "staged"
                              ? handleRemoveStaged(idx)
                              : setConfirmDeleteDoc(doc)
                          }
                          title="Remove document"
                          className="h-7.5 w-7.5 rounded-lg text-destructive hover:bg-destructive/10 cursor-pointer"
                        >
                          {mode === "staged" ? (
                            <X className="h-3.5 w-3.5" />
                          ) : (
                            <IcTwotoneDelete className="h-4 w-4" />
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
      </div>

      {/* Document Preview Modal */}
      <FormDialog
        open={Boolean(previewDoc)}
        onOpenChange={(open) => !open && closePreview()}
        title={previewDoc?.title || previewDoc?.fileName || "Document Preview"}
        description={`${previewDoc?.fileName || ""}${
          previewDoc?.fileSize ? ` • ${formatFileSize(previewDoc.fileSize)}` : ""
        }`}
        icon={FileText}
        badgeText={getCategoryLabel(previewDoc?.category)}
        maxWidth="4xl"
        footer={
          <div className="flex flex-wrap items-center justify-end gap-2 w-full">
            {!previewError && (
              <>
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
              </>
            )}
            <Button
              type="button"
              size="sm"
              onClick={closePreview}
              className="h-9 px-4 rounded-lg text-xs font-semibold cursor-pointer"
            >
              Close
            </Button>
          </div>
        }
      >
        {previewDoc && (
          <div className="w-full">
            {previewIsImage || previewIsPdf ? (
              previewLoading ? (
                <div className="h-[52vh] rounded-xl border border-border bg-muted/20 flex flex-col items-center justify-center gap-3 text-muted-foreground">
                  <Loader2 className="h-6 w-6 animate-spin text-primary" />
                  <p className="text-xs font-medium">Loading document preview...</p>
                </div>
              ) : previewError ? (
                <div className="py-12 px-6 rounded-xl border border-destructive/25 bg-destructive/[0.04] text-center space-y-3">
                  <div className="h-11 w-11 rounded-2xl bg-destructive/12 text-destructive flex items-center justify-center mx-auto">
                    <AlertTriangle className="h-5 w-5" />
                  </div>
                  <div className="space-y-1 max-w-md mx-auto">
                    <p className="text-sm font-bold text-foreground">
                      Document File Missing or Unavailable
                    </p>
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      {previewError}
                    </p>
                  </div>
                  {canEdit && mode === "persisted" && previewDoc.id && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        const target = previewDoc;
                        closePreview();
                        setConfirmDeleteDoc(target);
                      }}
                      className="h-8 px-3.5 rounded-lg text-xs font-semibold border-destructive/30 text-destructive hover:bg-destructive/10 cursor-pointer gap-1.5"
                    >
                      <IcTwotoneDelete className="h-3.5 w-3.5" />
                      Remove Broken Entry
                    </Button>
                  )}
                </div>
              ) : previewBlobUrl ? (
                previewIsImage ? (
                  <div className="rounded-xl border border-border bg-muted/20 p-3 flex items-center justify-center max-h-[68vh] overflow-auto">
                    <img
                      src={previewBlobUrl}
                      alt={previewDoc.title || previewDoc.fileName}
                      className="max-w-full max-h-[62vh] rounded-lg object-contain"
                    />
                  </div>
                ) : (
                  <div className="rounded-xl border border-border overflow-hidden bg-muted/20">
                    <iframe
                      src={previewBlobUrl}
                      title={previewDoc.title || previewDoc.fileName}
                      className="w-full h-[68vh] border-0 bg-white"
                    />
                  </div>
                )
              ) : null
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
