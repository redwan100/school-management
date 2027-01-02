export interface HarakatKey {
  char: string;
  preview: string;
  title: string;
}

export interface ArabicSymbolKey {
  char: string;
  label?: string;
  title: string;
}

// Basic Harakat, Sukun, Tanween & Standing Vowels
export const HARAKAT_BASIC_KEYS: HarakatKey[] = [
  { char: "\u064E", preview: "بَ", title: "Fatha (যবর)" },
  { char: "\u0650", preview: "بِ", title: "Kasra (যের)" },
  { char: "\u064F", preview: "بُ", title: "Damma (পেশ)" },
  { char: "\u0652", preview: "بْ", title: "Sukun (জযম)" },
  { char: "\u06E1", preview: "بۡ", title: "Quranic Sukun / Head of Khaa (খণ্ড-জযম)" },
  { char: "\u064B", preview: "بً", title: "Fathatan / Tanween Fath (দুই যবর)" },
  { char: "\u064D", preview: "بٍ", title: "Kasratan / Tanween Kasr (দুই যের)" },
  { char: "\u064C", preview: "بٌ", title: "Dammatan / Tanween Damm (দুই পেশ)" },
  { char: "\u0670", preview: "بٰ", title: "Dagger Alif / Khara Zabar (খাঁড়া যবর)" },
  { char: "\u0656", preview: "بٖ", title: "Subscript Alef / Khara Zer (খাঁড়া যের)" },
  { char: "\u0657", preview: "بٗ", title: "Inverted Damma / Ulta Pesh (উল্টা পেশ)" },
  { char: "\u0653", preview: "آٓ", title: "Maddah Above (মাদ্দ)" },
];

// Complete Tashdid (Shadda) + Harakat & Tanween Combinations
export const TASHDID_COMBO_KEYS: HarakatKey[] = [
  { char: "\u0651", preview: "بّ", title: "Tashdid / Shadda (তাশদীদ)" },
  { char: "\u0651\u064E", preview: "بَّ", title: "Tashdid + Fatha (তাশদীদ + যবর)" },
  { char: "\u0651\u0650", preview: "بِّ", title: "Tashdid + Kasra (তাশদীদ + যের)" },
  { char: "\u0651\u064F", preview: "بُّ", title: "Tashdid + Damma (তাশদীদ + পেশ)" },
  { char: "\u0651\u064B", preview: "بًّ", title: "Tashdid + Fathatan (তাশদীদ + দুই যবর)" },
  { char: "\u0651\u064D", preview: "بٍّ", title: "Tashdid + Kasratan (তাশদীদ + দুই যের)" },
  { char: "\u0651\u064C", preview: "بٌّ", title: "Tashdid + Dammatan (তাশদীদ + দুই পেশ)" },
  { char: "\u0651\u0670", preview: "بّٰ", title: "Tashdid + Khara Zabar (তাশদীদ + খাঁড়া যবর)" },
  { char: "\u0651\u0656", preview: "بّٖ", title: "Tashdid + Khara Zer (তাশদীদ + খাঁড়া যের)" },
  { char: "\u0651\u0657", preview: "بّٗ", title: "Tashdid + Ulta Pesh (তাশদীদ + উল্টা পেশ)" },
  { char: "\u0654", preview: "ؤ", title: "Hamza Above (উপরে হামযা)" },
  { char: "\u0655", preview: "إ", title: "Hamza Below (নিচে হামযা)" },
];

// Combined default strip for compact usage
export const HARAKAT_KEYS: HarakatKey[] = [
  ...HARAKAT_BASIC_KEYS,
  ...TASHDID_COMBO_KEYS,
];

export const ARABIC_LETTER_ROWS: string[][] = [
  ["ض", "ص", "ث", "ق", "ف", "غ", "ع", "ه", "خ", "ح", "ج", "د"],
  ["ش", "س", "ي", "ب", "ل", "ا", "ت", "ن", "م", "ك", "ط", "ذ"],
  ["ئ", "ء", "ؤ", "ر", "لا", "ى", "ة", "و", "ز", "ظ", "أ", "إ"],
  ["آ", "ٱ", "لأ", "لإ", "لآ", "ـ", "؟", "،", "؛", "﴿", "﴾", "«"],
];

// Quranic Waqf (Stop Signs), Tajweed Annotations & Diacritical Signs
export const QURAN_WAQF_AND_SYMBOLS: ArabicSymbolKey[] = [
  { char: "۝", title: "End of Ayah (আয়াত সমাপ্তি)" },
  { char: "۞", title: "Rub El Hizb (রুবউল হিজব)" },
  { char: "۩", title: "Place of Sajdah (সিজদাহ)" },
  { char: "ۖ", title: "Waqf Al-Wasl Awla (صلى — মিলিয়ে পড়া উত্তম)" },
  { char: "ۗ", title: "Waqf Al-Waqf Awla (قلى — থামা উত্তম)" },
  { char: "ۘ", title: "Waqf Lazim (م — ওয়াকফে লাযিম)" },
  { char: "ۙ", title: "La Taqf (لا — না থামা)" },
  { char: "ۚ", title: "Waqf Jaiz (ج — ওয়াকফে জায়িয)" },
  { char: "ۛ", title: "Mu'anaqah Three Dots (মুআ'নাকাহ)" },
  { char: "ۜ", label: "بۜ", title: "Small High Seen / Saktah (সাকতা সীন)" },
  { char: "ۣ", label: "بۣ", title: "Small Low Seen" },
  { char: "ۢ", label: "بۢ", title: "Small High Meem / Iqlab (ইকলাব মীম)" },
  { char: "ۭ", label: "بۭ", title: "Small Low Meem (নিচের মীম)" },
  { char: "۟", label: "ا۟", title: "Small High Rounded Zero (صفر مستدير)" },
  { char: "۠", label: "ا۠", title: "Small High Upright Zero (صفر مستطيل)" },
  { char: "ۤ", label: "بۤ", title: "Small High Madda (ছোট মাদ্দ)" },
  { char: "ۥ", title: "Small Waw (ছোট ওয়াও)" },
  { char: "ۦ", title: "Small Yeh (ছোট ইয়া)" },
  { char: "ۧ", label: "بۧ", title: "Small High Yeh" },
  { char: "ۨ", label: "بۨ", title: "Small High Noon / Qutni (নূন কুতনী)" },
  { char: "۪", label: "ب۪", title: "Empty Centre Low Stop (ইমালা)" },
  { char: "۫", label: "ب۫", title: "Empty Centre High Stop (তাশহীল)" },
  { char: "۬", label: "ب۬", title: "Rounded High Stop Filled" },
  { char: "»", title: "Arabic Closing Quote (»)" },
];

// Islamic Calligraphic Ligatures, Honorifics & Extended Punctuation
export const ISLAMIC_HONORIFIC_SYMBOLS: ArabicSymbolKey[] = [
  { char: "﷽", title: "Bismillahir Rahmanir Rahim" },
  { char: "ﷺ", title: "Sallallahu Alayhi Wasallam" },
  { char: "ﷻ", title: "Jalla Jalaluhu" },
  { char: "ﷲ", title: "Allah Calligraphic Ligature" },
  { char: "ﷴ", title: "Muhammad Calligraphic Ligature" },
  { char: "ﷱ", title: "Qala (قال)" },
  { char: "ﷰ", title: "Salla (صلى)" },
  { char: "ﷵ", title: "Alayhi (عليه)" },
  { char: "ﷹ", title: "Sallallahu (صلى الله)" },
  { char: "ؑ", title: "Alayhis Salam (عليه السلام)" },
  { char: "ؓ", title: "Radiyallahu Anhu (رضي الله عنه)" },
  { char: "ؒ", title: "Rahmatullah Alayh (رحمه الله)" },
  { char: "؞", title: "Arabic Triple Dot Punctuation" },
  { char: "٪", title: "Arabic Percent Sign" },
  { char: "٫", title: "Arabic Decimal Separator" },
  { char: "٬", title: "Arabic Thousands Separator" },
  { char: "؍", title: "Arabic Date Separator" },
  { char: "؂", title: "Arabic Footnote Marker" },
  { char: "؃", title: "Arabic Safha (Page) Sign" },
  { char: "؀", title: "Arabic Number Sign" },
  { char: "؁", title: "Arabic Sanah (Year) Sign" },
  { char: "✓", title: "Correct Mark (صح)" },
  { char: "✗", title: "Wrong Mark (خطأ)" },
  { char: "________", label: "____", title: "Fill Blank Space" },
];

export const ARABIC_DIGITS = ["٠", "١", "٢", "٣", "٤", "٥", "٦", "٧", "٨", "٩"];

export const QUICK_ARABIC_PHRASES = [
  { label: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ", value: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { label: "السَّلَامُ عَلَيْكُمْ وَرَحْمَةُ اللَّهِ وَبَرَكَاتُهُ", value: "السَّلَامُ عَلَيْكُمْ وَرَحْمَةُ اللَّهِ وَبَرَكَاتُهُ" },
  { label: "صَلَّى اللَّهُ عَلَيْهِ وَسَلَّمَ", value: "صَلَّى اللَّهُ عَلَيْهِ وَسَلَّمَ" },
  { label: "رَضِيَ اللَّهُ عَنْهُ", value: "رَضِيَ اللَّهُ عَنْهُ" },
  { label: "عَلَيْهِ السَّلَامُ", value: "عَلَيْهِ السَّلَامُ" },
  { label: "أَجِبْ عَنِ الأَسْئِلَةِ الآتِيَةِ:", value: "أَجِبْ عَنِ الأَسْئِلَةِ الآتِيَةِ: " },
  { label: "اخْتَرِ الإِجَابَةَ الصَّحِيحَةَ:", value: "اخْتَرِ الإِجَابَةَ الصَّحِيحَةَ: " },
  { label: "امْلَأِ الْفَرَاغَ بِالْكَلِمَةِ الْمُنَاسِبَةِ:", value: "امْلَأِ الْفَرَاغَ بِالْكَلِمَةِ الْمُنَاسِبَةِ: " },
  { label: "ضَعْ عَلَامَةَ (✓) أَوْ (✗):", value: "ضَعْ عَلَامَةَ (✓) أَوْ (✗): " },
  { label: "تَرْجِمْ إِلَى اللُّغَةِ الْبَنْغَالِيَّةِ:", value: "تَرْجِمْ إِلَى اللُّغَةِ الْبَنْغَالِيَّةِ: " },
  { label: "تَرْجِمْ إِلَى اللُّغَةِ الْعَرَبِيَّةِ:", value: "تَرْجِمْ إِلَى اللُّغَةِ الْعَرَبِيَّةِ: " },
  { label: "أَعْرِبْ مَا تَحْتَهُ خَطٌّ:", value: "أَعْرِبْ مَا تَحْتَهُ خَطٌّ: " },
  { label: "اكْتُبْ مَعَانِيَ الْكَلِمَاتِ الآتِيَةِ:", value: "اكْتُبْ مَعَانِيَ الْكَلِمَاتِ الآتِيَةِ: " },
  { label: "كَوِّنْ جُمَلًا مُفِيدَةً:", value: "كَوِّنْ جُمَلًا مُفِيدَةً: " },
];

export const PHONETIC_ARABIC_MAP: Record<string, string> = {
  a: "ا",
  A: "\u064E",
  b: "ب",
  B: "ب",
  t: "ت",
  T: "ط",
  v: "ث",
  j: "ج",
  J: "ج",
  H: "ح",
  x: "خ",
  K: "خ",
  d: "د",
  D: "ض",
  z: "ذ",
  Z: "ز",
  V: "ظ",
  r: "ر",
  R: "ر",
  s: "س",
  c: "ش",
  S: "ص",
  E: "ع",
  g: "غ",
  G: "غ",
  f: "ف",
  q: "ق",
  k: "ك",
  l: "ل",
  m: "م",
  n: "ن",
  h: "ه",
  w: "و",
  o: "و",
  O: "\u0652",
  y: "ي",
  Y: "ى",
  i: "ي",
  I: "\u0650",
  u: "ء",
  U: "\u064F",
  W: "\u0651",
  p: "ة",
  P: "\u0670",
  F: "\u064B",
  C: "\u064D",
  N: "\u064C",
  M: "\u0653",
  "?": "؟",
  ",": "،",
  ";": "؛",
  "0": "٠",
  "1": "١",
  "2": "٢",
  "3": "٣",
  "4": "٤",
  "5": "٥",
  "6": "٦",
  "7": "٧",
  "8": "٨",
  "9": "٩",
};

function setReactInputValue(
  el: HTMLInputElement | HTMLTextAreaElement,
  nextValue: string,
  cursorPos: number
) {
  const proto =
    el instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : HTMLInputElement.prototype;
  const descriptor = Object.getOwnPropertyDescriptor(proto, "value");
  descriptor?.set?.call(el, nextValue);
  el.dispatchEvent(new Event("input", { bubbles: true }));
  requestAnimationFrame(() => {
    el.focus();
    if (typeof el.setSelectionRange === "function") {
      el.setSelectionRange(cursorPos, cursorPos);
    }
  });
}

export function isEditableTarget(el: Element | null): el is HTMLElement {
  if (!el || !(el instanceof HTMLElement)) return false;
  if (el.closest("[data-arabic-keyboard='true']")) return false;
  if (el instanceof HTMLInputElement) {
    const type = (el.type || "text").toLowerCase();
    return (
      !el.disabled &&
      !el.readOnly &&
      ["text", "search", "url", "tel", ""].includes(type)
    );
  }
  if (el instanceof HTMLTextAreaElement) {
    return !el.disabled && !el.readOnly;
  }
  return el.isContentEditable;
}

export function insertTextIntoElement(target: HTMLElement | null, text: string): boolean {
  if (!target || !target.isConnected) return false;

  if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) {
    const start =
      typeof target.selectionStart === "number"
        ? target.selectionStart
        : target.value.length;
    const end =
      typeof target.selectionEnd === "number" ? target.selectionEnd : start;
    const nextVal = `${target.value.slice(0, start)}${text}${target.value.slice(end)}`;
    setReactInputValue(target, nextVal, start + text.length);
    return true;
  }

  if (target.isContentEditable) {
    target.focus();
    try {
      const ok = document.execCommand("insertText", false, text);
      if (ok) return true;
    } catch {
      // Fallback below
    }
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0) {
      const range = sel.getRangeAt(0);
      range.deleteContents();
      const textNode = document.createTextNode(text);
      range.insertNode(textNode);
      range.setStartAfter(textNode);
      range.collapse(true);
      sel.removeAllRanges();
      sel.addRange(range);
      target.dispatchEvent(new Event("input", { bubbles: true }));
      return true;
    }
  }
  return false;
}

export function backspaceInElement(target: HTMLElement | null): boolean {
  if (!target || !target.isConnected) return false;

  if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) {
    const start =
      typeof target.selectionStart === "number"
        ? target.selectionStart
        : target.value.length;
    const end =
      typeof target.selectionEnd === "number" ? target.selectionEnd : start;

    if (start !== end) {
      const nextVal = `${target.value.slice(0, start)}${target.value.slice(end)}`;
      setReactInputValue(target, nextVal, start);
      return true;
    }
    if (start <= 0) return true;
    const nextVal = `${target.value.slice(0, start - 1)}${target.value.slice(start)}`;
    setReactInputValue(target, nextVal, start - 1);
    return true;
  }

  if (target.isContentEditable) {
    target.focus();
    try {
      return document.execCommand("delete", false);
    } catch {
      return false;
    }
  }
  return false;
}
