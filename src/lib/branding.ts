export const DEFAULT_INSTITUTION_NAME = "Ideal International School";
export const DEFAULT_SITE_TITLE = "Ideal International School — Institutional Management Portal";
export const DEFAULT_TAGLINE = "Est. 1998 • Excellence in Education";
export const DEFAULT_DESCRIPTION =
  "A premier single-campus academic institution nurturing intellectual curiosity, ethical leadership, and digital literacy from Primary through Higher Secondary levels.";
export const DEFAULT_BRAND_COLOR = "#174BD7";
export const DEFAULT_CAMPUS_BANNER = "/images/campus-hero.jpg";
export const DEFAULT_INSTITUTION_ADDRESS = "Motijheel Academic Campus, Dhaka-1000, Bangladesh";
export const DEFAULT_INSTITUTION_PHONE = "+880 2-9550112";
export const DEFAULT_INSTITUTION_EMAIL = "admin@ideal.edu";
export const DEFAULT_ESTABLISHED_YEAR = "1998";
export const DEFAULT_OFFICE_HOURS = "Sunday – Thursday: 8:00 AM – 4:00 PM";

export interface InstitutionBranding {
  id: string;
  name: string;
  slug: string;
  logoUrl: string | null;
  bannerUrl: string | null;
  siteTitle: string;
  tagline: string;
  description: string;
  brandColor: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  country: string;
  website: string;
  establishedYear: string;
  officeHours: string;
  currency: string;
  timezone: string;
}

export const DEFAULT_INSTITUTION_BRANDING: InstitutionBranding = {
  id: "",
  name: DEFAULT_INSTITUTION_NAME,
  slug: "ideal-school",
  logoUrl: null,
  bannerUrl: DEFAULT_CAMPUS_BANNER,
  siteTitle: DEFAULT_SITE_TITLE,
  tagline: DEFAULT_TAGLINE,
  description: DEFAULT_DESCRIPTION,
  brandColor: DEFAULT_BRAND_COLOR,
  email: DEFAULT_INSTITUTION_EMAIL,
  phone: DEFAULT_INSTITUTION_PHONE,
  address: DEFAULT_INSTITUTION_ADDRESS,
  city: "Dhaka",
  country: "Bangladesh",
  website: "",
  establishedYear: DEFAULT_ESTABLISHED_YEAR,
  officeHours: DEFAULT_OFFICE_HOURS,
  currency: "BDT",
  timezone: "Asia/Dhaka",
};

export interface BrandColorPreset {
  name: string;
  hex: string;
}

export const BRAND_COLOR_PRESETS: BrandColorPreset[] = [
  { name: "Royal Cobalt", hex: "#174BD7" },
  { name: "Emerald Scholar", hex: "#059669" },
  { name: "Indigo Violet", hex: "#4F46E5" },
  { name: "Teal Oceanic", hex: "#0D9488" },
  { name: "Crimson Heritage", hex: "#DC2626" },
  { name: "Amber Gold", hex: "#D97706" },
  { name: "Rose Magenta", hex: "#DB2777" },
  { name: "Slate Navy", hex: "#1E293B" },
];

/**
 * Validates and normalizes any #RGB or #RRGGBB color string to uppercase #RRGGBB.
 */
export function normalizeHexColor(input?: string | null): string {
  if (!input) return DEFAULT_BRAND_COLOR;
  const trimmed = String(input).trim();
  const sixMatch = /^#?([0-9A-Fa-f]{6})$/.exec(trimmed);
  if (sixMatch) {
    return `#${sixMatch[1].toUpperCase()}`;
  }
  const threeMatch = /^#?([0-9A-Fa-f]{3})$/.exec(trimmed);
  if (threeMatch) {
    const [r, g, b] = threeMatch[1].split("");
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  return DEFAULT_BRAND_COLOR;
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = normalizeHexColor(hex).slice(1);
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  };
}

export function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return `#${clamp(r).toString(16).padStart(2, "0")}${clamp(g)
    .toString(16)
    .padStart(2, "0")}${clamp(b).toString(16).padStart(2, "0")}`.toUpperCase();
}

/**
 * Mixes two hex colors together; weight 0 = pure colorA, weight 1 = pure colorB.
 */
export function mixHex(colorA: string, colorB: string, weight: number): string {
  const a = hexToRgb(colorA);
  const b = hexToRgb(colorB);
  const w = Math.max(0, Math.min(1, weight));
  return rgbToHex(
    a.r + (b.r - a.r) * w,
    a.g + (b.g - a.g) * w,
    a.b + (b.b - a.b) * w
  );
}

export function hexWithAlpha(hex: string, alpha: number): string {
  const { r, g, b } = hexToRgb(hex);
  const clamped = Math.max(0, Math.min(1, alpha));
  return `rgba(${r}, ${g}, ${b}, ${clamped})`;
}

function getRelativeLuminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  const convert = (channel: number) => {
    const c = channel / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * convert(r) + 0.7152 * convert(g) + 0.0722 * convert(b);
}

/**
 * Returns crisp #FFFFFF or #0F172A based on WCAG relative luminance so text on primary buttons stays readable.
 */
export function getContrastTextColor(hex: string): string {
  return getRelativeLuminance(hex) > 0.44 ? "#0F172A" : "#FFFFFF";
}

/**
 * Builds Light & Dark mode CSS custom property maps for globals.css / document.documentElement.
 */
export function buildBrandCssVariables(
  brandColor?: string | null,
  isDark = false
): Record<string, string> {
  const base = normalizeHexColor(brandColor);

  if (isDark) {
    const lum = getRelativeLuminance(base);
    // Lift dark/deep shades slightly in dark mode so primary actions remain vivid against dark surfaces.
    const darkPrimary = lum < 0.16 ? mixHex(base, "#FFFFFF", 0.26) : mixHex(base, "#FFFFFF", 0.12);
    const darkPrimaryFg = getContrastTextColor(darkPrimary);
    const darkAccent = mixHex(base, "#1E2230", 0.8);
    const darkAccentFg = "#F8FAFC";
    return {
      "--primary": darkPrimary,
      "--primary-foreground": darkPrimaryFg,
      "--ring": darkPrimary,
      "--sidebar-primary": darkPrimary,
      "--sidebar-primary-foreground": darkPrimaryFg,
      "--sidebar-ring": darkPrimary,
      "--chart-1": mixHex(base, "#FFFFFF", 0.2),
      "--accent": darkAccent,
      "--accent-foreground": darkAccentFg,
      "--sidebar-accent": darkAccent,
      "--sidebar-accent-foreground": darkAccentFg,
      "--brand-color": base,
    };
  }

  const lightPrimaryFg = getContrastTextColor(base);
  const lightAccent = mixHex(base, "#FFFFFF", 0.91);
  const lightAccentFg = mixHex(base, "#0F172A", 0.65);

  return {
    "--primary": base,
    "--primary-foreground": lightPrimaryFg,
    "--ring": base,
    "--sidebar-primary": base,
    "--sidebar-primary-foreground": lightPrimaryFg,
    "--sidebar-ring": base,
    "--chart-1": base,
    "--accent": lightAccent,
    "--accent-foreground": lightAccentFg,
    "--sidebar-accent": lightAccent,
    "--sidebar-accent-foreground": lightAccentFg,
    "--brand-color": base,
  };
}

function formatCssVarRule(vars: Record<string, string>): string {
  return Object.entries(vars)
    .map(([key, value]) => `${key}: ${value};`)
    .join(" ");
}

/**
 * Generates :root and .dark CSS custom property rules from a brand hex color (safe for both SSR and client).
 */
export function buildBrandStyleSheetText(brandColor?: string | null): string {
  const lightVars = buildBrandCssVariables(brandColor, false);
  const darkVars = buildBrandCssVariables(brandColor, true);
  return `:root { ${formatCssVarRule(lightVars)} }\n.dark { ${formatCssVarRule(darkVars)} }`;
}

/**
 * Generates an adaptive email theme palette from any institution brand hex color.
 */
export function buildEmailBrandPalette(brandColor?: string | null) {
  const primary = normalizeHexColor(brandColor);
  const headerStart = mixHex(primary, "#0F172A", 0.12);
  const headerEnd = mixHex(primary, "#FFFFFF", 0.18);
  const primaryFg = getContrastTextColor(primary);
  const tintBg = mixHex(primary, "#FFFFFF", 0.94);
  const tintBorder = mixHex(primary, "#FFFFFF", 0.78);
  const badgeBg = mixHex(primary, "#FFFFFF", 0.9);
  const badgeBorder = mixHex(primary, "#FFFFFF", 0.72);
  const linkColor = mixHex(primary, "#0F172A", 0.1);
  const shadowColor = hexWithAlpha(primary, 0.24);

  return {
    primary,
    headerStart,
    headerEnd,
    primaryFg,
    tintBg,
    tintBorder,
    badgeBg,
    badgeBorder,
    linkColor,
    shadowColor,
  };
}

/**
 * Resolves a logo or banner URL into a safe public absolute URL for email HTML, if possible.
 */
export function resolvePublicEmailAssetUrl(assetUrl?: string | null): string | null {
  if (!assetUrl) return null;
  const trimmed = assetUrl.trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  const appUrl = (
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    ""
  )
    .trim()
    .replace(/\/+$/, "");
  if (appUrl && /^https?:\/\//i.test(appUrl) && trimmed.startsWith("/")) {
    return `${appUrl}${trimmed}`;
  }
  return null;
}

export function normalizeBrandingRecord(tenant: Record<string, unknown> | null | undefined): InstitutionBranding {
  const str = (val: unknown) => (typeof val === "string" ? val.trim() : "");
  const name = str(tenant?.name) || DEFAULT_INSTITUTION_NAME;
  const defaultTitle = `${name} — Institutional Management Portal`;
  return {
    id: str(tenant?.id),
    name,
    slug: str(tenant?.slug) || "ideal-school",
    logoUrl: str(tenant?.logoUrl) || null,
    bannerUrl: str(tenant?.bannerUrl) || DEFAULT_CAMPUS_BANNER,
    siteTitle: str(tenant?.siteTitle) || (str(tenant?.name) ? defaultTitle : DEFAULT_SITE_TITLE),
    tagline: str(tenant?.tagline) || DEFAULT_TAGLINE,
    description: str(tenant?.description) || DEFAULT_DESCRIPTION,
    brandColor: normalizeHexColor(str(tenant?.brandColor) || null),
    email: str(tenant?.email) || DEFAULT_INSTITUTION_EMAIL,
    phone: str(tenant?.phone) || DEFAULT_INSTITUTION_PHONE,
    address: str(tenant?.address) || DEFAULT_INSTITUTION_ADDRESS,
    city: str(tenant?.city) || "Dhaka",
    country: str(tenant?.country) || "Bangladesh",
    website: str(tenant?.website),
    establishedYear: str(tenant?.establishedYear) || DEFAULT_ESTABLISHED_YEAR,
    officeHours: str(tenant?.officeHours) || DEFAULT_OFFICE_HOURS,
    currency: str(tenant?.currency) || "BDT",
    timezone: str(tenant?.timezone) || "Asia/Dhaka",
  };
}
