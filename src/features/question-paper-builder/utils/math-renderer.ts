import katex from "katex";

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function decodeBasicEntities(raw: string): string {
  return raw
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ");
}

function renderInlineFormatting(escapedSegment: string): string {
  return escapedSegment
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/\*([^*]+)\*/g, "<em>$1</em>")
    .replace(/__([^_]+)__/g, "<u>$1</u>")
    .replace(/\^([^^\s]+)\^/g, "<sup>$1</sup>")
    .replace(/~([^~\s]+)~/g, "<sub>$1</sub>")
    .replace(/\n/g, "<br />");
}

function normalizeNaturalTexFragment(raw: string): string {
  return raw
    .replace(/π/g, "\\pi ")
    .replace(/θ/g, "\\theta ")
    .replace(/α/g, "\\alpha ")
    .replace(/β/g, "\\beta ")
    .replace(/γ/g, "\\gamma ")
    .replace(/±/g, "\\pm ")
    .replace(/×/g, "\\times ")
    .replace(/÷/g, "\\div ")
    .trim();
}

function renderKatexSafe(tex: string, displayMode: boolean, fallbackRaw: string): string {
  try {
    return katex.renderToString(tex, {
      displayMode,
      throwOnError: false,
      strict: false,
    });
  } catch {
    return escapeHtml(fallbackRaw);
  }
}

/**
 * Automatically converts plain everyday math shorthand written outside `$...$`
 * (`-18/30`, `44/-72`, `(x+1)/(x-1)`, `sqrt(x+1)`, `√3`, `∛8`, `x^2`) into crisp
 * stacked KaTeX formulas while protecting URLs, dates (`21/10/2020`), and words (`True/False`).
 */
function renderNaturalSegment(segment: string): string {
  const naturalRegex =
    /(https?:\/\/[^\s<]+|\b\d{1,4}\/\d{1,2}\/\d{2,4}\b|(?:cbrt|∛)\(([^()\n]+)\)|∛([A-Za-z0-9π]+)|(?:sqrt|√)\(([^()\n]+)\)|√([A-Za-z0-9π]+)|\(([^()\n]{1,36})\)\s*\/\s*\(([^()\n]{1,36})\)|(?<![A-Za-z0-9/\\])(-?\d+[a-zA-Z]?|π)\s*\/\s*(-?\d+[a-zA-Z]?|π)(?![A-Za-z0-9/])|(?<![A-Za-z0-9/\\])([a-zA-Z])\s*\/\s*(-?\d+)(?![A-Za-z0-9/])|(?<![A-Za-z0-9/\\])(-?\d+)\s*\/\s*([a-zA-Z])(?![A-Za-z0-9/])|([A-Za-z0-9πθ]+)\^(-?\d+|[a-zA-Z])(?!\^))/g;

  let out = "";
  let cursor = 0;

  for (const match of segment.matchAll(naturalRegex)) {
    const idx = match.index ?? 0;
    if (idx > cursor) {
      out += renderInlineFormatting(escapeHtml(segment.slice(cursor, idx)));
    }

    const full = match[0];

    if (
      full.startsWith("http://") ||
      full.startsWith("https://") ||
      /^\d{1,4}\/\d{1,2}\/\d{2,4}$/.test(full)
    ) {
      out += renderInlineFormatting(escapeHtml(full));
    } else if (match[1] && (full.startsWith("cbrt(") || full.startsWith("∛("))) {
      out += renderKatexSafe(
        `\\sqrt[3]{${normalizeNaturalTexFragment(match[1])}}`,
        false,
        full
      );
    } else if (match[2]) {
      out += renderKatexSafe(
        `\\sqrt[3]{${normalizeNaturalTexFragment(match[2])}}`,
        false,
        full
      );
    } else if (match[3]) {
      out += renderKatexSafe(
        `\\sqrt{${normalizeNaturalTexFragment(match[3])}}`,
        false,
        full
      );
    } else if (match[4]) {
      out += renderKatexSafe(
        `\\sqrt{${normalizeNaturalTexFragment(match[4])}}`,
        false,
        full
      );
    } else if (match[5] && match[6]) {
      out += renderKatexSafe(
        `\\dfrac{${normalizeNaturalTexFragment(match[5])}}{${normalizeNaturalTexFragment(match[6])}}`,
        false,
        full
      );
    } else if (match[7] && match[8]) {
      out += renderKatexSafe(
        `\\dfrac{${normalizeNaturalTexFragment(match[7])}}{${normalizeNaturalTexFragment(match[8])}}`,
        false,
        full
      );
    } else if (match[9] && match[10]) {
      out += renderKatexSafe(
        `\\dfrac{${normalizeNaturalTexFragment(match[9])}}{${normalizeNaturalTexFragment(match[10])}}`,
        false,
        full
      );
    } else if (match[11] && match[12]) {
      out += renderKatexSafe(
        `\\dfrac{${normalizeNaturalTexFragment(match[11])}}{${normalizeNaturalTexFragment(match[12])}}`,
        false,
        full
      );
    } else if (match[13] && match[14]) {
      out += renderKatexSafe(
        `${normalizeNaturalTexFragment(match[13])}^{${normalizeNaturalTexFragment(match[14])}}`,
        false,
        full
      );
    } else {
      out += renderInlineFormatting(escapeHtml(full));
    }

    cursor = idx + full.length;
  }

  if (cursor < segment.length) {
    out += renderInlineFormatting(escapeHtml(segment.slice(cursor)));
  }

  return out;
}

function renderLatexAndNatural(plain: string): string {
  const tokenRegex =
    /(\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]|\$[^$\n]+?\$|\\\([\s\S]+?\\\))/g;
  let result = "";
  let lastIndex = 0;

  for (const match of plain.matchAll(tokenRegex)) {
    const idx = match.index ?? 0;
    if (idx > lastIndex) {
      result += renderNaturalSegment(plain.slice(lastIndex, idx));
    }

    const token = match[0];
    const isDisplay = token.startsWith("$$") || token.startsWith("\\[");
    const tex = token
      .slice(
        isDisplay ? 2 : token.startsWith("\\(") ? 2 : 1,
        token.endsWith("$$") || token.endsWith("\\]") || token.endsWith("\\)")
          ? -2
          : -1
      )
      .trim();

    result += renderKatexSafe(tex, isDisplay, token);
    lastIndex = idx + token.length;
  }

  if (lastIndex < plain.length) {
    result += renderNaturalSegment(plain.slice(lastIndex));
  }

  return result;
}

function sanitizeAndRenderEditorHtml(html: string): string {
  // Strip any unsafe script/event/iframe fragments before walking tags
  const cleaned = html
    .replace(/<(script|style|iframe|object|embed)[^>]*>[\s\S]*?<\/\1>/gi, "")
    .replace(/\son\w+=(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/javascript:/gi, "");

  const tagParts = cleaned.split(/(<[^>]+>)/g);
  return tagParts
    .map((part) => {
      if (!part) return "";
      if (part.startsWith("<") && part.endsWith(">")) {
        return part;
      }
      return renderLatexAndNatural(decodeBasicEntities(part));
    })
    .join("");
}

export function isRichEditorHtml(input?: string | null): boolean {
  if (!input) return false;
  return /<\/?(p|div|span|strong|b|em|i|u|s|mark|h[1-6]|ul|ol|li|blockquote|sup|sub|br)\b[^>]*>/i.test(
    input
  );
}

/**
 * Safely renders Tiptap rich HTML OR plain academic markup + KaTeX equations
 * (`$$...$$`, `$...$`, `\\[...\\]`, `\\(...\\)`) + zero-LaTeX shorthand
 * (`-18/30`, `√(x+1)`, `x^2`).
 */
export function renderAcademicRichText(input?: string | null): string {
  const source = String(input ?? "");
  if (!source) return "";

  if (isRichEditorHtml(source)) {
    return sanitizeAndRenderEditorHtml(source);
  }
  return renderLatexAndNatural(source);
}

export function hasRichMathMarkup(text?: string | null): boolean {
  if (!text) return false;
  return (
    text.includes("$") ||
    text.includes("**") ||
    text.includes("√") ||
    text.includes("∛") ||
    /sqrt\(|cbrt\(/i.test(text) ||
    /(^|[\s(>])-?\d+[a-zA-Z]?\s*\/\s*-?\d+[a-zA-Z]?/.test(text) ||
    /[A-Za-z0-9)]\^-?\d+/.test(text)
  );
}
