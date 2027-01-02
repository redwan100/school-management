export type SymbolCategoryKey =
  | "ALGEBRA"
  | "GEOMETRY"
  | "CALCULUS"
  | "SETS_MATRIX"
  | "SCIENCE"
  | "ARABIC"
  | "PHRASES";

export interface AcademicSymbolItem {
  label: string;
  title: string;
  snippet: string;
  keywords: string;
}

export const SYMBOL_CATEGORY_TABS: Array<{
  key: SymbolCategoryKey;
  label: string;
}> = [
  { key: "ALGEBRA", label: "Algebra & Roots" },
  { key: "GEOMETRY", label: "Geom & Trig" },
  { key: "CALCULUS", label: "Calculus (11-12)" },
  { key: "SETS_MATRIX", label: "Sets & Matrix" },
  { key: "SCIENCE", label: "Phy & Chem" },
  { key: "ARABIC", label: "العربية & Harakat" },
  { key: "PHRASES", label: "Exam Phrases" },
];

export const ACADEMIC_SYMBOLS_BY_CATEGORY: Record<
  SymbolCategoryKey,
  AcademicSymbolItem[]
> = {
  ALGEBRA: [
    { label: "√x", title: "Square Root", snippet: "$\\sqrt{x}$", keywords: "root sqrt square root" },
    { label: "∛x", title: "Cube Root", snippet: "$\\sqrt[3]{x}$", keywords: "cube root cbrt" },
    { label: "ⁿ√x", title: "nth Root", snippet: "$\\sqrt[n]{x}$", keywords: "nth root radical" },
    { label: "a/b (Tall)", title: "Display Stacked Fraction (Class 5-12)", snippet: "$\\dfrac{a}{b}$", keywords: "fraction tall stacked divide ratio" },
    { label: "a/b", title: "Compact Inline Fraction", snippet: "$\\frac{a}{b}$", keywords: "fraction divide ratio" },
    { label: "x²", title: "Square / Power 2", snippet: "$x^{2}$", keywords: "square power exponent" },
    { label: "xⁿ", title: "Power n", snippet: "$x^{n}$", keywords: "power exponent superscript" },
    { label: "xₙ", title: "Subscript n", snippet: "$x_{n}$", keywords: "subscript index" },
    { label: "±", title: "Plus-Minus", snippet: "$\\pm$", keywords: "plus minus pm" },
    { label: "∓", title: "Minus-Plus", snippet: "$\\mp$", keywords: "minus plus mp" },
    { label: "×", title: "Multiply", snippet: "$\\times$", keywords: "multiply times cross" },
    { label: "÷", title: "Divide", snippet: "$\\div$", keywords: "divide division" },
    { label: "|x|", title: "Absolute Value", snippet: "$|x|$", keywords: "absolute modulus" },
    { label: "logₐb", title: "Logarithm Base a", snippet: "$\\log_{a}{b}$", keywords: "log logarithm base" },
    { label: "ln x", title: "Natural Log", snippet: "$\\ln x$", keywords: "ln natural log" },
    { label: "eˣ", title: "Exponential", snippet: "$e^{x}$", keywords: "exp exponential e" },
    { label: "nCr", title: "Combination / Binomial", snippet: "$\\binom{n}{r}$", keywords: "combination binomial ncr" },
    {
      label: "Quadratic",
      title: "Quadratic Formula",
      snippet: "$x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}$",
      keywords: "quadratic equation formula discriminant",
    },
    { label: "(a+b)²", title: "Algebraic Identity", snippet: "$(a+b)^2 = a^2 + 2ab + b^2$", keywords: "formula identity square" },
  ],
  GEOMETRY: [
    { label: "π", title: "Pi (π)", snippet: "$\\pi$", keywords: "pi pie circle 3.14" },
    { label: "θ", title: "Theta (θ)", snippet: "$\\theta$", keywords: "theta angle trig" },
    { label: "α", title: "Alpha (α)", snippet: "$\\alpha$", keywords: "alpha angle root" },
    { label: "β", title: "Beta (β)", snippet: "$\\beta$", keywords: "beta angle root" },
    { label: "γ", title: "Gamma (γ)", snippet: "$\\gamma$", keywords: "gamma angle" },
    { label: "φ", title: "Phi (φ)", snippet: "$\\phi$", keywords: "phi golden angle" },
    { label: "°", title: "Degree", snippet: "$^{\\circ}$", keywords: "degree angle" },
    { label: "∠", title: "Angle ABC", snippet: "$\\angle ABC$", keywords: "angle geometry" },
    { label: "△", title: "Triangle ABC", snippet: "$\\triangle ABC$", keywords: "triangle geometry" },
    { label: "⊥", title: "Perpendicular", snippet: "$\\perp$", keywords: "perpendicular right angle 90" },
    { label: "∥", title: "Parallel", snippet: "$\\parallel$", keywords: "parallel lines" },
    { label: "≅", title: "Congruent", snippet: "$\\cong$", keywords: "congruent equal triangle" },
    { label: "∼", title: "Similar", snippet: "$\\sim$", keywords: "similar geometry" },
    { label: "sin θ", title: "Sine", snippet: "$\\sin\\theta$", keywords: "sin trigonometry" },
    { label: "cos θ", title: "Cosine", snippet: "$\\cos\\theta$", keywords: "cos trigonometry" },
    { label: "tan θ", title: "Tangent", snippet: "$\\tan\\theta$", keywords: "tan trigonometry" },
    { label: "cot θ", title: "Cotangent", snippet: "$\\cot\\theta$", keywords: "cot trigonometry" },
    { label: "sec θ", title: "Secant", snippet: "$\\sec\\theta$", keywords: "sec cosec trigonometry" },
    { label: "sin⁻¹x", title: "Inverse Trig", snippet: "$\\sin^{-1} x$", keywords: "inverse trig arcsin" },
    { label: "AB̄", title: "Line Segment", snippet: "$\\overline{AB}$", keywords: "line segment bar" },
    { label: "sin²+cos²", title: "Trig Identity", snippet: "$\\sin^2\\theta + \\cos^2\\theta = 1$", keywords: "trig identity pythagorean" },
  ],
  CALCULUS: [
    { label: "d/dx", title: "Derivative Operator", snippet: "$\\frac{d}{dx}$", keywords: "derivative differentiate calculus" },
    { label: "dy/dx", title: "First Derivative", snippet: "$\\frac{dy}{dx}$", keywords: "derivative dy dx calculus" },
    { label: "d²y/dx²", title: "Second Derivative", snippet: "$\\frac{d^2y}{dx^2}$", keywords: "second derivative acceleration" },
    { label: "∂y/∂x", title: "Partial Derivative", snippet: "$\\frac{\\partial y}{\\partial x}$", keywords: "partial derivative" },
    { label: "f'(x)", title: "Prime Notation", snippet: "$f'(x)$", keywords: "prime derivative" },
    { label: "lim", title: "Limit", snippet: "$\\lim_{x \\to 0}$", keywords: "limit approach calculus" },
    { label: "∞", title: "Infinity", snippet: "$\\infty$", keywords: "infinity unlimited" },
    { label: "→", title: "Approaches / Tends to", snippet: "$\\to$", keywords: "arrow tends approaches" },
    { label: "∫", title: "Indefinite Integral", snippet: "$\\int f(x)\\,dx$", keywords: "integral integration" },
    { label: "∫ₐᵇ", title: "Definite Integral", snippet: "$\\int_{a}^{b} f(x)\\,dx$", keywords: "definite integral limits" },
    { label: "∑", title: "Summation", snippet: "$\\sum_{i=1}^{n} x_i$", keywords: "sigma sum series" },
    { label: "∏", title: "Product", snippet: "$\\prod_{i=1}^{n} a_i$", keywords: "pi product series" },
  ],
  SETS_MATRIX: [
    { label: "∪", title: "Union", snippet: "$\\cup$", keywords: "union set" },
    { label: "∩", title: "Intersection", snippet: "$\\cap$", keywords: "intersection set" },
    { label: "∈", title: "Element of", snippet: "$\\in$", keywords: "element belongs member" },
    { label: "∉", title: "Not Element of", snippet: "$\\notin$", keywords: "not element" },
    { label: "⊂", title: "Proper Subset", snippet: "$\\subset$", keywords: "subset" },
    { label: "⊆", title: "Subset or Equal", snippet: "$\\subseteq$", keywords: "subset equal" },
    { label: "∅", title: "Empty Set", snippet: "$\\emptyset$", keywords: "empty null set void" },
    { label: "ℝ", title: "Real Numbers", snippet: "$\\mathbb{R}$", keywords: "real numbers set" },
    { label: "ℕ", title: "Natural Numbers", snippet: "$\\mathbb{N}$", keywords: "natural numbers set" },
    { label: "ℤ", title: "Integers", snippet: "$\\mathbb{Z}$", keywords: "integers set" },
    { label: "≤", title: "Less or Equal", snippet: "$\\le$", keywords: "less equal inequality" },
    { label: "≥", title: "Greater or Equal", snippet: "$\\ge$", keywords: "greater equal inequality" },
    { label: "≠", title: "Not Equal", snippet: "$\\neq$", keywords: "not equal" },
    { label: "≈", title: "Approximately", snippet: "$\\approx$", keywords: "approx nearly equal" },
    { label: "⇒", title: "Implies", snippet: "$\\Rightarrow$", keywords: "implies arrow logic" },
    { label: "⇔", title: "If and Only If", snippet: "$\\Leftrightarrow$", keywords: "iff equivalence" },
    { label: "A⃗", title: "Vector", snippet: "$\\vec{A}$", keywords: "vector arrow physics math" },
    { label: "A⃗·B⃗", title: "Dot Product", snippet: "$\\vec{A} \\cdot \\vec{B}$", keywords: "dot scalar product vector" },
    { label: "A⃗×B⃗", title: "Cross Product", snippet: "$\\vec{A} \\times \\vec{B}$", keywords: "cross vector product" },
    {
      label: "2×2 Mat",
      title: "2x2 Matrix",
      snippet: "$\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}$",
      keywords: "matrix 2x2 bracket",
    },
    {
      label: "3×3 Mat",
      title: "3x3 Matrix",
      snippet: "$\\begin{pmatrix} a & b & c \\\\ d & e & f \\\\ g & h & i \\end{pmatrix}$",
      keywords: "matrix 3x3 bracket",
    },
    {
      label: "Det |A|",
      title: "2x2 Determinant",
      snippet: "$\\begin{vmatrix} a & b \\\\ c & d \\end{vmatrix}$",
      keywords: "determinant matrix modulus",
    },
  ],
  SCIENCE: [
    { label: "Ω", title: "Ohm (Ω)", snippet: "$\\Omega$", keywords: "ohm resistance physics" },
    { label: "μ", title: "Micro / Mu (μ)", snippet: "$\\mu$", keywords: "micro mu friction refractive" },
    { label: "λ", title: "Wavelength (λ)", snippet: "$\\lambda$", keywords: "lambda wavelength" },
    { label: "Δ", title: "Delta / Change (Δ)", snippet: "$\\Delta$", keywords: "delta change heat difference" },
    { label: "ρ", title: "Density / Resistivity (ρ)", snippet: "$\\rho$", keywords: "rho density resistivity" },
    { label: "σ", title: "Sigma (σ)", snippet: "$\\sigma$", keywords: "sigma std deviation charge" },
    { label: "ω", title: "Angular Velocity (ω)", snippet: "$\\omega$", keywords: "omega frequency velocity" },
    { label: "η", title: "Efficiency (η)", snippet: "$\\eta$", keywords: "eta efficiency" },
    { label: "×10⁻³", title: "Scientific Notation", snippet: "$\\times 10^{-3}$", keywords: "scientific power 10" },
    { label: "°C", title: "Degree Celsius", snippet: "$^{\\circ}\\text{C}$", keywords: "celsius temperature degree" },
    { label: "m/s²", title: "Acceleration Unit", snippet: "$\\text{m/s}^2$", keywords: "unit acceleration physics" },
    { label: "⟶", title: "Reaction Arrow", snippet: "$\\longrightarrow$", keywords: "reaction yields arrow chemistry" },
    { label: "⇌", title: "Equilibrium Arrow", snippet: "$\\rightleftharpoons$", keywords: "reversible equilibrium chemistry" },
    { label: "↑", title: "Gas Evolved", snippet: "$\\uparrow$", keywords: "gas up arrow chemistry" },
    { label: "↓", title: "Precipitate", snippet: "$\\downarrow$", keywords: "precipitate down arrow chemistry" },
    { label: "H₂SO₄", title: "Sulfuric Acid Formula", snippet: "$\\text{H}_2\\text{SO}_4$", keywords: "chemical formula acid" },
    { label: "Isotope", title: "Nuclear Symbol", snippet: "$^{14}_{6}\\text{C}$", keywords: "isotope atomic mass number" },
  ],
  ARABIC: [
    { label: "بِسْمِ", title: "Bismillah", snippet: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ", keywords: "arabic bismillah" },
    { label: "ﷺ", title: "Sallallahu Alayhi Wasallam", snippet: "ﷺ", keywords: "arabic prophet saw" },
    { label: "ﷻ", title: "Jalla Jalaluhu", snippet: "ﷻ", keywords: "arabic allah jj" },
    { label: "ﷲ", title: "Allah Ligature", snippet: "ﷲ", keywords: "arabic allah" },
    { label: "ﷴ", title: "Muhammad Ligature", snippet: "ﷴ", keywords: "arabic muhammad" },
    { label: "ؑ", title: "Alayhis Salam", snippet: "ؑ", keywords: "arabic alayhis salam" },
    { label: "ؓ", title: "Radiyallahu Anhu", snippet: "ؓ", keywords: "arabic sahaba ra" },
    { label: "ؒ", title: "Rahmatullah Alayh", snippet: "ؒ", keywords: "arabic rahmatullah" },
    { label: "۝", title: "Ayah End Marker", snippet: "۝", keywords: "arabic ayah quran" },
    { label: "۞", title: "Rub El Hizb", snippet: "۞", keywords: "arabic quran hizb" },
    { label: "۩", title: "Sajdah Marker", snippet: "۩", keywords: "arabic quran sajdah" },
    { label: "ۖ", title: "Waqf Wasl Awla (صلى)", snippet: "ۖ", keywords: "arabic waqf quran" },
    { label: "ۗ", title: "Waqf Awla (قلى)", snippet: "ۗ", keywords: "arabic waqf quran" },
    { label: "ۘ", title: "Waqf Lazim (م)", snippet: "ۘ", keywords: "arabic waqf lazim" },
    { label: "ۙ", title: "La Taqf (لا)", snippet: "ۙ", keywords: "arabic waqf stop" },
    { label: "ۚ", title: "Waqf Jaiz (ج)", snippet: "ۚ", keywords: "arabic waqf jaiz" },
    { label: "ۛ", title: "Mu'anaqah (Three Dots)", snippet: "ۛ", keywords: "arabic waqf muanaqah" },
    { label: "بۢ", title: "Small High Meem (Iqlab)", snippet: "\u06E2", keywords: "arabic iqlab tajweed" },
    { label: "بۜ", title: "Small High Seen (Saktah)", snippet: "\u06DC", keywords: "arabic saktah tajweed" },
    { label: "﴿ ﴾", title: "Quranic Brackets", snippet: "﴿  ﴾", keywords: "arabic quran brackets" },
    { label: "« »", title: "Arabic Quotes", snippet: "«  »", keywords: "arabic quotes hadith" },
    { label: "بَ", title: "Fatha (যবর)", snippet: "\u064E", keywords: "harakat fatha zabar" },
    { label: "بِ", title: "Kasra (যের)", snippet: "\u0650", keywords: "harakat kasra zer" },
    { label: "بُ", title: "Damma (পেশ)", snippet: "\u064F", keywords: "harakat damma pesh" },
    { label: "بْ", title: "Sukun (জযম)", snippet: "\u0652", keywords: "harakat sukun jazm" },
    { label: "بۡ", title: "Quranic Sukun (খণ্ড-জযম)", snippet: "\u06E1", keywords: "harakat quranic sukun" },
    { label: "بّ", title: "Tashdid / Shadda (তাশদীদ)", snippet: "\u0651", keywords: "harakat shadda tashdid" },
    { label: "بَّ", title: "Tashdid + Fatha", snippet: "\u0651\u064E", keywords: "tashdid shadda fatha" },
    { label: "بِّ", title: "Tashdid + Kasra", snippet: "\u0651\u0650", keywords: "tashdid shadda kasra" },
    { label: "بُّ", title: "Tashdid + Damma", snippet: "\u0651\u064F", keywords: "tashdid shadda damma" },
    { label: "بًّ", title: "Tashdid + Fathatan", snippet: "\u0651\u064B", keywords: "tashdid shadda tanween" },
    { label: "بٍّ", title: "Tashdid + Kasratan", snippet: "\u0651\u064D", keywords: "tashdid shadda tanween" },
    { label: "بٌّ", title: "Tashdid + Dammatan", snippet: "\u0651\u064C", keywords: "tashdid shadda tanween" },
    { label: "بً", title: "Tanween Fath", snippet: "\u064B", keywords: "harakat tanween" },
    { label: "بٍ", title: "Tanween Kasr", snippet: "\u064D", keywords: "harakat tanween" },
    { label: "بٌ", title: "Tanween Damm", snippet: "\u064C", keywords: "harakat tanween" },
    { label: "بٰ", title: "Khara Zabar (Dagger Alif)", snippet: "\u0670", keywords: "harakat khara zabar" },
    { label: "بٖ", title: "Khara Zer (Subscript Alef)", snippet: "\u0656", keywords: "harakat khara zer" },
    { label: "بٗ", title: "Ulta Pesh (Inverted Damma)", snippet: "\u0657", keywords: "harakat ulta pesh" },
    { label: "آٓ", title: "Maddah Above", snippet: "\u0653", keywords: "harakat maddah madd" },
    { label: "؟", title: "Arabic Question Mark", snippet: "؟", keywords: "arabic question mark" },
    { label: "،", title: "Arabic Comma", snippet: "،", keywords: "arabic comma" },
    { label: "؛", title: "Arabic Semicolon", snippet: "؛", keywords: "arabic semicolon" },
    { label: "أجب عن", title: "Answer the Following", snippet: "أَجِبْ عَنِ الأَسْئِلَةِ الآتِيَةِ: ", keywords: "arabic answer questions" },
    { label: "اختر", title: "Choose Correct Answer", snippet: "اخْتَرِ الإِجَابَةَ الصَّحِيحَةَ: ", keywords: "arabic mcq choose" },
    { label: "املأ الفراغ", title: "Fill in the Blank", snippet: "امْلَأِ الْفَرَاغَ بِالْكَلِمَةِ الْمُنَاسِبَةِ: ", keywords: "arabic blanks" },
    { label: "صح/خطأ", title: "True / False Prompt", snippet: "ضَعْ عَلَامَةَ (✓) أَوْ (✗): ", keywords: "arabic true false" },
    { label: "ترجم", title: "Translate to Bangla", snippet: "تَرْجِمْ إِلَى اللُّغَةِ الْبَنْغَالِيَّةِ: ", keywords: "arabic translate bangla" },
    { label: "معاني", title: "Word Meanings", snippet: "اكْتُبْ مَعَانِيَ الْكَلِمَاتِ الآتِيَةِ: ", keywords: "arabic word meaning" },
    { label: "إعراب", title: "I'rab / Grammar", snippet: "أَعْرِبْ مَا تَحْتَهُ خَطٌّ: ", keywords: "arabic grammar irab" },
    { label: "جمل", title: "Make Sentences", snippet: "كَوِّنْ جُمَلًا مُفِيدَةً: ", keywords: "arabic sentence" },
  ],
  PHRASES: [
    { label: "Blank ___", title: "Fill Blank Space", snippet: "________", keywords: "blank line fill" },
    { label: "( ___ )", title: "Bracket Blank", snippet: "( ________ )", keywords: "blank bracket" },
    { label: "অথবা", title: "Bangla OR divider", snippet: "\n**অথবা,**\n", keywords: "bangla or othoba" },
    { label: "أو", title: "Arabic OR divider", snippet: "\n**أو**\n", keywords: "arabic or aw" },
    { label: "OR", title: "English OR divider", snippet: "\n**OR,**\n", keywords: "english or alternative" },
    { label: "প্রমাণ কর", title: "Bangla Proof Prompt", snippet: "প্রমাণ কর যে, ", keywords: "bangla prove geometry" },
    { label: "দেখাও যে", title: "Bangla Show Prompt", snippet: "দেখাও যে, ", keywords: "bangla show" },
    { label: "সমাধান কর", title: "Bangla Solve Prompt", snippet: "সমাধান কর: ", keywords: "bangla solve" },
    { label: "Prove that", title: "English Proof Prompt", snippet: "Prove that ", keywords: "english prove" },
    { label: "Evaluate", title: "English Evaluate Prompt", snippet: "Evaluate the value of ", keywords: "evaluate calculus find" },
  ],
};

/**
 * Checks whether cursor is currently inside single `$...$` inline math so
 * inserted chips merge into the existing formula rather than nesting `$`.
 */
export function isCursorInsideInlineDollarMath(
  text: string,
  cursorPos: number
): boolean {
  const safePos = Math.max(0, Math.min(cursorPos, text.length));
  const prefix = text.slice(0, safePos);
  let dollarCount = 0;
  for (let i = 0; i < prefix.length; i += 1) {
    if (prefix[i] === "$" && prefix[i - 1] !== "\\") {
      if (prefix[i + 1] === "$") {
        // Skip display $$ block toggle count cleanly
        i += 1;
        dollarCount += 2;
      } else {
        dollarCount += 1;
      }
    }
  }
  return dollarCount % 2 === 1;
}

export function insertSymbolAtCursor(params: {
  text: string;
  snippet: string;
  selectionStart?: number | null;
  selectionEnd?: number | null;
}): { nextText: string; nextCursor: number } {
  const { text, snippet, selectionStart, selectionEnd } = params;
  const start =
    typeof selectionStart === "number" && selectionStart >= 0
      ? selectionStart
      : text.length;
  const end =
    typeof selectionEnd === "number" && selectionEnd >= start ? selectionEnd : start;

  let toInsert = snippet;
  if (
    snippet.startsWith("$") &&
    snippet.endsWith("$") &&
    !snippet.startsWith("$$") &&
    isCursorInsideInlineDollarMath(text, start)
  ) {
    toInsert = snippet.slice(1, -1);
  }

  const nextText = `${text.slice(0, start)}${toInsert}${text.slice(end)}`;
  return {
    nextText,
    nextCursor: start + toInsert.length,
  };
}
