import type {
  OptionLabelStyle,
  OptionPunctuation,
  PaperLanguage,
  PaperSection,
} from "../types/paper.types";

const BANGLA_DIGITS = ["০", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"];
const ARABIC_DIGITS = ["٠", "١", "٢", "٣", "٤", "٥", "٦", "٧", "٨", "٩"];

const BANGLA_OPTION_LETTERS = [
  "ক",
  "খ",
  "গ",
  "ঘ",
  "ঙ",
  "চ",
  "ছ",
  "জ",
  "ঝ",
  "ঞ",
  "ট",
  "ঠ",
  "ড",
  "ঢ",
  "ণ",
  "ত",
  "থ",
  "দ",
  "ধ",
  "ন",
];

const ARABIC_ABJAD_LETTERS = [
  "أ",
  "ب",
  "ج",
  "د",
  "هـ",
  "و",
  "ز",
  "ح",
  "ط",
  "ي",
  "ك",
  "ل",
  "م",
  "ن",
  "س",
  "ع",
  "ف",
  "ص",
];

const ROMAN_LOWER = ["i", "ii", "iii", "iv", "v", "vi", "vii", "viii", "ix", "x"];

export function toBanglaDigits(value: number | string): string {
  return String(value).replace(/\d/g, (digit) => BANGLA_DIGITS[Number(digit)] || digit);
}

export function toArabicDigits(value: number | string): string {
  return String(value).replace(/\d/g, (digit) => ARABIC_DIGITS[Number(digit)] || digit);
}

export function formatLocalizedDigits(
  value: number | string,
  language: PaperLanguage
): string {
  if (language === "BN") return toBanglaDigits(value);
  if (language === "AR") return toArabicDigits(value);
  return String(value);
}

export function containsArabicScript(value?: string | null): boolean {
  if (!value) return false;
  return /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/.test(
    value
  );
}

export function formatOptionLabel(
  index: number,
  style: OptionLabelStyle,
  language?: PaperLanguage
): string {
  switch (style) {
    case "UPPER_ALPHA":
      return String.fromCharCode(65 + (index % 26));
    case "LOWER_ALPHA":
      return String.fromCharCode(97 + (index % 26));
    case "NUMERIC":
      return language ? formatLocalizedDigits(index + 1, language) : String(index + 1);
    case "ROMAN":
      return ROMAN_LOWER[index] || String(index + 1);
    case "BANGLA_KA":
      return BANGLA_OPTION_LETTERS[index] || toBanglaDigits(index + 1);
    case "ARABIC_ABJAD":
      return ARABIC_ABJAD_LETTERS[index] || toArabicDigits(index + 1);
  }
}

export function formatOptionPrefix(
  label: string,
  punctuation: OptionPunctuation = "PAREN"
): string {
  switch (punctuation) {
    case "DOT":
      return `${label}.`;
    case "RIGHT_PAREN":
      return `${label})`;
    case "CIRCLE":
      return label;
    case "PAREN":
    default:
      return `(${label})`;
  }
}

export function formatSetCodeLabel(
  setCode: "A" | "B" | "C" | "D",
  language: PaperLanguage
): string {
  if (language === "BN") {
    const bnMap = { A: "ক", B: "খ", C: "গ", D: "ঘ" } as const;
    return `সেট: ${bnMap[setCode]}`;
  }
  if (language === "AR") {
    const arMap = { A: "أ", B: "ب", C: "ج", D: "د" } as const;
    return `النموذج: ${arMap[setCode]}`;
  }
  return `SET ${setCode}`;
}

export function formatQuestionNumber(
  indexInPaper: number,
  indexInSection: number,
  section: PaperSection,
  prefix: string,
  suffix: string,
  language: PaperLanguage
): string {
  const num =
    section.numberingMode === "CONTINUOUS" ? indexInPaper + 1 : indexInSection + 1;
  const formattedNum = formatLocalizedDigits(num, language);
  return `${prefix}${formattedNum}${suffix}`;
}

export function computeSectionStartIndices(sections: PaperSection[]): number[] {
  const starts: number[] = [];
  let offset = 0;
  for (const section of sections) {
    starts.push(offset);
    offset += section.items.filter((item) => item.type !== "CONTENT_BLOCK").length;
  }
  return starts;
}

export interface QuestionIndexPosition {
  indexInSection: number;
  indexInPaper: number;
}

export function computeQuestionIndexMap(
  sections: PaperSection[]
): Record<string, QuestionIndexPosition> {
  const map: Record<string, QuestionIndexPosition> = {};
  let paperIdx = 0;
  for (const section of sections) {
    let secIdx = 0;
    for (const item of section.items) {
      if (item.type === "CONTENT_BLOCK") continue;
      map[item.id] = { indexInSection: secIdx, indexInPaper: paperIdx };
      secIdx += 1;
      paperIdx += 1;
    }
  }
  return map;
}
