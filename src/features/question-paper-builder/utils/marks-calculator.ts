import type {
  PaperSection,
  QuestionItem,
  QuestionPaperDocument,
} from "../types/paper.types";

/**
 * Rounds marks safely to 2 decimal places so floating-point values like `0.5 + 1.5`
 * never produce `2.0000000000000004`.
 */
export function roundMarks(value: number): number {
  return Math.round((Number(value) || 0) * 100) / 100;
}

export function formatMarksValue(value: number): string {
  const rounded = roundMarks(value);
  return Number.isInteger(rounded) ? String(rounded) : String(rounded);
}

export function computeQuestionMarks(item: QuestionItem): number {
  if (item.type === "CONTENT_BLOCK") {
    return 0;
  }
  if (
    item.type === "CREATIVE" &&
    item.creative &&
    Array.isArray(item.creative.subQuestions) &&
    item.creative.subQuestions.length > 0
  ) {
    const subTotal = item.creative.subQuestions.reduce(
      (sum, sub) => sum + (Number(sub.marks) || 0),
      0
    );
    return roundMarks(subTotal);
  }
  return roundMarks(item.marks);
}

export function computeSectionMarks(section: PaperSection): number {
  const total = section.items.reduce(
    (sum, item) => sum + computeQuestionMarks(item),
    0
  );
  return roundMarks(total);
}

export interface PaperMarksSummary {
  computedTotalMarks: number;
  targetFullMarks: number;
  delta: number;
  isExactMatch: boolean;
  totalQuestions: number;
  sectionTotals: Record<string, number>;
}

export function computePaperMarksSummary(
  document: QuestionPaperDocument
): PaperMarksSummary {
  const sectionTotals: Record<string, number> = {};
  let computedTotalMarks = 0;
  let totalQuestions = 0;

  for (const section of document.sections) {
    const secMarks = computeSectionMarks(section);
    sectionTotals[section.id] = secMarks;
    computedTotalMarks = roundMarks(computedTotalMarks + secMarks);
    totalQuestions += section.items.filter(
      (item) => item.type !== "CONTENT_BLOCK"
    ).length;
  }

  const targetFullMarks = roundMarks(document.metadata.targetFullMarks);
  const delta = roundMarks(computedTotalMarks - targetFullMarks);

  return {
    computedTotalMarks,
    targetFullMarks,
    delta,
    isExactMatch: Math.abs(delta) < 0.001,
    totalQuestions,
    sectionTotals,
  };
}
