"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { ShadcnSelect } from "@/components/ui/form-field";
import { Minus, Plus, RotateCcw, SplitSquareVertical } from "lucide-react";
import type {
  ColumnCount,
  DividerStyle,
  FontFamilyPreset,
  MarksPosition,
  McqOptionLayout,
  OptionLabelStyle,
  OptionPunctuation,
  PageOrientation,
  PageSizePreset,
  PaperLayoutConfig,
  QuestionBorderStyle,
  TextDirectionMode,
} from "../../types/paper.types";
import type { PaperBuilderAction } from "../../state/paperReducer";

interface PageSetupPanelProps {
  layoutConfig: PaperLayoutConfig;
  schoolLogoUrl?: string | null;
  dispatch: React.Dispatch<PaperBuilderAction>;
}

const PAGE_SIZE_OPTIONS = [
  { value: "A4", label: "A4 (210 × 297 mm)" },
  { value: "LEGAL", label: "Legal (215.9 × 355.6 mm)" },
  { value: "LETTER", label: "US Letter (215.9 × 279.4 mm)" },
  { value: "CUSTOM", label: "Custom Dimensions" },
];

const ORIENTATION_OPTIONS = [
  { value: "portrait", label: "Portrait" },
  { value: "landscape", label: "Landscape" },
];

const FONT_OPTIONS = [
  { value: "geist", label: "Geist Sans (Clean Modern)" },
  { value: "noto-bengali", label: "Noto Sans Bengali (বাংলা + EN)" },
  { value: "hind-siliguri", label: "Hind Siliguri (বাংলা Print)" },
  { value: "amiri", label: "Amiri (العربية Classic Print)" },
  { value: "scheherazade", label: "Scheherazade New (القرآن الكريم / IndoPak)" },
  { value: "amiri-quran", label: "Amiri Quran (المصحف الشريف)" },
  { value: "noto-arabic", label: "Noto Naskh Arabic (العربية Modern)" },
  { value: "times", label: "Times New Roman (Classic Exam)" },
  { value: "serif", label: "Georgia Serif" },
];

const MARKS_POS_OPTIONS = [
  { value: "FLUSH_RIGHT_FIRST_LINE", label: "Flush-Right (First Line)" },
  { value: "FLUSH_RIGHT_LAST_LINE", label: "Flush-Right (Last Line)" },
  { value: "FIXED_RIGHT_COLUMN", label: "Fixed Right Margin Column" },
  { value: "INLINE_PARENTHESES", label: "Inline Parentheses — [5]" },
];

const MCQ_LAYOUT_OPTIONS = [
  { value: "1-col", label: "1-Column (Vertical List)" },
  { value: "2-col", label: "2-Column (2×2 Grid)" },
  { value: "4-col", label: "4-Column (Horizontal Row)" },
  { value: "auto", label: "Auto-Flow Responsive" },
];

const OPTION_LABEL_OPTIONS = [
  { value: "UPPER_ALPHA", label: "A, B, C, D" },
  { value: "LOWER_ALPHA", label: "a, b, c, d" },
  { value: "NUMERIC", label: "1, 2, 3, 4" },
  { value: "ROMAN", label: "i, ii, iii, iv" },
  { value: "BANGLA_KA", label: "ক, খ, গ, ঘ (Bangla)" },
  { value: "ARABIC_ABJAD", label: "أ, ب, ج, د (Arabic Abjad)" },
];

const BORDER_COLOR_PRESETS = ["#0f172a", "#334155", "#1d4ed8", "#047857", "#991b1b"];

export function PageSetupPanel({
  layoutConfig,
  schoolLogoUrl,
  dispatch,
}: PageSetupPanelProps) {
  const updateMargin = (side: "top" | "right" | "bottom" | "left", value: number) => {
    const safe = Number.isFinite(value) ? Math.min(50, Math.max(4, value)) : 12;
    dispatch({
      type: "UPDATE_LAYOUT",
      patch: {
        marginsMm: {
          ...layoutConfig.marginsMm,
          [side]: safe,
        },
      },
    });
  };

  return (
    <div className="space-y-4">
      {/* Paper Geometry, Background & Ink */}
      <Card className="rounded-xl border border-border/80 bg-card shadow-none">
        <CardHeader className="p-3.5 pb-2">
          <CardTitle className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
            Page Geometry, Colors &amp; Margins
          </CardTitle>
        </CardHeader>
        <CardContent className="p-3.5 pt-1 space-y-3">
          {/* Standard Question Paper Presets */}
          <div className="space-y-1.5 pb-2 border-b border-border/50">
            <div className="flex items-center justify-between gap-2">
              <Label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                Standard Exam Sizes
              </Label>
              <button
                type="button"
                onClick={() =>
                  dispatch({
                    type: "UPDATE_LAYOUT",
                    patch: {
                      pageSize: "A4",
                      orientation: "portrait",
                      marginsMm: { top: 14, right: 14, bottom: 14, left: 14 },
                    },
                  })
                }
                className="inline-flex items-center gap-1 text-[10px] font-semibold text-primary hover:underline cursor-pointer"
              >
                <RotateCcw className="h-2.5 w-2.5" />
                Reset A4 Standard
              </button>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { size: "A4", label: "Standard A4", sub: "210×297 mm" },
                  { size: "LEGAL", label: "Board Legal", sub: "216×356 mm" },
                  { size: "LETTER", label: "Letter Paper", sub: "216×279 mm" },
                ] as const
              ).map((preset) => (
                <button
                  key={preset.size}
                  type="button"
                  onClick={() =>
                    dispatch({
                      type: "UPDATE_LAYOUT",
                      patch: { pageSize: preset.size, orientation: "portrait" },
                    })
                  }
                  className={`rounded-lg border px-2 py-1.5 text-left transition-colors cursor-pointer ${
                    layoutConfig.pageSize === preset.size
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border bg-muted/30 hover:bg-muted text-foreground"
                  }`}
                >
                  <div className="text-[10px] font-bold leading-tight">{preset.label}</div>
                  <div className="text-[9px] opacity-75">{preset.sub}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="space-y-1">
              <Label className="text-[11px] font-semibold">Paper Size</Label>
              <ShadcnSelect
                value={layoutConfig.pageSize}
                onValueChange={(v) =>
                  dispatch({
                    type: "UPDATE_LAYOUT",
                    patch: { pageSize: v as PageSizePreset },
                  })
                }
                options={PAGE_SIZE_OPTIONS}
              />
            </div>
            <div className="space-y-1">
              <Label className="text-[11px] font-semibold">Orientation</Label>
              <ShadcnSelect
                value={layoutConfig.orientation}
                onValueChange={(v) =>
                  dispatch({
                    type: "UPDATE_LAYOUT",
                    patch: { orientation: v as PageOrientation },
                  })
                }
                options={ORIENTATION_OPTIONS}
              />
            </div>
          </div>

          {layoutConfig.pageSize === "CUSTOM" && (
            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <Label className="text-[11px]">Width (mm)</Label>
                <Input
                  type="number"
                  min={100}
                  max={500}
                  value={layoutConfig.customSizeMm?.width ?? 210}
                  onChange={(e) =>
                    dispatch({
                      type: "UPDATE_LAYOUT",
                      patch: {
                        customSizeMm: {
                          width: Number(e.target.value) || 210,
                          height: layoutConfig.customSizeMm?.height ?? 297,
                        },
                      },
                    })
                  }
                  className="h-8 text-xs"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-[11px]">Height (mm)</Label>
                <Input
                  type="number"
                  min={100}
                  max={500}
                  value={layoutConfig.customSizeMm?.height ?? 297}
                  onChange={(e) =>
                    dispatch({
                      type: "UPDATE_LAYOUT",
                      patch: {
                        customSizeMm: {
                          width: layoutConfig.customSizeMm?.width ?? 210,
                          height: Number(e.target.value) || 297,
                        },
                      },
                    })
                  }
                  className="h-8 text-xs"
                />
              </div>
            </div>
          )}

          <div className="grid grid-cols-4 gap-2">
            {(["top", "right", "bottom", "left"] as const).map((side) => (
              <div key={side} className="space-y-1">
                <Label className="text-[10px] capitalize text-muted-foreground">
                  {side} (mm)
                </Label>
                <Input
                  type="number"
                  min={4}
                  max={50}
                  value={layoutConfig.marginsMm[side]}
                  onChange={(e) => updateMargin(side, Number(e.target.value))}
                  className="h-8 text-xs px-2"
                />
              </div>
            ))}
          </div>

          {/* Multi-Page Count & Content Distribution Control */}
          <div className="rounded-lg border border-border/70 bg-muted/25 p-2.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div>
                <Label className="text-[11px] font-semibold">
                  Pages in Paper
                </Label>
                <p className="text-[10px] text-muted-foreground">
                  Increase pages when content grows &amp; assign sections/questions per page
                </p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  disabled={(layoutConfig.pageCount ?? 1) <= 1}
                  onClick={() =>
                    dispatch({
                      type: "SET_PAGE_COUNT",
                      pageCount: (layoutConfig.pageCount ?? 1) - 1,
                    })
                  }
                  className="h-7 w-7 cursor-pointer"
                  title="Remove last page"
                >
                  <Minus className="h-3 w-3" />
                </Button>
                <span className="w-7 text-center text-xs font-bold tabular-nums">
                  {layoutConfig.pageCount ?? 1}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={() =>
                    dispatch({
                      type: "SET_PAGE_COUNT",
                      pageCount: (layoutConfig.pageCount ?? 1) + 1,
                    })
                  }
                  className="h-7 w-7 cursor-pointer"
                  title="Add page"
                >
                  <Plus className="h-3 w-3" />
                </Button>
              </div>
            </div>

            {(layoutConfig.pageCount ?? 1) > 1 && (
              <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-border/50">
                <span className="text-[10px] text-muted-foreground">
                  Auto-balance questions across {layoutConfig.pageCount} pages
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    dispatch({
                      type: "AUTO_DISTRIBUTE_PAGES",
                      pageCount: layoutConfig.pageCount ?? 2,
                    })
                  }
                  className="h-7 px-2 text-[10px] font-semibold gap-1 cursor-pointer shrink-0"
                >
                  <SplitSquareVertical className="h-3 w-3" />
                  Auto-Distribute
                </Button>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2.5 pt-1 border-t border-border/50">
            <div className="flex items-center justify-between gap-2">
              <Label className="text-[11px]">Paper Tint</Label>
              <input
                type="color"
                value={layoutConfig.paperBackground || "#ffffff"}
                onChange={(e) =>
                  dispatch({
                    type: "UPDATE_LAYOUT",
                    patch: { paperBackground: e.target.value },
                  })
                }
                className="h-7 w-10 rounded border border-border cursor-pointer"
              />
            </div>
            <div className="flex items-center justify-between gap-2">
              <Label className="text-[11px]">Ink Color</Label>
              <input
                type="color"
                value={layoutConfig.inkColor || "#0f172a"}
                onChange={(e) =>
                  dispatch({
                    type: "UPDATE_LAYOUT",
                    patch: { inkColor: e.target.value },
                  })
                }
                className="h-7 w-10 rounded border border-border cursor-pointer"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Full Page Border Frame Customization */}
      <Card className="rounded-xl border border-border/80 bg-card shadow-none">
        <CardHeader className="p-3.5 pb-2 flex flex-row items-center justify-between">
          <CardTitle className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
            Page Border &amp; Frame
          </CardTitle>
          <Switch
            checked={layoutConfig.borderFrame.enabled}
            onCheckedChange={(checked) =>
              dispatch({
                type: "UPDATE_LAYOUT",
                patch: {
                  borderFrame: { ...layoutConfig.borderFrame, enabled: checked },
                },
              })
            }
          />
        </CardHeader>

        {layoutConfig.borderFrame.enabled && (
          <CardContent className="p-3.5 pt-1 space-y-2.5">
            <div className="grid grid-cols-3 gap-2">
              <div className="space-y-1">
                <Label className="text-[10px]">Border Style</Label>
                <ShadcnSelect
                  value={layoutConfig.borderFrame.style}
                  onValueChange={(val) =>
                    dispatch({
                      type: "UPDATE_LAYOUT",
                      patch: {
                        borderFrame: {
                          ...layoutConfig.borderFrame,
                          style: val as PaperLayoutConfig["borderFrame"]["style"],
                        },
                      },
                    })
                  }
                  options={[
                    { value: "solid", label: "Solid" },
                    { value: "double", label: "Double" },
                    { value: "dashed", label: "Dashed" },
                    { value: "dotted", label: "Dotted" },
                  ]}
                />
              </div>

              <div className="space-y-1">
                <Label className="text-[10px]">Width (px)</Label>
                <Input
                  type="number"
                  min={1}
                  max={8}
                  value={layoutConfig.borderFrame.thicknessPx}
                  onChange={(e) =>
                    dispatch({
                      type: "UPDATE_LAYOUT",
                      patch: {
                        borderFrame: {
                          ...layoutConfig.borderFrame,
                          thicknessPx: Number(e.target.value) || 1,
                        },
                      },
                    })
                  }
                  className="h-9 text-xs"
                />
              </div>

              <div className="space-y-1">
                <Label className="text-[10px]">Inset (mm)</Label>
                <Input
                  type="number"
                  min={2}
                  max={25}
                  value={layoutConfig.borderFrame.insetMm}
                  onChange={(e) =>
                    dispatch({
                      type: "UPDATE_LAYOUT",
                      patch: {
                        borderFrame: {
                          ...layoutConfig.borderFrame,
                          insetMm: Number(e.target.value) || 6,
                        },
                      },
                    })
                  }
                  className="h-9 text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 items-end">
              <div className="space-y-1">
                <Label className="text-[10px]">Radius (px)</Label>
                <Input
                  type="number"
                  min={0}
                  max={24}
                  value={layoutConfig.borderFrame.radiusPx ?? 0}
                  onChange={(e) =>
                    dispatch({
                      type: "UPDATE_LAYOUT",
                      patch: {
                        borderFrame: {
                          ...layoutConfig.borderFrame,
                          radiusPx: Number(e.target.value) || 0,
                        },
                      },
                    })
                  }
                  className="h-8 text-xs"
                />
              </div>

              <div className="col-span-2 space-y-1">
                <Label className="text-[10px]">Border Color</Label>
                <div className="flex items-center gap-1.5">
                  <input
                    type="color"
                    value={layoutConfig.borderFrame.color}
                    onChange={(e) =>
                      dispatch({
                        type: "UPDATE_LAYOUT",
                        patch: {
                          borderFrame: {
                            ...layoutConfig.borderFrame,
                            color: e.target.value,
                          },
                        },
                      })
                    }
                    className="h-8 w-9 rounded border border-border cursor-pointer shrink-0"
                  />
                  <div className="flex items-center gap-1">
                    {BORDER_COLOR_PRESETS.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() =>
                          dispatch({
                            type: "UPDATE_LAYOUT",
                            patch: {
                              borderFrame: {
                                ...layoutConfig.borderFrame,
                                color: hex,
                              },
                            },
                          })
                        }
                        style={{ backgroundColor: hex }}
                        className="h-5 w-5 rounded-full border border-border cursor-pointer"
                        title={hex}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between pt-1">
              <Label className="text-[11px]">Inner Decorative Hairline Frame</Label>
              <Switch
                checked={Boolean(layoutConfig.borderFrame.innerBorder)}
                onCheckedChange={(checked) =>
                  dispatch({
                    type: "UPDATE_LAYOUT",
                    patch: {
                      borderFrame: {
                        ...layoutConfig.borderFrame,
                        innerBorder: checked,
                      },
                    },
                  })
                }
              />
            </div>
          </CardContent>
        )}
      </Card>

      {/* Global Multi-Column & Typography Defaults */}
      <Card className="rounded-xl border border-border/80 bg-card shadow-none">
        <CardHeader className="p-3.5 pb-2">
          <CardTitle className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
            Columns, Typography &amp; Question Boxes
          </CardTitle>
        </CardHeader>
        <CardContent className="p-3.5 pt-1 space-y-3">
          <div className="grid grid-cols-3 gap-2">
            <div className="space-y-1">
              <Label className="text-[11px]">Default Cols</Label>
              <ShadcnSelect
                value={String(layoutConfig.columnCount)}
                onValueChange={(v) =>
                  dispatch({
                    type: "UPDATE_LAYOUT",
                    patch: { columnCount: Number(v) as ColumnCount },
                  })
                }
                options={[
                  { value: "1", label: "1 Column" },
                  { value: "2", label: "2 Columns" },
                  { value: "3", label: "3 Columns" },
                ]}
              />
            </div>
            <div className="space-y-1">
              <Label className="text-[11px]">Col Gap (mm)</Label>
              <Input
                type="number"
                min={2}
                max={25}
                value={layoutConfig.columnGapMm}
                onChange={(e) =>
                  dispatch({
                    type: "UPDATE_LAYOUT",
                    patch: { columnGapMm: Number(e.target.value) || 6 },
                  })
                }
                className="h-9 text-xs"
              />
            </div>
            <div className="flex flex-col justify-end pb-1.5">
              <label className="flex items-center gap-2 text-[11px] font-medium cursor-pointer">
                <Switch
                  checked={layoutConfig.columnDivider}
                  onCheckedChange={(checked) =>
                    dispatch({
                      type: "UPDATE_LAYOUT",
                      patch: { columnDivider: checked },
                    })
                  }
                />
                Divider
              </label>
            </div>
          </div>

          {layoutConfig.columnDivider && (
            <div className="grid grid-cols-3 gap-2">
              <div className="space-y-0.5">
                <Label className="text-[10px]">Divider Style</Label>
                <ShadcnSelect
                  value={layoutConfig.columnDividerStyle || "solid"}
                  onValueChange={(val) =>
                    dispatch({
                      type: "UPDATE_LAYOUT",
                      patch: {
                        columnDividerStyle: val as
                          | "solid"
                          | "dashed"
                          | "dotted"
                          | "double",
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
              </div>
              <div className="space-y-0.5">
                <Label className="text-[10px]">Width (px)</Label>
                <Input
                  type="number"
                  min={1}
                  max={8}
                  value={layoutConfig.columnDividerWidthPx ?? 1}
                  onChange={(e) =>
                    dispatch({
                      type: "UPDATE_LAYOUT",
                      patch: {
                        columnDividerWidthPx: Math.min(
                          8,
                          Math.max(1, Number(e.target.value) || 1)
                        ),
                      },
                    })
                  }
                  className="h-9 text-xs"
                />
              </div>
              <div className="space-y-0.5">
                <Label className="text-[10px]">Divider Color</Label>
                <input
                  type="color"
                  value={layoutConfig.columnDividerColor || "#cbd5e1"}
                  onChange={(e) =>
                    dispatch({
                      type: "UPDATE_LAYOUT",
                      patch: { columnDividerColor: e.target.value },
                    })
                  }
                  className="h-9 w-full rounded border border-border cursor-pointer"
                />
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <Label className="text-[11px] font-semibold">Paper Font Family</Label>
              <ShadcnSelect
                value={layoutConfig.defaults.fontFamily}
                onValueChange={(v) =>
                  dispatch({
                    type: "UPDATE_GLOBAL_TYPOGRAPHY",
                    patch: { fontFamily: v as FontFamilyPreset },
                  })
                }
                options={FONT_OPTIONS}
              />
            </div>
            <div className="space-y-1">
              <Label className="text-[11px] font-semibold">Text Direction</Label>
              <ShadcnSelect
                value={layoutConfig.defaults.textDirection || "ltr"}
                onValueChange={(v) =>
                  dispatch({
                    type: "UPDATE_GLOBAL_TYPOGRAPHY",
                    patch: { textDirection: v as TextDirectionMode },
                  })
                }
                options={[
                  { value: "ltr", label: "LTR (English / বাংলা)" },
                  { value: "rtl", label: "RTL (Arabic العربية)" },
                  { value: "auto", label: "Auto-Detect Script" },
                ]}
              />
            </div>
          </div>

          <div className="grid grid-cols-4 gap-2">
            <div className="space-y-1">
              <Label className="text-[10px]">Size (pt)</Label>
              <Input
                type="number"
                step="0.5"
                min={7}
                max={20}
                value={layoutConfig.defaults.fontSizePt}
                onChange={(e) =>
                  dispatch({
                    type: "UPDATE_GLOBAL_TYPOGRAPHY",
                    patch: { fontSizePt: Number(e.target.value) || 10.5 },
                  })
                }
                className="h-8 text-xs px-2"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-[10px]">Line Ht</Label>
              <Input
                type="number"
                step="0.05"
                min={1}
                max={2.5}
                value={layoutConfig.defaults.lineHeight}
                onChange={(e) =>
                  dispatch({
                    type: "UPDATE_GLOBAL_TYPOGRAPHY",
                    patch: { lineHeight: Number(e.target.value) || 1.5 },
                  })
                }
                className="h-8 text-xs px-2"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-[10px]">Prefix</Label>
              <Input
                value={layoutConfig.defaults.numberPrefix}
                onChange={(e) =>
                  dispatch({
                    type: "UPDATE_GLOBAL_TYPOGRAPHY",
                    patch: { numberPrefix: e.target.value },
                  })
                }
                placeholder="Q"
                className="h-8 text-xs px-2"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-[10px]">Suffix</Label>
              <Input
                value={layoutConfig.defaults.numberSuffix}
                onChange={(e) =>
                  dispatch({
                    type: "UPDATE_GLOBAL_TYPOGRAPHY",
                    patch: { numberSuffix: e.target.value },
                  })
                }
                placeholder="."
                className="h-8 text-xs px-2"
              />
            </div>
          </div>

          <div className="space-y-1">
            <Label className="text-[11px] font-semibold">Default Marks Alignment</Label>
            <ShadcnSelect
              value={layoutConfig.defaults.marksPosition}
              onValueChange={(v) =>
                dispatch({
                  type: "UPDATE_GLOBAL_TYPOGRAPHY",
                  patch: { marksPosition: v as MarksPosition },
                })
              }
              options={MARKS_POS_OPTIONS}
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div className="space-y-1">
              <Label className="text-[11px]">MCQ Grid</Label>
              <ShadcnSelect
                value={layoutConfig.defaults.mcqLayout}
                onValueChange={(v) =>
                  dispatch({
                    type: "UPDATE_GLOBAL_TYPOGRAPHY",
                    patch: { mcqLayout: v as McqOptionLayout },
                  })
                }
                options={MCQ_LAYOUT_OPTIONS}
              />
            </div>
            <div className="space-y-1">
              <Label className="text-[11px]">MCQ Flow</Label>
              <ShadcnSelect
                value={layoutConfig.defaults.mcqColumnFlow || "row"}
                onValueChange={(v) =>
                  dispatch({
                    type: "UPDATE_GLOBAL_TYPOGRAPHY",
                    patch: { mcqColumnFlow: v as "row" | "col" },
                  })
                }
                options={[
                  { value: "row", label: "Row (a b / c d)" },
                  { value: "col", label: "Col (a c / b d)" },
                ]}
              />
            </div>
            <div className="space-y-1">
              <Label className="text-[11px]">Option Labels</Label>
              <ShadcnSelect
                value={layoutConfig.defaults.optionLabelStyle}
                onValueChange={(v) =>
                  dispatch({
                    type: "UPDATE_GLOBAL_TYPOGRAPHY",
                    patch: { optionLabelStyle: v as OptionLabelStyle },
                  })
                }
                options={OPTION_LABEL_OPTIONS}
              />
            </div>
            <div className="space-y-1">
              <Label className="text-[11px]">Option Style</Label>
              <ShadcnSelect
                value={layoutConfig.defaults.optionPunctuation || "PAREN"}
                onValueChange={(v) =>
                  dispatch({
                    type: "UPDATE_GLOBAL_TYPOGRAPHY",
                    patch: { optionPunctuation: v as OptionPunctuation },
                  })
                }
                options={[
                  { value: "PAREN", label: "(A) / (ক)" },
                  { value: "DOT", label: "A. / ক." },
                  { value: "RIGHT_PAREN", label: "A) / ক)" },
                  { value: "CIRCLE", label: "Ⓐ / ⓚ (Circle OMR)" },
                ]}
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 pt-1 border-t border-border/50">
            <div className="space-y-1">
              <Label className="text-[10px]">Question Border</Label>
              <ShadcnSelect
                value={layoutConfig.defaults.questionBorderStyle || "none"}
                onValueChange={(v) =>
                  dispatch({
                    type: "UPDATE_GLOBAL_TYPOGRAPHY",
                    patch: { questionBorderStyle: v as QuestionBorderStyle },
                  })
                }
                options={[
                  { value: "none", label: "None" },
                  { value: "full-box", label: "Full Box" },
                  { value: "dashed-box", label: "Dashed Box" },
                  { value: "dotted-box", label: "Dotted Box" },
                  { value: "double-box", label: "Double Box" },
                  { value: "left-accent", label: "Left Accent" },
                  { value: "bottom-rule", label: "Bottom Rule" },
                ]}
              />
            </div>
            <div className="space-y-1">
              <Label className="text-[10px]">Border Width (px)</Label>
              <Input
                type="number"
                min={1}
                max={8}
                value={layoutConfig.defaults.questionBorderWidthPx ?? 1}
                onChange={(e) =>
                  dispatch({
                    type: "UPDATE_GLOBAL_TYPOGRAPHY",
                    patch: {
                      questionBorderWidthPx: Math.min(
                        8,
                        Math.max(1, Number(e.target.value) || 1)
                      ),
                    },
                  })
                }
                className="h-9 text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-[10px]">Radius (px)</Label>
              <Input
                type="number"
                min={0}
                max={24}
                value={layoutConfig.defaults.questionBorderRadiusPx ?? 4}
                onChange={(e) =>
                  dispatch({
                    type: "UPDATE_GLOBAL_TYPOGRAPHY",
                    patch: {
                      questionBorderRadiusPx: Math.min(
                        24,
                        Math.max(0, Number(e.target.value) || 0)
                      ),
                    },
                  })
                }
                className="h-9 text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-[10px]">Box Padding (mm)</Label>
              <Input
                type="number"
                min={0}
                max={12}
                step="0.5"
                value={layoutConfig.defaults.questionPaddingMm ?? 0}
                onChange={(e) =>
                  dispatch({
                    type: "UPDATE_GLOBAL_TYPOGRAPHY",
                    patch: { questionPaddingMm: Number(e.target.value) || 0 },
                  })
                }
                className="h-9 text-xs"
              />
            </div>
            <div className="col-span-2 space-y-1">
              <Label className="text-[10px]">Border Color</Label>
              <input
                type="color"
                value={layoutConfig.defaults.questionBorderColor || "#cbd5e1"}
                onChange={(e) =>
                  dispatch({
                    type: "UPDATE_GLOBAL_TYPOGRAPHY",
                    patch: { questionBorderColor: e.target.value },
                  })
                }
                className="h-9 w-full rounded border border-border cursor-pointer"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Footer & Watermark */}
      <Card className="rounded-xl border border-border/80 bg-card shadow-none">
        <CardHeader className="p-3.5 pb-2">
          <CardTitle className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
            Footer &amp; Watermark
          </CardTitle>
        </CardHeader>
        <CardContent className="p-3.5 pt-1 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <Label className="text-xs font-medium">Page Footer / Numbering</Label>
            <Switch
              checked={layoutConfig.pageNumbering.enabled}
              onCheckedChange={(checked) =>
                dispatch({
                  type: "UPDATE_LAYOUT",
                  patch: {
                    pageNumbering: { ...layoutConfig.pageNumbering, enabled: checked },
                  },
                })
              }
            />
          </div>

          {layoutConfig.pageNumbering.enabled && (
            <div className="space-y-2 pb-2 border-b border-border/50">
              <Input
                value={layoutConfig.pageNumbering.customText || ""}
                onChange={(e) =>
                  dispatch({
                    type: "UPDATE_LAYOUT",
                    patch: {
                      pageNumbering: {
                        ...layoutConfig.pageNumbering,
                        customText: e.target.value,
                      },
                    },
                  })
                }
                placeholder="Custom footer note (optional)"
                className="h-8 text-xs"
              />
              <div className="grid grid-cols-4 gap-2">
                <div className="space-y-0.5">
                  <span className="text-[9px] text-muted-foreground">Align</span>
                  <ShadcnSelect
                    value={layoutConfig.pageNumbering.align}
                    onValueChange={(val) =>
                      dispatch({
                        type: "UPDATE_LAYOUT",
                        patch: {
                          pageNumbering: {
                            ...layoutConfig.pageNumbering,
                            align: val as "left" | "center" | "right",
                          },
                        },
                      })
                    }
                    options={[
                      { value: "left", label: "Left" },
                      { value: "center", label: "Center" },
                      { value: "right", label: "Right" },
                    ]}
                  />
                </div>
                <div className="space-y-0.5">
                  <span className="text-[9px] text-muted-foreground">Top Line</span>
                  <ShadcnSelect
                    value={layoutConfig.pageNumbering.topDivider || "none"}
                    onValueChange={(val) =>
                      dispatch({
                        type: "UPDATE_LAYOUT",
                        patch: {
                          pageNumbering: {
                            ...layoutConfig.pageNumbering,
                            topDivider: val as DividerStyle,
                          },
                        },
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
                  <span className="text-[9px] text-muted-foreground">Width (px)</span>
                  <Input
                    type="number"
                    min={1}
                    max={8}
                    value={layoutConfig.pageNumbering.topDividerWidthPx ?? 1}
                    onChange={(e) =>
                      dispatch({
                        type: "UPDATE_LAYOUT",
                        patch: {
                          pageNumbering: {
                            ...layoutConfig.pageNumbering,
                            topDividerWidthPx: Math.min(
                              8,
                              Math.max(1, Number(e.target.value) || 1)
                            ),
                          },
                        },
                      })
                    }
                    className="h-9 text-xs px-2"
                  />
                </div>
                <div className="space-y-0.5">
                  <span className="text-[9px] text-muted-foreground">Color</span>
                  <input
                    type="color"
                    value={layoutConfig.pageNumbering.topDividerColor || "#cbd5e1"}
                    onChange={(e) =>
                      dispatch({
                        type: "UPDATE_LAYOUT",
                        patch: {
                          pageNumbering: {
                            ...layoutConfig.pageNumbering,
                            topDividerColor: e.target.value,
                          },
                        },
                      })
                    }
                    className="h-9 w-full rounded border border-border cursor-pointer"
                  />
                </div>
              </div>
            </div>
          )}

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <Label className="text-xs font-medium">Page Watermark</Label>
              <Switch
                checked={layoutConfig.watermark.enabled}
                onCheckedChange={(checked) =>
                  dispatch({
                    type: "UPDATE_LAYOUT",
                    patch: {
                      watermark: { ...layoutConfig.watermark, enabled: checked },
                    },
                  })
                }
              />
            </div>

            {layoutConfig.watermark.enabled && (
              <div className="space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <ShadcnSelect
                    value={layoutConfig.watermark.mode}
                    onValueChange={(val) =>
                      dispatch({
                        type: "UPDATE_LAYOUT",
                        patch: {
                          watermark: {
                            ...layoutConfig.watermark,
                            mode: val as "TEXT" | "LOGO",
                            imageUrl:
                              val === "LOGO"
                                ? layoutConfig.watermark.imageUrl || schoolLogoUrl || null
                                : layoutConfig.watermark.imageUrl,
                          },
                        },
                      })
                    }
                    options={[
                      { value: "TEXT", label: "Text Watermark" },
                      { value: "LOGO", label: "School Logo Watermark" },
                    ]}
                  />
                  <Input
                    type="number"
                    step="0.02"
                    min={0.02}
                    max={0.35}
                    value={layoutConfig.watermark.opacity}
                    onChange={(e) =>
                      dispatch({
                        type: "UPDATE_LAYOUT",
                        patch: {
                          watermark: {
                            ...layoutConfig.watermark,
                            opacity: Number(e.target.value) || 0.08,
                          },
                        },
                      })
                    }
                    title="Watermark opacity"
                    className="h-9 text-xs"
                  />
                </div>
                {layoutConfig.watermark.mode === "TEXT" ? (
                  <div className="grid grid-cols-3 gap-2">
                    <Input
                      value={layoutConfig.watermark.text}
                      onChange={(e) =>
                        dispatch({
                          type: "UPDATE_LAYOUT",
                          patch: {
                            watermark: {
                              ...layoutConfig.watermark,
                              text: e.target.value,
                            },
                          },
                        })
                      }
                      className="col-span-2 h-8 text-xs"
                    />
                    <Input
                      type="number"
                      min={-90}
                      max={90}
                      value={layoutConfig.watermark.angleDeg}
                      onChange={(e) =>
                        dispatch({
                          type: "UPDATE_LAYOUT",
                          patch: {
                            watermark: {
                              ...layoutConfig.watermark,
                              angleDeg: Number(e.target.value) || -35,
                            },
                          },
                        })
                      }
                      title="Rotation angle (deg)"
                      className="h-8 text-xs"
                    />
                  </div>
                ) : (
                  <Input
                    value={layoutConfig.watermark.imageUrl || ""}
                    onChange={(e) =>
                      dispatch({
                        type: "UPDATE_LAYOUT",
                        patch: {
                          watermark: {
                            ...layoutConfig.watermark,
                            imageUrl: e.target.value,
                          },
                        },
                      })
                    }
                    placeholder="Logo image URL for watermark..."
                    className="h-8 text-xs"
                  />
                )}
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
