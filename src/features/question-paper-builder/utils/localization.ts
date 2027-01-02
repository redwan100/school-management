import type {
  HeaderBlock,
  PaperLanguage,
  PaperLayoutConfig,
  PaperMetadata,
  PaperSection,
  QuestionPaperDocument,
} from "../types/paper.types";
import { toArabicDigits, toBanglaDigits } from "./numbering";

const BN_ORDINALS: Record<number, string> = {
  1: "১ম শ্রেণি",
  2: "২য় শ্রেণি",
  3: "৩য় শ্রেণি",
  4: "৪র্থ শ্রেণি",
  5: "৫ম শ্রেণি",
  6: "৬ষ্ঠ শ্রেণি",
  7: "৭ম শ্রেণি",
  8: "৮ম শ্রেণি",
  9: "৯ম শ্রেণি",
  10: "১০ম শ্রেণি",
  11: "১১শ শ্রেণি",
  12: "১২শ শ্রেণি",
};

const AR_ORDINALS: Record<number, string> = {
  1: "الصف الأول",
  2: "الصف الثاني",
  3: "الصف الثالث",
  4: "الصف الرابع",
  5: "الصف الخامس",
  6: "الصف السادس",
  7: "الصف السابع",
  8: "الصف الثامن",
  9: "الصف التاسع",
  10: "الصف العاشر",
  11: "الصف الحادي عشر",
  12: "الصف الثاني عشر",
};

const SUBJECT_TRANSLATIONS: Array<{
  keys: string[];
  bn: string;
  ar: string;
}> = [
  { keys: ["bangla", "bengali", "bangla 1st", "bangla first"], bn: "বাংলা", ar: "اللغة البنغالية" },
  { keys: ["bangla 2nd", "bangla second"], bn: "বাংলা ২য় পত্র", ar: "اللغة البنغالية (الورقة الثانية)" },
  { keys: ["english", "english 1st", "english first"], bn: "ইংরেজি", ar: "اللغة الإنجليزية" },
  { keys: ["english 2nd", "english second"], bn: "ইংরেজি ২য় পত্র", ar: "اللغة الإنجليزية (الورقة الثانية)" },
  { keys: ["arabic", "arabic 1st"], bn: "আরবি ১ম পত্র", ar: "اللغة العربية" },
  { keys: ["arabic 2nd", "arabic grammar", "nahw", "sarf"], bn: "আরবি ২য় পত্র", ar: "اللغة العربية (القواعد)" },
  { keys: ["quran", "quran majeed", "al-quran"], bn: "কুরআন মাজীদ ও তাজভীদ", ar: "القرآن الكريم والتجويد" },
  { keys: ["hadith", "hadith sharif"], bn: "হাদীস শরীফ", ar: "الحديث الشريف" },
  { keys: ["fiqh", "akaid", "aqaid"], bn: "আকাঈদ ও ফিকহ", ar: "العقيدة والفقه" },
  { keys: ["islam", "islam & moral", "islamic studies"], bn: "ইসলাম ও নৈতিক শিক্ষা", ar: "التربية الإسلامية" },
  { keys: ["mathematics", "math"], bn: "গণিত", ar: "الرياضيات" },
  { keys: ["general mathematics", "general math"], bn: "সাধারণ গণিত", ar: "الرياضيات العامة" },
  { keys: ["higher mathematics", "higher math"], bn: "উচ্চতর গণিত", ar: "الرياضيات العليا" },
  { keys: ["elementary science"], bn: "প্রাথমিক বিজ্ঞান", ar: "العلوم الابتدائية" },
  { keys: ["general science", "science"], bn: "সাধারণ বিজ্ঞান", ar: "العلوم العامة" },
  { keys: ["physics"], bn: "পদার্থবিজ্ঞান", ar: "الفيزياء" },
  { keys: ["chemistry"], bn: "রসায়ন", ar: "الكيمياء" },
  { keys: ["biology"], bn: "জীববিজ্ঞান", ar: "الأحياء" },
  { keys: ["ict", "information and communication technology"], bn: "তথ্য ও যোগাযোগ প্রযুক্তি", ar: "تكنولوجيا المعلومات والاتصالات" },
  { keys: ["bangladesh & global studies", "bgs"], bn: "বাংলাদেশ ও বিশ্বপরিচয়", ar: "الدراسات الاجتماعية" },
  { keys: ["accounting"], bn: "হিসাববিজ্ঞান", ar: "المحاسبة" },
  { keys: ["history"], bn: "ইতিহাস", ar: "التاريخ" },
  { keys: ["economics"], bn: "অর্থনীতি", ar: "الاقتصاد" },
];

export function formatHeaderClassName(
  className: string,
  language: PaperLanguage
): string {
  const raw = (className || "").trim();
  if (!raw) return language === "BN" ? "—" : language === "AR" ? "—" : "—";
  if (language === "EN") return raw;

  const classNumMatch = raw.match(/\bclass\s*(\d{1,2})\b/i);
  if (classNumMatch) {
    const n = Number(classNumMatch[1]);
    if (language === "BN") return BN_ORDINALS[n] || `${toBanglaDigits(n)} শ্রেণি`;
    if (language === "AR") return AR_ORDINALS[n] || `الصف ${toArabicDigits(n)}`;
  }

  return language === "BN" ? toBanglaDigits(raw) : toArabicDigits(raw);
}

export function formatHeaderSubjectName(
  subjectName: string,
  language: PaperLanguage
): string {
  const raw = (subjectName || "").trim();
  if (!raw || language === "EN") return raw || "—";

  // Preserve text that is already written in Bangla or Arabic script
  if (language === "BN" && /[\u0980-\u09FF]/.test(raw)) return toBanglaDigits(raw);
  if (language === "AR" && /[\u0600-\u06FF]/.test(raw)) return toArabicDigits(raw);

  const lower = raw.toLowerCase();
  const matched = SUBJECT_TRANSLATIONS.find((entry) =>
    entry.keys.some((k) => lower === k || lower.includes(k))
  );
  if (matched) {
    return language === "BN" ? matched.bn : matched.ar;
  }
  return language === "BN" ? toBanglaDigits(raw) : toArabicDigits(raw);
}

export function formatHeaderSectionName(
  sectionName: string | undefined,
  language: PaperLanguage
): string {
  const raw = (sectionName || "").trim();
  if (!raw || language === "EN") return raw;
  const bnLetters: Record<string, string> = { A: "ক", B: "খ", C: "গ", D: "ঘ" };
  const arLetters: Record<string, string> = { A: "أ", B: "ب", C: "ج", D: "د" };
  const upper = raw.toUpperCase();
  if (language === "BN" && bnLetters[upper]) return bnLetters[upper];
  if (language === "AR" && arLetters[upper]) return arLetters[upper];
  return language === "BN" ? toBanglaDigits(raw) : toArabicDigits(raw);
}

const DEFAULT_EXAM_TITLES: Record<PaperLanguage, string> = {
  EN: "Midterm Examination — 2027",
  BN: "অর্ধবার্ষিক পরীক্ষা — ২০২৭",
  AR: "امتحان منتصف الفصل الدراسي — ٢٠٢٧",
};

const DEFAULT_PAPER_TITLES: Record<PaperLanguage, string> = {
  EN: "Midterm Examination Paper 2027",
  BN: "অর্ধবার্ষিক পরীক্ষা প্রশ্নপত্র ২০২৭",
  AR: "امتحان منتصف الفصل الدراسي — ٢٠٢٧",
};

const DEFAULT_INSTRUCTIONS: Record<PaperLanguage, string[]> = {
  EN: [
    "Figures in the right margin indicate full marks.",
    "Answer all questions neatly and sequentially.",
  ],
  BN: [
    "প্রশ্নের ডানপাশে উল্লেখিত সংখ্যা প্রশ্নের পূর্ণমান নির্দেশ করে।",
    "সকল প্রশ্নের উত্তর স্পষ্টাক্ষরে লিখতে হবে।",
  ],
  AR: [
    "الأرقام الموجودة على الهامش تدل على الدرجة الكاملة.",
    "أجب عن جميع الأسئلة بخط واضح ومرتب.",
  ],
};

const DEFAULT_STUDENT_FIELDS: Record<PaperLanguage, string[]> = {
  EN: ["Student Name", "Roll No", "Reg. No"],
  BN: ["নাম", "রোল নং", "রেজিঃ নং"],
  AR: ["الاسم", "رقم الجلوس", "رقم التسجيل"],
};

function isOneOfDefaults(val: string, map: Record<PaperLanguage, string>): boolean {
  const norm = (val || "").trim();
  return !norm || Object.values(map).some((v) => v.trim() === norm);
}

function isOneOfArrayDefaults(
  val: string[],
  map: Record<PaperLanguage, string[]>
): boolean {
  if (!val.length) return true;
  const joined = val.join("|").trim();
  return Object.values(map).some((arr) => arr.join("|").trim() === joined);
}

/**
 * Produces synchronized patches when switching a paper's language (EN / BN / AR)
 * so fonts, RTL/LTR direction, option labels, default headings, and labels all switch together.
 */
export function buildLanguageSwitchUpdate(
  doc: QuestionPaperDocument,
  nextLanguage: PaperLanguage
): {
  metadataPatch: Partial<PaperMetadata>;
  layoutDefaultsPatch: Partial<PaperLayoutConfig["defaults"]>;
  headerBlocksPatch: HeaderBlock[];
  sectionsPatch: PaperSection[];
} {
  const isAr = nextLanguage === "AR";
  const isBn = nextLanguage === "BN";

  const metadataPatch: Partial<PaperMetadata> = {
    language: nextLanguage,
    ...(isOneOfDefaults(doc.metadata.title, DEFAULT_PAPER_TITLES)
      ? { title: DEFAULT_PAPER_TITLES[nextLanguage] }
      : {}),
    ...(isOneOfDefaults(doc.metadata.examTitle, DEFAULT_EXAM_TITLES)
      ? { examTitle: DEFAULT_EXAM_TITLES[nextLanguage] }
      : {}),
    ...(isOneOfArrayDefaults(doc.metadata.instructions, DEFAULT_INSTRUCTIONS)
      ? { instructions: DEFAULT_INSTRUCTIONS[nextLanguage] }
      : {}),
    ...(isOneOfArrayDefaults(doc.metadata.studentInfoFields, DEFAULT_STUDENT_FIELDS)
      ? { studentInfoFields: DEFAULT_STUDENT_FIELDS[nextLanguage] }
      : {}),
  };

  const layoutDefaultsPatch: Partial<PaperLayoutConfig["defaults"]> = {
    fontFamily: isAr ? "amiri" : isBn ? "noto-bengali" : "geist",
    fontSizePt: isAr ? 12 : 10.5,
    lineHeight: isAr ? 1.7 : 1.5,
    optionLabelStyle: isAr ? "ARABIC_ABJAD" : isBn ? "BANGLA_KA" : "UPPER_ALPHA",
    textDirection: isAr ? "rtl" : "ltr",
    questionTextAlign: isAr ? "right" : "left",
    stemAlign: isAr ? "right" : "left",
    optionTextAlign: isAr ? "right" : "left",
    instructionAlign: isAr ? "right" : "left",
    numberSuffix: isBn ? "।" : ".",
  };

  const headerBlocksPatch = doc.headerBlocks.map((block) => {
    if (
      block.type === "STUDENT_INFO_STRIP" ||
      block.type === "GENERAL_INSTRUCTIONS"
    ) {
      return { ...block, align: (isAr ? "right" : "left") as HeaderBlock["align"] };
    }
    if (block.type === "SET_CODE_BADGE") {
      return { ...block, align: (isAr ? "left" : "right") as HeaderBlock["align"] };
    }
    return block;
  });

  const sectionsPatch = doc.sections.map((section) => ({
    ...section,
    items: section.items.map((item) => {
      if (item.type === "CREATIVE" && item.creative) {
        const nextSubLabels = isAr
          ? ["أ", "ب", "ج", "د"]
          : isBn
          ? ["ক", "খ", "গ", "ঘ"]
          : ["a", "b", "c", "d"];
        return {
          ...item,
          creative: {
            ...item.creative,
            subLabelStyle: (isAr
              ? "ARABIC_ABJAD"
              : isBn
              ? "BANGLA_KA"
              : "LOWER_ALPHA") as NonNullable<typeof item.creative>["subLabelStyle"],
            subQuestions: item.creative.subQuestions.map((sub, idx) => ({
              ...sub,
              label: nextSubLabels[idx] || sub.label,
            })),
          },
        };
      }
      return item;
    }),
  }));

  return {
    metadataPatch,
    layoutDefaultsPatch,
    headerBlocksPatch,
    sectionsPatch,
  };
}
