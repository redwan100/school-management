"use client";

import { useRef, type RefObject } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(useGSAP, ScrollTrigger);

export type PaginationDirection = "next" | "prev" | "filter";

/**
 * Checks whether the user prefers reduced motion for accessibility compliance.
 */
export function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches)
  );
}

/**
 * Finds the nearest vertical scroll container (e.g. `<main data-motion-scroller>` in DashboardShell)
 * or returns `null` when the page scrolls via `window`.
 */
function findScrollContainer(element: HTMLElement): HTMLElement | null {
  const marked = element.closest<HTMLElement>("[data-motion-scroller]");
  if (marked) return marked;

  let current = element.parentElement;
  while (current && current !== document.body && current !== document.documentElement) {
    const style = window.getComputedStyle(current);
    const overflowY = style.overflowY;
    if (overflowY === "auto" || overflowY === "scroll" || overflowY === "overlay") {
      return current;
    }
    current = current.parentElement;
  }
  return null;
}

/**
 * Determines whether an element is currently visible inside the active scroll viewport.
 */
function isInInitialViewport(
  el: HTMLElement,
  scroller: HTMLElement | null,
  buffer = 28
): boolean {
  const rect = el.getBoundingClientRect();
  if (rect.height === 0 && rect.width === 0) return true;

  if (scroller) {
    const sRect = scroller.getBoundingClientRect();
    return rect.top < sRect.bottom - buffer && rect.bottom > sRect.top;
  }

  const vh = window.innerHeight || document.documentElement.clientHeight;
  return rect.top < vh - buffer && rect.bottom > 0;
}

export interface UsePageEntranceOptions {
  /** Key that retriggers the entrance timeline when changed (e.g. Next.js pathname). */
  triggerKey?: string | number | null;
  /** Toggle to disable animation dynamically (defaults to true). */
  enabled?: boolean;
  /** Selector for the page header / banner & action buttons. */
  headerSelector?: string;
  /** Selector for summary / KPI cards. */
  kpiSelector?: string;
  /** Selector for main content / table containers. */
  contentSelector?: string;
  /** Selector for explicit below-the-fold scroll-reveal sections/cards. */
  revealSelector?: string;
}

/**
 * Viewport-aware GSAP motion choreography:
 * - Elements visible inside the initial viewport animate cleanly top-to-bottom on mount (`power3.out` / `expo.out`).
 * - Content below the viewport fold stays hidden smoothly and glides into place as you scroll down (`ScrollTrigger.batch`).
 * - Automatically detects custom scroll containers (`[data-motion-scroller]`) or `window` scrolling,
 *   clears `transform,opacity` on completion, and respects `prefers-reduced-motion`.
 */
export function usePageEntrance<T extends HTMLElement = HTMLDivElement>(
  scopeRef: RefObject<T | null>,
  options: UsePageEntranceOptions = {}
) {
  const {
    triggerKey = "default",
    enabled = true,
    headerSelector = '[data-motion="header"]',
    kpiSelector = '[data-motion="kpi"]',
    contentSelector = '[data-motion="content"]',
    revealSelector = '[data-motion="reveal"]',
  } = options;

  useGSAP(
    () => {
      const root = scopeRef.current;
      if (!root || !enabled || prefersReducedMotion()) return;

      const scroller = findScrollContainer(root);
      const seen = new Set<HTMLElement>();
      const dedupe = (nodes: HTMLElement[]) =>
        nodes.filter((node) => {
          if (seen.has(node)) return false;
          seen.add(node);
          return true;
        });

      const headerEls = dedupe(Array.from(root.querySelectorAll<HTMLElement>(headerSelector)));
      const kpiEls = dedupe(Array.from(root.querySelectorAll<HTMLElement>(kpiSelector)));
      const explicitRevealEls = dedupe(
        Array.from(root.querySelectorAll<HTMLElement>(revealSelector))
      );
      let contentEls = dedupe(Array.from(root.querySelectorAll<HTMLElement>(contentSelector)));

      // Auto-discover top-level module blocks when explicit [data-motion="content"] markers are omitted
      if (contentEls.length === 0 && explicitRevealEls.length === 0) {
        const moduleContainer =
          root.childElementCount === 1 && root.firstElementChild instanceof HTMLElement
            ? root.firstElementChild
            : root;

        const discovered: HTMLElement[] = [];
        for (const node of Array.from(moduleContainer.children)) {
          if (!(node instanceof HTMLElement)) continue;
          if (seen.has(node)) continue;

          // If a child wraps KPIs/headers alongside other cards, descend once so sibling cards animate individually
          const wrapsMotionTarget =
            node.querySelector(`${headerSelector}, ${kpiSelector}`) !== null;
          if (wrapsMotionTarget) {
            for (const nested of Array.from(node.children)) {
              if (!(nested instanceof HTMLElement) || seen.has(nested)) continue;
              if (nested.querySelector(`${headerSelector}, ${kpiSelector}`) === null) {
                seen.add(nested);
                discovered.push(nested);
              }
            }
          } else {
            seen.add(node);
            discovered.push(node);
          }
        }
        contentEls = discovered;
      }

      const inViewHeaders = headerEls.filter((el) => isInInitialViewport(el, scroller));
      const inViewKpis = kpiEls.filter((el) => isInInitialViewport(el, scroller));
      const inViewContent = contentEls.filter((el) => isInInitialViewport(el, scroller));
      const inViewReveals = explicitRevealEls.filter((el) => isInInitialViewport(el, scroller));

      const belowFoldTargets = [
        ...headerEls.filter((el) => !isInInitialViewport(el, scroller)),
        ...kpiEls.filter((el) => !isInInitialViewport(el, scroller)),
        ...contentEls.filter((el) => !isInInitialViewport(el, scroller)),
        ...explicitRevealEls.filter((el) => !isInInitialViewport(el, scroller)),
      ];

      // Keep initial content opaque when arriving beneath an active route curtain so there is zero blank layer gap
      const viaRouteCurtain = document.documentElement.dataset.vtCurtain === "active";
      const startOpacity = viaRouteCurtain ? 1 : 0;

      // 1. Animate everything currently inside the viewport immediately
      const tl = gsap.timeline({
        defaults: { overwrite: "auto" },
      });

      if (inViewHeaders.length > 0) {
        tl.from(inViewHeaders, {
          y: 12,
          opacity: startOpacity,
          duration: 0.45,
          ease: "power3.out",
          clearProps: "transform,opacity",
        });
      }

      if (inViewKpis.length > 0) {
        tl.from(
          inViewKpis,
          {
            y: 14,
            opacity: startOpacity,
            stagger: 0.045,
            duration: 0.46,
            ease: "power3.out",
            clearProps: "transform,opacity",
          },
          inViewHeaders.length > 0 ? "-=0.3" : 0
        );
      }

      const immediateBlocks = [...inViewContent, ...inViewReveals];
      if (immediateBlocks.length > 0) {
        tl.from(
          immediateBlocks,
          {
            y: 12,
            scale: 0.994,
            opacity: startOpacity,
            stagger: 0.05,
            duration: 0.48,
            ease: "expo.out",
            clearProps: "transform,opacity",
          },
          inViewHeaders.length > 0 || inViewKpis.length > 0 ? "-=0.32" : 0
        );
      }

      // 2. Scroll-triggered reveal for content below the initial viewport
      if (belowFoldTargets.length > 0) {
        gsap.set(belowFoldTargets, {
          y: 18,
          scale: 0.994,
          opacity: 0,
        });

        ScrollTrigger.batch(belowFoldTargets, {
          scroller: scroller || undefined,
          start: "top 90%",
          once: true,
          onEnter: (batch) => {
            gsap.to(batch, {
              y: 0,
              scale: 1,
              opacity: 1,
              duration: 0.52,
              stagger: 0.06,
              ease: "expo.out",
              overwrite: "auto",
              clearProps: "transform,opacity",
            });
          },
          onEnterBack: (batch) => {
            gsap.to(batch, {
              y: 0,
              scale: 1,
              opacity: 1,
              duration: 0.45,
              stagger: 0.04,
              ease: "power3.out",
              overwrite: "auto",
              clearProps: "transform,opacity",
            });
          },
        });
      }

      // Keep ScrollTrigger positions synced when async API data alters layout heights
      let refreshTimer: ReturnType<typeof setTimeout> | null = null;
      const scheduleRefresh = () => {
        if (refreshTimer) clearTimeout(refreshTimer);
        refreshTimer = setTimeout(() => {
          ScrollTrigger.refresh();
        }, 120);
      };

      const observer =
        typeof ResizeObserver !== "undefined"
          ? new ResizeObserver(() => scheduleRefresh())
          : null;
      observer?.observe(root);

      return () => {
        if (refreshTimer) clearTimeout(refreshTimer);
        observer?.disconnect();
      };
    },
    { dependencies: [triggerKey, enabled], scope: scopeRef }
  );
}

export interface UseScrollRevealOptions {
  /** Selector for elements within scopeRef to reveal on scroll. */
  selector?: string;
  /** Viewport offset start string (defaults to "top 90%"). */
  start?: string;
  /** Toggle to enable/disable dynamically. */
  enabled?: boolean;
}

/**
 * Lightweight standalone ScrollTrigger reveal hook: animates elements in the viewport on mount
 * and smoothly reveals elements below the fold as the user scrolls.
 */
export function useScrollReveal<T extends HTMLElement = HTMLDivElement>(
  scopeRef: RefObject<T | null>,
  options: UseScrollRevealOptions = {}
) {
  const { selector = "[data-motion='reveal']", start = "top 90%", enabled = true } = options;

  useGSAP(
    () => {
      const root = scopeRef.current;
      if (!root || !enabled || prefersReducedMotion()) return;

      const scroller = findScrollContainer(root);
      const targets = Array.from(root.querySelectorAll<HTMLElement>(selector));
      if (targets.length === 0) return;

      const inView = targets.filter((el) => isInInitialViewport(el, scroller));
      const belowFold = targets.filter((el) => !isInInitialViewport(el, scroller));

      if (inView.length > 0) {
        gsap.from(inView, {
          y: 14,
          scale: 0.992,
          opacity: 0,
          stagger: 0.055,
          duration: 0.5,
          ease: "expo.out",
          clearProps: "transform,opacity",
        });
      }

      if (belowFold.length > 0) {
        gsap.set(belowFold, { y: 18, scale: 0.994, opacity: 0 });
        ScrollTrigger.batch(belowFold, {
          scroller: scroller || undefined,
          start,
          once: true,
          onEnter: (batch) => {
            gsap.to(batch, {
              y: 0,
              scale: 1,
              opacity: 1,
              duration: 0.52,
              stagger: 0.06,
              ease: "expo.out",
              overwrite: "auto",
              clearProps: "transform,opacity",
            });
          },
          onEnterBack: (batch) => {
            gsap.to(batch, {
              y: 0,
              scale: 1,
              opacity: 1,
              duration: 0.45,
              stagger: 0.04,
              ease: "power3.out",
              overwrite: "auto",
              clearProps: "transform,opacity",
            });
          },
        });
      }
    },
    { dependencies: [selector, start, enabled], scope: scopeRef }
  );
}

export interface UseTableRowAnimationOptions {
  /** Active page number (1-indexed). */
  page: number;
  /** Unique signature of current row data (e.g., joined row IDs) so async fetches animate after render. */
  dataSignature: string | number;
  /** Set true while an API fetch or skeleton state is active so skeleton placeholders aren't animated. */
  isLoading?: boolean;
  /** CSS selector scoped within tableScopeRef targeting data rows (defaults to "tbody tr"). */
  rowSelector?: string;
  /** Preserve container min-height during page switches/fetches to eliminate pagination control jump. */
  stabilizeHeight?: boolean;
  /** Toggle to disable animation cleanly (defaults to true). */
  enabled?: boolean;
}

/**
 * Animates paginated/filtered data table rows (`tbody tr`) with a luxury, zero-overflow
 * inward settle (`scaleX`/`scaleY` + directional `transformOrigin` + `opacity`) using `expo.out`.
 * Strictly keeps rows within table container bounds so scrollbars never flash during transitions,
 * includes rapid-click tween cleanup, and stabilizes container height so pagination controls never jump.
 */
export function useTableRowAnimation<T extends HTMLElement = HTMLDivElement>(
  tableScopeRef: RefObject<T | null>,
  options: UseTableRowAnimationOptions
) {
  const {
    page,
    dataSignature,
    isLoading = false,
    rowSelector = "tbody tr",
    stabilizeHeight = true,
    enabled = true,
  } = options;

  const isMountedRef = useRef(false);
  const prevPageRef = useRef(page);
  const prevSigRef = useRef(dataSignature);
  const pendingDirRef = useRef<PaginationDirection>("filter");
  const releaseHeightTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const lockContainerHeight = () => {
    const container = tableScopeRef.current;
    if (!container || !stabilizeHeight) return;
    if (releaseHeightTimerRef.current) {
      clearTimeout(releaseHeightTimerRef.current);
      releaseHeightTimerRef.current = null;
    }
    const measured = container.offsetHeight;
    if (measured > 0) {
      container.style.minHeight = `${measured}px`;
    }
  };

  const releaseContainerHeight = () => {
    const container = tableScopeRef.current;
    if (!container) return;
    container.style.minHeight = "";
  };

  /**
   * Call before updating pagination/filter state to lock container height and hint direction.
   */
  const preparePageTransition = (nextPageOrDirection: number | PaginationDirection) => {
    lockContainerHeight();
    if (typeof nextPageOrDirection === "string") {
      pendingDirRef.current = nextPageOrDirection;
      return;
    }
    if (nextPageOrDirection > prevPageRef.current) {
      pendingDirRef.current = "next";
    } else if (nextPageOrDirection < prevPageRef.current) {
      pendingDirRef.current = "prev";
    } else {
      pendingDirRef.current = "filter";
    }
  };

  useGSAP(
    () => {
      const container = tableScopeRef.current;
      if (!container) return;

      if (!isMountedRef.current) {
        isMountedRef.current = true;
        prevPageRef.current = page;
        prevSigRef.current = dataSignature;
        return;
      }

      if (isLoading) {
        lockContainerHeight();
        return;
      }

      const pageChanged = page !== prevPageRef.current;
      const sigChanged = dataSignature !== prevSigRef.current;

      if (!pageChanged && !sigChanged) {
        return;
      }

      let direction: PaginationDirection = pendingDirRef.current;
      if (pageChanged) {
        direction = page > prevPageRef.current ? "next" : "prev";
      } else if (sigChanged) {
        direction = "filter";
      }

      prevPageRef.current = page;
      prevSigRef.current = dataSignature;
      pendingDirRef.current = "filter";

      if (!enabled || prefersReducedMotion()) {
        releaseContainerHeight();
        return;
      }

      const rows = Array.from(container.querySelectorAll<HTMLElement>(rowSelector));
      if (rows.length === 0) {
        releaseContainerHeight();
        return;
      }

      gsap.killTweensOf(rows);

      // Keep transforms strictly inward (scale < 1, zero x/y overflow) so table wrappers never flash scrollbars
      const transformOrigin =
        direction === "next"
          ? "88% 50%"
          : direction === "prev"
          ? "12% 50%"
          : "50% 0%";
      const staggerAmount = Math.min(0.2, Math.max(0.05, rows.length * 0.025));

      gsap.fromTo(
        rows,
        {
          opacity: 0,
          scaleX: direction === "filter" ? 0.992 : 0.986,
          scaleY: 0.96,
          transformOrigin,
        },
        {
          opacity: 1,
          scaleX: 1,
          scaleY: 1,
          duration: 0.44,
          stagger: {
            amount: staggerAmount,
            from: "start",
          },
          ease: "expo.out",
          overwrite: "auto",
          clearProps: "transform,transformOrigin,opacity",
          onComplete: () => {
            releaseHeightTimerRef.current = setTimeout(() => {
              releaseContainerHeight();
            }, 60);
          },
        }
      );

      return () => {
        if (releaseHeightTimerRef.current) {
          clearTimeout(releaseHeightTimerRef.current);
          releaseHeightTimerRef.current = null;
        }
      };
    },
    { dependencies: [page, dataSignature, isLoading, enabled], scope: tableScopeRef }
  );

  return {
    preparePageTransition,
    lockContainerHeight,
  };
}
