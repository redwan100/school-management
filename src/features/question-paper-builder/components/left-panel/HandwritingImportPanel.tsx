"use client";

import { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { useAppSelector } from "@/redux/hooks";
import { KubaiDuotoneUpload } from "@/components/icons/KubaiDuotoneUploadIcon";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { ShadcnSelect } from "@/components/ui/form-field";
import { Textarea } from "@/components/ui/textarea";
import { FileText, Loader2, Plus, Sparkles, UploadCloud, X } from "lucide-react";
import type {
  PaperMetadata,
  PaperSection,
  TypographyStyleConfig,
} from "../../types/paper.types";
import type { PaperBuilderAction } from "../../state/paperReducer";

interface HandwritingImportPanelProps {
  sections: PaperSection[];
  dispatch: React.Dispatch<PaperBuilderAction>;
  onImportedSuccess?: () => void;
}

interface SelectedImportFile {
  id: string;
  file: File;
  previewUrl: string | null;
}

const IMPORT_PROGRESS_STEPS = [
  "Uploading question paper page(s)...",
  "Reading questions, sub-items & equations with AI Vision...",
  "Structuring MCQs, CQ groups, marks & instructions...",
  "Auto-filling Question Paper Builder fields...",
];

export function HandwritingImportPanel({
  sections,
  dispatch,
  onImportedSuccess,
}: HandwritingImportPanelProps) {
  const { activeTenantId, activeRole, user } = useAppSelector((state) => state.auth);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [selectedFiles, setSelectedFiles] = useState<SelectedImportFile[]>([]);
  const selectedFilesRef = useRef<SelectedImportFile[]>([]);
  const [rawNotes, setRawNotes] = useState("");
  const [languageHint, setLanguageHint] = useState<"AUTO" | "BN" | "EN" | "AR">(
    "AUTO"
  );
  const [importMode, setImportMode] = useState<"replace" | "append">("replace");
  const [designPreference, setDesignPreference] = useState<
    "keep-current" | "match-source"
  >("keep-current");
  const [targetSectionId, setTargetSectionId] = useState(sections[0]?.id || "");
  const [isImporting, setIsImporting] = useState(false);
  const [stepIdx, setStepIdx] = useState(0);

  useEffect(() => {
    selectedFilesRef.current = selectedFiles;
  }, [selectedFiles]);

  useEffect(() => {
    return () => {
      selectedFilesRef.current.forEach((item) => {
        if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
      });
    };
  }, []);

  useEffect(() => {
    if (!isImporting) return;
    const timer = setInterval(() => {
      setStepIdx((prev) => (prev + 1) % IMPORT_PROGRESS_STEPS.length);
    }, 1700);
    return () => clearInterval(timer);
  }, [isImporting]);

  const handleFilesPick = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const remainingSlots = Math.max(0, 6 - selectedFiles.length);
    if (remainingSlots === 0) {
      toast.error("Maximum 6 pages/files can be imported at once.");
      return;
    }

    const incoming = Array.from(fileList).slice(0, remainingSlots);
    const additions: SelectedImportFile[] = incoming.map((file, idx) => ({
      id: `${Date.now()}-${idx}-${file.name}`,
      file,
      previewUrl: file.type.startsWith("image/") ? URL.createObjectURL(file) : null,
    }));

    setSelectedFiles((prev) => [...prev, ...additions]);
  };

  const removeSelectedFile = (id: string) => {
    setSelectedFiles((prev) => {
      const target = prev.find((item) => item.id === id);
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((item) => item.id !== id);
    });
  };

  const clearAllFiles = () => {
    selectedFiles.forEach((item) => {
      if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
    });
    setSelectedFiles([]);
  };

  const handleImportPaper = async () => {
    if (selectedFiles.length === 0 && !rawNotes.trim()) {
      toast.error("Please select handwritten/printed paper image(s) or paste text.");
      return;
    }

    setIsImporting(true);
    setStepIdx(0);
    try {
      const fd = new FormData();
      if (activeTenantId) fd.append("tenantId", activeTenantId);
      fd.append("languageHint", languageHint);
      if (rawNotes.trim()) fd.append("rawNotes", rawNotes.trim());
      selectedFiles.forEach((item) => {
        fd.append("files", item.file);
      });

      const res = await fetch("/api/question-builder/import-handwriting", {
        method: "POST",
        headers: {
          ...(activeTenantId ? { "x-tenant-id": activeTenantId } : {}),
          ...(activeRole ? { "x-user-role": activeRole } : {}),
          ...(user?.id ? { "x-user-id": user.id } : {}),
          ...(user?.email ? { "x-user-email": user.email } : {}),
        },
        body: fd,
      });

      const payload = await res.json().catch(() => null);
      if (!res.ok || !payload?.success) {
        throw new Error(payload?.message || "Failed to import question paper.");
      }

      const importedSections: PaperSection[] = payload.data?.sections || [];
      const metadataPatch: Partial<PaperMetadata> | undefined =
        payload.data?.metadataPatch;
      const stylePatch: Partial<TypographyStyleConfig> | undefined =
        payload.data?.stylePatch;

      if (importedSections.length === 0) {
        throw new Error("No questions could be detected from the uploaded input.");
      }

      dispatch({
        type: "IMPORT_EXTRACTED_PAPER",
        mode: importMode,
        designPreference,
        targetSectionId: targetSectionId || sections[0]?.id,
        metadataPatch,
        stylePatch,
        sections: importedSections,
      });

      toast.success(
        payload.message || "Question paper imported and auto-filled into builder!"
      );
      clearAllFiles();
      setRawNotes("");
      onImportedSuccess?.();
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Unable to parse uploaded question paper."
      );
    } finally {
      setIsImporting(false);
      setStepIdx(0);
    }
  };

  return (
    <Card className="rounded-xl border border-primary/30 bg-gradient-to-br from-primary/[0.04] via-card to-card shadow-none">
      <CardHeader className="p-3.5 pb-2">
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="text-xs font-bold uppercase tracking-wider text-primary flex items-center gap-1.5">
            <KubaiDuotoneUpload className="h-4 w-4" />
            Import Handwritten / Printed Paper
          </CardTitle>
          <Badge
            variant="outline"
            className="text-[10px] font-semibold bg-primary/10 text-primary border-primary/25 gap-1"
          >
            <Sparkles className="h-3 w-3" />
            AI Vision OCR
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="p-3.5 pt-1 space-y-3">
        <p className="text-[11px] text-muted-foreground leading-relaxed">
          Upload photos or PDF pages of any handwritten or printed question paper
          (Bangla, English, or Bilingual). Every header field, section, MCQ, CQ
          group (ক–ঠ), equation &amp; instruction will auto-fill cleanly into your
          question builder.
        </p>

        {/* Multi-page File Upload Input */}
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept="image/png,image/jpeg,image/webp,application/pdf"
          className="hidden"
          onChange={(e) => {
            handleFilesPick(e.target.files);
            e.target.value = "";
          }}
        />

        {selectedFiles.length === 0 ? (
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="w-full rounded-xl border-2 border-dashed border-primary/35 bg-background/70 hover:bg-primary/[0.04] p-4 flex flex-col items-center justify-center gap-1.5 text-center transition-colors cursor-pointer"
          >
            <UploadCloud className="h-6 w-6 text-primary" />
            <span className="text-xs font-semibold text-foreground">
              Click to upload Paper Image(s) or PDF
            </span>
            <span className="text-[10px] text-muted-foreground">
              Up to 6 pages (JPG, PNG, WebP, PDF) &bull; Bangla, English &amp; Math
            </span>
          </button>
        ) : (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-foreground">
                Selected Pages ({selectedFiles.length}/6)
              </span>
              {selectedFiles.length < 6 && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => fileInputRef.current?.click()}
                  className="h-7 px-2 text-[11px] gap-1 cursor-pointer"
                >
                  <Plus className="h-3 w-3" />
                  Add Page
                </Button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {selectedFiles.map((item, idx) => (
                <div
                  key={item.id}
                  className="rounded-xl border border-border bg-card p-2 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <FileText className="h-3.5 w-3.5 text-primary shrink-0" />
                      <div className="min-w-0">
                        <p className="text-[11px] font-semibold truncate">
                          Page {idx + 1}: {item.file.name}
                        </p>
                        <p className="text-[9px] text-muted-foreground">
                          {(item.file.size / 1024).toFixed(1)} KB
                        </p>
                      </div>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => removeSelectedFile(item.id)}
                      className="h-6 w-6 text-destructive cursor-pointer shrink-0"
                    >
                      <X className="h-3 w-3" />
                    </Button>
                  </div>
                  {item.previewUrl && (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={item.previewUrl}
                      alt={`Page ${idx + 1} preview`}
                      className="w-full max-h-32 object-contain rounded-lg border border-border bg-muted/30"
                    />
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Optional Notes / Typed Rough Questions */}
        <div className="space-y-1">
          <Label className="text-[11px] font-semibold">
            Or Paste Rough Question Text (Optional)
          </Label>
          <Textarea
            rows={3}
            value={rawNotes}
            onChange={(e) => setRawNotes(e.target.value)}
            placeholder="Paste rough questions or exam instructions if needed..."
            className="text-xs"
          />
        </div>

        {/* Language, Fill Mode & Design Preservation */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <div className="space-y-1">
            <Label className="text-[10px] text-muted-foreground">Script Language</Label>
            <ShadcnSelect
              value={languageHint}
              onValueChange={(val) =>
                setLanguageHint(val as "AUTO" | "BN" | "EN" | "AR")
              }
              options={[
                { value: "AUTO", label: "Auto Detect" },
                { value: "BN", label: "Bangla (বাংলা)" },
                { value: "AR", label: "Arabic (العربية)" },
                { value: "EN", label: "English" },
              ]}
            />
          </div>

          <div className="space-y-1">
            <Label className="text-[10px] text-muted-foreground">Fill Mode</Label>
            <ShadcnSelect
              value={importMode}
              onValueChange={(val) => setImportMode(val as "replace" | "append")}
              options={[
                { value: "replace", label: "Auto-Fill Paper" },
                { value: "append", label: "Append Section" },
              ]}
            />
          </div>

          <div className="space-y-1">
            <Label className="text-[10px] text-muted-foreground">Paper Design</Label>
            <ShadcnSelect
              value={designPreference}
              onValueChange={(val) =>
                setDesignPreference(val as "keep-current" | "match-source")
              }
              options={[
                { value: "keep-current", label: "Keep Our Design" },
                { value: "match-source", label: "Match Source Style" },
              ]}
            />
          </div>
        </div>

        {importMode === "append" && sections.length > 0 && (
          <div className="space-y-1">
            <Label className="text-[10px] text-muted-foreground">Target Section</Label>
            <ShadcnSelect
              value={targetSectionId || sections[0].id}
              onValueChange={setTargetSectionId}
              options={sections.map((s) => ({ value: s.id, label: s.title }))}
            />
          </div>
        )}

        {isImporting && (
          <div className="rounded-xl border border-primary/25 bg-primary/[0.06] px-3 py-2.5 flex items-center gap-2.5">
            <Loader2 className="h-4 w-4 text-primary animate-spin shrink-0" />
            <div className="min-w-0">
              <p className="text-[11px] font-semibold text-foreground">
                Reading &amp; Structuring Paper ({selectedFiles.length || 1} input)
              </p>
              <p className="text-[10px] text-muted-foreground truncate">
                {IMPORT_PROGRESS_STEPS[stepIdx]}
              </p>
            </div>
          </div>
        )}

        <Button
          type="button"
          disabled={isImporting}
          onClick={handleImportPaper}
          className="w-full h-9 rounded-xl text-xs font-semibold gap-2 cursor-pointer"
        >
          {isImporting ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <KubaiDuotoneUpload className="h-4 w-4" />
          )}
          {isImporting
            ? "Reading & Auto-Filling Paper..."
            : "Import & Auto-Fill Question Paper"}
        </Button>
      </CardContent>
    </Card>
  );
}
