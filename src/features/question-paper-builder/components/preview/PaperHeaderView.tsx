"use client";

import type { CSSProperties } from "react";
import type {
  HeaderBlock,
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

  return (
    <header
      dir={isAr ? "rtl" : "ltr"}
      className="qpb-paper-header"
      style={headerContainerStyle}
    >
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
                  key={block.id}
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
                key={block.id}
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
                key={block.id}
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
                  key={block.id}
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
                key={block.id}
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
                  key={block.id}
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
                key={block.id}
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
                key={block.id}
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
