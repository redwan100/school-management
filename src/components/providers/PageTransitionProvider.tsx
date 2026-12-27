"use client";

import {
  createContext,
  forwardRef,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  type ComponentProps,
  type MouseEvent,
  type ReactNode,
} from "react";
import NextLink from "next/link";
import { usePathname, useRouter } from "next/navigation";
import gsap from "gsap";
import { prefersReducedMotion } from "@/hooks/useMotion";

type NavigateOptions = {
  scroll?: boolean;
};

type TransitionMode = "push" | "replace";
type CurtainScope = "global" | "dashboard";

interface CurtainRefs {
  overlay: HTMLDivElement | null;
  accent: HTMLDivElement | null;
  panel: HTMLDivElement | null;
}

interface PageTransitionContextValue {
  navigate: (href: string, mode?: TransitionMode, options?: NavigateOptions) => void;
  registerCurtain: (scope: CurtainScope, refs: CurtainRefs | null) => void;
}

const PageTransitionContext = createContext<PageTransitionContextValue | null>(null);

const CLIP_BOTTOM_COLLAPSED = "polygon(0% 100%, 100% 100%, 100% 100%, 0% 100%)";
const CLIP_FULL_OPEN = "polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)";
const CLIP_TOP_COLLAPSED = "polygon(0% 0%, 100% 0%, 100% 0%, 0% 0%)";

function resolveInternalUrl(href: string): URL | null {
  if (typeof window === "undefined") return null;
  try {
    const url = new URL(href, window.location.origin);
    if (url.origin !== window.location.origin) return null;
    return url;
  } catch {
    return null;
  }
}

/**
 * Dual-layer polygon curtain rendered either across the whole viewport ("global")
 * or scoped strictly over the `<main>` workspace inside DashboardShell ("dashboard")
 * so the sidebar and top navbar stay fixed in place.
 */
export function TransitionCurtainSlot({ scope }: { scope: CurtainScope }) {
  const ctx = useContext(PageTransitionContext);

  const overlayRef = useRef<HTMLDivElement | null>(null);
  const accentRef = useRef<HTMLDivElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!ctx) return;
    ctx.registerCurtain(scope, {
      overlay: overlayRef.current,
      accent: accentRef.current,
      panel: panelRef.current,
    });
    return () => {
      ctx.registerCurtain(scope, null);
    };
  }, [ctx, scope]);

  const positionClass =
    scope === "dashboard"
      ? "absolute inset-0 z-40"
      : "fixed inset-0 z-[9999]";

  return (
    <div
      ref={overlayRef}
      aria-hidden="true"
      data-transition-curtain={scope}
      style={{ display: "none" }}
      className={`${positionClass} pointer-events-none overflow-hidden select-none`}
    >
      {/* Deep brand leading curtain layer */}
      <div
        ref={accentRef}
        style={{
          clipPath: CLIP_BOTTOM_COLLAPSED,
          background:
            "linear-gradient(180deg, color-mix(in oklch, var(--primary) 88%, #020617) 0%, var(--primary) 100%)",
        }}
        className="absolute inset-0 will-change-[clip-path]"
      />

      {/* Deep obsidian brand-tinted architectural surface curtain */}
      <div
        ref={panelRef}
        style={{
          clipPath: CLIP_BOTTOM_COLLAPSED,
          background:
            "linear-gradient(165deg, color-mix(in oklch, var(--primary) 58%, #040914) 0%, color-mix(in oklch, var(--primary) 40%, #020617) 52%, color-mix(in oklch, var(--primary) 64%, #020617) 100%)",
        }}
        className="absolute inset-0 border-t-2 border-primary/70 will-change-[clip-path]"
      />
    </div>
  );
}

/**
 * Provides smooth GSAP polygon-curtain page transitions across all Next.js App Router
 * navigations without wrapping `router.push` inside React `startTransition` Promises.
 */
export function PageTransitionProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();

  const curtainsRef = useRef<Record<CurtainScope, CurtainRefs | null>>({
    global: null,
    dashboard: null,
  });

  const activeScopeRef = useRef<CurtainScope>("global");
  const timelineRef = useRef<gsap.core.Timeline | null>(null);

  const registerCurtain = useCallback((scope: CurtainScope, refs: CurtainRefs | null) => {
    curtainsRef.current[scope] = refs;
  }, []);

  const getActiveRefs = useCallback((): CurtainRefs | null => {
    const preferred = curtainsRef.current[activeScopeRef.current];
    if (preferred?.overlay && preferred?.accent && preferred?.panel) {
      return preferred;
    }
    return curtainsRef.current.global;
  }, []);

  const hideImmediately = useCallback((scope?: CurtainScope) => {
    timelineRef.current?.kill();
    timelineRef.current = null;
    const targets = scope
      ? [curtainsRef.current[scope]]
      : [curtainsRef.current.global, curtainsRef.current.dashboard];

    for (const refs of targets) {
      if (!refs?.overlay) continue;
      refs.overlay.style.display = "none";
      refs.overlay.style.pointerEvents = "none";
      if (refs.accent) refs.accent.style.clipPath = CLIP_BOTTOM_COLLAPSED;
      if (refs.panel) refs.panel.style.clipPath = CLIP_BOTTOM_COLLAPSED;
    }
    if (typeof document !== "undefined") {
      delete document.documentElement.dataset.vtCurtain;
    }
  }, []);

  useEffect(() => {
    return () => {
      timelineRef.current?.kill();
      if (typeof document !== "undefined") {
        delete document.documentElement.dataset.vtCurtain;
      }
    };
  }, []);

  const navigate = useCallback(
    (href: string, mode: TransitionMode = "push", options?: NavigateOptions) => {
      const performDirectNav = () => {
        if (mode === "replace") {
          router.replace(href, options);
        } else {
          router.push(href, options);
        }
      };

      const url = resolveInternalUrl(href);
      if (!url) {
        performDirectNav();
        return;
      }

      const currentPathname = typeof window !== "undefined" ? window.location.pathname : pathname;
      const currentSearch = typeof window !== "undefined" ? window.location.search : "";
      if (url.pathname === currentPathname && url.search === currentSearch) {
        performDirectNav();
        return;
      }

      if (prefersReducedMotion()) {
        performDirectNav();
        return;
      }

      const isIntraDashboard =
        currentPathname.startsWith("/dashboard") &&
        url.pathname.startsWith("/dashboard") &&
        Boolean(curtainsRef.current.dashboard?.overlay);

      const nextScope: CurtainScope = isIntraDashboard ? "dashboard" : "global";

      // Reset any opposing curtain if user clicks fast across scopes
      if (activeScopeRef.current !== nextScope) {
        hideImmediately(activeScopeRef.current);
      }

      activeScopeRef.current = nextScope;
      const refs = getActiveRefs();
      if (!refs?.overlay || !refs.accent || !refs.panel) {
        performDirectNav();
        return;
      }

      timelineRef.current?.kill();
      document.documentElement.dataset.vtCurtain = "active";

      refs.overlay.style.display = "block";
      refs.overlay.style.pointerEvents = "none";
      refs.accent.style.clipPath = CLIP_BOTTOM_COLLAPSED;
      refs.panel.style.clipPath = CLIP_BOTTOM_COLLAPSED;

      // Warm up destination route immediately while the curtain sweeps upward
      router.prefetch(href);

      let navigated = false;
      const triggerRouteSwap = () => {
        if (navigated) return;
        navigated = true;
        performDirectNav();
      };

      const tl = gsap.timeline({
        onComplete: () => {
          triggerRouteSwap();
          if (refs.overlay) {
            refs.overlay.style.display = "none";
          }
          if (refs.accent) refs.accent.style.clipPath = CLIP_BOTTOM_COLLAPSED;
          if (refs.panel) refs.panel.style.clipPath = CLIP_BOTTOM_COLLAPSED;
          delete document.documentElement.dataset.vtCurtain;
          timelineRef.current = null;
        },
      });

      // Continuous relaxed pass-through sweep: zero pause/hold on the full-screen curtain
      tl.to(refs.accent, {
        clipPath: CLIP_FULL_OPEN,
        duration: 0.36,
        ease: "power2.inOut",
      })
        .to(
          refs.panel,
          {
            clipPath: CLIP_FULL_OPEN,
            duration: 0.38,
            ease: "power2.inOut",
          },
          "-=0.29"
        )
        .call(triggerRouteSwap, undefined, 0.25)
        .to(
          refs.panel,
          {
            clipPath: CLIP_TOP_COLLAPSED,
            duration: 0.54,
            ease: "power3.out",
          },
          "-=0.04"
        )
        .to(
          refs.accent,
          {
            clipPath: CLIP_TOP_COLLAPSED,
            duration: 0.52,
            ease: "power3.out",
          },
          "-=0.44"
        );

      timelineRef.current = tl;
    },
    [getActiveRefs, hideImmediately, pathname, router]
  );

  const value = useMemo(
    () => ({ navigate, registerCurtain }),
    [navigate, registerCurtain]
  );

  return (
    <PageTransitionContext.Provider value={value}>
      {children}
      <TransitionCurtainSlot scope="global" />
    </PageTransitionContext.Provider>
  );
}

/**
 * Drop-in replacement for `next/navigation`'s `useRouter()` with GSAP curtain transitions enabled.
 */
export function useTransitionRouter() {
  const router = useRouter();
  const ctx = useContext(PageTransitionContext);

  return useMemo(
    () => ({
      ...router,
      push: (href: string, options?: NavigateOptions) => {
        if (ctx) {
          ctx.navigate(href, "push", options);
        } else {
          router.push(href, options);
        }
      },
      replace: (href: string, options?: NavigateOptions) => {
        if (ctx) {
          ctx.navigate(href, "replace", options);
        } else {
          router.replace(href, options);
        }
      },
    }),
    [router, ctx]
  );
}

function isModifiedClick(e: MouseEvent<HTMLAnchorElement>): boolean {
  return Boolean(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0);
}

export type TransitionLinkProps = ComponentProps<typeof NextLink>;

/**
 * Drop-in replacement for `next/link` that triggers Codegrid-style polygon curtain
 * transitions on normal internal route clicks while keeping prefetching intact.
 */
export const TransitionLink = forwardRef<HTMLAnchorElement, TransitionLinkProps>(
  function TransitionLink({ href, onClick, replace, scroll, target, download, ...rest }, ref) {
    const ctx = useContext(PageTransitionContext);

    const handleClick = (e: MouseEvent<HTMLAnchorElement>) => {
      onClick?.(e);
      if (e.defaultPrevented || !ctx) return;
      if (isModifiedClick(e)) return;
      if ((target && target !== "_self") || download) return;

      const hrefString =
        typeof href === "string"
          ? href
          : `${href.pathname || ""}${
              typeof href.query === "string"
                ? `?${href.query}`
                : href.query
                ? `?${new URLSearchParams(
                    Object.entries(href.query).reduce<Record<string, string>>((acc, [k, v]) => {
                      if (v !== undefined) acc[k] = String(v);
                      return acc;
                    }, {})
                  ).toString()}`
                : ""
            }${href.hash ? `#${href.hash.replace(/^#/, "")}` : ""}`;

      if (!hrefString || hrefString.startsWith("#")) return;
      const resolved = resolveInternalUrl(hrefString);
      if (!resolved) return;

      // Allow same-page anchor jumps to scroll natively without a curtain sweep
      if (
        resolved.pathname === window.location.pathname &&
        resolved.search === window.location.search
      ) {
        return;
      }

      e.preventDefault();
      ctx.navigate(hrefString, replace ? "replace" : "push", { scroll });
    };

    return (
      <NextLink
        ref={ref}
        href={href}
        replace={replace}
        scroll={scroll}
        target={target}
        download={download}
        onClick={handleClick}
        {...rest}
      />
    );
  }
);
