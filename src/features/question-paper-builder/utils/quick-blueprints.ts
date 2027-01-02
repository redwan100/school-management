import { createBuilderId, createQuestionItem } from "../schemas/paper.schema";
import type { PaperLanguage, PaperSection } from "../types/paper.types";

export type GradeTier = "EARLY" | "PRIMARY" | "JUNIOR" | "SECONDARY" | "HIGHER";

export interface ClassPresetOption {
  label: string;
  bnLabel: string;
  arLabel: string;
  tier: GradeTier;
  gradeNumber: number; // 0 = KG/Nursery, 1..12 = Class 1..12
}

export const QUICK_CLASS_PRESETS: ClassPresetOption[] = [
  { label: "Nursery / KG", bnLabel: "নার্সারি / কেজি", arLabel: "التمهيدي", tier: "EARLY", gradeNumber: 0 },
  { label: "Class 1", bnLabel: "১ম শ্রেণি", arLabel: "الصف الأول", tier: "PRIMARY", gradeNumber: 1 },
  { label: "Class 2", bnLabel: "২য় শ্রেণি", arLabel: "الصف الثاني", tier: "PRIMARY", gradeNumber: 2 },
  { label: "Class 3", bnLabel: "৩য় শ্রেণি", arLabel: "الصف الثالث", tier: "PRIMARY", gradeNumber: 3 },
  { label: "Class 4", bnLabel: "৪র্থ শ্রেণি", arLabel: "الصف الرابع", tier: "PRIMARY", gradeNumber: 4 },
  { label: "Class 5", bnLabel: "৫ম শ্রেণি", arLabel: "الصف الخامس", tier: "PRIMARY", gradeNumber: 5 },
  { label: "Class 6", bnLabel: "৬ষ্ঠ শ্রেণি", arLabel: "الصف السادس", tier: "JUNIOR", gradeNumber: 6 },
  { label: "Class 7", bnLabel: "৭ম শ্রেণি", arLabel: "الصف السابع", tier: "JUNIOR", gradeNumber: 7 },
  { label: "Class 8", bnLabel: "৮ম শ্রেণি", arLabel: "الصف الثامن", tier: "JUNIOR", gradeNumber: 8 },
  { label: "Class 9", bnLabel: "৯ম শ্রেণি", arLabel: "الصف التاسع", tier: "SECONDARY", gradeNumber: 9 },
  { label: "Class 10", bnLabel: "১০ম শ্রেণি", arLabel: "الصف العاشر", tier: "SECONDARY", gradeNumber: 10 },
  { label: "Class 11", bnLabel: "১১শ শ্রেণি", arLabel: "الصف الحادي عشر", tier: "HIGHER", gradeNumber: 11 },
  { label: "Class 12", bnLabel: "১২শ শ্রেণি", arLabel: "الصف الثاني عشر", tier: "HIGHER", gradeNumber: 12 },
];

export interface QuickSubjectSuggestion {
  en: string;
  bn: string;
  ar?: string;
  defaultTopicEn: string;
  defaultTopicBn: string;
  defaultTopicAr?: string;
}

const ARABIC_COMMON_SUBJECTS: Record<GradeTier, QuickSubjectSuggestion[]> = {
  EARLY: [
    {
      en: "Arabic Alphabet & Qaidah",
      bn: "আরবি বর্ণমালা ও কায়দা",
      ar: "الحروف الهجائية والقاعدة",
      defaultTopicEn: "Huroof recognition, Harakat & simple joining",
      defaultTopicBn: "আরবি হরফ পরিচয়, হরকত ও সহজ শব্দ",
      defaultTopicAr: "الحروف الهجائية والحركات والكلمات البسيطة",
    },
  ],
  PRIMARY: [
    {
      en: "Arabic",
      bn: "আরবি",
      ar: "اللغة العربية",
      defaultTopicEn: "Vocabulary, Translation & Simple Arabic Sentences",
      defaultTopicBn: "শব্দার্থ, অনুবাদ ও সহজ বাক্য গঠন",
      defaultTopicAr: "المفردات والترجمة وتكوين الجمل المفيدة",
    },
    {
      en: "Quran Majeed & Tajweed",
      bn: "কুরআন মাজীদ ও তাজভীদ",
      ar: "القرآن الكريم والتجويد",
      defaultTopicEn: "Short Surahs, Makhraj & Tajweed rules",
      defaultTopicBn: "ছোট সূরা, মাখরাজ ও তাজভীদের নিয়ম",
      defaultTopicAr: "السور القصيرة ومخارج الحروف وأحكام التجويد",
    },
  ],
  JUNIOR: [
    {
      en: "Arabic",
      bn: "আরবি",
      ar: "اللغة العربية",
      defaultTopicEn: "Arabic Prose, Verb Conjugation & Translation",
      defaultTopicBn: "আরবি গদ্য, ক্রিয়ার রূপ ও অনুবাদ",
      defaultTopicAr: "النصوص العربية وتصريف الأفعال والترجمة",
    },
    {
      en: "Quran & Hadith",
      bn: "কুরআন ও হাদীস",
      ar: "القرآن الكريم والحديث",
      defaultTopicEn: "Selected Ayats, Hadith Meanings & Moral Lessons",
      defaultTopicBn: "নির্বাচিত আয়াত, হাদীস ও নৈতিক শিক্ষা",
      defaultTopicAr: "الآيات المختارة وشرح الأحاديث الشريفة",
    },
    {
      en: "Fiqh & Aqaid",
      bn: "আকাঈদ ও ফিকহ",
      ar: "العقيدة والفقه",
      defaultTopicEn: "Iman, Salah, Sawm & Cleanliness Rules",
      defaultTopicBn: "ঈমান, সালাত, সাওম ও তাহারাত",
      defaultTopicAr: "أركان الإيمان والطهارة والصلاة والصوم",
    },
  ],
  SECONDARY: [
    {
      en: "Arabic 1st Paper",
      bn: "আরবি ১ম পত্র",
      ar: "اللغة العربية الأولى",
      defaultTopicEn: "Comprehension Passage, Summary & Translation",
      defaultTopicBn: "অনুচ্ছেদ অনুধাবন, সারসংক্ষেপ ও অনুবাদ",
      defaultTopicAr: "فهم المقروء والترجمة والتعبير والإنشاء",
    },
    {
      en: "Arabic 2nd Paper (Nahw & Sarf)",
      bn: "আরবি ২য় পত্র (কাওয়াইদ)",
      ar: "اللغة العربية الثانية (النحو والصرف)",
      defaultTopicEn: "I'rab, Mubtada-Khabar, Fa'il-Maf'ul & Seeghah",
      defaultTopicBn: "ইরাব, মুবতাদা-খবর, ফায়েল-মাফউল ও সিগাহ",
      defaultTopicAr: "الإعراب والمبتدأ والخبر والفاعل والميزان الصرفي",
    },
    {
      en: "Hadith Sharif",
      bn: "হাদীস শরীফ",
      ar: "الحديث الشريف",
      defaultTopicEn: "Hadith Narration, Sanad-Matn & Commentary",
      defaultTopicBn: "হাদীসের অনুবাদ, সনদ-মতন ও ব্যাখ্যা",
      defaultTopicAr: "شرح الحديث الشريف وأصول الحديث",
    },
  ],
  HIGHER: [
    {
      en: "Arabic Literature & Grammar",
      bn: "আরবি সাহিত্য ও ব্যাকরণ",
      ar: "الأدب العربي والنحو",
      defaultTopicEn: "Classical Prose, Balaghat & Advanced Nahw",
      defaultTopicBn: "ধ্রুপদী গদ্য, বালাগাত ও উচ্চতর নাহু",
      defaultTopicAr: "الأدب العربي والبلاغة وقواعد النحو المتقدمة",
    },
    {
      en: "Tafsir & Usul al-Fiqh",
      bn: "তাফসীর ও উসূলুল ফিকহ",
      ar: "التفسير وأصول الفقه",
      defaultTopicEn: "Tafsir Methodology, Qiyas & Ijma",
      defaultTopicBn: "তাফসীরের মূলনীতি, কিয়াস ও ইজমা",
      defaultTopicAr: "مناهج المفسرين وأدلة الأحكام الشرعية",
    },
  ],
};

const SUBJECTS_BY_TIER: Record<GradeTier, QuickSubjectSuggestion[]> = {
  EARLY: [
    { en: "English Alphabet & Rhymes", bn: "ইংরেজি বর্ণমালা", defaultTopicEn: "Alphabets, Phonics & Word Recognition", defaultTopicBn: "বর্ণ পরিচয় ও শব্দ গঠন" },
    { en: "Bangla Bornomala", bn: "বাংলা বর্ণমালা", defaultTopicEn: "Bangla Vowels, Consonants & Simple Words", defaultTopicBn: "স্বরবর্ণ, ব্যঞ্জনবর্ণ ও সহজ শব্দ" },
    { en: "Number Fun & Counting", bn: "সংখ্যা ও গণনা", defaultTopicEn: "Counting 1-50, Missing Numbers & Shapes", defaultTopicBn: "১-৫০ গণনা ও সহজ যোগ" },
    { en: "General Knowledge", bn: "সাধারণ জ্ঞান", defaultTopicEn: "Fruits, Animals, Colors & Seasons", defaultTopicBn: "ফল, ফুল, পশুপাখি ও ঋতু" },
  ],
  PRIMARY: [
    { en: "English", bn: "ইংরেজি", defaultTopicEn: "Vocabulary, Sentence Making & Short Comprehension", defaultTopicBn: "শব্দার্থ, বাক্য গঠন ও সহজ গ্রামার" },
    { en: "Bangla", bn: "বাংলা", defaultTopicEn: "Word Meaning, Fill in the Blanks & Short Q&A", defaultTopicBn: "শব্দার্থ, শূন্যস্থান পূরণ ও সংক্ষিপ্ত প্রশ্ন" },
    { en: "Mathematics", bn: "গণিত", defaultTopicEn: "Addition, Subtraction, Multiplication & Word Problems", defaultTopicBn: "যোগ, বিয়োগ, গুণ, ভাগ ও কথার অংক" },
    { en: "Elementary Science", bn: "প্রাথমিক বিজ্ঞান", defaultTopicEn: "Living Things, Plants, Water & Healthy Habits", defaultTopicBn: "জীব ও জড়, উদ্ভিদ, পানি ও স্বাস্থ্যবিধি" },
    { en: "Islam & Moral Studies", bn: "ইসলাম ও নৈতিক শিক্ষা", defaultTopicEn: "Good Manners, Honesty & Basic Faith", defaultTopicBn: "আখলাক, সততা ও মৌলিক শিক্ষা" },
    { en: "Bangladesh & Global Studies", bn: "বাংলাদেশ ও বিশ্বপরিচয়", defaultTopicEn: "Our Family, School & National Symbols", defaultTopicBn: "পরিবার, সমাজ ও জাতীয় প্রতীক" },
  ],
  JUNIOR: [
    { en: "Mathematics", bn: "গণিত", defaultTopicEn: "Algebraic Expressions, Fractions, Geometry & Equations", defaultTopicBn: "বীজগাণিতিক রাশি, ভগ্নাংশ ও জ্যামিতি" },
    { en: "English 1st & Grammar", bn: "ইংরেজি", defaultTopicEn: "Grammar, Tense, Prepositions & Paragraph Writing", defaultTopicBn: "Grammar, Tense ও Paragraph" },
    { en: "Bangla", bn: "বাংলা", defaultTopicEn: "গদ্য, কবিতা, ব্যাকরণ ও সৃজনশীল প্রশ্ন", defaultTopicBn: "গদ্য, পদ্য ও বাংলা ব্যাকরণ" },
    { en: "General Science", bn: "সাধারণ বিজ্ঞান", defaultTopicEn: "Cells, Force, Energy, Matter & Environment", defaultTopicBn: "কোষ, বল, শক্তি ও পরিবেশ" },
    { en: "ICT", bn: "তথ্য ও যোগাযোগ প্রযুক্তি", defaultTopicEn: "Computer Hardware, Internet & Digital Safety", defaultTopicBn: "কম্পিউটার, ইন্টারনেট ও ডিজিটাল নিরাপত্তা" },
    { en: "History & Social Science", bn: "ইতিহাস ও সামাজিক বিজ্ঞান", defaultTopicEn: "Liberation War, Culture & Civics", defaultTopicBn: "মুক্তিযুদ্ধ, সংস্কৃতি ও নাগরিক জীবন" },
  ],
  SECONDARY: [
    { en: "Mathematics", bn: "সাধারণ গণিত", defaultTopicEn: "Quadratic Equations, Trigonometry & Mensuration", defaultTopicBn: "বীজগণিত, ত্রিকোণমিতি ও পরিমিতি" },
    { en: "Physics", bn: "পদার্থবিজ্ঞান", defaultTopicEn: "Motion, Force, Work-Energy & Optics", defaultTopicBn: "গতি, বল, কাজ-শক্তি ও আলোর প্রতিফলন" },
    { en: "Chemistry", bn: "রসায়ন", defaultTopicEn: "Atomic Structure, Chemical Bonding & Periodic Table", defaultTopicBn: "পরমাণুর গঠন, রাসায়নিক বন্ধন ও পর্যায় সারণি" },
    { en: "Biology", bn: "জীববিজ্ঞান", defaultTopicEn: "Cell Division, Photosynthesis & Human Physiology", defaultTopicBn: "কোষ বিভাজন, সালোকসংশ্লেষণ ও মানবদেহ" },
    { en: "English", bn: "ইংরেজি", defaultTopicEn: "Cloze Test, Narration, Voice & Essay Writing", defaultTopicBn: "Grammar, Narration ও Composition" },
    { en: "Bangla", bn: "বাংলা", defaultTopicEn: "সৃজনশীল প্রশ্ন (গদ্য ও পদ্য) এবং বহুনির্বাচনি", defaultTopicBn: "সৃজনশীল প্রশ্ন ও বাংলা ব্যাকরণ" },
    { en: "Accounting", bn: "হিসাববিজ্ঞান", defaultTopicEn: "Journal, Ledger, Trial Balance & Financial Statements", defaultTopicBn: "জাবেদা, খতিয়ান ও রেওয়ামিল" },
  ],
  HIGHER: [
    { en: "Higher Mathematics", bn: "উচ্চতর গণিত", defaultTopicEn: "Matrices, Calculus, Vectors & Probability", defaultTopicBn: "ম্যাট্রিক্স, ক্যালকুলাস ও ভেক্টর" },
    { en: "Physics", bn: "পদার্থবিজ্ঞান", defaultTopicEn: "Thermodynamics, Electrostatics & Current Electricity", defaultTopicBn: "তাপগতিবিদ্যা ও স্থির তড়িৎ" },
    { en: "Chemistry", bn: "রসায়ন", defaultTopicEn: "Organic Chemistry, Electrochemistry & Chemical Equilibrium", defaultTopicBn: "জৈব রসায়ন ও তড়িৎ রসায়ন" },
    { en: "Biology", bn: "জীববিজ্ঞান", defaultTopicEn: "Genetics, Biotechnology & Human Systems", defaultTopicBn: "জিনতত্ত্ব ও জৈবপ্রযুক্তি" },
    { en: "English", bn: "ইংরেজি", defaultTopicEn: "Reading Comprehension, Modifiers, Connectors & Report Writing", defaultTopicBn: "Comprehension, Modifiers ও Report" },
    { en: "History / Economics", bn: "ইতিহাস / অর্থনীতি", defaultTopicEn: "Emergence of Bangladesh, Demand-Supply & National Income", defaultTopicBn: "স্বাধীন বাংলাদেশের অভ্যুদয় ও জাতীয় আয়" },
  ],
};

export function getSubjectsForTier(tier: GradeTier): QuickSubjectSuggestion[] {
  const base = SUBJECTS_BY_TIER[tier] || SUBJECTS_BY_TIER.PRIMARY;
  const arabicExtras = ARABIC_COMMON_SUBJECTS[tier] || [];
  return [...base, ...arabicExtras];
}

export interface QuickExamCounts {
  mcq: number;
  short: number;
  long: number;
  creative: number;
  fillInBlanks: number;
  trueFalse: number;
  matching: number;
}

export interface QuickExamMarksPerType {
  mcq: number;
  short: number;
  long: number;
  creative: number;
  fillInBlanks: number;
  trueFalse: number;
  matching: number;
}

export interface ExamBlueprintPreset {
  id: string;
  name: string;
  subtitle: string;
  recommendedTiers: GradeTier[];
  durationMinutes: number;
  includeAnswerLines: boolean;
  counts: QuickExamCounts;
  marksPerType: QuickExamMarksPerType;
}

export const EXAM_BLUEPRINT_PRESETS: ExamBlueprintPreset[] = [
  {
    id: "primary-worksheet",
    name: "Primary Exam + Writing Lines",
    subtitle: "Class 1–5 friendly: Short Q, Blanks, True/False & Matching with answer space",
    recommendedTiers: ["EARLY", "PRIMARY"],
    durationMinutes: 60,
    includeAnswerLines: true,
    counts: {
      mcq: 0,
      short: 4,
      long: 0,
      creative: 0,
      fillInBlanks: 5,
      trueFalse: 5,
      matching: 1,
    },
    marksPerType: {
      mcq: 1,
      short: 2,
      long: 5,
      creative: 10,
      fillInBlanks: 1,
      trueFalse: 1,
      matching: 4,
    },
  },
  {
    id: "primary-mixed-test",
    name: "Primary Weekly / Monthly Test",
    subtitle: "Balanced mix of MCQ, Short Written & Fill in the Blanks (20 Marks)",
    recommendedTiers: ["EARLY", "PRIMARY"],
    durationMinutes: 40,
    includeAnswerLines: true,
    counts: {
      mcq: 6,
      short: 4,
      long: 0,
      creative: 0,
      fillInBlanks: 6,
      trueFalse: 0,
      matching: 0,
    },
    marksPerType: {
      mcq: 1,
      short: 2,
      long: 5,
      creative: 10,
      fillInBlanks: 1,
      trueFalse: 1,
      matching: 4,
    },
  },
  {
    id: "quick-quiz",
    name: "15-Min Express Quiz",
    subtitle: "Fast classroom quiz for any class: 10 MCQs + 3 Short Questions",
    recommendedTiers: ["EARLY", "PRIMARY", "JUNIOR", "SECONDARY", "HIGHER"],
    durationMinutes: 20,
    includeAnswerLines: false,
    counts: {
      mcq: 10,
      short: 3,
      long: 0,
      creative: 0,
      fillInBlanks: 0,
      trueFalse: 0,
      matching: 0,
    },
    marksPerType: {
      mcq: 1,
      short: 2,
      long: 5,
      creative: 10,
      fillInBlanks: 1,
      trueFalse: 1,
      matching: 4,
    },
  },
  {
    id: "board-standard",
    name: "High School Term / Board Mix",
    subtitle: "Class 6–10: 10 MCQs (2-Col) + 2 Creative CQs (ক-ঘ) + 4 Short Q",
    recommendedTiers: ["JUNIOR", "SECONDARY"],
    durationMinutes: 90,
    includeAnswerLines: false,
    counts: {
      mcq: 10,
      short: 4,
      long: 0,
      creative: 2,
      fillInBlanks: 0,
      trueFalse: 0,
      matching: 0,
    },
    marksPerType: {
      mcq: 1,
      short: 2,
      long: 5,
      creative: 10,
      fillInBlanks: 1,
      trueFalse: 1,
      matching: 4,
    },
  },
  {
    id: "college-full",
    name: "College / Senior Full Exam",
    subtitle: "Class 11–12: 15 MCQs + 3 Creative CQs + 2 Long Essay Questions",
    recommendedTiers: ["SECONDARY", "HIGHER"],
    durationMinutes: 120,
    includeAnswerLines: false,
    counts: {
      mcq: 15,
      short: 0,
      long: 2,
      creative: 3,
      fillInBlanks: 0,
      trueFalse: 0,
      matching: 0,
    },
    marksPerType: {
      mcq: 1,
      short: 2,
      long: 5,
      creative: 10,
      fillInBlanks: 1,
      trueFalse: 1,
      matching: 4,
    },
  },
];

export function getDefaultBlueprintForTier(tier: GradeTier): ExamBlueprintPreset {
  return (
    EXAM_BLUEPRINT_PRESETS.find((b) => b.recommendedTiers.includes(tier)) ||
    EXAM_BLUEPRINT_PRESETS[0]
  );
}

export function computeQuickBlueprintTotalMarks(
  counts: QuickExamCounts,
  marksPerType: QuickExamMarksPerType
): number {
  return (
    counts.mcq * marksPerType.mcq +
    counts.short * marksPerType.short +
    counts.long * marksPerType.long +
    counts.creative * marksPerType.creative +
    counts.fillInBlanks * marksPerType.fillInBlanks +
    counts.trueFalse * marksPerType.trueFalse +
    counts.matching * marksPerType.matching
  );
}

export function estimateRecommendedPages(counts: QuickExamCounts): number {
  const weighted =
    counts.mcq * 1.1 +
    counts.short * 1.4 +
    counts.long * 2.4 +
    counts.creative * 3.8 +
    counts.fillInBlanks * 0.9 +
    counts.trueFalse * 0.8 +
    counts.matching * 2.0;
  return weighted > 18 ? 2 : 1;
}

/**
 * Generates instant ready-to-edit skeleton sections in 0ms (no AI credits spent)
 * so teachers for Class 1-12 can immediately type or customize questions inside
 * formatted sections.
 */
export function buildInstantSkeletonSections(params: {
  language: PaperLanguage;
  counts: QuickExamCounts;
  marksPerType: QuickExamMarksPerType;
  includeAnswerLines: boolean;
}): PaperSection[] {
  const { language, counts, marksPerType, includeAnswerLines } = params;
  const isBn = language === "BN";
  const isAr = language === "AR";
  const sections: PaperSection[] = [];
  let secOrder = 0;

  const pushTypedSection = (
    titleEn: string,
    titleBn: string,
    titleAr: string,
    instEn: string,
    instBn: string,
    instAr: string,
    qType: Parameters<typeof createQuestionItem>[0],
    count: number,
    marksEach: number,
    cols: 1 | 2 = 1
  ) => {
    if (count <= 0) return;
    const items = Array.from({ length: count }, (_, idx) => {
      const q = createQuestionItem(qType, idx, language);
      if (qType === "CREATIVE" && q.creative && q.creative.subQuestions.length > 0) {
        q.marks = marksEach;
        if (marksEach !== 10) {
          const weights = [0.1, 0.2, 0.3, 0.4];
          let allocated = 0;
          q.creative.subQuestions = q.creative.subQuestions.map((sub, sIdx, arr) => {
            const nextMark =
              sIdx === arr.length - 1
                ? Math.max(0.5, Math.round((marksEach - allocated) * 100) / 100)
                : Math.max(0.5, Math.round(marksEach * (weights[sIdx] || 0.25) * 2) / 2);
            allocated += nextMark;
            return { ...sub, marks: nextMark };
          });
        }
      } else {
        q.marks = marksEach;
      }
      if ((qType === "SHORT_WRITTEN" || qType === "LONG_WRITTEN") && q.written) {
        q.written = {
          ...q.written,
          showAnswerLines: includeAnswerLines,
          lineCount: qType === "LONG_WRITTEN" ? 5 : 3,
        };
      }
      return q;
    });

    sections.push({
      id: createBuilderId("sec"),
      order: secOrder,
      title: isAr ? titleAr : isBn ? titleBn : titleEn,
      subtitle: "",
      instructions: isAr ? instAr : isBn ? instBn : instEn,
      columnCount: cols,
      columnGapMm: 7,
      columnDivider: false,
      columnDividerWidthPx: 1,
      columnDividerColor: "#cbd5e1",
      columnDividerStyle: "solid",
      headerBorderStyle: "none",
      headerBorderColor: "#cbd5e1",
      headerBorderWidthPx: 1,
      numberingMode: "RESTART_PER_SECTION",
      items,
    });
    secOrder += 1;
  };

  pushTypedSection(
    "Section A — Multiple Choice Questions (MCQ)",
    "ক বিভাগ — বহুনির্বাচনি প্রশ্ন (MCQ)",
    "القسم الأول — أسئلة الاختيار من متعدد",
    "Tick / choose the correct answer.",
    "সঠিক উত্তরটিতে টিক দাও।",
    "اختر الإجابة الصحيحة مما يلي:",
    "MCQ",
    counts.mcq,
    marksPerType.mcq,
    1
  );
  pushTypedSection(
    "Fill in the Blanks",
    "শূন্যস্থান পূরণ করো",
    "املأ الفراغات الآتية",
    "Write the appropriate word in each blank.",
    "উপযুক্ত শব্দ দিয়ে শূন্যস্থান পূরণ করো।",
    "املأ الفراغ بالكلمة المناسبة:",
    "FILL_IN_BLANKS",
    counts.fillInBlanks,
    marksPerType.fillInBlanks,
    1
  );
  pushTypedSection(
    "True or False",
    "সত্য অথবা মিথ্যা নির্ণয়",
    "ضع علامة صح (✓) أو خطأ (✗)",
    "Write True or False beside each statement.",
    "বাক্যটির পাশে সত্য বা মিথ্যা লেখো।",
    "بيّن الصواب والخطأ أمام كل عبارة:",
    "TRUE_FALSE",
    counts.trueFalse,
    marksPerType.trueFalse,
    1
  );
  pushTypedSection(
    "Match the Columns",
    "ডান ও বাম অংশ মেলাও",
    "صِل العمود (أ) بالعمود (ب)",
    "Match each item in Column A with Column B.",
    "বাম পাশের সাথে ডান পাশের অংশ মিল করো।",
    "صِل كل عبارة في العمود (أ) بما يناسبها في العمود (ب):",
    "MATCHING",
    counts.matching,
    marksPerType.matching,
    1
  );
  pushTypedSection(
    "Short Answer Questions",
    "সংক্ষিপ্ত প্রশ্ন",
    "الأسئلة القصيرة",
    "Answer the following questions briefly.",
    "নিচের প্রশ্নগুলোর সংক্ষিপ্ত উত্তর দাও।",
    "أجب عن الأسئلة الآتية باختصار:",
    "SHORT_WRITTEN",
    counts.short,
    marksPerType.short,
    1
  );
  pushTypedSection(
    "Creative / Structured Questions (CQ)",
    "সৃজনশীল প্রশ্ন",
    "الأسئلة الإنشائية والتركيبية",
    "Read the stem carefully and answer the sub-questions.",
    "উদ্দীপকটি পড়ে সংশ্লিষ্ট প্রশ্নগুলোর উত্তর দাও।",
    "اقرأ النص الآتي بعناية ثم أجب عن الأسئلة:",
    "CREATIVE",
    counts.creative,
    marksPerType.creative,
    1
  );
  pushTypedSection(
    "Long / Descriptive Questions",
    "রচনামূলক প্রশ্ন",
    "الأسئلة المقالية المفصلة",
    "Write detailed answers for the following questions.",
    "নিচের প্রশ্নগুলোর বিস্তারিত উত্তর লেখো।",
    "اشرح بالتفصيل ما يأتي:",
    "LONG_WRITTEN",
    counts.long,
    marksPerType.long,
    1
  );

  return sections;
}
