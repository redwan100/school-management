"use client";

import { useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(useGSAP);

interface AnimatedNumberProps {
  value: string | number;
  className?: string;
  duration?: number;
}

interface ParsedMetricValue {
  hasNumber: boolean;
  prefix: string;
  numeric: number;
  suffix: string;
  decimals: number;
  useGrouping: boolean;
}

function parseMetricValue(raw: string | number): ParsedMetricValue {
  if (typeof raw === "number") {
    const decimals = Number.isInteger(raw)
      ? 0
      : (String(raw).split(".")[1] || "").length;
    return {
      hasNumber: Number.isFinite(raw),
      prefix: "",
      numeric: Number.isFinite(raw) ? raw : 0,
      suffix: "",
      decimals,
      useGrouping: Math.abs(raw) >= 1000,
    };
  }

  const str = String(raw ?? "");
  const match = /^([^0-9-]*)(-?\d{1,3}(?:,\d{3})*(?:\.\d+)?|-?\d+(?:\.\d+)?)(.*)$/.exec(str);
  if (!match) {
    return {
      hasNumber: false,
      prefix: str,
      numeric: 0,
      suffix: "",
      decimals: 0,
      useGrouping: false,
    };
  }

  const [, prefix, numToken, suffix] = match;
  const cleanNum = numToken.replace(/,/g, "");
  const numeric = Number(cleanNum);
  if (!Number.isFinite(numeric)) {
    return {
      hasNumber: false,
      prefix: str,
      numeric: 0,
      suffix: "",
      decimals: 0,
      useGrouping: false,
    };
  }

  const dotIdx = cleanNum.indexOf(".");
  const decimals = dotIdx >= 0 ? cleanNum.length - dotIdx - 1 : 0;
  const useGrouping = numToken.includes(",") || Math.abs(numeric) >= 1000;

  return {
    hasNumber: true,
    prefix,
    numeric,
    suffix,
    decimals,
    useGrouping,
  };
}

function formatNumberDisplay(
  val: number,
  decimals: number,
  useGrouping: boolean
): string {
  const fixed = val.toFixed(decimals);
  if (!useGrouping) return fixed;
  const [intPart, decPart] = fixed.split(".");
  const groupedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return decPart !== undefined ? `${groupedInt}.${decPart}` : groupedInt;
}

const REEL_DIGITS = [
  0, 1, 2, 3, 4, 5, 6, 7, 8, 9,
  0, 1, 2, 3, 4, 5, 6, 7, 8, 9,
  0, 1, 2, 3, 4, 5, 6, 7, 8, 9,
];
const CELL_EM = 1.18;

function indexToYPercent(index: number): number {
  return -(index / REEL_DIGITS.length) * 100;
}

interface RollingDigitSlotProps {
  digit: number;
  totalNumeric: number;
  spinCycle: boolean;
  staggerIndex: number;
  duration: number;
}

function RollingDigitSlot({
  digit,
  totalNumeric,
  spinCycle,
  staggerIndex,
  duration,
}: RollingDigitSlotProps) {
  const reelRef = useRef<HTMLSpanElement | null>(null);
  const settledDigitRef = useRef<number | null>(null);
  const prevTotalRef = useRef<number>(totalNumeric);

  useGSAP(
    () => {
      const reel = reelRef.current;
      if (!reel) return;

      const direction: 1 | -1 = totalNumeric >= prevTotalRef.current ? 1 : -1;
      prevTotalRef.current = totalNumeric;

      const restIndex = 10 + digit;
      const prefersReducedMotion =
        typeof window !== "undefined" &&
        window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

      if (prefersReducedMotion) {
        settledDigitRef.current = digit;
        gsap.set(reel, { yPercent: indexToYPercent(restIndex) });
        return;
      }

      // First mount (StrictMode-safe: settledDigitRef updates ONLY after completion)
      if (settledDigitRef.current === null) {
        if (digit === 0 && !spinCycle) {
          settledDigitRef.current = 0;
          gsap.set(reel, { yPercent: indexToYPercent(restIndex) });
          return;
        }

        const startIdx = 0;
        const targetIdx = spinCycle ? 10 + digit : digit;

        gsap.fromTo(
          reel,
          { yPercent: indexToYPercent(startIdx) },
          {
            yPercent: indexToYPercent(targetIdx),
            duration: Math.max(0.75, duration + staggerIndex * 0.08),
            ease: "expo.out",
            overwrite: "auto",
            onComplete: () => {
              settledDigitRef.current = digit;
              if (reelRef.current) {
                gsap.set(reelRef.current, { yPercent: indexToYPercent(restIndex) });
              }
            },
          }
        );
        return;
      }

      const prevDigit = settledDigitRef.current;
      if (prevDigit === digit) {
        gsap.set(reel, { yPercent: indexToYPercent(restIndex) });
        return;
      }

      const startIdx = 10 + prevDigit;
      let targetIdx = 10 + digit;
      if (direction > 0 && digit < prevDigit) {
        targetIdx = 20 + digit;
      } else if (direction < 0 && digit > prevDigit) {
        targetIdx = digit;
      }

      gsap.fromTo(
        reel,
        { yPercent: indexToYPercent(startIdx) },
        {
          yPercent: indexToYPercent(targetIdx),
          duration: Math.max(0.55, duration * 0.7 + staggerIndex * 0.05),
          ease: "power3.out",
          overwrite: "auto",
          onComplete: () => {
            settledDigitRef.current = digit;
            if (reelRef.current) {
              gsap.set(reelRef.current, { yPercent: indexToYPercent(restIndex) });
            }
          },
        }
      );
    },
    { dependencies: [digit, totalNumeric, spinCycle, staggerIndex, duration] }
  );

  return (
    <span
      className="relative inline-block overflow-hidden w-[0.62em] text-center tabular-nums align-baseline [mask-image:linear-gradient(to_bottom,transparent_0%,black_14%,black_86%,transparent_100%)]"
      style={{ height: `${CELL_EM}em`, lineHeight: `${CELL_EM}em` }}
    >
      <span
        ref={reelRef}
        className="flex flex-col items-center will-change-transform"
      >
        {REEL_DIGITS.map((num, idx) => (
          <span
            key={idx}
            className="flex items-center justify-center w-full"
            style={{ height: `${CELL_EM}em`, lineHeight: `${CELL_EM}em` }}
          >
            {num}
          </span>
        ))}
      </span>
    </span>
  );
}

export function AnimatedNumber({
  value,
  className,
  duration = 1.25,
}: AnimatedNumberProps) {
  const parsed = parseMetricValue(value);

  if (!parsed.hasNumber) {
    return <span className={className}>{value}</span>;
  }

  const formattedNumber = formatNumberDisplay(
    parsed.numeric,
    parsed.decimals,
    parsed.useGrouping
  );
  const chars = formattedNumber.split("");
  const totalDigitSlots = chars.filter((c) => /\d/.test(c)).length;

  const tokens = chars.map((ch, idx) => {
    const isDigit = /\d/.test(ch);
    const posFromLeft = chars.slice(0, idx).filter((c) => /\d/.test(c)).length;
    return {
      key: `${isDigit ? "slot" : "sep"}-${chars.length - idx}`,
      ch,
      isDigit,
      posFromLeft,
      spinCycle:
        parsed.numeric !== 0 && posFromLeft >= Math.max(0, totalDigitSlots - 2),
    };
  });

  return (
    <span
      className={`inline-flex items-baseline flex-wrap tabular-nums ${
        className || ""
      }`.trim()}
    >
      {parsed.prefix && <span>{parsed.prefix}</span>}
      <span className="inline-flex items-baseline">
        {tokens.map((token) =>
          token.isDigit ? (
            <RollingDigitSlot
              key={token.key}
              digit={Number(token.ch)}
              totalNumeric={parsed.numeric}
              spinCycle={token.spinCycle}
              staggerIndex={token.posFromLeft}
              duration={duration}
            />
          ) : (
            <span key={token.key}>{token.ch}</span>
          )
        )}
      </span>
      {parsed.suffix && <span>{parsed.suffix}</span>}
    </span>
  );
}
