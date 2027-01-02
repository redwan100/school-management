"use client";

import type { CSSProperties, ReactNode } from "react";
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
  ArrowDown,
  ArrowUp,
  Copy,
  EyeOff,
  GripVertical,
  Minus,
  Plus,
  Trash2,
} from "lucide-react";
import type {
  HeaderBlock,
  HeaderBlockType,
  PaperLayoutConfig,
  PaperMetadata,
} from "../../types/paper.types";
import { formatMarksValue } from "../../utils/marks-calculator";
import {
  formatLocalizedDigits,
  formatSetCodeLabel,
} from "../../utils/numbering";
import {
  formatHeaderClassName,
  formatHeaderSectionName,
  formatHeaderSubjectName,
} from "../../utils/localization";
import { cn } from "@/lib/utils";

interface PaperHeaderViewProps {
  metadata: PaperMetadata;
  headerBlocks: HeaderBlock[];
  headerStyle?: PaperLayoutConfig["headerStyle"];
  highlightedBlockId?: string | null;
  onSelectHeaderBlock?: (blockId: string) => void;
  onUpdateHeaderBlock?: (blockId: string, patch: Partial<HeaderBlock>) => void;
  onMoveHeaderBlock?: (blockId: string, direction: "up" | "down") => void;
  onAddHeaderBlock?: (blockType: HeaderBlockType) => void;
  onDuplicateHeaderBlock?: (blockId: string) => void;
  onDeleteHeaderBlock?: (blockId: string) => void;
}

const FONT_WEIGHT_MAP: Record<HeaderBlock["fontWeight"], number> = {
  normal: 400,
  medium: 500,
  semibold: 600,
  bold: 700,
};

function getDividerStyle(
  style: HeaderBlock["bottomDivider"],
  color?: string,
  thickness?: number
): CSSProperties {
  const c = color || "#0f172a";
  const px = style === "double" ? Math.max(3, thickness || 3) : thickness || 1;
  switch (style) {
    case "solid":
      return { borderBottom: `${px}px solid ${c}`, paddingBottom: "4px" };
    case "dashed":
      return { borderBottom: `${px}px dashed ${c}`, paddingBottom: "4px" };
    case "dotted":
      return { borderBottom: `${px}px dotted ${c}`, paddingBottom: "4px" };
    case "double":
      return {
        borderBottom: `${Math.max(3, px)}px double ${c}`,
        paddingBottom: "5px",
      };
    case "none":
    default:
      return {};
  }
}

function InteractiveHeaderSlot({
  block,
  isHighlighted,
  onSelect,
  onUpdate,
  onMove,
  onDuplicate,
  onDelete,
  children,
}: {
  block: HeaderBlock;
  isHighlighted?: boolean;
  onSelect?: (blockId: string) => void;
  onUpdate?: (blockId: string, patch: Partial<HeaderBlock>) => void;
  onMove?: (blockId: string, direction: "up" | "down") => void;
  onDuplicate?: (blockId: string) => void;
  onDelete?: (blockId: string) => void;
  children: ReactNode;
}) {
  const sortableId = `canvas-hb:${block.id}`;
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: sortableId,
    data: {
      source: "canvas-header-block",
      blockId: block.id,
    },
  });

  const isCustomDeletable =
    block.type === "CUSTOM_NOTE" || block.type === "HEADER_DIVIDER";
  const interactive = Boolean(onSelect || onUpdate || onMove);

  return (
    <div
      ref={setNodeRef}
      style={{
        transform: CSS.Translate.toString(transform),
        transition,
      }}
      className={cn(
        "group/hb relative",
        interactive &&
          "rounded transition-shadow hover:ring-1 hover:ring-sky-500/45 print:hover:ring-0",
        isHighlighted && "ring-2 ring-sky-500/70 print:ring-0",
        isDragging && "opacity-45 ring-2 ring-primary/60 z-30"
      )}
    >
      {interactive && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="print:hidden opacity-0 group-hover/hb:opacity-100 focus-within:opacity-100 transition-opacity absolute -top-3 right-1 z-30 flex items-center gap-0.5 rounded-md border border-slate-200 bg-white/95 px-1 py-0.5 shadow-sm text-slate-600"
        >
          <button
            type="button"
            {...attributes}
            {...listeners}
            className="p-0.5 hover:text-primary cursor-grab active:cursor-grabbing"
            title="Drag header block"
          >
            <GripVertical className="h-3 w-3" />
          </button>

          {onUpdate && (
            <>
              <button
                type="button"
                onClick={() => onUpdate(block.id, { align: "left" })}
                className={cn(
                  "p-0.5 rounded cursor-pointer",
                  block.align === "left" ? "text-primary bg-primary/10" : "hover:text-slate-950"
                )}
                title="Align left"
              >
                <AlignLeft className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={() => onUpdate(block.id, { align: "center" })}
                className={cn(
                  "p-0.5 rounded cursor-pointer",
                  block.align === "center" ? "text-primary bg-primary/10" : "hover:text-slate-950"
                )}
                title="Align center"
              >
                <AlignCenter className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={() => onUpdate(block.id, { align: "right" })}
                className={cn(
                  "p-0.5 rounded cursor-pointer",
                  block.align === "right" ? "text-primary bg-primary/10" : "hover:text-slate-950"
                )}
                title="Align right"
              >
                <AlignRight className="h-3 w-3" />
              </button>
            </>
          )}

          {onMove && (
            <>
              <button
                type="button"
                onClick={() => onMove(block.id, "up")}
                className="p-0.5 hover:text-slate-950 cursor-pointer"
                title="Move header block up"
              >
                <ArrowUp className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={() => onMove(block.id, "down")}
                className="p-0.5 hover:text-slate-950 cursor-pointer"
                title="Move header block down"
              >
                <ArrowDown className="h-3 w-3" />
              </button>
            </>
          )}

          {isCustomDeletable && onDuplicate && (
            <button
              type="button"
              onClick={() => onDuplicate(block.id)}
              className="p-0.5 hover:text-slate-950 cursor-pointer"
              title="Duplicate header block"
            >
              <Copy className="h-3 w-3" />
            </button>
          )}

          {isCustomDeletable && onDelete ? (
            <button
              type="button"
              onClick={() => onDelete(block.id)}
              className="p-0.5 hover:text-red-600 cursor-pointer"
              title="Delete header block"
            >
              <Trash2 className="h-3 w-3" />
            </button>
          ) : (
            onUpdate && (
              <button
                type="button"
                onClick={() => onUpdate(block.id, { visible: false })}
                className="p-0.5 hover:text-amber-600 cursor-pointer"
                title="Hide from header"
              >
                <EyeOff className="h-3 w-3" />
              </button>
            )
          )}
        </div>
      )}
      {children}
    </div>
  );
}

export function PaperHeaderView({
  metadata,
  headerBlocks,
  headerStyle,
  highlightedBlockId,
  onSelectHeaderBlock,
  onUpdateHeaderBlock,
  onMoveHeaderBlock,
  onAddHeaderBlock,
  onDuplicateHeaderBlock,
  onDeleteHeaderBlock,
}: PaperHeaderViewProps) {
  const isBn = metadata.language === "BN";
  const isAr = metadata.language === "AR";
  const fmtNum = (val: number | string) =>
    formatLocalizedDigits(val, metadata.language);

  const orderedVisible = [...headerBlocks]
    .filter((b) => b.visible)
    .sort((a, b) => a.order - b.order);

  const hBorderStyle = headerStyle?.borderStyle || "none";
  const hBorderPx =
    hBorderStyle === "double"
      ? Math.max(3, headerStyle?.borderWidthPx || 1)
      : headerStyle?.borderWidthPx || 1;
  const headerContainerStyle: CSSProperties = {
    marginTop:
      headerStyle?.marginTopMm !== undefined ? `${headerStyle.marginTopMm}mm` : undefined,
    marginBottom: `${headerStyle?.marginBottomMm ?? 4}mm`,
    paddingTop:
      headerStyle?.paddingTopMm !== undefined ? `${headerStyle.paddingTopMm}mm` : undefined,
    paddingRight:
      headerStyle?.paddingRightMm !== undefined ? `${headerStyle.paddingRightMm}mm` : undefined,
    paddingBottom:
      headerStyle?.paddingBottomMm !== undefined ? `${headerStyle.paddingBottomMm}mm` : undefined,
    paddingLeft:
      headerStyle?.paddingLeftMm !== undefined ? `${headerStyle.paddingLeftMm}mm` : undefined,
    backgroundColor:
      headerStyle?.backgroundColor && headerStyle.backgroundColor !== "transparent"
        ? headerStyle.backgroundColor
        : undefined,
    border:
      hBorderStyle !== "none"
        ? `${hBorderPx}px ${hBorderStyle} ${headerStyle?.borderColor || "#0f172a"}`
        : undefined,
    borderRadius:
      headerStyle?.borderRadiusPx !== undefined ? `${headerStyle.borderRadiusPx}px` : undefined,
  };

  const renderBlockContent = (block: HeaderBlock): ReactNode => {
    const padY = block.paddingMm ?? (block.borderBox ? 2 : 0);
    const padX = block.paddingXMm ?? (block.borderBox ? 3 : 0);
    const blockBoxStyle = block.borderStyle || "solid";
    const blockBoxPx =
      blockBoxStyle === "double"
        ? Math.max(3, block.borderWidthPx || 3)
        : block.borderWidthPx || 1;
    const blockStyle: CSSProperties = {
      textAlign: block.align,
      fontSize: `${block.fontSizePt}pt`,
      fontWeight: FONT_WEIGHT_MAP[block.fontWeight],
      marginTop: block.marginTopMm !== undefined ? `${block.marginTopMm}mm` : undefined,
      marginBottom: `${block.marginBottomMm}mm`,
      lineHeight: 1.35,
      color: block.textColor || undefined,
      backgroundColor: block.backgroundColor || undefined,
      border: block.borderBox
        ? `${blockBoxPx}px ${blockBoxStyle} ${block.borderColor || "#0f172a"}`
        : undefined,
      padding: padY > 0 || padX > 0 ? `${padY}mm ${padX}mm` : undefined,
      borderRadius: block.borderBox ? "4px" : undefined,
      ...getDividerStyle(
        block.bottomDivider,
        block.dividerColor,
        block.dividerThicknessPx
      ),
    };

    const clickableClass = onSelectHeaderBlock ? "cursor-pointer" : "";

    switch (block.type) {
      case "SCHOOL_LOGO":
        if (!metadata.schoolLogoUrl) return null;
        return (
          <div
            onClick={() => onSelectHeaderBlock?.(block.id)}
            className={clickableClass}
            style={{
              ...blockStyle,
              display: "flex",
              justifyContent:
                block.align === "center"
                  ? "center"
                  : block.align === "right"
                  ? "flex-end"
                  : "flex-start",
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={metadata.schoolLogoUrl}
              alt={metadata.schoolName}
              style={{ height: "42px", width: "auto", objectFit: "contain" }}
            />
          </div>
        );

      case "SCHOOL_NAME":
        return (
          <div
            onClick={() => onSelectHeaderBlock?.(block.id)}
            className={clickableClass}
            style={blockStyle}
          >
            {metadata.schoolName}
          </div>
        );

      case "SCHOOL_ADDRESS":
        if (!metadata.schoolAddress) return null;
        return (
          <div
            onClick={() => onSelectHeaderBlock?.(block.id)}
            className={clickableClass}
            style={{ ...blockStyle, color: block.textColor || "#475569" }}
          >
            {metadata.schoolAddress}
          </div>
        );

      case "EXAM_TITLE":
        return (
          <div
            onClick={() => onSelectHeaderBlock?.(block.id)}
            className={clickableClass}
            style={blockStyle}
          >
            <div>{metadata.examTitle}</div>
            {metadata.paperSubtitle && (
              <div
                style={{
                  fontSize: "0.85em",
                  fontWeight: 500,
                  marginTop: "2px",
                  opacity: 0.9,
                }}
              >
                {metadata.paperSubtitle}
              </div>
            )}
          </div>
        );

      case "SET_CODE_BADGE":
        if (metadata.showSetCode === false) return null;
        return (
          <div
            onClick={() => onSelectHeaderBlock?.(block.id)}
            className={clickableClass}
            style={{
              ...blockStyle,
              border: undefined,
              padding: undefined,
              display: "flex",
              justifyContent:
                block.align === "center"
                  ? "center"
                  : block.align === "right"
                  ? "flex-end"
                  : "flex-start",
            }}
          >
            <span
              style={{
                border: `1.5px solid ${block.borderColor || "#0f172a"}`,
                borderRadius: "4px",
                padding: "1px 10px",
                letterSpacing: isAr ? 0 : "0.04em",
                textTransform: "uppercase",
              }}
            >
              {formatSetCodeLabel(metadata.setCode, metadata.language)}
            </span>
          </div>
        );

      case "CLASS_META": {
        const localizedClass = formatHeaderClassName(
          metadata.className,
          metadata.language
        );
        const localizedSection = formatHeaderSectionName(
          metadata.sectionName,
          metadata.language
        );
        const classParts = [
          `${isAr ? "الصف" : isBn ? "শ্রেণি" : "Class"}: ${localizedClass || "—"}`,
          localizedSection
            ? `${isAr ? "الشعبة" : isBn ? "শাখা" : "Section"}: ${localizedSection}`
            : null,
        ].filter(Boolean) as string[];
        const colsMode = block.layoutCols || "inline";
        if (colsMode !== "inline") {
          const colCount = Math.min(3, Math.max(1, Number(colsMode) || 1));
          return (
            <div
              onClick={() => onSelectHeaderBlock?.(block.id)}
              className={clickableClass}
              style={{
                ...blockStyle,
                display: "grid",
                gridTemplateColumns: `repeat(${colCount}, minmax(0, 1fr))`,
                gap: "4px 12px",
              }}
            >
              {classParts.map((part, pIdx) => (
                <span key={`cm-part-${pIdx}`}>{part}</span>
              ))}
            </div>
          );
        }
        return (
          <div
            onClick={() => onSelectHeaderBlock?.(block.id)}
            className={clickableClass}
            style={blockStyle}
          >
            {classParts.join("  •  ")}
          </div>
        );
      }

      case "SUBJECT_META": {
        const localizedSubject = formatHeaderSubjectName(
          metadata.subjectName,
          metadata.language
        );
        const localizedCode = metadata.subjectCode
          ? fmtNum(metadata.subjectCode)
          : "";
        return (
          <div
            onClick={() => onSelectHeaderBlock?.(block.id)}
            className={clickableClass}
            style={blockStyle}
          >
            {`${isAr ? "المادة" : isBn ? "বিষয়" : "Subject"}: ${
              localizedSubject || "—"
            }${localizedCode ? ` (${localizedCode})` : ""}`}
          </div>
        );
      }

      case "CLASS_SUBJECT_META": {
        const localizedClass = formatHeaderClassName(
          metadata.className,
          metadata.language
        );
        const localizedSection = formatHeaderSectionName(
          metadata.sectionName,
          metadata.language
        );
        const localizedSubject = formatHeaderSubjectName(
          metadata.subjectName,
          metadata.language
        );
        const localizedCode = metadata.subjectCode
          ? fmtNum(metadata.subjectCode)
          : "";
        const parts = [
          `${isAr ? "الصف" : isBn ? "শ্রেণি" : "Class"}: ${localizedClass || "—"}`,
          localizedSection
            ? `${isAr ? "الشعبة" : isBn ? "শাখা" : "Section"}: ${localizedSection}`
            : null,
          `${isAr ? "المادة" : isBn ? "বিষয়" : "Subject"}: ${localizedSubject || "—"}${
            localizedCode ? ` (${localizedCode})` : ""
          }`,
        ].filter(Boolean) as string[];
        const colsMode = block.layoutCols || "inline";
        if (colsMode !== "inline") {
          const colCount = Math.min(3, Math.max(1, Number(colsMode) || 1));
          return (
            <div
              onClick={() => onSelectHeaderBlock?.(block.id)}
              className={clickableClass}
              style={{
                ...blockStyle,
                display: "grid",
                gridTemplateColumns: `repeat(${colCount}, minmax(0, 1fr))`,
                gap: "4px 12px",
              }}
            >
              {parts.map((part, pIdx) => (
                <span key={`cs-part-${pIdx}`}>{part}</span>
              ))}
            </div>
          );
        }
        return (
          <div
            onClick={() => onSelectHeaderBlock?.(block.id)}
            className={clickableClass}
            style={blockStyle}
          >
            {parts.join("  •  ")}
          </div>
        );
      }

      case "TIME_MARKS_STRIP": {
        const tmCols = block.layoutCols || "inline";
        const tmItems = [
          `${isAr ? "الوقت" : isBn ? "সময়" : "Time"}: ${fmtNum(
            metadata.durationMinutes
          )} ${isAr ? "دقيقة" : isBn ? "মিনিট" : "Mins"}`,
          metadata.examDate
            ? `${isAr ? "التاريخ" : isBn ? "তারিখ" : "Date"}: ${fmtNum(
                metadata.examDate
              )}`
            : null,
          `${isAr ? "الدرجة الكلية" : isBn ? "পূর্ণমান" : "Full Marks"}: ${fmtNum(
            formatMarksValue(metadata.targetFullMarks)
          )}${
            metadata.passMarks !== null && metadata.passMarks !== undefined
              ? ` (${isAr ? "النجاح" : isBn ? "পাস" : "Pass"}: ${fmtNum(
                  formatMarksValue(metadata.passMarks)
                )})`
              : ""
          }`,
        ].filter(Boolean) as string[];

        if (tmCols !== "inline") {
          const colCount = Math.min(3, Math.max(1, Number(tmCols) || 1));
          return (
            <div
              onClick={() => onSelectHeaderBlock?.(block.id)}
              className={clickableClass}
              style={{
                ...blockStyle,
                display: "grid",
                gridTemplateColumns: `repeat(${colCount}, minmax(0, 1fr))`,
                gap: "4px 12px",
              }}
            >
              {tmItems.map((item, tIdx) => (
                <span key={`tm-part-${tIdx}`}>{item}</span>
              ))}
            </div>
          );
        }

        return (
          <div
            onClick={() => onSelectHeaderBlock?.(block.id)}
            className={clickableClass}
            style={{
              ...blockStyle,
              display: "flex",
              flexWrap: "wrap",
              justifyContent: "space-between",
              gap: "8px",
            }}
          >
            {tmItems.map((item, tIdx) => (
              <span key={`tm-inline-${tIdx}`}>{item}</span>
            ))}
          </div>
        );
      }

      case "STUDENT_INFO_STRIP": {
        if (!metadata.studentInfoFields.length) return null;
        const sfCols =
          block.layoutCols && block.layoutCols !== "inline"
            ? Math.min(3, Math.max(1, Number(block.layoutCols) || 3))
            : Math.min(3, metadata.studentInfoFields.length);
        return (
          <div
            onClick={() => onSelectHeaderBlock?.(block.id)}
            className={clickableClass}
            style={{
              ...blockStyle,
              display: "grid",
              gridTemplateColumns: `repeat(${sfCols}, minmax(0, 1fr))`,
              gap: "10px",
            }}
          >
            {metadata.studentInfoFields.map((field, idx) => (
              <div
                key={`sf-${idx}`}
                style={{
                  display: "flex",
                  alignItems: "flex-end",
                  gap: "4px",
                }}
              >
                <span style={{ whiteSpace: "nowrap" }}>{field}:</span>
                <span
                  style={{
                    flex: 1,
                    borderBottom: "1px dotted #475569",
                    minWidth: "40px",
                    height: "12px",
                  }}
                />
              </div>
            ))}
          </div>
        );
      }

      case "GENERAL_INSTRUCTIONS":
        if (!metadata.instructions.length) return null;
        return (
          <div
            onClick={() => onSelectHeaderBlock?.(block.id)}
            className={clickableClass}
            style={{
              ...blockStyle,
              color: block.textColor || "#334155",
            }}
          >
            <div style={{ fontWeight: 600, marginBottom: "2px" }}>
              {isAr
                ? "التعليمات العامة:"
                : isBn
                ? "নির্দেশনাবলি:"
                : "General Instructions:"}
            </div>
            <ul
              style={{
                margin: 0,
                paddingInlineStart: "16px",
                listStyleType: "disc",
              }}
            >
              {metadata.instructions.map((inst, idx) => (
                <li key={`hi-${idx}`}>{inst}</li>
              ))}
            </ul>
          </div>
        );

      case "CUSTOM_NOTE":
        if (!block.customText) return null;
        return (
          <div
            onClick={() => onSelectHeaderBlock?.(block.id)}
            className={clickableClass}
            style={blockStyle}
          >
            {block.customText}
          </div>
        );

      case "HEADER_DIVIDER":
        return (
          <div
            onClick={() => onSelectHeaderBlock?.(block.id)}
            className={clickableClass}
            style={{
              marginTop: block.marginTopMm !== undefined ? `${block.marginTopMm}mm` : "1mm",
              marginBottom: `${block.marginBottomMm}mm`,
              paddingTop: "2px",
              paddingBottom: "2px",
            }}
          >
            <div
              style={{
                borderTop: `${
                  block.bottomDivider === "double"
                    ? Math.max(3, block.dividerThicknessPx || 3)
                    : block.dividerThicknessPx || 1
                }px ${
                  block.bottomDivider === "none" ? "solid" : block.bottomDivider
                } ${block.dividerColor || "#0f172a"}`,
              }}
            />
          </div>
        );

      default:
        return null;
    }
  };

  const renderedBlocks = orderedVisible
    .map((block) => ({ block, content: renderBlockContent(block) }))
    .filter((entry) => entry.content !== null);

  return (
    <header
      dir={isAr ? "rtl" : "ltr"}
      className="group/hdr qpb-paper-header relative"
      style={headerContainerStyle}
    >
      <SortableContext
        items={renderedBlocks.map((entry) => `canvas-hb:${entry.block.id}`)}
        strategy={verticalListSortingStrategy}
      >
        {renderedBlocks.map(({ block, content }) => (
          <InteractiveHeaderSlot
            key={block.id}
            block={block}
            isHighlighted={highlightedBlockId === block.id}
            onSelect={onSelectHeaderBlock}
            onUpdate={onUpdateHeaderBlock}
            onMove={onMoveHeaderBlock}
            onDuplicate={onDuplicateHeaderBlock}
            onDelete={onDeleteHeaderBlock}
          >
            {content}
          </InteractiveHeaderSlot>
        ))}
      </SortableContext>

      {onAddHeaderBlock && (
        <div className="print:hidden opacity-0 group-hover/hdr:opacity-100 focus-within:opacity-100 transition-opacity flex items-center justify-center gap-1.5 pt-1">
          <button
            type="button"
            onClick={() => onAddHeaderBlock("CUSTOM_NOTE")}
            className="inline-flex items-center gap-1 rounded-full border border-dashed border-sky-400/70 bg-sky-50/90 px-2.5 py-0.5 text-[10px] font-semibold text-sky-700 hover:bg-sky-100 cursor-pointer"
          >
            <Plus className="h-2.5 w-2.5" />
            Header Note
          </button>
          <button
            type="button"
            onClick={() => onAddHeaderBlock("HEADER_DIVIDER")}
            className="inline-flex items-center gap-1 rounded-full border border-dashed border-slate-300 bg-white/95 px-2.5 py-0.5 text-[10px] font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
          >
            <Minus className="h-2.5 w-2.5" />
            Header Line
          </button>
        </div>
      )}
    </header>
  );
}
