import {
  createBuilderId,
  createDefaultHeaderBlocks,
  createDefaultLayoutConfig,
} from "../schemas/paper.schema";
import { toArabicDigits, toBanglaDigits } from "./numbering";
import type {
  McqOptionLayout,
  OptionLabelStyle,
  OptionPunctuation,
  PaperLanguage,
  PaperSection,
  QuestionDifficulty,
  QuestionItem,
  QuestionPaperDocument,
  QuestionTableData,
  TypographyStyleConfig,
} from "../types/paper.types";

export interface ResearchedPaperTemplate {
  id: string;
  name: string;
  badge: string;
  classNumber: number; // 1..12 (0 for special multi-class layout templates)
  classLabel: string; // "Class 1" .. "Class 12" or "Class 5–8"
  gradeRange: string;
  subject: string;
  language: PaperLanguage;
  description: string;
  build: (schoolCtx: {
    schoolName?: string;
    schoolAddress?: string;
    schoolLogoUrl?: string | null;
    classId?: string;
    subjectId?: string;
  }) => QuestionPaperDocument;
}

interface SchoolCtx {
  schoolName?: string;
  schoolAddress?: string;
  schoolLogoUrl?: string | null;
  classId?: string;
  subjectId?: string;
}

function makeMcq(
  order: number,
  questionHtml: string,
  options: [string, string, string, string],
  correctIdx = 0,
  opts?: {
    marks?: number;
    inlineHeading?: string;
    statements?: string[];
    closingPromptHtml?: string;
    language?: PaperLanguage;
    circle4Col?: boolean;
  }
): QuestionItem {
  const isBn = opts?.language === "BN";
  return {
    id: createBuilderId("q"),
    order,
    type: "MCQ",
    questionHtml,
    marks: opts?.marks ?? 1,
    inlineSectionHeading: opts?.inlineHeading,
    inlineHeadingAlign: opts?.inlineHeading ? "center" : undefined,
    allowBreakInside: false,
    media: [],
    table: null,
    styleOverrides: opts?.circle4Col
      ? {
          mcqLayout: "4-col",
          optionLabelStyle: isBn ? "BANGLA_KA" : "UPPER_ALPHA",
          optionPunctuation: "CIRCLE",
        }
      : undefined,
    mcq: {
      allowMultipleCorrect: false,
      shuffleOptions: !opts?.statements?.length,
      ...(opts?.statements?.length
        ? {
            statementLabelStyle: "ROMAN" as OptionLabelStyle,
            statements: opts.statements.map((st) => ({
              id: createBuilderId("st"),
              textHtml: st,
            })),
            closingPromptHtml:
              opts.closingPromptHtml ||
              (isBn ? "নিচের কোনটি সঠিক?" : "Which of the following is correct?"),
          }
        : {}),
      options: options.map((txt, idx) => ({
        id: createBuilderId("opt"),
        textHtml: txt,
        isCorrect: idx === correctIdx,
      })),
    },
  };
}

function makeWritten(
  order: number,
  questionHtml: string,
  marks: number,
  options?: {
    long?: boolean;
    answerLines?: boolean;
    lineCount?: number;
    lineStyle?: "ruled" | "dotted" | "blank";
    inlineHeading?: string;
  }
): QuestionItem {
  return {
    id: createBuilderId("q"),
    order,
    type: options?.long ? "LONG_WRITTEN" : "SHORT_WRITTEN",
    questionHtml,
    marks,
    inlineSectionHeading: options?.inlineHeading,
    inlineHeadingAlign: options?.inlineHeading ? "center" : undefined,
    allowBreakInside: false,
    media: [],
    table: null,
    written: {
      showAnswerLines: Boolean(options?.answerLines),
      lineStyle: options?.lineStyle || "ruled",
      lineCount: options?.lineCount ?? (options?.long ? 5 : 3),
      blankSpaceMm: options?.long ? 20 : 12,
      lineColor: "#cbd5e1",
    },
  };
}

function makeBlanks(
  order: number,
  questionHtml: string,
  acceptedAnswers: string[],
  marks = 4,
  wordBank?: string[]
): QuestionItem {
  return {
    id: createBuilderId("q"),
    order,
    type: "FILL_IN_BLANKS",
    questionHtml,
    marks,
    allowBreakInside: false,
    media: [],
    table: null,
    fillInBlanks: {
      acceptedAnswers,
      showWordBank: Boolean(wordBank?.length),
      wordBank: wordBank || [],
    },
  };
}

function makeTf(order: number, questionHtml: string, correctValue: boolean, marks = 1): QuestionItem {
  return {
    id: createBuilderId("q"),
    order,
    type: "TRUE_FALSE",
    questionHtml,
    marks,
    allowBreakInside: false,
    media: [],
    table: null,
    trueFalse: { correctValue },
  };
}

function makeMatching(
  order: number,
  questionHtml: string,
  pairs: Array<[string, string]>,
  marks = 4,
  isBn = false
): QuestionItem {
  return {
    id: createBuilderId("q"),
    order,
    type: "MATCHING",
    questionHtml,
    marks,
    allowBreakInside: false,
    media: [],
    table: null,
    matching: {
      leftHeader: isBn ? "কলাম ক" : "Column A",
      rightHeader: isBn ? "কলাম খ" : "Column B",
      leftColumnWidthPct: 48,
      showBorders: true,
      borderColor: "#94a3b8",
      shuffleRightColumn: false,
      pairs: pairs.map(([leftHtml, rightHtml]) => ({
        id: createBuilderId("pair"),
        leftHtml,
        rightHtml,
      })),
    },
  };
}

function makeCreative(
  order: number,
  stemHtml: string,
  subQuestions: Array<{ label?: string; prompt: string; marks: number; answer?: string }>,
  opts?: {
    language?: PaperLanguage;
    subLabelStyle?: OptionLabelStyle;
    subLayout?: McqOptionLayout;
    subPunctuation?: OptionPunctuation;
    table?: QuestionTableData | null;
  }
): QuestionItem {
  const isBn = opts?.language === "BN";
  const labelStyle: OptionLabelStyle =
    opts?.subLabelStyle || (isBn ? "BANGLA_KA" : "LOWER_ALPHA");
  const defaultLabels =
    labelStyle === "BANGLA_KA"
      ? ["ক", "খ", "গ", "ঘ"]
      : ["a", "b", "c", "d"];
  const totalMarks = subQuestions.reduce((sum, s) => sum + s.marks, 0);

  return {
    id: createBuilderId("q"),
    order,
    type: "CREATIVE",
    stemHtml,
    questionHtml: stemHtml,
    marks: totalMarks,
    allowBreakInside: false,
    media: [],
    table: opts?.table || null,
    creative: {
      subLabelStyle: labelStyle,
      subLayout: opts?.subLayout || "1-col",
      subPunctuation: opts?.subPunctuation || "PAREN",
      subQuestions: subQuestions.map((s, idx) => ({
        id: createBuilderId("sub"),
        label: s.label || defaultLabels[idx] || String(idx + 1),
        promptHtml: s.prompt,
        marks: s.marks,
        answerHtml: s.answer || "",
      })),
    },
  };
}

function buildDoc(params: {
  ctx: SchoolCtx;
  title: string;
  examTitle: string;
  className: string;
  subjectName: string;
  language: PaperLanguage;
  difficulty: QuestionDifficulty;
  durationMinutes: number;
  instructions: string[];
  sections: PaperSection[];
  defaultsOverride?: Partial<TypographyStyleConfig>;
  pageCount?: number;
}): QuestionPaperDocument {
  const isBn = params.language === "BN";
  const isAr = params.language === "AR";
  const baseLayout = createDefaultLayoutConfig(
    params.language,
    params.ctx.schoolName,
    params.ctx.schoolLogoUrl
  );
  const computedMarks = params.sections.reduce(
    (s, sec) =>
      s + sec.items.reduce((qs, q) => qs + (Number(q.marks) || 0), 0),
    0
  );

  return {
    schemaVersion: "2.0",
    status: "DRAFT",
    metadata: {
      title: params.title,
      schoolName:
        params.ctx.schoolName ||
        (isAr
          ? "اسم المدرسة / المعهد"
          : isBn
          ? "প্রতিষ্ঠানের নাম"
          : "Institution Name"),
      schoolAddress:
        params.ctx.schoolAddress ||
        (isAr ? "عنوان المؤسسة" : isBn ? "ক্যাম্পাসের ঠিকানা" : "Campus Address"),
      schoolLogoUrl: params.ctx.schoolLogoUrl || null,
      examTitle: params.examTitle,
      classId: params.ctx.classId || "",
      className: params.className,
      subjectId: params.ctx.subjectId || "",
      subjectName: params.subjectName,
      examDate: "",
      durationMinutes: params.durationMinutes,
      targetFullMarks: Math.max(1, computedMarks),
      setCode: "A",
      showSetCode: true,
      language: params.language,
      difficulty: params.difficulty,
      instructions: params.instructions,
      studentInfoFields: isAr
        ? ["الاسم", "رقم الجلوس", "الشعبة"]
        : isBn
        ? ["নাম", "রোল নং", "শাখা"]
        : ["Student Name", "Roll No", "Section"],
    },
    layoutConfig: {
      ...baseLayout,
      pageCount: params.pageCount ?? 1,
      defaults: {
        ...baseLayout.defaults,
        ...(params.defaultsOverride || {}),
      },
    },
    headerBlocks: createDefaultHeaderBlocks().map((block) => {
      if (!isAr) return block;
      if (block.type === "STUDENT_INFO_STRIP" || block.type === "GENERAL_INSTRUCTIONS") {
        return { ...block, align: "right" };
      }
      if (block.type === "SET_CODE_BADGE") {
        return { ...block, align: "left" };
      }
      return block;
    }),
    sections: params.sections,
    updatedAtIso: new Date().toISOString(),
  };
}

function sec(
  order: number,
  title: string,
  items: QuestionItem[],
  opts?: Partial<PaperSection>
): PaperSection {
  return {
    id: createBuilderId("sec"),
    order,
    title,
    subtitle: opts?.subtitle || "",
    instructions: opts?.instructions || "",
    showHeader: opts?.showHeader ?? true,
    headerLayout: opts?.headerLayout || "split",
    showSectionMarks: opts?.showSectionMarks ?? true,
    sectionMarksLabel: opts?.sectionMarksLabel,
    showQuestionMarks: opts?.showQuestionMarks ?? true,
    columnCount: opts?.columnCount ?? 1,
    columnGapMm: 7,
    columnDivider: opts?.columnDivider ?? false,
    columnDividerWidthPx: opts?.columnDividerWidthPx ?? 1,
    columnDividerColor: "#cbd5e1",
    columnDividerStyle: "solid",
    headerBorderStyle: opts?.headerBorderStyle || "none",
    headerBorderColor: "#cbd5e1",
    headerBorderWidthPx: 1,
    numberingMode: opts?.numberingMode || "RESTART_PER_SECTION",
    items,
  };
}

// ==========================================
// DATA-DRIVEN SUBJECT BANKS BY CLASS LEVEL
// ==========================================

interface SubjectSeed {
  slug?: string;
  subject: string;
  language: PaperLanguage;
  badge: string;
  description: string;
  durationMinutes: number;
  sections: (classNum: number) => PaperSection[];
  defaultsOverride?: Partial<TypographyStyleConfig>;
  instructions?: string[];
}

function getPrimaryLowerSubjects(classNum: number): SubjectSeed[] {
  const levelWord = classNum === 1 ? "Basic (1-20 / Phonics)" : "Elementary (1-100 / Grammar)";
  return [
    {
      subject: "English",
      language: "EN",
      badge: `Class ${classNum} Primary`,
      durationMinutes: 60,
      description: `Phonics, word blanks with word bank, matching opposites, and guided writing lines (${levelWord}).`,
      sections: (cls) => [
        sec(0, "Section A — Vocabulary & Spelling", [
          makeBlanks(
            0,
            cls === 1
              ? "Fill in the missing vowels:\n1) C __ T (Cat)   2) D __ G (Dog)   3) S __ N (Sun)   4) B __ K (Book)"
              : "Use the word box to complete:\n1) The sky is ________.\n2) A bird can ________ high.",
            cls === 1 ? ["A", "O", "U", "OO"] : ["blue", "fly"],
            4,
            cls === 1 ? ["A", "O", "U", "OO"] : ["blue", "fly", "swim", "green"]
          ),
          makeMatching(
            1,
            "Match Column A with opposite/related words in Column B:",
            cls === 1
              ? [["Apple", "Fruit"], ["Rose", "Flower"], ["Tiger", "Animal"], ["Parrot", "Bird"]]
              : [["Hot", "Cold"], ["Big", "Small"], ["Day", "Night"], ["Happy", "Sad"]],
            4
          ),
        ]),
        sec(1, "Section B — Short Answer & Guided Writing", [
          makeWritten(
            0,
            cls === 1
              ? "Write the names of **4 fruits** and **2 flowers** cleanly below."
              : "Write 4 simple sentences about **My Pet** or **My School**.",
            6,
            { answerLines: true, lineCount: 4 }
          ),
          makeWritten(
            1,
            "Re-arrange the letters/words cleanly:\na) school / go / I / to   b) red / rose / The / is",
            4,
            { answerLines: true, lineCount: 2, lineStyle: "dotted" }
          ),
        ]),
      ],
    },
    {
      subject: "বাংলা",
      language: "BN",
      badge: `Class ${classNum} বাংলা`,
      durationMinutes: 60,
      description: "স্বরবর্ণ/ব্যঞ্জনবর্ণ, শূন্যস্থান পূরণ, ডান-বাম মেলানো এবং হাতের লেখার লাইনসহ সংক্ষিপ্ত প্রশ্ন।",
      sections: (cls) => [
        sec(0, "ক বিভাগ — শব্দ গঠন ও শূন্যস্থান পূরণ", [
          makeBlanks(
            0,
            cls === 1
              ? "শূন্যস্থান পূরণ করো:\n১) অ-তে অজগর ওই ________।\n২) আম ________ মিষ্টি ফল।"
              : "উপযুক্ত শব্দ দিয়ে শূন্যস্থান পূরণ করো:\n১) আমাদের মাতৃভাষা ________।\n২) সূর্য ________ দিকে ওঠে।",
            cls === 1 ? ["আসছে", "একটি"] : ["বাংলা", "পূর্ব"],
            4,
            cls === 1 ? ["আসছে", "একটি", "পাখি"] : ["বাংলা", "পূর্ব", "পশ্চিম"]
          ),
          makeMatching(
            1,
            "বাম পাশের শব্দের সাথে ডান পাশের অর্থ/শব্দ মেলাও:",
            [
              ["আম", "জাতীয় ফল / মিষ্টি ফল"],
              ["শাপলা", "জাতীয় ফুল"],
              ["দোয়েল", "জাতীয় পাখি"],
              ["রয়েল বেঙ্গল", "জাতীয় পশু"],
            ],
            4,
            true
          ),
        ]),
        sec(1, "খ বিভাগ — সংক্ষিপ্ত প্রশ্ন ও অনুচ্ছেদ", [
          makeWritten(
            0,
            cls === 1
              ? "যেকোনো ৫টি ফুল ও ৫টি ফলের নাম নিচের লাইনে লেখো।"
              : "‘আমাদের বিদ্যালয়’ সম্পর্কে ৪টি সুন্দর বাক্য লেখো।",
            6,
            { answerLines: true, lineCount: 4 }
          ),
        ]),
      ],
    },
    {
      subject: "Mathematics",
      language: "EN",
      badge: `Class ${classNum} Math`,
      durationMinutes: 60,
      description:
        classNum === 1
          ? "Counting, missing numbers, comparisons, and 1-digit addition/subtraction with writing boxes."
          : "Place value, 2-digit carry sums, multiplication tables, and 1-step word problems.",
      sections: (cls) => [
        sec(0, "Section A — Number Sense & Mental Math", [
          makeBlanks(
            0,
            cls === 1
              ? "Write the missing numbers:\n11, ____, 13, ____, 15, ____, 17, 18, ____, 20"
              : "Fill in the blanks:\na) 5 tens + 4 ones = ____   b) 8 × 5 = ____   c) 1 hour = ____ mins",
            cls === 1 ? ["12", "14", "16", "19"] : ["54", "40", "60"],
            4
          ),
          makeTf(0, cls === 1 ? "19 is smaller than 15." : "Every even number is divisible by 2.", cls !== 1, 2),
        ]),
        sec(1, "Section B — Sums & Word Problems", [
          makeCreative(
            0,
            "Solve the following sums cleanly:",
            cls === 1
              ? [
                  { label: "a", prompt: "$7 + 5 =$ ____", marks: 2, answer: "12" },
                  { label: "b", prompt: "$9 - 4 =$ ____", marks: 2, answer: "5" },
                  { label: "c", prompt: "$6 + 8 =$ ____", marks: 2, answer: "14" },
                  { label: "d", prompt: "$10 - 3 =$ ____", marks: 2, answer: "7" },
                ]
              : [
                  { label: "a", prompt: "$46 + 28 =$ ____", marks: 2, answer: "74" },
                  { label: "b", prompt: "$82 - 37 =$ ____", marks: 2, answer: "45" },
                  { label: "c", prompt: "$7 \\times 6 =$ ____", marks: 2, answer: "42" },
                  { label: "d", prompt: "$36 \\div 4 =$ ____", marks: 2, answer: "9" },
                ],
            { subLayout: "4-col", subPunctuation: "DOT" }
          ),
          makeWritten(
            1,
            cls === 1
              ? "Rina had 8 apples. Her mother gave her 5 more. How many apples does she have now?"
              : "A box holds 12 pencils. How many pencils are there in 6 such boxes?",
            6,
            { answerLines: true, lineCount: 4 }
          ),
        ]),
      ],
    },
    {
      subject: "Islam & Moral Studies",
      language: "BN",
      badge: `Class ${classNum} নৈতিক শিক্ষা`,
      durationMinutes: 45,
      description: "সত্য-মিথ্যা, ভালো অভ্যাস মেলানো এবং সহজ সংক্ষিপ্ত প্রশ্নপত্র।",
      sections: () => [
        sec(0, "ক বিভাগ — সঠিক উত্তর ও সত্য/মিথ্যা", [
          makeMcq(0, "কোন কাজ শুরু করার আগে কী বলতে হয়?", ["বিসমিল্লাহ", "আলহামদুলিল্লাহ", "মাশাআল্লাহ", "জাযাকাল্লাহ"], 0, { language: "BN" }),
          makeTf(1, "সদা সত্য কথা বলা একজন ভালো মানুষের গুণ।", true, 2),
        ]),
        sec(1, "খ বিভাগ — সংক্ষিপ্ত প্রশ্ন", [
          makeWritten(0, "বাবা-মায়ের সাথে কেমন ব্যবহার করতে হয়—দুটি বাক্যে লেখো।", 5, { answerLines: true, lineCount: 3 }),
        ]),
      ],
    },
  ];
}

function getPrimaryUpperSubjects(classNum: number): SubjectSeed[] {
  return [
    {
      subject: "English",
      language: "EN",
      badge: `Class ${classNum} Primary`,
      durationMinutes: 75,
      description: "Reading comprehension, articles & prepositions blanks, sentence correction, and guided paragraph writing.",
      sections: (cls) => [
        sec(0, "Section A — Reading & Grammar", [
          makeBlanks(
            0,
            "Fill in the blanks with correct articles (**a / an / the**):\n1) He is ________ honest boy.  2) ________ Padma is a big river.  3) I saw ________ bird.",
            ["an", "The", "a"],
            3,
            ["a", "an", "the"]
          ),
          makeMcq(
            1,
            cls === 5
              ? "Which sentence is in the Present Continuous Tense?"
              : "Which word is an adjective?",
            cls === 5
              ? ["She is reading a book.", "She reads a book.", "She read a book.", "She will read."]
              : ["Honest", "Run", "Slowly", "School"],
            0
          ),
          makeMatching(
            2,
            "Match Column A (Words) with Column B (Meanings):",
            [
              ["Famous", "Well known"],
              ["Brave", "Courageous"],
              ["Assist", "Help"],
              ["Protect", "Keep safe"],
            ],
            4
          ),
        ]),
        sec(1, "Section B — Short Q&A & Paragraph", [
          makeWritten(
            0,
            `Write a short paragraph on **${cls === 5 ? "My Aim in Life" : "A Rainy Day"}** (6–8 sentences).`,
            10,
            { long: true, answerLines: true, lineCount: 6 }
          ),
        ]),
      ],
    },
    {
      subject: "বাংলা",
      language: "BN",
      badge: `Class ${classNum} বাংলা`,
      durationMinutes: 75,
      description: "বহুনির্বাচনি, শব্দার্থ ও শূন্যস্থান পূরণ, যুক্তবর্ণ বিভাজন এবং অনুচ্ছেদ রচনা।",
      sections: (cls) => [
        sec(0, "ক বিভাগ — বহুনির্বাচনি ও ব্যাকরণ", [
          makeMcq(0, "‘স্বাধীনতা’ শব্দের বিপরীত শব্দ কোনটি?", ["পরাধীনতা", "মুক্তি", "বিজয়", "সংগ্রাম"], 0, { language: "BN" }),
          makeBlanks(
            1,
            "শূন্যস্থান পূরণ করো:\n১) ফেব্রুয়ারি মাসে ________ ভাষা আন্দোলন হয়।\n২) আমাদের দেশে ________ ঋতু আছে।",
            ["১৯৫২ সালে", "ছয়টি"],
            4
          ),
        ]),
        sec(1, "খ বিভাগ — সংক্ষিপ্ত ও রচনামূলক", [
          makeWritten(
            0,
            "নিচের যুক্তবর্ণগুলো ভেঙে একটি করে নতুন শব্দ গঠন করো: ক্ষ, জ্ঞ, ন্ত, ত্ত",
            4,
            { answerLines: true, lineCount: 3 }
          ),
          makeWritten(
            1,
            cls === 5
              ? "তোমার প্রিয় একটি বই সম্পর্কে একটি অনুচ্ছেদ লেখো।"
              : "‘বাংলাদেশের প্রকৃতি’ সম্পর্কে ৬টি বাক্য লেখো।",
            8,
            { long: true, answerLines: true, lineCount: 5 }
          ),
        ]),
      ],
    },
    {
      subject: "Mathematics",
      language: "EN",
      badge: `Class ${classNum} Math`,
      durationMinutes: 75,
      description: `Class ${classNum} arithmetic conversions, fractions (a/b), geometry perimeter sums, and word problems.`,
      sections: (cls) => [
        sec(0, "Section A — Objective & Conversions", [
          makeBlanks(
            0,
            cls === 5
              ? "1) 25% of 200 = ____   2) Average of 10, 20, 30 = ____   3) Ratio 6:10 simplest form = ____"
              : "1) 1 km = ____ m   2) 1 kg = ____ g   3) Perimeter of a square with side 6 cm = ____ cm",
            cls === 5 ? ["50", "20", "3:5"] : ["1000", "1000", "24"],
            6
          ),
        ]),
        sec(1, "Section B — Computation & Word Problems", [
          makeCreative(
            0,
            "Simplify and calculate the following:",
            cls === 3
              ? [
                  { label: "a", prompt: "1/2 + 1/4", marks: 2, answer: "3/4" },
                  { label: "b", prompt: "$345 \\times 8$", marks: 2, answer: "2760" },
                  { label: "c", prompt: "$648 \\div 6$", marks: 2, answer: "108" },
                  { label: "d", prompt: "$905 - 478$", marks: 2, answer: "427" },
                ]
              : [
                  { label: "a", prompt: "2/3 + 1/6", marks: 2, answer: "5/6" },
                  { label: "b", prompt: "5/8 - 1/4", marks: 2, answer: "3/8" },
                  { label: "c", prompt: "$125 \\times 24$", marks: 2, answer: "3000" },
                  { label: "d", prompt: "$15%$ of $400$", marks: 2, answer: "60" },
                ],
            { subLayout: "4-col", subPunctuation: "DOT" }
          ),
          makeWritten(
            1,
            "A rectangular garden is 18 m long and 12 m wide. Find its perimeter and area.",
            6,
            { answerLines: true, lineCount: 4 }
          ),
        ]),
      ],
    },
    {
      subject: "Elementary Science",
      language: "EN",
      badge: `Class ${classNum} Science`,
      durationMinutes: 60,
      description: "Living things, water cycle, matter states, and health MCQs + blanks + matching + short Q.",
      sections: () => [
        sec(0, "Section A — Objective Questions", [
          makeMcq(0, "Which gas do plants absorb during photosynthesis?", ["Carbon dioxide", "Oxygen", "Nitrogen", "Hydrogen"], 0),
          makeBlanks(1, "1) Water boils at ________ °C.\n2) The Earth revolves around the ________.", ["100", "Sun"], 4),
          makeTf(2, "Pure drinking water has no color or smell.", true, 2),
        ]),
        sec(1, "Section B — Short Answer Questions", [
          makeWritten(0, "Write three differences between **Living** and **Non-living** things.", 6, { answerLines: true, lineCount: 4 }),
        ]),
      ],
    },
    {
      subject: "Bangladesh & Global Studies",
      language: "BN",
      badge: `Class ${classNum} বিজিএস`,
      durationMinutes: 60,
      description: "বাংলাদেশের মানচিত্র, সমাজ, পরিবেশ এবং ঐতিহাসিক দিবস সংক্রান্ত প্রশ্নপত্র।",
      sections: () => [
        sec(0, "ক বিভাগ — বহুনির্বাচনি ও শূন্যস্থান", [
          makeMcq(0, "বাংলাদেশের স্বাধীনতা দিবস কবে?", ["২৬ মার্চ", "১৬ ডিসেম্বর", "২১ ফেব্রুয়ারি", "১৭ এপ্রিল"], 0, { language: "BN" }),
          makeBlanks(1, "১) বাংলাদেশের প্রধান অর্থকরী ফসল ________।\n২) সুন্দরবন বাংলাদেশের ________ অঞ্চলে অবস্থিত।", ["পাট", "দক্ষিণ-পশ্চিম"], 4),
        ]),
        sec(1, "খ বিভাগ — সংক্ষিপ্ত ও বর্ণনামূলক", [
          makeWritten(0, "একজন সুনাগরিকের ৪টি প্রধান দায়িত্ব ও কর্তব্য লেখো।", 6, { answerLines: true, lineCount: 4 }),
        ]),
      ],
    },
  ];
}

function getJuniorSubjects(classNum: number): SubjectSeed[] {
  return [
    {
      subject: "বাংলা",
      language: "BN",
      badge: `Class ${classNum} NCTB`,
      durationMinutes: 120,
      description: "সৃজনশীল (ক-ঘ), সাধারণ ও বহুপদী সমাপ্তিসূচক MCQ (i, ii, iii + বৃত্তাকার অপশন)।",
      sections: () => [
        sec(
          0,
          "ক বিভাগ — বহুনির্বাচনি প্রশ্ন",
          [
            makeMcq(0, "‘আমার পথ’ প্রবন্ধে লেখক কাকে নমস্কার জানিয়েছেন?", ["সত্যকে", "মিথ্যাকে", "অহংকারকে", "দাসত্বকে"], 0, { language: "BN", circle4Col: true }),
            makeMcq(
              1,
              "ভাষা আন্দোলনের চেতনায় জাগ্রত মানুষ—",
              ["i ও ii", "i ও iii", "ii ও iii", "i, ii ও iii"],
              0,
              {
                language: "BN",
                circle4Col: true,
                statements: ["মাতৃভাষাকে ভালোবাসে", "স্বাধীনতা ও সত্যের পক্ষে কথা বলে", "নিজস্ব ঐতিহ্য ভুলে যায়"],
                closingPromptHtml: "নিচের কোনটি সঠিক?",
              }
            ),
          ],
          { headerLayout: "centered-stacked", sectionMarksLabel: "মান—২", showQuestionMarks: false }
        ),
        sec(1, "খ বিভাগ — সৃজনশীল প্রশ্ন", [
          makeCreative(
            0,
            "রাফি পড়াশোনার পাশাপাশি বিদ্যালয়ের গ্রন্থাগার থেকে নিয়মিত বই সংগ্রহ করে পড়ে এবং সহপাঠীদের মাঝে জ্ঞান ছড়িয়ে দেয়।",
            [
              { prompt: "কোন ধরনের বই মানুষের মনকে প্রসারিত করে?", marks: 1 },
              { prompt: "‘বই পড়া’ জাতির উন্নতির সোপান কেন? ব্যাখ্যা করো।", marks: 2 },
              { prompt: "রাফির কর্মকাণ্ডে কোন মহান গুণটি ফুটে উঠেছে?", marks: 3 },
              { prompt: "বিদ্যালয়ে পাঠাভ্যাস গড়ে তুলতে রাফির ভূমিকা বিশ্লেষণ করো।", marks: 4 },
            ],
            { language: "BN" }
          ),
        ]),
      ],
    },
    {
      subject: "English",
      language: "EN",
      badge: `Class ${classNum} Grammar & Reading`,
      durationMinutes: 90,
      description: "Reading passage comprehension, cloze test with prepositions/articles, sentence changing & paragraph.",
      sections: (cls) => [
        sec(0, "Part A — Reading Comprehension", [
          makeCreative(
            0,
            "Clean environment and tree plantation protect us from climate change. Every student should plant at least two saplings each year and take care of them.",
            [
              { prompt: "Why should students plant trees?", marks: 2 },
              { prompt: "How does tree plantation fight climate change?", marks: 3 },
              { prompt: "Write a suitable title and 2-line summary.", marks: 3 },
            ]
          ),
        ]),
        sec(1, "Part B — Grammar & Writing", [
          makeBlanks(
            0,
            "Fill in the blanks with suitable prepositions:\nHe is fond ________ reading books and goes ________ school ________ foot.",
            ["of", "to", "on"],
            3
          ),
          makeWritten(
            1,
            `Change as directed:\na) She helps the poor. (Passive)  b) How sweet the mango is! (Assertive)  c) He is honest. (Negative)`,
            3
          ),
          makeWritten(
            2,
            `Write a paragraph on **Importance of Early Rising** (Class ${cls} standard, 120 words).`,
            8,
            { long: true }
          ),
        ]),
      ],
    },
    {
      subject: "Mathematics",
      language: "EN",
      badge: `Class ${classNum} Math`,
      durationMinutes: 120,
      description: "Algebraic expressions, rational fractions (a/b), geometry angles & creative problems.",
      sections: (cls) => [
        sec(0, "Section A — Objective & Short Calculations", [
          makeMcq(0, "What is the value of $(a + b)^2 - (a - b)^2$ ?", ["$4ab$", "$2ab$", "$a^2+b^2$", "$2(a^2+b^2)$"], 0),
          makeCreative(
            1,
            "Simplify the following expressions:",
            [
              { label: "a", prompt: "-18/30", marks: 1, answer: "-3/5" },
              { label: "b", prompt: "44/-72", marks: 1, answer: "-11/18" },
              { label: "c", prompt: "$(2x + 3)^2$", marks: 1, answer: "$4x^2+12x+9$" },
              { label: "d", prompt: "√(144)", marks: 1, answer: "12" },
            ],
            { subLayout: "4-col", subPunctuation: "DOT" }
          ),
        ]),
        sec(1, "Section B — Creative Structured Questions", [
          makeCreative(
            0,
            cls === 8
              ? "Given $x - 1/x = 4$, where $x \\neq 0$."
              : "In $\\triangle ABC$, $\\angle A = 60°$, $\\angle B = 50°$ and side $AB = 6\\text{ cm}$.",
            cls === 8
              ? [
                  { prompt: "Find the value of $x^2 + 1/x^2$.", marks: 2, answer: "18" },
                  { prompt: "Evaluate $x^3 - 1/x^3$.", marks: 4, answer: "76" },
                  { prompt: "Prove that $(x + 1/x)^2 = 20$.", marks: 4 },
                ]
              : [
                  { prompt: "Calculate $\\angle C$.", marks: 2, answer: "70°" },
                  { prompt: "Classify the triangle by sides and angles.", marks: 4 },
                  { prompt: "Draw the triangle cleanly and bisect $\\angle A$.", marks: 4 },
                ]
          ),
        ]),
      ],
    },
    {
      subject: "General Science",
      language: "EN",
      badge: `Class ${classNum} Science`,
      durationMinutes: 90,
      description: "Cells, energy, force, matter & circuits MCQs + structured CQs.",
      sections: () => [
        sec(0, "Section A — Multiple Choice Questions", [
          makeMcq(0, "Which organelle is called the powerhouse of a cell?", ["Mitochondria", "Nucleus", "Ribosome", "Golgi body"], 0),
          makeMcq(1, "What is the SI unit of Force?", ["Newton (N)", "Joule (J)", "Watt (W)", "Pascal (Pa)"], 0),
        ]),
        sec(1, "Section B — Structured Questions", [
          makeCreative(
            0,
            "An object of mass $5\\text{ kg}$ is lifted to a height of $10\\text{ m}$ ($g = 9.8\\text{ m/s}^2$).",
            [
              { prompt: "Define Potential Energy.", marks: 1 },
              { prompt: "Why is energy conserved during free fall?", marks: 2 },
              { prompt: "Calculate potential energy $E_p = mgh$.", marks: 3, answer: "490 J" },
              { prompt: "Compare kinetic and potential energy halfway down.", marks: 4 },
            ]
          ),
        ]),
      ],
    },
    {
      subject: "ICT",
      language: "EN",
      badge: `Class ${classNum} ICT`,
      durationMinutes: 60,
      description: "Hardware, spreadsheet formulas, internet safety & networking MCQs + short questions.",
      sections: () => [
        sec(0, "Section A — Objective Questions", [
          makeMcq(0, "Which of the following is an Input device?", ["Scanner", "Monitor", "Printer", "Speaker"], 0),
          makeMcq(1, "In MS Excel, every formula must begin with:", ["`=` sign", "`+` sign", "`#` sign", "`$` sign"], 0),
        ]),
        sec(1, "Section B — Short Answer Questions", [
          makeWritten(0, "Differentiate between **RAM** and **ROM** with two key points.", 4),
          makeWritten(1, "What is cyberbullying? Write three rules for safe internet usage.", 6),
        ]),
      ],
    },
  ];
}

function getSecondarySubjects(classNum: number): SubjectSeed[] {
  return [
    {
      subject: "বাংলা",
      language: "BN",
      badge: `Class ${classNum} SSC`,
      durationMinutes: 150,
      description: "বোর্ড স্ট্যান্ডার্ড বহুনির্বাচনি, বহুপদী সমাপ্তিসূচক (i, ii, iii + বৃত্তাকার অপশন) এবং সৃজনশীল (ক-ঘ)।",
      sections: () => [
        sec(
          0,
          "ক বিভাগ — বহুনির্বাচনি প্রশ্ন",
          [
            makeMcq(0, "‘কপোতাক্ষ নদ’ কোন ছন্দে রচিত সনেট?", ["অক্ষরবৃত্ত", "মাত্রাবৃত্ত", "স্বরবৃত্ত", "গদ্যছন্দ"], 0, { language: "BN", circle4Col: true }),
            makeMcq(
              1,
              "‘সুভা’ গল্পে প্রকৃতি সুভার ভাষা বুঝতে পারত, কারণ—",
              ["i ও ii", "i ও iii", "ii ও iii", "i, ii ও iii"],
              0,
              {
                language: "BN",
                circle4Col: true,
                statements: ["প্রকৃতি ছিল তার নীরব সঙ্গী", "সুভা নির্বাক হলেও অনুভূতিপ্রবণ", "গ্রামবাসীরা তাকে অবহেলা করত"],
                closingPromptHtml: "নিচের কোনটি সঠিক?",
              }
            ),
          ],
          { headerLayout: "centered-stacked", sectionMarksLabel: "মান—২", showQuestionMarks: false }
        ),
        sec(1, "খ বিভাগ — সৃজনশীল প্রশ্ন", [
          makeCreative(
            0,
            "রহিম মিয়া প্রবাসে থাকলেও জন্মভূমির নদীর পাড়, শৈশবের মেঠোপথ ও মায়ের স্নেহ কখনো ভুলতে পারেন না।",
            [
              { prompt: "মাইকেল মধুসূদন দত্তের জন্মস্থান কোথায়?", marks: 1 },
              { prompt: "‘সতত হে নদ তুমি পড় মোর মনে’—চরণটি ব্যাখ্যা করো।", marks: 2 },
              { prompt: "রহিম মিয়ার অনুভূতিতে কবির কোন ভাবনার প্রতিফলন ঘটেছে?", marks: 3 },
              { prompt: "দেশপ্রেম মানুষের শিকড়ের সাথে আবদ্ধ—উদ্দীপক ও কবিতার আলোকে বিশ্লেষণ করো।", marks: 4 },
            ],
            { language: "BN" }
          ),
        ]),
      ],
    },
    {
      subject: "English 1st & 2nd",
      language: "EN",
      badge: `Class ${classNum} SSC`,
      durationMinutes: 150,
      description: "Seen passage CQ, Grammar Cloze (Prepositions/Tag/Narration), and Formal Application/Email writing.",
      sections: () => [
        sec(0, "Part A — Reading & Grammar", [
          makeCreative(
            0,
            "21 February is observed as International Mother Language Day worldwide in tribute to the martyrs of 1952.",
            [
              { prompt: "Why is 21 February significant internationally?", marks: 2 },
              { prompt: "How did the Language Movement shape national identity?", marks: 4 },
            ]
          ),
          makeWritten(
            1,
            "Change the narrative style into Indirect Speech:\n\"Have you done your homework today?\" the teacher said to Tariq. \"Yes, sir,\" he replied.",
            5
          ),
        ]),
        sec(1, "Part B — Composition", [
          makeWritten(
            0,
            "Write an application to the Headmaster requesting permission to set up a **Science & Debating Club** in your school.",
            10,
            { long: true }
          ),
        ]),
      ],
    },
    {
      subject: "General Mathematics",
      language: "EN",
      badge: `Class ${classNum} SSC Math`,
      durationMinutes: 150,
      description: "Surds MCQ, Trigonometry Right-Triangle CQ (π, θ, √), and Grouped Frequency Statistics Table CQ.",
      sections: () => [
        sec(0, "Section A — Multiple Choice Questions", [
          makeMcq(0, "If $x = √5 + √3$, what is $1/x$ ?", ["$(√5 - √3)/2$", "√5 - √3", "$(√5 + √3)/2$", "$2(√5 - √3)$"], 0),
          makeMcq(1, "If $\\sin θ = 1/2$, what is $\\cos 2θ$ ?", ["1/2", "√3/2", "0", "1"], 0),
        ]),
        sec(1, "Section B — Trigonometry & Statistics CQs", [
          makeCreative(
            0,
            "In $\\triangle ABC$, $\\angle B = 90°$ and $\\tan θ = 3/4$ where $θ = \\angle C$.",
            [
              { prompt: "Calculate hypotenuse $AC$.", marks: 2, answer: "5" },
              { prompt: "Find the value of $\\dfrac{\\sin θ + \\cos θ}{\\sin θ - \\cos θ}$.", marks: 4, answer: "-7" },
              { prompt: "Prove that $\\sec^2 θ - \\tan^2 θ = 1$.", marks: 4 },
            ]
          ),
          makeCreative(
            1,
            "Observe the marks frequency distribution table below:",
            [
              { prompt: "Find the lower limit $L$ of the median class.", marks: 2 },
              { prompt: "Compute the arithmetic mean using shortcut formula $\\bar{x} = a + \\dfrac{\\sum f_i u_i}{N} \\times h$.", marks: 4 },
              { prompt: "Draw the Ogive curve cleanly.", marks: 4 },
            ],
            {
              table: {
                headers: ["Interval", "31-40", "41-50", "51-60", "61-70", "71-80"],
                rows: [["Freq ($f_i$)", "6", "8", "13", "10", "8"]],
                bordered: true,
                borderColor: "#334155",
              },
            }
          ),
        ]),
      ],
    },
    {
      subject: "Physics",
      language: "EN",
      badge: `Class ${classNum} SSC Sci`,
      durationMinutes: 120,
      description: "Motion/kinematics equations, Ohm's Law (Ω) circuits & kinetic energy numerical CQs.",
      sections: () => [
        sec(0, "Section A — Multiple Choice Questions", [
          makeMcq(0, "What is the SI unit of electrical resistance?", ["$\\Omega$ (Ohm)", "Volt (V)", "Ampere (A)", "Watt (W)"], 0),
          makeMcq(1, "Which formula represents Kinetic Energy?", ["1/2 mv^2", "mgh", "mv", "ma"], 0),
        ]),
        sec(1, "Section B — Numerical Creative Questions", [
          makeCreative(
            0,
            "A car of mass $1200\\text{ kg}$ starts from rest and reaches $20\\text{ m/s}$ in $8\\text{ s}$.",
            [
              { prompt: "Define uniform acceleration.", marks: 1 },
              { prompt: "Why is work a scalar quantity while force is a vector?", marks: 2 },
              { prompt: "Find the acceleration $a$ and applied force $F$.", marks: 3, answer: "$2.5\\text{ m/s}^2,\\; 3000\\text{ N}$" },
              { prompt: "Determine the distance covered and final kinetic energy.", marks: 4 },
            ]
          ),
        ]),
      ],
    },
    {
      subject: "Chemistry",
      language: "EN",
      badge: `Class ${classNum} SSC Sci`,
      durationMinutes: 120,
      description: "Periodic table trends, chemical reactions (⟶, ⇌, ΔH), mole stoichiometry & neutralization.",
      sections: () => [
        sec(0, "Section A — Multiple Choice Questions", [
          makeMcq(0, "What is the atomic number of Carbon ($^{12}_{6}\\text{C}$)?", ["6", "12", "14", "8"], 0),
          makeMcq(1, "In $\\text{H}_2\\text{SO}_4$, what is the oxidation number of Sulfur?", ["+6", "+4", "+2", "-2"], 0),
        ]),
        sec(1, "Section B — Creative Questions", [
          makeCreative(
            0,
            "$\\text{H}_2\\text{SO}_4 + 2\\text{NaOH} \\longrightarrow \\text{Na}_2\\text{SO}_4 + 2\\text{H}_2\\text{O}$ ($\\Delta H = -57.3\\text{ kJ}$)",
            [
              { prompt: "Define molarity.", marks: 1 },
              { prompt: "Explain why neutralization is exothermic.", marks: 2 },
              { prompt: "Calculate how many grams of $\\text{Na}_2\\text{SO}_4$ form from $40\\text{ g}$ $\\text{NaOH}$.", marks: 3, answer: "71 g" },
              { prompt: "Identify the limiting reactant if $49\\text{ g}$ acid reacts with $30\\text{ g}$ base.", marks: 4 },
            ]
          ),
        ]),
      ],
    },
    {
      subject: "Biology",
      language: "EN",
      badge: `Class ${classNum} SSC Sci`,
      durationMinutes: 120,
      description: "Mitosis/Meiosis cell division, photosynthesis, human heart & physiological CQs.",
      sections: () => [
        sec(0, "Section A — Multiple Choice Questions", [
          makeMcq(0, "In which stage of Mitosis do chromosomes align at the equatorial plate?", ["Metaphase", "Prophase", "Anaphase", "Telophase"], 0),
          makeMcq(1, "Where does the light reaction of photosynthesis occur?", ["Thylakoid / Grana", "Stroma", "Mitochondria", "Nucleolus"], 0),
        ]),
        sec(1, "Section B — Creative Questions", [
          makeCreative(
            0,
            "$6\\text{CO}_2 + 12\\text{H}_2\\text{O} \\xrightarrow{\\text{Light, Chlorophyll}} \\text{C}_6\\text{H}_{12}\\text{O}_6 + 6\\text{O}_2 + 6\\text{H}_2\\text{O}$",
            [
              { prompt: "What is photolysis?", marks: 1 },
              { prompt: "Why is photosynthesis essential for ecosystems?", marks: 2 },
              { prompt: "Describe the light-independent (Calvin) stage briefly.", marks: 3 },
              { prompt: "Analyze internal & external factors affecting photosynthesis rate.", marks: 4 },
            ]
          ),
        ]),
      ],
    },
    {
      subject: "Accounting",
      language: "EN",
      badge: `Class ${classNum} Commerce`,
      durationMinutes: 120,
      description: "Accounting equation ($A = L + E$), Journal entries, Ledger, and Trial Balance table CQ.",
      sections: () => [
        sec(0, "Section A — Multiple Choice Questions", [
          makeMcq(0, "Which side increases an Asset account?", ["Debit", "Credit", "Capital", "Liability"], 0),
          makeMcq(1, "Unearned revenue is classified as a:", ["Liability", "Asset", "Expense", "Equity"], 0),
        ]),
        sec(1, "Section B — Ledger & Trial Balance Problem", [
          makeCreative(
            0,
            "Mr. Karim started business on Jan 1 with Cash 50,000 Tk. Jan 5: Purchased goods for Cash 12,000 Tk. Jan 10: Sold goods for 18,000 Tk.",
            [
              { prompt: "Calculate opening Equity.", marks: 2, answer: "50,000 Tk" },
              { prompt: "Pass necessary Journal entries for Jan 1–10.", marks: 4 },
              { prompt: "Prepare the Cash Ledger & Trial Balance.", marks: 4 },
            ]
          ),
        ]),
      ],
    },
  ];
}

function getHigherSubjects(classNum: number): SubjectSeed[] {
  return [
    {
      subject: "Higher Mathematics",
      language: "EN",
      badge: `Class ${classNum} HSC`,
      durationMinutes: 150,
      description: "Matrices & Determinants, Limits, Differentiation (dy/dx), Definite Integrals (∫), and Vector Cross Products.",
      sections: () => [
        sec(0, "Section A — Multiple Choice Questions", [
          makeMcq(0, "What is the value of $\\lim_{x \\to 0} \\dfrac{\\sin 5x}{x}$ ?", ["5", "1", "0", "1/5"], 0),
          makeMcq(
            1,
            "For matrix $A = \\begin{pmatrix} 3 & 2 \\\\ 1 & 4 \\end{pmatrix}$, the determinant $|A|$ equals:",
            ["10", "14", "6", "-10"],
            0
          ),
        ]),
        sec(1, "Section B — Calculus, Matrix & Vector CQs", [
          makeCreative(
            0,
            "Given $f(x) = \\sin x$, $g(x) = e^{2x}$, and vectors $\\vec{A} = 2\\hat{i} + 3\\hat{j} - \\hat{k}$, $\\vec{B} = \\hat{i} - 2\\hat{j} + 4\\hat{k}$.",
            [
              { prompt: "Compute dot product $\\vec{A} \\cdot \\vec{B}$.", marks: 2, answer: "-8" },
              { prompt: "Find $\\dfrac{dy}{dx}$ for $y = e^{2x}\\sin x$.", marks: 4 },
              { prompt: "Evaluate $\\int_{0}^{\\pi/2} \\sin^2 x\\,dx$.", marks: 4, answer: "π/4" },
            ]
          ),
        ]),
      ],
    },
    {
      subject: "Physics",
      language: "EN",
      badge: `Class ${classNum} HSC Sci`,
      durationMinutes: 150,
      description: "Thermodynamics ($\Delta Q = \Delta U + \Delta W$), Vectors, Electrostatics & Gauss Law CQs.",
      sections: () => [
        sec(0, "Section A — Multiple Choice Questions", [
          makeMcq(0, "Which law expresses conservation of energy in thermodynamics?", ["First Law (ΔQ = ΔU + ΔW)", "Second Law", "Zeroth Law", "Boyle's Law"], 0),
          makeMcq(1, "SI unit of electric permittivity $\\varepsilon_0$ is:", ["$\\text{C}^2\\text{N}^{-1}\\text{m}^{-2}$", "$\\text{N}\\cdot\\text{m}$", "$\\text{J/K}$", "$\\Omega\\cdot\\text{m}$"], 0),
        ]),
        sec(1, "Section B — Structured Numerical CQ", [
          makeCreative(
            0,
            "$2\\text{ moles}$ of an ideal gas expands isothermally at $T = 300\\text{ K}$ from volume $V_1 = 2\\text{ L}$ to $V_2 = 6\\text{ L}$ ($R = 8.314\\text{ J mol}^{-1}\\text{K}^{-1}$).",
            [
              { prompt: "Define an isothermal process.", marks: 1 },
              { prompt: "Why is internal energy change $\\Delta U = 0$ in an ideal isothermal expansion?", marks: 2 },
              { prompt: "Compute work done $W = nRT\\ln(V_2/V_1)$.", marks: 3 },
              { prompt: "Compare isothermal vs adiabatic work output on a $P$-$V$ diagram.", marks: 4 },
            ]
          ),
        ]),
      ],
    },
    {
      subject: "Chemistry",
      language: "EN",
      badge: `Class ${classNum} HSC Sci`,
      durationMinutes: 150,
      description: "Chemical Equilibrium ($K_p/K_c$), Organic Reactions (Alkene/Alcohol), Buffer pH & Volumetric Analysis.",
      sections: () => [
        sec(0, "Section A — Multiple Choice Questions", [
          makeMcq(0, "Which reagent distinguishes aldehydes from ketones?", ["Tollen's Reagent", "Lucas Reagent", "Bayer's Reagent", "Grignard Reagent"], 0),
          makeMcq(1, "For $\\text{PCl}_5(g) \\rightleftharpoons \\text{PCl}_3(g) + \\text{Cl}_2(g)$, relation between $K_p$ and $K_c$ is:", ["$K_p = K_c(RT)$", "$K_p = K_c$", "$K_p = K_c(RT)^{-1}$", "$K_p = K_c(RT)^2$"], 0),
        ]),
        sec(1, "Section B — Equilibrium & Titration CQ", [
          makeCreative(
            0,
            "$25\\text{ mL}$ of $0.1\\text{ M}$ $\\text{CH}_3\\text{COOH}$ ($K_a = 1.8 \\times 10^{-5}$) is titrated with $0.1\\text{ M}$ $\\text{NaOH}$.",
            [
              { prompt: "What is an acidic buffer solution?", marks: 1 },
              { prompt: "Why does $\\text{CH}_3\\text{COONa}$ undergo hydrolysis?", marks: 2 },
              { prompt: "Calculate initial $\\text{pH}$ of the acetic acid solution.", marks: 3 },
              { prompt: "Explain choice of Phenolphthalein indicator using titration curve.", marks: 4 },
            ]
          ),
        ]),
      ],
    },
    {
      subject: "Biology",
      language: "EN",
      badge: `Class ${classNum} HSC Sci`,
      durationMinutes: 150,
      description: "DNA Replication, Genetic Code, Mendelian Ratios & Human Respiratory/Circulatory Physiology.",
      sections: () => [
        sec(0, "Section A — Multiple Choice Questions", [
          makeMcq(0, "Which enzyme unwinds the DNA double helix during replication?", ["Helicase", "DNA Polymerase", "Ligase", "Primase"], 0),
          makeMcq(1, "In Mendel's dihybrid cross, the phenotypic ratio is:", ["9:3:3:1", "3:1", "1:2:1", "1:1"], 0),
        ]),
        sec(1, "Section B — Genetics & Physiology CQ", [
          makeCreative(
            0,
            "During protein synthesis, mRNA codons pair with complementary tRNA anticodons inside ribosomes.",
            [
              { prompt: "Write the start codon on mRNA.", marks: 1, answer: "AUG" },
              { prompt: "Distinguish between Transcription and Translation.", marks: 2 },
              { prompt: "Describe the steps of mRNA transcription in eukaryotes.", marks: 3 },
              { prompt: "Evaluate how point mutation alters polypeptide function.", marks: 4 },
            ]
          ),
        ]),
      ],
    },
    {
      subject: "ICT",
      language: "EN",
      badge: `Class ${classNum} HSC ICT`,
      durationMinutes: 120,
      description: "Number System Conversions (Binary/Octal/Hex), Logic Gates (NAND/XOR), HTML Tables & C Loops.",
      sections: () => [
        sec(0, "Section A — Objective Questions", [
          makeMcq(0, "What is the decimal equivalent of binary $(10110)_2$ ?", ["22", "20", "24", "18"], 0),
          makeMcq(1, "Which logic gate is known as a Universal Gate?", ["NAND & NOR", "AND", "OR", "XOR"], 0),
        ]),
        sec(1, "Section B — Logic Gates & C Programming CQ", [
          makeCreative(
            0,
            "Consider numbers $X = (45)_{10}$ and $Y = (2A)_{16}$.",
            [
              { prompt: "What is ASCII code?", marks: 1 },
              { prompt: "Why is Unicode preferred over ASCII globally?", marks: 2 },
              { prompt: "Convert $X$ to Binary and calculate $X + Y$ in Binary using 2's complement.", marks: 3 },
              { prompt: "Write a C program using a `for` loop to sum $1 + 2 + 3 + ... + N$.", marks: 4 },
            ]
          ),
        ]),
      ],
    },
    {
      subject: "English",
      language: "EN",
      badge: `Class ${classNum} HSC`,
      durationMinutes: 150,
      description: "Flow-chart reading summary, Modifiers & Connectors grammar drills, and Report / Formal Email writing.",
      sections: () => [
        sec(0, "Part A — Reading & Modifiers", [
          makeWritten(
            0,
            "Read the text and fill blanks using **Pre-modifiers & Post-modifiers**:\nBangladesh is a (a) ________ (pre-modify noun) country. Its people work (b) ________ (post-modify verb) for progress.",
            5
          ),
        ]),
        sec(1, "Part B — Report / Formal Writing", [
          makeWritten(
            0,
            "Write a formal report for a national daily on **Price Hike of Essential Commodities** (or Impact of AI in Education).",
            10,
            { long: true }
          ),
        ]),
      ],
    },
    {
      subject: "বাংলা",
      language: "BN",
      badge: `Class ${classNum} এইচএসসি`,
      durationMinutes: 150,
      description: "উচ্চমাধ্যমিক মানের বহুপদী MCQ, অপরিচিতা/বিদ্রোহী/সোনার তরী সৃজনশীল এবং বাংলা বানান/ব্যাকরণ।",
      sections: () => [
        sec(
          0,
          "ক বিভাগ — বহুনির্বাচনি প্রশ্ন",
          [
            makeMcq(
              0,
              "কন্যার রূপ-গুণের বর্ণনায় বিনুদাদা বলেছিলেন—",
              ["i ও ii", "i ও iii", "ii ও iii", "i, ii ও iii"],
              1,
              {
                language: "BN",
                circle4Col: true,
                statements: ["মন্দ নয় হে!", "খাঁটি সোনা বটে!", "খাঁটি সোনা হে!"],
                closingPromptHtml: "নিচের কোনটি সঠিক?",
              }
            ),
          ],
          { headerLayout: "centered-stacked", sectionMarksLabel: "মান—১", showQuestionMarks: false }
        ),
        sec(1, "খ বিভাগ — সৃজনশীল প্রশ্ন", [
          makeCreative(
            0,
            "অনুপমের মামা বিয়ের আসরে স্বর্ণালংকারের ওজন যাচাই করতে স্যাকরা নিয়ে বসায় শম্ভুনাথ সেন কন্যাদান থেকে বিরত থাকেন।",
            [
              { prompt: "‘অপরিচিতা’ গল্পে কল্যাণীর পিতার নাম কী?", marks: 1, answer: "শম্ভুনাথ সেন" },
              { prompt: "‘পুরুষের মতো পুরুষ’ বলতে কাকে এবং কেন বোঝানো হয়েছে?", marks: 2 },
              { prompt: "উদ্দীপকের ঘটনায় যৌতুক প্রথার কোন রূপ প্রকাশিত হয়েছে?", marks: 3 },
              { prompt: "শম্ভুনাথ সেনের প্রতিবাদী চরিত্র বাংলা সাহিত্যে অনন্য—বিশ্লেষণ করো।", marks: 4 },
            ],
            { language: "BN" }
          ),
        ]),
      ],
    },
  ];
}

function getArabicSubjectsForClass(classNum: number): SubjectSeed[] {
  const isLower = classNum <= 5;
  const isJunior = classNum >= 6 && classNum <= 8;

  const list: SubjectSeed[] = [
    {
      slug: "arabic-language",
      subject: "اللغة العربية (Arabic)",
      language: "AR",
      badge: isLower
        ? "العربية الابتدائية"
        : isJunior
        ? "العربية المتوسطة"
        : "العربية والنحو",
      description: isLower
        ? "Arabic vocabulary, fill-in-the-blanks, True/False, matching, and short sentences with tashkeel & RTL layout."
        : "Reading comprehension, Arabic grammar (Nahw & Sarf), MCQ (أ/ب/ج/د), and structured essay questions in full RTL.",
      durationMinutes: isLower ? 60 : 120,
      sections: () =>
        isLower
          ? [
              sec(0, "القسم الأول — الفهم والمفردات", [
                makeWritten(0, "اكتب معاني الكلمات الآتية: (قَلَمٌ، كِتَابٌ، مَدْرَسَةٌ، بَيْتٌ)", 4),
                makeBlanks(1, "املأ الفراغ بالكلمة المناسبة: الصِّدْقُ ________ وَالْكَذِبُ مَهْلَكَةٌ.", ["مَنْجَاةٌ"], 2),
                makeTf(2, "العِلْمُ نُورٌ وَالْجَهْلُ ظُلْمَةٌ.", true, 1),
                makeMatching(
                  3,
                  "صِلِ الْكَلِمَةَ بِمَعْنَاهَا الصَّحِيحِ:",
                  [
                    ["شَمْسٌ", "সূর্য"],
                    ["قَمَرٌ", "চাঁদ"],
                    ["مَاءٌ", "পানি"],
                  ],
                  3
                ),
              ]),
              sec(1, "القسم الثاني — الاختيار من متعدد", [
                makeMcq(0, "مَا جَمْعُ كَلِمَةِ «كِتَابٌ»؟", ["كُتُبٌ", "كَاتِبٌ", "مَكْتَبٌ", "كِتَابَةٌ"], 0, { language: "AR" }),
                makeMcq(1, "أَيُّ كَلِمَةٍ تَدُلُّ عَلَى الْفِعْلِ؟", ["ذَهَبَ", "بَيْتٌ", "مَسْجِدٌ", "قَلَمٌ"], 0, { language: "AR" }),
              ]),
            ]
          : [
              sec(0, "القسم الأول — الفهم والنصوص", [
                makeCreative(
                  0,
                  "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ — إِنَّ طَلَبَ الْعِلْمِ فَرِيضَةٌ عَلَى كُلِّ مُسْلِمٍ، وَبِالْعِلْمِ تَرْتَقِي الْأُمَمُ وَتَزْدَهِرُ الْحَضَارَاتُ.",
                  [
                    { label: "أ", prompt: "ما حُكْمُ طَلَبِ الْعِلْمِ في الإِسْلَامِ؟", marks: 2 },
                    { label: "ب", prompt: "ترجم الْعِبَارَةَ السَّابِقَةَ إِلى اللُّغَةِ الْبَنْغَالِيَّةِ.", marks: 4 },
                    { label: "ج", prompt: "أَعْرِبْ مَا تَحْتَهُ خَطٌّ: «طَلَبَ الْعِلْمِ».", marks: 4 },
                  ],
                  { language: "AR", subLabelStyle: "ARABIC_ABJAD" }
                ),
                makeWritten(1, "كَـوِّنْ ثَلَاثَ جُمَلٍ مُفِيدَةٍ بِاسْتِخْدَامِ: (الْجُهْدُ، النَّجَاحُ، الأَخْلَاقُ).", 6),
              ]),
              sec(1, "القسم الثاني — القواعد والاختيار من متعدد", [
                makeMcq(0, "الْفَاعِلُ دَائِمًا يَكُونُ:", ["مَرْفُوعًا", "مَنْصُوبًا", "مَجْرُورًا", "مَجْزُومًا"], 0, { language: "AR" }),
                makeMcq(1, "«يَكْتُبُ» فِعْلٌ:", ["مُضَارِعٌ", "مَاضٍ", "أَمْرٌ", "نَهْيٌ"], 0, { language: "AR" }),
                makeMcq(2, "عَلَامَةُ جَزْمِ الْفِعْلِ الصَّحِيحِ الآخِرِ هِيَ:", ["السُّكُونُ", "الْفَتْحَةُ", "الْكَسْرَةُ", "الضَّمَّةُ"], 0, { language: "AR" }),
              ]),
            ],
    },
    {
      slug: "quran-tajweed",
      subject: "القرآن الكريم والتجويد (Quran & Tajweed)",
      language: "AR",
      badge: "القرآن والتجويد",
      description:
        "Quranic Ayah comprehension, Tajweed rules (Idgham, Ikhfa, Madd), Surah memorization prompts & RTL MCQ.",
      durationMinutes: 90,
      sections: () => [
        sec(0, "القسم الأول — التلاوة والتجويد", [
          makeCreative(
            0,
            "﴿ اقْرَأْ بِاسْمِ رَبِّكَ الَّذِي خَلَقَ ۝ خَلَقَ الْإِنسَانَ مِنْ عَلَقٍ ۝ ﴾",
            [
              { label: "أ", prompt: "مِنْ أَيِّ سُورَةٍ هَاتَانِ الآيَتَانِ؟", marks: 2 },
              { label: "ب", prompt: "اذْكُرْ مَعْنَى «عَلَقٍ» وَتَرْجِمِ الآيَتَيْنِ.", marks: 4 },
              { label: "ج", prompt: "بَيِّنْ أَهَمِّيَّةَ الْقِرَاءَةِ وَالْكِتَابَةِ فِي ضَوْءِ الآيَةِ.", marks: 4 },
            ],
            { language: "AR", subLabelStyle: "ARABIC_ABJAD" }
          ),
        ]),
        sec(1, "القسم الثاني — أحكام التجويد (الاختيار من متعدد)", [
          makeMcq(0, "عَدَدُ حُرُوفِ الإِظْهَارِ الْحَلْقِيِّ:", ["٦", "٤", "١٥", "٢"], 0, { language: "AR" }),
          makeMcq(1, "حُرُوفُ الْقَلْقَلَةِ مَجْمُوعَةٌ فِي كَلِمَةِ:", ["قُطْبُ جَدٍّ", "يَرْمَلُونَ", "أَبْجَدْ", "حُطِّي"], 0, { language: "AR" }),
        ]),
      ],
    },
  ];

  if (classNum >= 6) {
    list.push({
      slug: "hadith-fiqh",
      subject: "الحديث والفقه (Hadith & Fiqh)",
      language: "AR",
      badge: "الحديث والفقه",
      description:
        "Hadith Sanad/Matn questions, Fiqh rulings (Taharah, Salah, Zakah), and Arabic MCQs ready for Madrasa exams.",
      durationMinutes: 90,
      sections: () => [
        sec(0, "القسم الأول — الحديث الشريف", [
          makeWritten(
            0,
            "قَالَ رَسُولُ اللَّهِ ﷺ: «إِنَّمَا الأَعْمَالُ بِالنِّيَّاتِ» — اشْرَحِ الْحَدِيثَ الشَّرِيفَ مَعَ بَيَانِ أَهَمِّيَّةِ الإِخْلَاصِ.",
            6
          ),
          makeWritten(1, "اذْكُرْ فَرَائِضَ الْوُضُوءِ وَشُرُوطَ الصَّلَاةِ.", 6),
        ]),
        sec(1, "القسم الثاني — الأسئلة الموضوعية", [
          makeMcq(0, "عَدَدُ أَرْكَانِ الإِسْلَامِ:", ["٥", "٤", "٦", "٣"], 0, { language: "AR" }),
          makeMcq(1, "حُكْمُ صَلَاةِ الْجُمُعَةِ عَلَى الرِّجَالِ الْمُكَلَّفِينَ:", ["فَرْضُ عَيْنٍ", "سُنَّةٌ", "مُسْتَحَبٌّ", "مُبَاحٌ"], 0, { language: "AR" }),
        ]),
      ],
    });
  }

  return list;
}

function generateClass1To12Templates(): ResearchedPaperTemplate[] {
  const list: ResearchedPaperTemplate[] = [];

  for (let cls = 1; cls <= 12; cls += 1) {
    const baseSeeds =
      cls <= 2
        ? getPrimaryLowerSubjects(cls)
        : cls <= 5
        ? getPrimaryUpperSubjects(cls)
        : cls <= 8
        ? getJuniorSubjects(cls)
        : cls <= 10
        ? getSecondarySubjects(cls)
        : getHigherSubjects(cls);
    const seeds = [...baseSeeds, ...getArabicSubjectsForClass(cls)];

    seeds.forEach((seed) => {
      const slug =
        seed.slug || seed.subject.toLowerCase().replace(/[^a-z0-9]+/g, "-");
      const isBn = seed.language === "BN";
      const isAr = seed.language === "AR";
      const bnCls = toBanglaDigits(cls);
      const arCls = toArabicDigits(cls);
      list.push({
        id: `cls-${cls}-${slug}`,
        name: `Class ${cls} — ${seed.subject}`,
        badge: seed.badge,
        classNumber: cls,
        classLabel: `Class ${cls}`,
        gradeRange: `Class ${cls}`,
        subject: seed.subject,
        language: seed.language,
        description: seed.description,
        build: (ctx) =>
          buildDoc({
            ctx,
            title: isAr
              ? `الصف ${arCls} — ${seed.subject}`
              : isBn
              ? `শ্রেণি ${bnCls} — ${seed.subject} প্রশ্নপত্র`
              : `Class ${cls} ${seed.subject} Examination Paper`,
            examTitle: isAr
              ? `الامتحان الفصلي — ${seed.subject} (الصف ${arCls})`
              : isBn
              ? `মূল্যায়ন পরীক্ষা — ${seed.subject} (শ্রেণি ${bnCls})`
              : `Term Examination — ${seed.subject} (Class ${cls})`,
            className: isAr ? `الصف ${arCls}` : isBn ? `শ্রেণি ${bnCls}` : `Class ${cls}`,
            subjectName: seed.subject,
            language: seed.language,
            difficulty: cls <= 5 ? "EASY" : cls <= 8 ? "MEDIUM" : "HARD",
            durationMinutes: seed.durationMinutes,
            instructions:
              seed.instructions ||
              (isAr
                ? [
                    "الأرقام الموجودة على الهامش تدل على الدرجة الكاملة.",
                    "أجب عن جميع الأسئلة بخط واضح ومرتب.",
                  ]
                : isBn
                ? [
                    "ডানপাশের সংখ্যা প্রশ্নের পূর্ণমান নির্দেশ করে।",
                    "সকল প্রশ্নের উত্তর স্পষ্টাক্ষরে লিখতে হবে।",
                  ]
                : [
                    "Figures in the right margin indicate full marks.",
                    "Answer all questions neatly and sequentially.",
                  ]),
            sections: seed.sections(cls),
            defaultsOverride: seed.defaultsOverride,
          }),
      });
    });
  }

  return list;
}

const SPECIAL_LAYOUT_TEMPLATES: ResearchedPaperTemplate[] = [
  {
    id: "freeform-rational-fractions",
    name: "Freeform Math Fractions & Mixed Flow",
    badge: "Mixed Layout Preset",
    classNumber: 0,
    classLabel: "Special Layout",
    gradeRange: "Class 5 – 8",
    subject: "Mathematics",
    language: "EN",
    description:
      "Continuous Q1–Q6 numbering across True/False, centered 'Multiple Choice (Q.3 to Q.4)', column-flow a/b/c/d MCQs, and 4-column stacked fractions.",
    build: (ctx) =>
      buildDoc({
        ctx,
        title: "Mathematics Mixed Worksheet — Rational Numbers",
        examTitle: "Mathematics Class Worksheet — Rational Numbers",
        className: "Class 7",
        subjectName: "Mathematics",
        language: "EN",
        difficulty: "MEDIUM",
        durationMinutes: 45,
        instructions: ["Show steps neatly wherever necessary."],
        defaultsOverride: {
          mcqLayout: "2-col",
          mcqColumnFlow: "col",
          optionLabelStyle: "LOWER_ALPHA",
          optionPunctuation: "DOT",
          numberPrefix: "",
          numberSuffix: ".",
        },
        sections: [
          sec(
            0,
            "Mathematics Mixed Worksheet",
            [
              makeTf(0, "24/44 is equivalent to 2/4", false, 1),
              makeTf(
                1,
                "The rational numbers -9/7 and 7/2 are on opposite sides of zero on the number line.",
                true,
                1
              ),
              makeMcq(
                2,
                "Which of the following is not equivalent to 3/7 ?",
                ["-15/35", "15/35", "6/14", "-9/21"],
                0,
                { inlineHeading: "Multiple Choice (Q.3 to Q.4)" }
              ),
              makeMcq(3, "The reciprocal of -1/5 is", ["-5", "5", "1/5", "1"], 0),
              makeCreative(
                4,
                "Write equivalent rational numbers for the following:",
                [
                  { label: "a", prompt: "-2/3", marks: 1, answer: "-4/6" },
                  { label: "b", prompt: "1/5", marks: 1, answer: "2/10" },
                  { label: "c", prompt: "-5/3", marks: 1, answer: "-10/6" },
                  { label: "d", prompt: "4/-9", marks: 1, answer: "-8/18" },
                ],
                { subLayout: "4-col", subPunctuation: "DOT", subLabelStyle: "LOWER_ALPHA" }
              ),
              makeCreative(
                5,
                "Express the following rational numbers in their standard form:",
                [
                  { label: "a", prompt: "-18/30", marks: 1, answer: "-3/5" },
                  { label: "b", prompt: "44/-72", marks: 1, answer: "-11/18" },
                  { label: "c", prompt: "55/22", marks: 1, answer: "5/2" },
                  { label: "d", prompt: "-16/20", marks: 1, answer: "-4/5" },
                ],
                { subLayout: "4-col", subPunctuation: "DOT", subLabelStyle: "LOWER_ALPHA" }
              ),
            ],
            {
              showHeader: false,
              showSectionMarks: false,
              showQuestionMarks: false,
              headerBorderStyle: "none",
              numberingMode: "CONTINUOUS",
            }
          ),
        ],
      }),
  },
];

export const RESEARCHED_PAPER_TEMPLATES: ResearchedPaperTemplate[] = [
  ...SPECIAL_LAYOUT_TEMPLATES,
  ...generateClass1To12Templates(),
];
