"use client";

import { useRef, useState } from "react";
import toast from "react-hot-toast";
import {
  AlertCircle,
  CheckCircle2,
  FileSpreadsheet,
  Loader2,
  Sparkles,
  X,
} from "lucide-react";
import { KubaiDuotoneUpload } from "@/components/icons/KubaiDuotoneUploadIcon";
import { CooliconsDownloadDuocolorRound } from "@/components/icons/CooliconsDownloadDuocolorRoundIcon";
import { useAppSelector } from "@/redux/hooks";
import { useImportExamMarksCsvMutation } from "@/redux/api/baseApi";
import { parseCsvRows } from "@/lib/csv";
import { FormDialog } from "@/components/common/FormDialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { ShadcnSelect } from "@/components/ui/form-field";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";

interface ExamGroupOption {
  id: string;
  name: string;
}

interface ExamMarksImportModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  examGroups: ExamGroupOption[];
  onImported?: () => void;
}

interface ImportReport {
  totalRows: number;
  createdCount: number;
  updatedCount: number;
  skippedCount: number;
  affectedReportCards?: number;
  errors: Array<{ row: number; student?: string; reason: string }>;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function ExamMarksImportModal({
  open,
  onOpenChange,
  examGroups,
  onImported,
}: ExamMarksImportModalProps) {
  const { activeTenantId, activeRole, user } = useAppSelector((state) => state.auth);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [defaultExamGroupId, setDefaultExamGroupId] = useState<string>(examGroups[0]?.id || "");
  const [previewHeaders, setPreviewHeaders] = useState<string[]>([]);
  const [previewRows, setPreviewRows] = useState<string[][]>([]);
  const [totalDetectedRows, setTotalDetectedRows] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [isDownloadingTemplate, setIsDownloadingTemplate] = useState(false);
  const [report, setReport] = useState<ImportReport | null>(null);

  const [importExamMarksCsv, { isLoading: isImporting }] = useImportExamMarksCsvMutation();

  const resetState = () => {
    setSelectedFile(null);
    setPreviewHeaders([]);
    setPreviewRows([]);
    setTotalDetectedRows(0);
    setReport(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleFilePicked = async (file: File | null) => {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".csv") && file.type !== "text/csv") {
      toast.error("Please select a valid .csv file.");
      return;
    }

    try {
      const text = await file.text();
      const parsed = parseCsvRows(text);
      if (parsed.length < 2) {
        toast.error("CSV must have a header row and at least 1 mark row.");
        return;
      }

      setSelectedFile(file);
      setPreviewHeaders(parsed[0]);
      setPreviewRows(parsed.slice(1, 6));
      setTotalDetectedRows(parsed.length - 1);
      setReport(null);
    } catch {
      toast.error("Unable to read the selected CSV file.");
    }
  };

  const handleDownloadTemplate = async () => {
    if (isDownloadingTemplate) return;
    setIsDownloadingTemplate(true);
    try {
      const params = new URLSearchParams({ template: "1" });
      if (activeTenantId) params.append("tenantId", activeTenantId);

      const res = await fetch(`/api/exams/export?${params.toString()}`, {
        headers: {
          ...(activeTenantId ? { "x-tenant-id": activeTenantId } : {}),
          ...(activeRole ? { "x-user-role": activeRole } : {}),
          ...(user?.id ? { "x-user-id": user.id } : {}),
          ...(user?.email ? { "x-user-email": user.email } : {}),
        },
      });

      if (!res.ok) {
        throw new Error("Failed to download sample CSV template.");
      }

      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "exam-marks-template.csv";
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      toast.success("Sample exam marks CSV template downloaded!");
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to download template.");
    } finally {
      setIsDownloadingTemplate(false);
    }
  };

  const handleImportSubmit = async () => {
    if (!selectedFile || isImporting) return;

    const formData = new FormData();
    formData.append("file", selectedFile);
    if (activeTenantId) {
      formData.append("tenantId", activeTenantId);
    }
    if (defaultExamGroupId) {
      formData.append("examGroupId", defaultExamGroupId);
    }

    try {
      const res = await importExamMarksCsv(formData).unwrap();
      if (res?.data) {
        setReport(res.data);
      }
      onImported?.();
    } catch (err: unknown) {
      const apiData = (err as { data?: { data?: ImportReport } })?.data?.data;
      if (apiData) {
        setReport(apiData);
      }
    }
  };

  return (
    <FormDialog
      open={open}
      onOpenChange={(next) => {
        if (!isImporting) {
          if (!next) resetState();
          onOpenChange(next);
        }
      }}
      title="Bulk Exam Marks CSV Import"
      description="Upload a CSV file to automatically record subject marks, calculate GPAs, and sync student marksheets into PostgreSQL."
      icon={FileSpreadsheet}
      badgeText="Marks Sync"
      maxWidth="2xl"
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2 w-full">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleDownloadTemplate}
            disabled={isDownloadingTemplate}
            className="h-9 rounded-xl px-3.5 text-xs font-semibold gap-1.5 cursor-pointer border-emerald-500/30 bg-emerald-500/8 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/15"
          >
            {isDownloadingTemplate ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <CooliconsDownloadDuocolorRound className="h-3.5 w-3.5" />
            )}
            Download Sample CSV
          </Button>

          <div className="flex items-center gap-2 ml-auto">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isImporting}
              onClick={() => {
                resetState();
                onOpenChange(false);
              }}
              className="h-9 rounded-xl px-4 text-xs font-medium cursor-pointer"
            >
              {report ? "Close" : "Cancel"}
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={!selectedFile || isImporting}
              onClick={handleImportSubmit}
              className="h-9 rounded-xl px-4 text-xs font-semibold gap-1.5 cursor-pointer bg-primary text-primary-foreground hover:bg-primary/90 shadow-xs"
            >
              {isImporting ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Importing Marks...
                </>
              ) : (
                <>
                  <KubaiDuotoneUpload className="h-3.5 w-3.5" />
                  Import {totalDetectedRows > 0 ? `${totalDetectedRows} Mark Row(s)` : "CSV"}
                </>
              )}
            </Button>
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <div className="rounded-xl border border-border/80 bg-muted/30 px-3 py-2 flex items-center gap-2">
            <span className="h-5 w-5 rounded-full bg-primary/15 text-primary text-[10px] font-bold flex items-center justify-center shrink-0">
              1
            </span>
            <p className="text-[11px] font-medium text-foreground truncate">
              Download sample CSV template
            </p>
          </div>
          <div className="rounded-xl border border-border/80 bg-muted/30 px-3 py-2 flex items-center gap-2">
            <span className="h-5 w-5 rounded-full bg-chart-2/15 text-chart-2 text-[10px] font-bold flex items-center justify-center shrink-0">
              2
            </span>
            <p className="text-[11px] font-medium text-foreground truncate">
              Preview detected mark rows
            </p>
          </div>
          <div className="rounded-xl border border-border/80 bg-muted/30 px-3 py-2 flex items-center gap-2">
            <span className="h-5 w-5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 text-[10px] font-bold flex items-center justify-center shrink-0">
              3
            </span>
            <p className="text-[11px] font-medium text-foreground truncate">
              Auto-grade &amp; sync marksheets
            </p>
          </div>
        </div>

        {examGroups.length > 0 && (
          <div className="p-3 rounded-xl border border-border/80 bg-muted/20 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="space-y-0.5">
              <Label className="text-xs font-semibold text-foreground">
                Default Exam Session (Fallback)
              </Label>
              <p className="text-[11px] text-muted-foreground">
                Used automatically if a CSV row omits the <strong>examGroupName</strong> column.
              </p>
            </div>
            <div className="sm:w-64">
              <ShadcnSelect
                value={defaultExamGroupId}
                onValueChange={setDefaultExamGroupId}
                className="h-9 text-xs bg-card border-border/80"
                options={examGroups.map((g) => ({ value: g.id, label: g.name }))}
              />
            </div>
          </div>
        )}

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            const dropped = e.dataTransfer.files?.[0] || null;
            handleFilePicked(dropped);
          }}
          onClick={() => fileInputRef.current?.click()}
          className={cn(
            "rounded-2xl border-2 border-dashed p-6 text-center transition-all cursor-pointer bg-gradient-to-br",
            isDragging
              ? "border-primary from-primary/10 via-card to-chart-2/10 scale-[0.995]"
              : "border-border/80 from-primary/[0.03] via-card to-chart-2/[0.03] hover:border-primary/50 hover:from-primary/[0.06]"
          )}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            onChange={(e) => handleFilePicked(e.target.files?.[0] || null)}
          />
          <div className="mx-auto h-12 w-12 rounded-2xl bg-primary/12 border border-primary/25 text-primary flex items-center justify-center mb-3 shadow-xs">
            <KubaiDuotoneUpload className="h-5 w-5" />
          </div>
          {selectedFile ? (
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 rounded-xl border border-primary/25 bg-card px-3 py-1.5 shadow-xs">
                <FileSpreadsheet className="h-4 w-4 text-primary shrink-0" />
                <span className="text-xs font-bold text-foreground">{selectedFile.name}</span>
                <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                  {formatFileSize(selectedFile.size)}
                </Badge>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    resetState();
                  }}
                  aria-label="Clear CSV file"
                  className="rounded-md p-0.5 text-muted-foreground hover:bg-destructive/12 hover:text-destructive cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              <p className="text-[11px] text-muted-foreground">
                Ready to import <strong>{totalDetectedRows}</strong> mark row(s) across{" "}
                <strong>{previewHeaders.length}</strong> column(s)
              </p>
            </div>
          ) : (
            <div className="space-y-1.5">
              <p className="text-sm font-semibold text-foreground">
                Drop your exam marks <span className="text-primary">.csv</span> file here, or click to
                browse
              </p>
              <p className="text-[11px] text-muted-foreground max-w-lg mx-auto leading-relaxed">
                Match students via <strong>admissionNumber</strong>, <strong>studentEmail</strong>, or{" "}
                <strong>className + rollNumber</strong>, along with <strong>subjectName</strong> (or{" "}
                <strong>subjectCode</strong>) and <strong>marksObtained</strong>.
              </p>
            </div>
          )}
        </div>

        {previewHeaders.length > 0 && previewRows.length > 0 && (
          <div className="rounded-2xl border border-border/80 bg-card overflow-hidden shadow-xs">
            <div className="px-4 py-2.5 border-b border-border/70 bg-gradient-to-r from-primary/[0.05] via-card to-card flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-foreground flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5 text-primary" />
                Preview (First {previewRows.length} of {totalDetectedRows} Rows)
              </span>
              <Badge variant="outline" className="text-[10px] font-semibold bg-background">
                {previewHeaders.length} Columns
              </Badge>
            </div>
            <div className="overflow-x-auto max-h-52">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/30 hover:bg-muted/30">
                    {previewHeaders.slice(0, 7).map((header, idx) => (
                      <TableHead
                        key={`${header}-${idx}`}
                        className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground whitespace-nowrap py-2"
                      >
                        {header}
                      </TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {previewRows.map((row, rIdx) => (
                    <TableRow key={`preview-row-${rIdx}`} className="border-border/50">
                      {previewHeaders.slice(0, 7).map((_, cIdx) => (
                        <TableCell
                          key={`preview-cell-${rIdx}-${cIdx}`}
                          className="text-[11px] text-foreground py-2 whitespace-nowrap max-w-[160px] truncate"
                        >
                          {row[cIdx] || "—"}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>
        )}

        {report && (
          <div className="rounded-2xl border border-border/80 bg-card p-4 space-y-3 shadow-xs">
            <div className="flex items-center gap-2">
              {report.createdCount + report.updatedCount > 0 ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <AlertCircle className="h-4 w-4 text-destructive" />
              )}
              <span className="text-xs font-bold text-foreground">
                Marks Import Complete
                {typeof report.affectedReportCards === "number" && report.affectedReportCards > 0
                  ? ` • ${report.affectedReportCards} Report Card(s) Synced`
                  : ""}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/8 p-2.5 text-center">
                <p className="text-lg font-bold text-emerald-700 dark:text-emerald-300">
                  {report.createdCount}
                </p>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-emerald-700/80 dark:text-emerald-300/80">
                  Recorded
                </p>
              </div>
              <div className="rounded-xl border border-primary/25 bg-primary/8 p-2.5 text-center">
                <p className="text-lg font-bold text-primary">{report.updatedCount}</p>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-primary/80">
                  Updated
                </p>
              </div>
              <div className="rounded-xl border border-destructive/25 bg-destructive/8 p-2.5 text-center">
                <p className="text-lg font-bold text-destructive">{report.skippedCount}</p>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-destructive/80">
                  Skipped
                </p>
              </div>
            </div>

            {report.errors.length > 0 && (
              <div className="max-h-32 overflow-y-auto rounded-xl border border-destructive/25 bg-destructive/6 p-2.5 space-y-1">
                {report.errors.map((errItem, idx) => (
                  <p key={`err-${idx}`} className="text-[11px] text-destructive">
                    Row {errItem.row}
                    {errItem.student ? ` (${errItem.student})` : ""}: {errItem.reason}
                  </p>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </FormDialog>
  );
}
