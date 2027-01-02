"use client";

import { useMemo, useRef, useState } from "react";
import toast from "react-hot-toast";
import {
  DndContext,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Copy,
  GripVertical,
  ImagePlus,
  Loader2,
  Minus,
  Plus,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { useInstitutionBranding } from "@/components/providers/BrandingProvider";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { ShadcnSelect } from "@/components/ui/form-field";
import type {
  DividerStyle,
  HeaderBlock,
  HeaderBlockType,
  PaperLanguage,
  PaperLayoutConfig,
  PaperMetadata,
  QuestionDifficulty,
} from "../../types/paper.types";
import type { PaperBuilderAction } from "../../state/paperReducer";
import { cn } from "@/lib/utils";

interface ClassOptionItem {
  id: string;
  name: string;
  sections?: Array<{ id: string; name: string }>;
  subjects?: Array<{ id: string; name: string; code?: string | null }>;
}

interface HeaderBuilderPanelProps {
  metadata: PaperMetadata;
  layoutConfig: PaperLayoutConfig;
  headerBlocks: HeaderBlock[];
  classes: ClassOptionItem[];
  highlightedBlockId?: string | null;
  dispatch: React.Dispatch<PaperBuilderAction>;
}

const BLOCK_LABELS: Record<HeaderBlockType, string> = {
  SCHOOL_LOGO: "School Logo",
  SCHOOL_NAME: "School Name",
  SCHOOL_ADDRESS: "Campus Address",
  EXAM_TITLE: "Exam Title",
  CLASS_META: "Class & Section",
  SUBJECT_META: "Subject & Code",
  CLASS_SUBJECT_META: "Combined Class & Subject Strip",
  TIME_MARKS_STRIP: "Time, Full Marks, Pass Marks & Date",
  SET_CODE_BADGE: "Set Code Badge (A/B/C/D)",
  STUDENT_INFO_STRIP: "Student Info Strip (Name / Roll / Reg)",
  GENERAL_INSTRUCTIONS: "General Instructions",
  CUSTOM_NOTE: "Custom Header Note",
  HEADER_DIVIDER: "Header Horizontal Divider",
};

function SortableHeaderBlockCard({
  block,
  isHighlighted,
  dispatch,
}: {
  block: HeaderBlock;
  isHighlighted?: boolean;
  dispatch: React.Dispatch<PaperBuilderAction>;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: block.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const isCustomDeletable =
    block.type === "CUSTOM_NOTE" || block.type === "HEADER_DIVIDER";

  return (
    <div
      ref={setNodeRef}
      style={style}
      data-qpb-header-id={block.id}
      className={cn(
        "rounded-lg border border-border/80 bg-card p-2.5 space-y-2 transition-shadow",
        isHighlighted && "ring-2 ring-primary/60 border-primary/50",
        isDragging && "shadow-md ring-1 ring-primary/40 z-20"
      )}
    >
      <div className="flex items-center gap-2">
        <button
          type="button"
          {...attributes}
          {...listeners}
          className="text-muted-foreground hover:text-foreground cursor-grab active:cursor-grabbing p-0.5"
          title="Drag to reorder header block"
        >
          <GripVertical className="h-3.5 w-3.5" />
        </button>

        <span className="flex-1 text-xs font-semibold truncate text-foreground">
          {BLOCK_LABELS[block.type]}
        </span>

        <div className="flex items-center border border-border rounded-md overflow-hidden">
          {(
            [
              { val: "left", Icon: AlignLeft },
              { val: "center", Icon: AlignCenter },
              { val: "right", Icon: AlignRight },
            ] as const
          ).map(({ val, Icon }) => (
            <button
              key={val}
              type="button"
              onClick={() =>
                dispatch({
                  type: "UPDATE_HEADER_BLOCK",
                  id: block.id,
                  patch: { align: val },
                })
              }
              className={cn(
                "p-1 transition-colors cursor-pointer",
                block.align === val
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-muted"
              )}
              title={`Align ${val}`}
            >
              <Icon className="h-3 w-3" />
            </button>
          ))}
        </div>

        <Switch
          checked={block.visible}
          onCheckedChange={(checked) => {
            dispatch({
              type: "UPDATE_HEADER_BLOCK",
              id: block.id,
              patch: { visible: checked },
            });
            if (block.type === "SET_CODE_BADGE") {
              dispatch({
                type: "UPDATE_METADATA",
                patch: { showSetCode: checked },
              });
            }
          }}
        />

        {isCustomDeletable && (
          <>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() =>
                dispatch({ type: "DUPLICATE_HEADER_BLOCK", id: block.id })
              }
              className="h-6 w-6 cursor-pointer text-muted-foreground"
              title="Duplicate header block"
            >
              <Copy className="h-3 w-3" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() =>
                dispatch({ type: "DELETE_HEADER_BLOCK", id: block.id })
              }
              className="h-6 w-6 cursor-pointer text-destructive"
              title="Delete header block"
            >
              <Trash2 className="h-3 w-3" />
            </Button>
          </>
        )}
      </div>

      {block.visible && (
        <div className="grid grid-cols-3 gap-2 pt-1.5 border-t border-border/50">
          <div className="space-y-0.5">
            <span className="text-[10px] text-muted-foreground">Font (pt)</span>
            <Input
              type="number"
              step="0.5"
              min={7}
              max={28}
              value={block.fontSizePt}
              onChange={(e) =>
                dispatch({
                  type: "UPDATE_HEADER_BLOCK",
                  id: block.id,
                  patch: { fontSizePt: Number(e.target.value) || 10 },
                })
              }
              className="h-7 text-[11px] px-2"
            />
          </div>
          <div className="space-y-0.5">
            <span className="text-[10px] text-muted-foreground">Weight</span>
            <ShadcnSelect
              value={block.fontWeight}
              onValueChange={(val) =>
                dispatch({
                  type: "UPDATE_HEADER_BLOCK",
                  id: block.id,
                  patch: {
                    fontWeight: val as HeaderBlock["fontWeight"],
                  },
                })
              }
              options={[
                { value: "normal", label: "Normal" },
                { value: "medium", label: "Medium" },
                { value: "semibold", label: "Semibold" },
                { value: "bold", label: "Bold" },
              ]}
            />
          </div>
          <div className="space-y-0.5">
            <span className="text-[10px] text-muted-foreground">Bottom Rule</span>
            <ShadcnSelect
              value={block.bottomDivider}
              onValueChange={(val) =>
                dispatch({
                  type: "UPDATE_HEADER_BLOCK",
                  id: block.id,
                  patch: { bottomDivider: val as DividerStyle },
                })
              }
              options={[
                { value: "none", label: "None" },
                { value: "solid", label: "Solid" },
                { value: "dashed", label: "Dashed" },
                { value: "dotted", label: "Dotted" },
                { value: "double", label: "Double" },
              ]}
            />
          </div>

          <div className="space-y-0.5">
            <span className="text-[10px] text-muted-foreground">Rule Width (px)</span>
            <Input
              type="number"
              min={1}
              max={8}
              value={block.dividerThicknessPx ?? 1}
              onChange={(e) =>
                dispatch({
                  type: "UPDATE_HEADER_BLOCK",
                  id: block.id,
                  patch: {
                    dividerThicknessPx: Math.min(8, Math.max(1, Number(e.target.value) || 1)),
                  },
                })
              }
              disabled={block.bottomDivider === "none"}
              className="h-7 text-[11px] px-2"
            />
          </div>

          <div className="space-y-0.5">
            <span className="text-[10px] text-muted-foreground">Rule Color</span>
            <input
              type="color"
              value={block.dividerColor || "#0f172a"}
              onChange={(e) =>
                dispatch({
                  type: "UPDATE_HEADER_BLOCK",
                  id: block.id,
                  patch: { dividerColor: e.target.value },
                })
              }
              className="h-7 w-full rounded border border-border cursor-pointer"
            />
          </div>

          <div className="space-y-0.5">
            <span className="text-[10px] text-muted-foreground">Text Color</span>
            <input
              type="color"
              value={block.textColor || "#0f172a"}
              onChange={(e) =>
                dispatch({
                  type: "UPDATE_HEADER_BLOCK",
                  id: block.id,
                  patch: { textColor: e.target.value },
                })
              }
              className="h-7 w-full rounded border border-border cursor-pointer"
            />
          </div>

          <div className="col-span-3 space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-[10px] text-muted-foreground">Block Box Border</span>
              <Switch
                checked={Boolean(block.borderBox)}
                onCheckedChange={(checked) =>
                  dispatch({
                    type: "UPDATE_HEADER_BLOCK",
                    id: block.id,
                    patch: { borderBox: checked },
                  })
                }
              />
            </div>
            {block.borderBox && (
              <div className="grid grid-cols-3 gap-1.5 pt-1">
                <ShadcnSelect
                  value={block.borderStyle || "solid"}
                  onValueChange={(val) =>
                    dispatch({
                      type: "UPDATE_HEADER_BLOCK",
                      id: block.id,
                      patch: {
                        borderStyle: val as Exclude<DividerStyle, "none">,
                      },
                    })
                  }
                  options={[
                    { value: "solid", label: "Solid" },
                    { value: "dashed", label: "Dashed" },
                    { value: "dotted", label: "Dotted" },
                    { value: "double", label: "Double" },
                  ]}
                />
                <Input
                  type="number"
                  min={1}
                  max={8}
                  value={block.borderWidthPx ?? 1}
                  onChange={(e) =>
                    dispatch({
                      type: "UPDATE_HEADER_BLOCK",
                      id: block.id,
                      patch: {
                        borderWidthPx: Math.min(
                          8,
                          Math.max(1, Number(e.target.value) || 1)
                        ),
                      },
                    })
                  }
                  title="Box border width (px)"
                  className="h-7 text-[11px] px-2"
                />
                <input
                  type="color"
                  value={block.borderColor || "#0f172a"}
                  onChange={(e) =>
                    dispatch({
                      type: "UPDATE_HEADER_BLOCK",
                      id: block.id,
                      patch: { borderColor: e.target.value },
                    })
                  }
                  className="h-7 w-full rounded border border-border cursor-pointer"
                />
              </div>
            )}
          </div>

          <div className="space-y-0.5">
            <span className="text-[10px] text-muted-foreground">Margin Top (mm)</span>
            <Input
              type="number"
              step="0.5"
              min={0}
              max={20}
              value={block.marginTopMm ?? 0}
              onChange={(e) =>
                dispatch({
                  type: "UPDATE_HEADER_BLOCK",
                  id: block.id,
                  patch: { marginTopMm: Number(e.target.value) || 0 },
                })
              }
              className="h-7 text-[11px] px-2"
            />
          </div>

          <div className="space-y-0.5">
            <span className="text-[10px] text-muted-foreground">Margin Bottom (mm)</span>
            <Input
              type="number"
              step="0.5"
              min={0}
              max={20}
              value={block.marginBottomMm ?? 1.5}
              onChange={(e) =>
                dispatch({
                  type: "UPDATE_HEADER_BLOCK",
                  id: block.id,
                  patch: { marginBottomMm: Number(e.target.value) || 0 },
                })
              }
              className="h-7 text-[11px] px-2"
            />
          </div>

          <div className="space-y-0.5">
            <span className="text-[10px] text-muted-foreground">Padding Y / X (mm)</span>
            <div className="grid grid-cols-2 gap-1">
              <Input
                type="number"
                step="0.5"
                min={0}
                max={12}
                value={block.paddingMm ?? 0}
                onChange={(e) =>
                  dispatch({
                    type: "UPDATE_HEADER_BLOCK",
                    id: block.id,
                    patch: { paddingMm: Number(e.target.value) || 0 },
                  })
                }
                title="Vertical Padding (mm)"
                className="h-7 text-[11px] px-1.5"
              />
              <Input
                type="number"
                step="0.5"
                min={0}
                max={16}
                value={block.paddingXMm ?? 0}
                onChange={(e) =>
                  dispatch({
                    type: "UPDATE_HEADER_BLOCK",
                    id: block.id,
                    patch: { paddingXMm: Number(e.target.value) || 0 },
                  })
                }
                title="Horizontal Padding (mm)"
                className="h-7 text-[11px] px-1.5"
              />
            </div>
          </div>

          {(block.type === "CLASS_META" ||
            block.type === "CLASS_SUBJECT_META" ||
            block.type === "TIME_MARKS_STRIP" ||
            block.type === "STUDENT_INFO_STRIP") && (
            <div className="col-span-3 space-y-1 pt-0.5">
              <span className="text-[10px] text-muted-foreground">
                Layout Columns (Max 3)
              </span>
              <div className="grid grid-cols-4 gap-1">
                {(
                  [
                    { val: "inline", label: block.type === "STUDENT_INFO_STRIP" ? "Auto" : "Inline" },
                    { val: "1", label: "1 Col" },
                    { val: "2", label: "2 Cols" },
                    { val: "3", label: "3 Cols" },
                  ] as const
                ).map((colOpt) => (
                  <button
                    key={colOpt.val}
                    type="button"
                    onClick={() =>
                      dispatch({
                        type: "UPDATE_HEADER_BLOCK",
                        id: block.id,
                        patch: { layoutCols: colOpt.val },
                      })
                    }
                    className={cn(
                      "h-6 rounded border text-[10px] font-semibold transition-colors cursor-pointer",
                      (block.layoutCols || "inline") === colOpt.val
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-muted/40 text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {colOpt.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {block.type === "CUSTOM_NOTE" && (
            <div className="col-span-3 space-y-0.5">
              <span className="text-[10px] text-muted-foreground">Custom Note Text</span>
              <Input
                value={block.customText || ""}
                onChange={(e) =>
                  dispatch({
                    type: "UPDATE_HEADER_BLOCK",
                    id: block.id,
                    patch: { customText: e.target.value },
                  })
                }
                placeholder="Write a custom header note..."
                className="h-7 text-xs"
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function HeaderBuilderPanel({
  metadata,
  layoutConfig,
  headerBlocks,
  classes,
  highlightedBlockId,
  dispatch,
}: HeaderBuilderPanelProps) {
  const headerStyle = layoutConfig.headerStyle || {};
  const updateHeaderContainerStyle = (
    patch: Partial<NonNullable<PaperLayoutConfig["headerStyle"]>>
  ) => {
    dispatch({
      type: "UPDATE_LAYOUT",
      patch: {
        headerStyle: {
          ...headerStyle,
          ...patch,
        },
      },
    });
  };
  const { branding } = useInstitutionBranding();
  const [newInstruction, setNewInstruction] = useState("");
  const [newStudentField, setNewStudentField] = useState("");
  const [isUploadingLogo, setIsUploadingLogo] = useState(false);
  const logoFileRef = useRef<HTMLInputElement | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } })
  );

  const sortedBlocks = useMemo(
    () => [...headerBlocks].sort((a, b) => a.order - b.order),
    [headerBlocks]
  );

  const setBadgeBlock = useMemo(
    () => headerBlocks.find((b) => b.type === "SET_CODE_BADGE"),
    [headerBlocks]
  );
  const classSubjectBlock = useMemo(
    () => headerBlocks.find((b) => b.type === "CLASS_SUBJECT_META"),
    [headerBlocks]
  );
  const isSetCodeEnabled =
    metadata.showSetCode !== false && (setBadgeBlock ? setBadgeBlock.visible : true);

  const selectedClass = useMemo(
    () => classes.find((c) => c.id === metadata.classId),
    [classes, metadata.classId]
  );

  const subjectOptions = useMemo(
    () =>
      (selectedClass?.subjects || []).map((s) => ({
        value: s.id,
        label: s.code ? `${s.name} (${s.code})` : s.name,
      })),
    [selectedClass]
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      dispatch({
        type: "REORDER_HEADER_BLOCKS",
        activeId: String(active.id),
        overId: String(over.id),
      });
    }
  };

  const handleUploadSchoolLogo = async (file: File | undefined) => {
    if (!file) return;
    setIsUploadingLogo(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("folder", "branding");
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok || !data?.success || !data?.url) {
        throw new Error(data?.message || "Failed to upload logo.");
      }
      dispatch({
        type: "UPDATE_METADATA",
        patch: { schoolLogoUrl: data.url },
      });
      toast.success("Header school logo updated!");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Logo upload failed.");
    } finally {
      setIsUploadingLogo(false);
    }
  };

  const handleAddInstruction = () => {
    const cleaned = newInstruction.trim();
    if (!cleaned) return;
    dispatch({
      type: "UPDATE_METADATA",
      patch: { instructions: [...metadata.instructions, cleaned] },
    });
    setNewInstruction("");
  };

  const handleAddStudentField = () => {
    const cleaned = newStudentField.trim();
    if (!cleaned) return;
    dispatch({
      type: "UPDATE_METADATA",
      patch: { studentInfoFields: [...metadata.studentInfoFields, cleaned] },
    });
    setNewStudentField("");
  };

  return (
    <div className="space-y-4">
      {/* Exam & Editable Institution Identity */}
      <Card className="rounded-xl border border-border/80 bg-card shadow-none">
        <CardHeader className="p-3.5 pb-2 flex flex-row items-center justify-between gap-2">
          <CardTitle className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
            School, Exam &amp; Paper Metadata
          </CardTitle>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() =>
              dispatch({
                type: "UPDATE_METADATA",
                patch: {
                  schoolName: branding.name || metadata.schoolName,
                  schoolAddress: branding.address || metadata.schoolAddress,
                  schoolLogoUrl: branding.logoUrl || metadata.schoolLogoUrl,
                },
              })
            }
            className="h-7 px-2 text-[11px] gap-1 cursor-pointer"
          >
            <RefreshCw className="h-3 w-3" />
            Sync School
          </Button>
        </CardHeader>

        <CardContent className="p-3.5 pt-1 space-y-2.5">
          {/* Quick Language Pill Bar right at the top of Metadata */}
          <div className="flex items-center justify-between gap-2 rounded-lg border border-border/70 bg-muted/30 p-1.5">
            <span className="text-[11px] font-semibold text-foreground pl-1">
              Paper Language
            </span>
            <div className="inline-flex items-center rounded-md border border-border bg-background p-0.5">
              {(
                [
                  { code: "EN", label: "English" },
                  { code: "BN", label: "বাংলা" },
                  { code: "AR", label: "العربية" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() =>
                    dispatch({
                      type: "SWITCH_LANGUAGE",
                      language: opt.code,
                    })
                  }
                  className={cn(
                    "h-6 px-2.5 rounded text-[11px] font-semibold transition-colors cursor-pointer",
                    metadata.language === opt.code
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1">
            <Label className="text-[11px] font-semibold">School / Institute Name</Label>
            <Input
              value={metadata.schoolName}
              onChange={(e) =>
                dispatch({
                  type: "UPDATE_METADATA",
                  patch: { schoolName: e.target.value },
                })
              }
              className="h-8 text-xs"
            />
          </div>

          <div className="grid grid-cols-12 gap-2 items-end">
            <div className="col-span-8 space-y-1">
              <Label className="text-[11px] font-semibold">Campus Address</Label>
              <Input
                value={metadata.schoolAddress}
                onChange={(e) =>
                  dispatch({
                    type: "UPDATE_METADATA",
                    patch: { schoolAddress: e.target.value },
                  })
                }
                className="h-8 text-xs"
              />
            </div>
            <div className="col-span-4">
              <input
                ref={logoFileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  void handleUploadSchoolLogo(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isUploadingLogo}
                onClick={() => logoFileRef.current?.click()}
                className="w-full h-8 text-[11px] gap-1 cursor-pointer"
              >
                {isUploadingLogo ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <ImagePlus className="h-3 w-3" />
                )}
                Logo
              </Button>
            </div>
          </div>

          <div className="space-y-1">
            <Label className="text-[11px] font-semibold">Paper / File Title</Label>
            <Input
              value={metadata.title}
              onChange={(e) =>
                dispatch({ type: "UPDATE_METADATA", patch: { title: e.target.value } })
              }
              className="h-8 text-xs"
            />
          </div>

          <div className="space-y-1">
            <Label className="text-[11px] font-semibold">Exam Heading</Label>
            <Input
              value={metadata.examTitle}
              onChange={(e) =>
                dispatch({
                  type: "UPDATE_METADATA",
                  patch: { examTitle: e.target.value },
                })
              }
              className="h-8 text-xs"
            />
          </div>

          <div className="space-y-1">
            <Label className="text-[11px] font-semibold">
              Paper Subtitle / Course Note (Optional)
            </Label>
            <Input
              value={metadata.paperSubtitle || ""}
              onChange={(e) =>
                dispatch({
                  type: "UPDATE_METADATA",
                  patch: { paperSubtitle: e.target.value },
                })
              }
              placeholder="e.g. (History of Emergence of Independent Bangladesh)"
              className="h-8 text-xs"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <Label className="text-[11px] font-semibold">Class</Label>
              <ShadcnSelect
                value={metadata.classId}
                onValueChange={(classId) => {
                  const cls = classes.find((c) => c.id === classId);
                  const firstSub = cls?.subjects?.[0];
                  dispatch({
                    type: "UPDATE_METADATA",
                    patch: {
                      classId,
                      className: cls?.name || "",
                      subjectId: firstSub?.id || "",
                      subjectName: firstSub?.name || "",
                      subjectCode: firstSub?.code || "",
                    },
                  });
                }}
                options={classes.map((c) => ({ value: c.id, label: c.name }))}
                placeholder="Select Class"
              />
            </div>

            <div className="space-y-1">
              <Label className="text-[11px] font-semibold">Subject</Label>
              <ShadcnSelect
                value={metadata.subjectId}
                onValueChange={(subjectId) => {
                  const sub = selectedClass?.subjects?.find((s) => s.id === subjectId);
                  dispatch({
                    type: "UPDATE_METADATA",
                    patch: {
                      subjectId,
                      subjectName: sub?.name || "",
                      subjectCode: sub?.code || "",
                    },
                  });
                }}
                options={subjectOptions}
                placeholder="Select Subject"
              />
            </div>
          </div>

          <div className="grid grid-cols-12 gap-2">
            <div className="col-span-5 space-y-1">
              <Label className="text-[11px] font-semibold">
                Class Name (Editable)
              </Label>
              <Input
                dir="auto"
                value={metadata.className}
                onChange={(e) =>
                  dispatch({
                    type: "UPDATE_METADATA",
                    patch: { className: e.target.value },
                  })
                }
                placeholder="e.g. Class 1 / ১ম শ্রেণি"
                className="h-8 text-xs"
              />
            </div>

            <div className="col-span-5 space-y-1">
              <Label className="text-[11px] font-semibold">
                Subject Name (Editable)
              </Label>
              <Input
                dir="auto"
                value={metadata.subjectName}
                onChange={(e) =>
                  dispatch({
                    type: "UPDATE_METADATA",
                    patch: { subjectName: e.target.value },
                  })
                }
                placeholder="e.g. Arabic / বাংলা"
                className="h-8 text-xs"
              />
            </div>

            <div className="col-span-2 space-y-1">
              <Label className="text-[11px] font-semibold">Code</Label>
              <Input
                dir="auto"
                value={metadata.subjectCode || ""}
                onChange={(e) =>
                  dispatch({
                    type: "UPDATE_METADATA",
                    patch: { subjectCode: e.target.value },
                  })
                }
                placeholder="101"
                className="h-8 text-xs px-2"
              />
            </div>
          </div>

          {classSubjectBlock && classSubjectBlock.visible && (
            <div className="flex items-center justify-between gap-2 rounded-lg border border-border/60 bg-muted/25 px-2.5 py-1.5">
              <span className="text-[10px] font-semibold text-muted-foreground">
                Class &amp; Subject Layout
              </span>
              <div className="inline-flex items-center gap-1">
                {(
                  [
                    { val: "inline", label: "Inline" },
                    { val: "1", label: "1 Col" },
                    { val: "2", label: "2 Col" },
                    { val: "3", label: "3 Col" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={`cs-top-${opt.val}`}
                    type="button"
                    onClick={() =>
                      dispatch({
                        type: "UPDATE_HEADER_BLOCK",
                        id: classSubjectBlock.id,
                        patch: { layoutCols: opt.val },
                      })
                    }
                    className={cn(
                      "h-6 px-2 rounded border text-[10px] font-semibold transition-colors cursor-pointer",
                      (classSubjectBlock.layoutCols || "inline") === opt.val
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-card text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-3 gap-2">
            <div className="space-y-1">
              <Label className="text-[11px]">Section</Label>
              <Input
                value={metadata.sectionName || ""}
                onChange={(e) =>
                  dispatch({
                    type: "UPDATE_METADATA",
                    patch: { sectionName: e.target.value },
                  })
                }
                placeholder="All"
                className="h-8 text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-[11px]">Exam Date</Label>
              <Input
                type="date"
                value={metadata.examDate}
                onChange={(e) =>
                  dispatch({
                    type: "UPDATE_METADATA",
                    patch: { examDate: e.target.value },
                  })
                }
                className="h-8 text-xs"
              />
            </div>
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-1">
                <Label className="text-[11px]">Set Code</Label>
                <Switch
                  checked={isSetCodeEnabled}
                  onCheckedChange={(checked) => {
                    dispatch({
                      type: "UPDATE_METADATA",
                      patch: { showSetCode: checked },
                    });
                    if (setBadgeBlock) {
                      dispatch({
                        type: "UPDATE_HEADER_BLOCK",
                        id: setBadgeBlock.id,
                        patch: { visible: checked },
                      });
                    }
                  }}
                  title={isSetCodeEnabled ? "Disable Set Code on paper" : "Enable Set Code on paper"}
                />
              </div>
                <ShadcnSelect
                  value={metadata.setCode}
                  disabled={!isSetCodeEnabled}
                  onValueChange={(val) =>
                    dispatch({
                      type: "UPDATE_METADATA",
                      patch: { setCode: val as PaperMetadata["setCode"] },
                    })
                  }
                  options={[
                    {
                      value: "A",
                      label: !isSetCodeEnabled
                        ? "Set A (Off)"
                        : metadata.language === "BN"
                        ? "সেট ক (Set A)"
                        : metadata.language === "AR"
                        ? "نموذج أ (Set A)"
                        : "Set A",
                    },
                    {
                      value: "B",
                      label: !isSetCodeEnabled
                        ? "Set B (Off)"
                        : metadata.language === "BN"
                        ? "সেট খ (Set B)"
                        : metadata.language === "AR"
                        ? "نموذج ب (Set B)"
                        : "Set B",
                    },
                    {
                      value: "C",
                      label: !isSetCodeEnabled
                        ? "Set C (Off)"
                        : metadata.language === "BN"
                        ? "সেট গ (Set C)"
                        : metadata.language === "AR"
                        ? "نموذج ج (Set C)"
                        : "Set C",
                    },
                    {
                      value: "D",
                      label: !isSetCodeEnabled
                        ? "Set D (Off)"
                        : metadata.language === "BN"
                        ? "সেট ঘ (Set D)"
                        : metadata.language === "AR"
                        ? "نموذج د (Set D)"
                        : "Set D",
                    },
                  ]}
                />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div className="space-y-1">
              <Label className="text-[11px]">Time (min)</Label>
              <Input
                type="number"
                min={5}
                max={360}
                value={metadata.durationMinutes}
                onChange={(e) =>
                  dispatch({
                    type: "UPDATE_METADATA",
                    patch: { durationMinutes: Number(e.target.value) || 60 },
                  })
                }
                className="h-8 text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-[11px]">Full Marks</Label>
              <Input
                type="number"
                step="0.5"
                min={1}
                max={1000}
                value={metadata.targetFullMarks}
                onChange={(e) =>
                  dispatch({
                    type: "UPDATE_METADATA",
                    patch: { targetFullMarks: Number(e.target.value) || 1 },
                  })
                }
                className="h-8 text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-[11px]">Pass Marks</Label>
              <Input
                type="number"
                step="0.5"
                min={0}
                max={1000}
                value={metadata.passMarks ?? ""}
                onChange={(e) =>
                  dispatch({
                    type: "UPDATE_METADATA",
                    patch: {
                      passMarks: e.target.value === "" ? null : Number(e.target.value),
                    },
                  })
                }
                placeholder="Opt"
                className="h-8 text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <Label className="text-[11px]">Language</Label>
              <ShadcnSelect
                value={metadata.language}
                onValueChange={(val) =>
                  dispatch({
                    type: "SWITCH_LANGUAGE",
                    language: val as PaperLanguage,
                  })
                }
                options={[
                  { value: "EN", label: "English" },
                  { value: "BN", label: "Bangla (বাংলা — সব বাংলা)" },
                  { value: "AR", label: "Arabic (العربية — RTL)" },
                ]}
              />
            </div>
            <div className="space-y-1">
              <Label className="text-[11px]">Difficulty</Label>
              <ShadcnSelect
                value={metadata.difficulty}
                onValueChange={(val) =>
                  dispatch({
                    type: "UPDATE_METADATA",
                    patch: { difficulty: val as QuestionDifficulty },
                  })
                }
                options={[
                  { value: "MIXED", label: "Mixed" },
                  { value: "EASY", label: "Easy" },
                  { value: "MEDIUM", label: "Medium" },
                  { value: "HARD", label: "Hard" },
                ]}
              />
            </div>
          </div>

          {/* Student Info Strip Fields Editor */}
          <div className="space-y-1.5 pt-2 border-t border-border/60">
            <Label className="text-[11px] font-semibold">Student Info Strip Fields</Label>
            <div className="space-y-1">
              {metadata.studentInfoFields.map((field, idx) => (
                <div key={`sf-edit-${idx}`} className="flex items-center gap-1.5">
                  <Input
                    value={field}
                    onChange={(e) => {
                      const next = [...metadata.studentInfoFields];
                      next[idx] = e.target.value;
                      dispatch({
                        type: "UPDATE_METADATA",
                        patch: { studentInfoFields: next },
                      });
                    }}
                    className="h-7 text-xs flex-1"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() =>
                      dispatch({
                        type: "UPDATE_METADATA",
                        patch: {
                          studentInfoFields: metadata.studentInfoFields.filter(
                            (_, i) => i !== idx
                          ),
                        },
                      })
                    }
                    className="h-7 w-7 text-destructive cursor-pointer shrink-0"
                  >
                    <Trash2 className="h-3 w-3" />
                  </Button>
                </div>
              ))}
            </div>
            <div className="flex items-center gap-1.5">
              <Input
                value={newStudentField}
                onChange={(e) => setNewStudentField(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleAddStudentField();
                  }
                }}
                placeholder="Add field (e.g. Room No)..."
                className="h-7 text-xs flex-1"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleAddStudentField}
                className="h-7 px-2 text-xs gap-1 cursor-pointer"
              >
                <Plus className="h-3 w-3" />
                Add
              </Button>
            </div>
          </div>

          {/* General Instructions Editor */}
          <div className="space-y-1.5 pt-2 border-t border-border/60">
            <Label className="text-[11px] font-semibold">General Instructions</Label>
            <div className="space-y-1">
              {metadata.instructions.map((inst, idx) => (
                <div key={`inst-${idx}`} className="flex items-center gap-1.5">
                  <Input
                    value={inst}
                    onChange={(e) => {
                      const next = [...metadata.instructions];
                      next[idx] = e.target.value;
                      dispatch({
                        type: "UPDATE_METADATA",
                        patch: { instructions: next },
                      });
                    }}
                    className="h-7 text-xs flex-1"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() =>
                      dispatch({
                        type: "UPDATE_METADATA",
                        patch: {
                          instructions: metadata.instructions.filter((_, i) => i !== idx),
                        },
                      })
                    }
                    className="h-7 w-7 text-destructive cursor-pointer shrink-0"
                  >
                    <Trash2 className="h-3 w-3" />
                  </Button>
                </div>
              ))}
            </div>
            <div className="flex items-center gap-1.5">
              <Input
                value={newInstruction}
                onChange={(e) => setNewInstruction(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleAddInstruction();
                  }
                }}
                placeholder="Add instruction line..."
                className="h-7 text-xs flex-1"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleAddInstruction}
                className="h-7 px-2 text-xs gap-1 cursor-pointer"
              >
                <Plus className="h-3 w-3" />
                Add
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Reorderable Header Blocks */}
      <Card className="rounded-xl border border-border/80 bg-card shadow-none">
        <CardHeader className="p-3.5 pb-2">
          <CardTitle className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
            Header Container Margin, Padding &amp; Border
          </CardTitle>
        </CardHeader>
        <CardContent className="p-3.5 pt-1 space-y-2.5">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            <div className="space-y-0.5">
              <span className="text-[10px] text-muted-foreground">Margin Top (mm)</span>
              <Input
                type="number"
                step="0.5"
                min={0}
                max={40}
                value={headerStyle.marginTopMm ?? 0}
                onChange={(e) =>
                  updateHeaderContainerStyle({ marginTopMm: Number(e.target.value) || 0 })
                }
                className="h-7 text-xs"
              />
            </div>
            <div className="space-y-0.5">
              <span className="text-[10px] text-muted-foreground">Margin Bottom (mm)</span>
              <Input
                type="number"
                step="0.5"
                min={0}
                max={40}
                value={headerStyle.marginBottomMm ?? 4}
                onChange={(e) =>
                  updateHeaderContainerStyle({
                    marginBottomMm: Number(e.target.value) || 0,
                  })
                }
                className="h-7 text-xs"
              />
            </div>
            <div className="space-y-0.5">
              <span className="text-[10px] text-muted-foreground">Pad Top (mm)</span>
              <Input
                type="number"
                step="0.5"
                min={0}
                max={30}
                value={headerStyle.paddingTopMm ?? 0}
                onChange={(e) =>
                  updateHeaderContainerStyle({ paddingTopMm: Number(e.target.value) || 0 })
                }
                className="h-7 text-xs"
              />
            </div>
            <div className="space-y-0.5">
              <span className="text-[10px] text-muted-foreground">Pad Bottom (mm)</span>
              <Input
                type="number"
                step="0.5"
                min={0}
                max={30}
                value={headerStyle.paddingBottomMm ?? 0}
                onChange={(e) =>
                  updateHeaderContainerStyle({
                    paddingBottomMm: Number(e.target.value) || 0,
                  })
                }
                className="h-7 text-xs"
              />
            </div>
            <div className="space-y-0.5">
              <span className="text-[10px] text-muted-foreground">Pad Left (mm)</span>
              <Input
                type="number"
                step="0.5"
                min={0}
                max={30}
                value={headerStyle.paddingLeftMm ?? 0}
                onChange={(e) =>
                  updateHeaderContainerStyle({
                    paddingLeftMm: Number(e.target.value) || 0,
                  })
                }
                className="h-7 text-xs"
              />
            </div>
            <div className="space-y-0.5">
              <span className="text-[10px] text-muted-foreground">Pad Right (mm)</span>
              <Input
                type="number"
                step="0.5"
                min={0}
                max={30}
                value={headerStyle.paddingRightMm ?? 0}
                onChange={(e) =>
                  updateHeaderContainerStyle({
                    paddingRightMm: Number(e.target.value) || 0,
                  })
                }
                className="h-7 text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 pt-1.5 border-t border-border/50">
            <div className="space-y-0.5">
              <span className="text-[10px] text-muted-foreground">Header Border</span>
              <ShadcnSelect
                value={headerStyle.borderStyle || "none"}
                onValueChange={(val) =>
                  updateHeaderContainerStyle({ borderStyle: val as DividerStyle })
                }
                options={[
                  { value: "none", label: "None" },
                  { value: "solid", label: "Solid" },
                  { value: "dashed", label: "Dashed" },
                  { value: "dotted", label: "Dotted" },
                  { value: "double", label: "Double" },
                ]}
              />
            </div>
            <div className="space-y-0.5">
              <span className="text-[10px] text-muted-foreground">Border Width (px)</span>
              <Input
                type="number"
                min={1}
                max={8}
                value={headerStyle.borderWidthPx ?? 1}
                onChange={(e) =>
                  updateHeaderContainerStyle({
                    borderWidthPx: Math.min(8, Math.max(1, Number(e.target.value) || 1)),
                  })
                }
                className="h-8 text-xs"
              />
            </div>
            <div className="space-y-0.5">
              <span className="text-[10px] text-muted-foreground">Radius (px)</span>
              <Input
                type="number"
                min={0}
                max={24}
                value={headerStyle.borderRadiusPx ?? 0}
                onChange={(e) =>
                  updateHeaderContainerStyle({
                    borderRadiusPx: Math.min(24, Math.max(0, Number(e.target.value) || 0)),
                  })
                }
                className="h-8 text-xs"
              />
            </div>
            <div className="space-y-0.5">
              <span className="text-[10px] text-muted-foreground">Border Color</span>
              <input
                type="color"
                value={headerStyle.borderColor || "#0f172a"}
                onChange={(e) =>
                  updateHeaderContainerStyle({ borderColor: e.target.value })
                }
                className="h-8 w-full rounded border border-border cursor-pointer"
              />
            </div>
            <div className="space-y-0.5">
              <span className="text-[10px] text-muted-foreground">Header Bg Tint</span>
              <input
                type="color"
                value={
                  headerStyle.backgroundColor &&
                  headerStyle.backgroundColor !== "transparent"
                    ? headerStyle.backgroundColor
                    : "#ffffff"
                }
                onChange={(e) =>
                  updateHeaderContainerStyle({ backgroundColor: e.target.value })
                }
                className="h-8 w-full rounded border border-border cursor-pointer"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Reorderable Header Blocks */}
      <Card className="rounded-xl border border-border/80 bg-card shadow-none">
        <CardHeader className="p-3.5 pb-2 flex flex-row flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
            Header Blocks Order, Dividers &amp; Borders
          </CardTitle>
          <div className="flex flex-wrap items-center gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                dispatch({ type: "ADD_HEADER_BLOCK", blockType: "CUSTOM_NOTE" })
              }
              className="h-6 px-2 text-[10px] font-semibold gap-1 cursor-pointer"
            >
              <Plus className="h-3 w-3" />
              Add Note
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                dispatch({ type: "ADD_HEADER_BLOCK", blockType: "HEADER_DIVIDER" })
              }
              className="h-6 px-2 text-[10px] font-semibold gap-1 cursor-pointer"
            >
              <Minus className="h-3 w-3" />
              Add Line
            </Button>
            {!headerBlocks.some((b) => b.type === "CLASS_META") && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => dispatch({ type: "SPLIT_CLASS_SUBJECT_BLOCKS" })}
                className="h-6 px-2 text-[10px] font-semibold cursor-pointer"
              >
                Separate Class &amp; Subject
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent className="p-3.5 pt-1 space-y-2">
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleDragEnd}
          >
            <SortableContext
              items={sortedBlocks.map((b) => b.id)}
              strategy={verticalListSortingStrategy}
            >
              <div className="space-y-2">
                {sortedBlocks.map((block) => (
                  <SortableHeaderBlockCard
                    key={block.id}
                    block={block}
                    isHighlighted={highlightedBlockId === block.id}
                    dispatch={dispatch}
                  />
                ))}
              </div>
            </SortableContext>
          </DndContext>
        </CardContent>
      </Card>
    </div>
  );
}
