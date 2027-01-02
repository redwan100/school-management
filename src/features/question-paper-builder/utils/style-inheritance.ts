import type {
  FontFamilyPreset,
  PageOrientation,
  PageSizePreset,
  QuestionStyleOverride,
  TypographyStyleConfig,
} from "../types/paper.types";

/**
 * Three-tier style resolution:
 * Question Override > Section Default > Global Paper Default.
 */
export function resolveEffectiveStyle(
  globalDefaults: TypographyStyleConfig,
  sectionOverrides?: QuestionStyleOverride,
  itemOverrides?: QuestionStyleOverride
): TypographyStyleConfig {
  return {
    ...globalDefaults,
    ...(sectionOverrides ?? {}),
    ...(itemOverrides ?? {}),
  };
}

export function resolveFontFamilyCss(preset: FontFamilyPreset): string {
  switch (preset) {
    case "noto-bengali":
      return "var(--font-noto-bengali), 'Noto Sans Bengali', 'Hind Siliguri', var(--font-scheherazade), var(--font-noto-arabic), sans-serif";
    case "hind-siliguri":
      return "var(--font-hind-siliguri), 'Hind Siliguri', 'Noto Sans Bengali', var(--font-scheherazade), var(--font-noto-arabic), sans-serif";
    case "amiri":
      return "var(--font-amiri), 'Amiri', var(--font-scheherazade), var(--font-noto-arabic), 'Noto Naskh Arabic', serif";
    case "amiri-quran":
      return "var(--font-amiri-quran), 'Amiri Quran', var(--font-scheherazade), var(--font-amiri), serif";
    case "scheherazade":
      return "var(--font-scheherazade), 'Scheherazade New', var(--font-amiri-quran), var(--font-amiri), serif";
    case "noto-arabic":
      return "var(--font-noto-arabic), 'Noto Naskh Arabic', var(--font-scheherazade), var(--font-amiri), sans-serif";
    case "serif":
      return "Georgia, Cambria, 'Times New Roman', var(--font-scheherazade), var(--font-amiri), serif";
    case "times":
      return "'Times New Roman', Times, Georgia, var(--font-scheherazade), var(--font-amiri), serif";
    case "geist":
    default:
      return "var(--font-geist-sans), var(--font-noto-bengali), var(--font-scheherazade), var(--font-noto-arabic), system-ui, sans-serif";
  }
}

export function getPageDimensionsMm(
  pageSize: PageSizePreset,
  orientation: PageOrientation,
  customSizeMm?: { width: number; height: number }
): { widthMm: number; heightMm: number } {
  let base = { width: 210, height: 297 }; // A4
  if (pageSize === "LEGAL") {
    base = { width: 215.9, height: 355.6 };
  } else if (pageSize === "LETTER") {
    base = { width: 215.9, height: 279.4 };
  } else if (pageSize === "CUSTOM" && customSizeMm) {
    base = {
      width: Math.max(100, customSizeMm.width),
      height: Math.max(100, customSizeMm.height),
    };
  }

  return orientation === "landscape"
    ? { widthMm: base.height, heightMm: base.width }
    : { widthMm: base.width, heightMm: base.height };
}
