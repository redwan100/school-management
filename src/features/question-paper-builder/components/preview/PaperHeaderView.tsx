"use client";

import type { CSSProperties } from "react";
import type {
  HeaderBlock,
  PaperLayoutConfig,
  PaperMetadata,
} from "../../types/paper.types";
import { formatMarksValue } from "../../utils/marks-calculator";
import { toBanglaDigits } from "../../utils/numbering";

interface PaperHeaderViewProps {
  metadata: PaperMetadata;
  headerBlocks: HeaderBlock[];
  headerStyle?: PaperLayoutConfig["headerStyle"];
  onSelectHeaderBlock?: (blockId: string) => void;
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

export function PaperHeaderView({
  metadata,
  headerBlocks,
  headerStyle,
  onSelectHeaderBlock,
}: PaperHeaderViewProps) {
  const isBn = metadata.language === "BN";
  const fmtNum = (val: number | string) =>
    isBn ? toBanglaDigits(val) : String(val);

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

  return (
    <header className="qpb-paper-header" style={headerContainerStyle}>
      {orderedVisible.map((block) => {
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

        const clickableClass = onSelectHeaderBlock
          ? "cursor-pointer rounded transition-shadow hover:ring-1 hover:ring-primary/40 print:hover:ring-0"
          : "";

        switch (block.type) {
          case "SCHOOL_LOGO":
            if (!metadata.schoolLogoUrl) return null;
            return (
              <div
                key={block.id}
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
                key={block.id}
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
                key={block.id}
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
                key={block.id}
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
                key={block.id}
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
                    letterSpacing: "0.04em",
                    textTransform: "uppercase",
                  }}
                >
                  {isBn ? `সেট: ${metadata.setCode}` : `SET ${metadata.setCode}`}
                </span>
              </div>
            );

          case "CLASS_SUBJECT_META": {
            const parts = [
              `${isBn ? "শ্রেণি" : "Class"}: ${metadata.className || "—"}`,
              metadata.sectionName
                ? `${isBn ? "শাখা" : "Section"}: ${metadata.sectionName}`
                : null,
              `${isBn ? "বিষয়" : "Subject"}: ${metadata.subjectName || "—"}${
                metadata.subjectCode ? ` (${metadata.subjectCode})` : ""
              }`,
            ].filter(Boolean);
            return (
              <div
                key={block.id}
                onClick={() => onSelectHeaderBlock?.(block.id)}
                className={clickableClass}
                style={blockStyle}
              >
                {parts.join("  •  ")}
              </div>
            );
          }

          case "TIME_MARKS_STRIP":
            return (
              <div
                key={block.id}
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
                <span>
                  {isBn ? "সময়" : "Time"}: {fmtNum(metadata.durationMinutes)}{" "}
                  {isBn ? "মিনিট" : "Mins"}
                </span>
                {metadata.examDate && (
                  <span>
                    {isBn ? "তারিখ" : "Date"}: {metadata.examDate}
                  </span>
                )}
                <span>
                  {isBn ? "পূর্ণমান" : "Full Marks"}:{" "}
                  {fmtNum(formatMarksValue(metadata.targetFullMarks))}
                  {metadata.passMarks !== null && metadata.passMarks !== undefined
                    ? ` (${isBn ? "পাস" : "Pass"}: ${fmtNum(
                        formatMarksValue(metadata.passMarks)
                      )})`
                    : ""}
                </span>
              </div>
            );

          case "STUDENT_INFO_STRIP":
            if (!metadata.studentInfoFields.length) return null;
            return (
              <div
                key={block.id}
                onClick={() => onSelectHeaderBlock?.(block.id)}
                className={clickableClass}
                style={{
                  ...blockStyle,
                  display: "grid",
                  gridTemplateColumns: `repeat(${Math.min(
                    3,
                    metadata.studentInfoFields.length
                  )}, minmax(0, 1fr))`,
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

          case "GENERAL_INSTRUCTIONS":
            if (!metadata.instructions.length) return null;
            return (
              <div
                key={block.id}
                onClick={() => onSelectHeaderBlock?.(block.id)}
                className={clickableClass}
                style={{
                  ...blockStyle,
                  color: block.textColor || "#334155",
                }}
              >
                <div style={{ fontWeight: 600, marginBottom: "2px" }}>
                  {isBn ? "নির্দেশনাবলি:" : "General Instructions:"}
                </div>
                <ul style={{ margin: 0, paddingLeft: "16px", listStyleType: "disc" }}>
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
                key={block.id}
                onClick={() => onSelectHeaderBlock?.(block.id)}
                className={clickableClass}
                style={blockStyle}
              >
                {block.customText}
              </div>
            );

          default:
            return null;
        }
      })}
    </header>
  );
}
