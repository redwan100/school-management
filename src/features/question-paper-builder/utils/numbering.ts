import type {
  OptionLabelStyle,
  OptionPunctuation,
  PaperLanguage,
  PaperSection,
} from "../types/paper.types";

const BANGLA_DIGITS = ["০", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"];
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
const ROMAN_LOWER = ["i", "ii", "iii", "iv", "v", "vi", "vii", "viii", "ix", "x"];

export function toBanglaDigits(value: number | string): string {
  return String(value).replace(/\d/g, (digit) => BANGLA_DIGITS[Number(digit)] || digit);
}

export function formatOptionLabel(index: number, style: OptionLabelStyle): string {
  switch (style) {
    case "UPPER_ALPHA":
      return String.fromCharCode(65 + (index % 26));
    case "LOWER_ALPHA":
      return String.fromCharCode(97 + (index % 26));
    case "NUMERIC":
      return String(index + 1);
    case "ROMAN":
      return ROMAN_LOWER[index] || String(index + 1);
    case "BANGLA_KA":
      return BANGLA_OPTION_LETTERS[index] || toBanglaDigits(index + 1);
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
    case "PAREN":
    default:
      return `(${label})`;
  }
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
  const formattedNum = language === "BN" ? toBanglaDigits(num) : String(num);
  return `${prefix}${formattedNum}${suffix}`;
}

export function computeSectionStartIndices(sections: PaperSection[]): number[] {
  const starts: number[] = [];
  let offset = 0;
  for (const section of sections) {
    starts.push(offset);
    offset += section.items.length;
  }
  return starts;
}
