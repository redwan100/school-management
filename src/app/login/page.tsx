"use client";

import { useEffect, useRef, useState } from "react";
import { TransitionLink as Link, useTransitionRouter as useRouter } from "@/components/providers/PageTransitionProvider";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import {
  AlertCircle,
  ArrowRight,
  Award,
  BookOpen,
  Briefcase,
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  GraduationCap,
  Home,
  Loader2,
  Lock,
  Mail,
  Newspaper,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { BrandLogo } from "@/components/common/BrandLogo";
import { ThemeSwitcher } from "@/components/common/ThemeSwitcher";
import { useInstitutionBranding } from "@/components/providers/BrandingProvider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { baseApi, useLoginMutation } from "@/redux/api/baseApi";
import { setCredentials } from "@/redux/features/authSlice";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";

gsap.registerPlugin(useGSAP);

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches)
  );
}

type RoleOption = "SUPER_ADMIN" | "SCHOOL_ADMIN" | "TEACHER" | "STUDENT";

const ROLE_CARDS: Array<{
  id: RoleOption;
  label: string;
  shortLabel: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
  tone: string;
}> = [
  {
    id: "SUPER_ADMIN",
    label: "Super Admin",
    shortLabel: "Super Admin",
    desc: "Full institutional system & user governance",
    icon: ShieldCheck,
    tone: "text-primary bg-primary/12 border-primary/25",
  },
  {
    id: "SCHOOL_ADMIN",
    label: "School Admin",
    shortLabel: "Admin",
    desc: "Admissions, classes, fees, exams & approvals",
    icon: Building2,
    tone: "text-sky-600 dark:text-sky-400 bg-sky-500/12 border-sky-500/25",
  },
  {
    id: "TEACHER",
    label: "Faculty / Teacher",
    shortLabel: "Teacher",
    desc: "Attendance, marksheets, lessons & campus blogs",
    icon: Briefcase,
    tone: "text-amber-600 dark:text-amber-400 bg-amber-500/12 border-amber-500/25",
  },
  {
    id: "STUDENT",
    label: "Student Portal",
    shortLabel: "Student",
    desc: "Class routine, marks, fee dues & blog drafts",
    icon: GraduationCap,
    tone: "text-emerald-600 dark:text-emerald-400 bg-emerald-500/12 border-emerald-500/25",
  },
];

const FEATURE_HIGHLIGHTS = [
  {
    title: "Academics",
    desc: "Routines, subjects & attendance",
    icon: BookOpen,
    iconTone: "bg-primary/12 text-primary border-primary/20",
  },
  {
    title: "Evaluations",
    desc: "Result sheets & GPA ledgers",
    icon: Award,
    iconTone: "bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
  },
  {
    title: "Blog Studio",
    desc: "Rich editor & campus stories",
    icon: Newspaper,
    iconTone: "bg-chart-5/12 text-chart-5 border-chart-5/20",
  },
];

export default function LoginPage() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { isAuthenticated, hydrated } = useAppSelector((state) => state.auth);
  const { branding } = useInstitutionBranding();
  const [login, { isLoading }] = useLoginMutation();

  const [selectedRole, setSelectedRole] = useState<RoleOption>("SUPER_ADMIN");
  const [email, setEmail] = useState("superadmin@saas.com");
  const [password, setPassword] = useState("password123");
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const pageRef = useRef<HTMLDivElement | null>(null);
  const heroCardRef = useRef<HTMLDivElement | null>(null);
  const heroImgRef = useRef<HTMLImageElement | null>(null);
  const roleBannerRef = useRef<HTMLDivElement | null>(null);
  const formCardRef = useRef<HTMLDivElement | null>(null);
  const isFirstRoleRender = useRef(true);

  useEffect(() => {
    if (hydrated && isAuthenticated) {
      router.replace("/dashboard");
    }
  }, [hydrated, isAuthenticated, router]);

  // Choreographed GSAP entrance timeline + continuous ambient background orbs
  useGSAP(
    () => {
      if (prefersReducedMotion()) return;

      // Ambient drifting background glows
      gsap.to(".gsap-orb-1", {
        x: 36,
        y: 28,
        scale: 1.08,
        duration: 7.5,
        repeat: -1,
        yoyo: true,
        ease: "sine.inOut",
      });
      gsap.to(".gsap-orb-2", {
        x: -32,
        y: -26,
        scale: 1.1,
        duration: 8.5,
        repeat: -1,
        yoyo: true,
        ease: "sine.inOut",
      });

      const viaRouteCurtain = document.documentElement.dataset.vtCurtain === "active";
      const startOpacity = viaRouteCurtain ? 1 : 0;

      const tl = gsap.timeline({ defaults: { ease: "power3.out" } });

      tl.from(".gsap-nav", {
        y: -14,
        opacity: startOpacity,
        duration: 0.42,
        clearProps: "transform",
      })
        .from(
          ".gsap-hero-frame",
          {
            y: 22,
            scale: 0.98,
            opacity: startOpacity,
            duration: 0.58,
            clearProps: "transform",
          },
          "-=0.25"
        )
        .from(
          ".gsap-hero-img",
          {
            scale: 1.06,
            duration: 0.8,
            ease: "power2.out",
          },
          "<"
        )
        .from(
          ".gsap-hero-caption",
          {
            y: 12,
            opacity: startOpacity,
            duration: 0.42,
            clearProps: "transform",
          },
          "-=0.45"
        )
        .from(
          ".gsap-feature-card",
          {
            y: 16,
            opacity: startOpacity,
            duration: 0.45,
            stagger: 0.07,
            clearProps: "transform",
          },
          "-=0.32"
        )
        .from(
          ".gsap-role-banner",
          {
            y: 14,
            opacity: startOpacity,
            duration: 0.42,
            clearProps: "transform",
          },
          "-=0.25"
        )
        .from(
          ".gsap-login-card",
          {
            x: 18,
            y: 14,
            scale: 0.988,
            opacity: startOpacity,
            duration: 0.55,
            clearProps: "transform",
          },
          0.12
        )
        .from(
          ".gsap-form-stagger",
          {
            y: 12,
            opacity: startOpacity,
            duration: 0.4,
            stagger: 0.05,
            clearProps: "transform",
          },
          0.26
        )
        .from(
          ".gsap-footer",
          {
            opacity: startOpacity,
            y: 8,
            duration: 0.38,
            clearProps: "transform",
          },
          "-=0.2"
        );
    },
    { scope: pageRef }
  );

  // Tactile feedback animation whenever the user switches Role Preset
  useGSAP(
    () => {
      if (isFirstRoleRender.current) {
        isFirstRoleRender.current = false;
        return;
      }
      if (prefersReducedMotion()) return;

      if (roleBannerRef.current) {
        gsap.fromTo(
          roleBannerRef.current,
          { y: 6, scale: 0.985, opacity: 0.7 },
          { y: 0, scale: 1, opacity: 1, duration: 0.32, ease: "back.out(1.7)" }
        );
      }

      gsap.fromTo(
        ".gsap-role-btn-active",
        { scale: 0.93 },
        { scale: 1, duration: 0.34, ease: "back.out(2.2)" }
      );
    },
    { dependencies: [selectedRole], scope: pageRef }
  );

  // Subtle error shake feedback if authentication fails
  useGSAP(
    () => {
      if (!errorMessage || prefersReducedMotion() || !formCardRef.current) return;
      gsap.fromTo(
        formCardRef.current,
        { x: -6 },
        {
          x: 0,
          duration: 0.45,
          ease: "elastic.out(1.4, 0.35)",
          clearProps: "transform",
        }
      );
    },
    { dependencies: [errorMessage] }
  );

  const handleHeroMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (prefersReducedMotion() || !heroCardRef.current || !heroImgRef.current) return;
    const rect = heroCardRef.current.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / rect.width - 0.5;
    const relY = (e.clientY - rect.top) / rect.height - 0.5;

    gsap.to(heroCardRef.current, {
      rotateY: relX * 4,
      rotateX: -relY * 4,
      transformPerspective: 900,
      duration: 0.4,
      ease: "power2.out",
    });
    gsap.to(heroImgRef.current, {
      x: relX * -10,
      y: relY * -10,
      scale: 1.04,
      duration: 0.5,
      ease: "power2.out",
    });
  };

  const handleHeroMouseLeave = () => {
    if (prefersReducedMotion() || !heroCardRef.current || !heroImgRef.current) return;
    gsap.to(heroCardRef.current, {
      rotateY: 0,
      rotateX: 0,
      duration: 0.55,
      ease: "power3.out",
    });
    gsap.to(heroImgRef.current, {
      x: 0,
      y: 0,
      scale: 1,
      duration: 0.6,
      ease: "power3.out",
    });
  };

  const handleFeatureCardHover = (target: HTMLDivElement, entering: boolean) => {
    if (prefersReducedMotion()) return;
    const iconEl = target.querySelector(".gsap-feature-icon");
    gsap.to(target, {
      y: entering ? -4 : 0,
      duration: 0.25,
      ease: "power2.out",
      overwrite: "auto",
    });
    if (iconEl) {
      gsap.to(iconEl, {
        scale: entering ? 1.12 : 1,
        rotation: entering ? -6 : 0,
        duration: 0.28,
        ease: "back.out(2)",
        overwrite: "auto",
      });
    }
  };

  const handleRoleSelect = (role: RoleOption) => {
    setSelectedRole(role);
    setErrorMessage("");
    if (role === "STUDENT") {
      setEmail("redwan@gmail.com");
      setPassword("1345678");
    } else if (role === "TEACHER") {
      setEmail("teacher.rahim@ideal.edu");
      setPassword("password123");
    } else if (role === "SCHOOL_ADMIN") {
      setEmail("admin@ideal.edu");
      setPassword("teacher123");
    } else if (role === "SUPER_ADMIN") {
      setEmail("superadmin@saas.com");
      setPassword("password123");
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage("");

    try {
      const res = await login({
        email,
        password,
        roleQuickLogin: selectedRole,
        tenantSlug: selectedRole === "SUPER_ADMIN" ? undefined : "ideal-school",
      }).unwrap();

      if (res?.success && res?.user) {
        setSuccessMessage(`Welcome back, ${res.user.name}!`);
        dispatch(baseApi.util.resetApiState());
        dispatch(
          setCredentials({
            user: res.user,
          })
        );
        if (!prefersReducedMotion() && formCardRef.current) {
          gsap.to(formCardRef.current, {
            scale: 0.98,
            opacity: 0.85,
            duration: 0.3,
            ease: "power2.inOut",
          });
        }
        setTimeout(() => {
          router.push("/dashboard");
        }, 120);
      }
    } catch (err: unknown) {
      const apiErr = err as { data?: { message?: string } } | null;
      setErrorMessage(
        apiErr?.data?.message ||
          "Invalid email or password. Please verify your credentials."
      );
    }
  };

  const activeRoleMeta =
    ROLE_CARDS.find((r) => r.id === selectedRole) || ROLE_CARDS[0];
  const ActiveRoleIcon = activeRoleMeta.icon;

  return (
    <div
      ref={pageRef}
      className="relative min-h-screen w-full overflow-hidden bg-gradient-to-br from-primary/[0.06] via-background to-chart-5/[0.06] flex flex-col justify-between font-sans"
    >
      {/* Architectural Background Grid & Ambient GSAP Floating Orbs */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(var(--border)_1px,transparent_1px)] [background-size:24px_24px] opacity-55 [mask-image:radial-gradient(ellipse_75%_65%_at_50%_45%,#000_55%,transparent_100%)]"
      />
      <div className="gsap-orb-1 pointer-events-none absolute -top-32 -left-24 h-[26rem] w-[26rem] rounded-full bg-primary/14 blur-3xl" />
      <div className="gsap-orb-2 pointer-events-none absolute -bottom-32 -right-24 h-[26rem] w-[26rem] rounded-full bg-chart-5/14 blur-3xl" />

      {/* Top Glassmorphic Navigation Bar */}
      <header className="gsap-nav relative z-10 border-b border-border/65 bg-background/75 backdrop-blur-xl">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-3 group">
            <BrandLogo
              logoUrl={branding.logoUrl}
              schoolName={branding.name}
              className="h-9 w-9 group-hover:scale-105 transition-transform"
              iconClassName="h-5 w-5"
            />
            <div>
              <span className="font-bold text-sm text-foreground tracking-tight block leading-tight group-hover:text-primary transition-colors">
                {branding.name}
              </span>
              <span className="text-[11px] text-muted-foreground font-medium">
                {branding.tagline || "Institutional Management Portal"}
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-2.5">
            <Link href="/">
              <Button
                variant="outline"
                size="sm"
                className="h-9 rounded-xl px-3.5 text-xs font-medium gap-1.5 cursor-pointer bg-card/85 hover:border-primary/40 transition-colors"
              >
                <Home className="h-3.5 w-3.5 text-primary" />
                <span className="hidden sm:inline">Public Website</span>
              </Button>
            </Link>
            <ThemeSwitcher />
          </div>
        </div>
      </header>

      {/* Main Split Showcase */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-4 sm:px-6 py-8 lg:py-12">
        <div className="max-w-5xl w-full grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-10 items-center">
          {/* Left Editorial Visual Column */}
          <div className="hidden lg:flex lg:col-span-6 flex-col gap-5">
            <div
              ref={heroCardRef}
              onMouseMove={handleHeroMouseMove}
              onMouseLeave={handleHeroMouseLeave}
              className="gsap-hero-frame rounded-3xl border border-border/80 bg-card/90 p-2.5 shadow-xl backdrop-blur-md will-change-transform"
            >
              <div className="relative overflow-hidden rounded-2xl aspect-[16/10] bg-muted">
                <img
                  ref={heroImgRef}
                  src={branding.bannerUrl || "/images/campus-hero.jpg"}
                  alt={`${branding.name} Campus`}
                  className="gsap-hero-img w-full h-full object-cover will-change-transform"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
                <div className="absolute top-3.5 left-3.5">
                  <Badge className="bg-card/90 text-foreground backdrop-blur-md border border-border/60 text-[10px] font-semibold gap-1.5 px-2.5 py-1 shadow-xs">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    Academic Session {new Date().getFullYear()}
                  </Badge>
                </div>
                <div className="gsap-hero-caption absolute bottom-4 left-4 right-4 text-white space-y-1">
                  <p className="text-[11px] uppercase tracking-wider font-semibold text-white/80">
                    Unified Campus Ecosystem
                  </p>
                  <h2 className="text-xl font-bold leading-snug">
                    One connected workspace for Administration, Faculty &amp;
                    Students.
                  </h2>
                </div>
              </div>
            </div>

            {/* 3 Highlight Cards with GSAP Hover Lift */}
            <div className="grid grid-cols-3 gap-3">
              {FEATURE_HIGHLIGHTS.map((item) => {
                const FIcon = item.icon;
                return (
                  <div
                    key={item.title}
                    onMouseEnter={(e) => handleFeatureCardHover(e.currentTarget, true)}
                    onMouseLeave={(e) => handleFeatureCardHover(e.currentTarget, false)}
                    className="gsap-feature-card rounded-2xl border border-border/80 bg-card/85 backdrop-blur-sm p-3.5 space-y-2 shadow-2xs hover:border-primary/30 hover:shadow-md transition-shadow cursor-default"
                  >
                    <div
                      className={cn(
                        "gsap-feature-icon h-8 w-8 rounded-xl border flex items-center justify-center",
                        item.iconTone
                      )}
                    >
                      <FIcon className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-foreground">{item.title}</p>
                      <p className="text-[11px] text-muted-foreground leading-snug mt-0.5">
                        {item.desc}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Live Selected Role Clearance Card */}
            <div
              ref={roleBannerRef}
              className="gsap-role-banner rounded-2xl border border-primary/20 bg-card/85 backdrop-blur-sm px-4 py-3.5 flex items-center justify-between gap-3 shadow-2xs"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={cn(
                    "h-10 w-10 rounded-xl border flex items-center justify-center shrink-0",
                    activeRoleMeta.tone
                  )}
                >
                  <ActiveRoleIcon className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-foreground">
                    Active Selection: {activeRoleMeta.label}
                  </p>
                  <p className="text-[11px] text-muted-foreground truncate">
                    {activeRoleMeta.desc}
                  </p>
                </div>
              </div>
              <span className="h-2 w-2 rounded-full bg-primary animate-pulse shrink-0" />
            </div>
          </div>

          {/* Right Modern Login Form Card */}
          <div className="lg:col-span-6 w-full max-w-md mx-auto lg:max-w-none">
            <div
              ref={formCardRef}
              className="gsap-login-card rounded-3xl border border-border/85 bg-card/95 backdrop-blur-xl shadow-2xl overflow-hidden"
            >
              <div className="p-6 sm:p-8 space-y-6">
                {/* Form Header */}
                <div className="gsap-form-stagger flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-primary/10 border border-primary/20 text-primary text-[10px] font-bold uppercase tracking-wider">
                      <Sparkles className="h-3 w-3" />
                      Secure Portal Access
                    </div>
                    <h1 className="text-2xl font-extrabold tracking-tight text-foreground pt-0.5">
                      Welcome Back
                    </h1>
                    <p className="text-xs text-muted-foreground">
                      Choose your role or enter your institutional credentials
                      to continue.
                    </p>
                  </div>
                  <BrandLogo
                    logoUrl={branding.logoUrl}
                    schoolName={branding.name}
                    className="h-11 w-11 rounded-2xl shadow-sm"
                    iconClassName="h-5 w-5"
                  />
                </div>

                {/* 4-Role Modern Quick Switcher */}
                <div className="gsap-form-stagger space-y-2">
                  <Label className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    Quick Role Preset
                  </Label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {ROLE_CARDS.map((role) => {
                      const Icon = role.icon;
                      const active = selectedRole === role.id;
                      return (
                        <button
                          key={role.id}
                          type="button"
                          onClick={() => handleRoleSelect(role.id)}
                          className={cn(
                            "p-2.5 rounded-2xl border text-center flex flex-col items-center justify-center gap-1.5 transition-all duration-200 cursor-pointer",
                            active
                              ? "gsap-role-btn-active bg-primary/10 border-primary text-primary shadow-xs ring-1 ring-primary/30"
                              : "bg-muted/35 border-border/80 text-muted-foreground hover:bg-muted/70 hover:text-foreground hover:-translate-y-0.5"
                          )}
                        >
                          <div
                            className={cn(
                              "h-7 w-7 rounded-xl flex items-center justify-center transition-colors",
                              active
                                ? "bg-primary text-primary-foreground shadow-2xs"
                                : "bg-card text-muted-foreground border border-border/80"
                            )}
                          >
                            <Icon className="h-3.5 w-3.5" />
                          </div>
                          <span className="text-[11px] font-bold leading-tight">
                            {role.shortLabel}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Credentials Form */}
                <form onSubmit={handleLogin} className="space-y-4">
                  {errorMessage && (
                    <div className="p-3 rounded-xl text-xs font-medium bg-destructive/10 text-destructive border border-destructive/25 flex items-center gap-2">
                      <AlertCircle className="h-4 w-4 shrink-0" />
                      <span>{errorMessage}</span>
                    </div>
                  )}

                  {successMessage && (
                    <div className="p-3 rounded-xl text-xs font-medium bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25 flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                      <span>{successMessage}</span>
                    </div>
                  )}

                  <div className="gsap-form-stagger space-y-1.5">
                    <Label
                      htmlFor="login-email"
                      className="text-xs font-semibold text-foreground"
                    >
                      Email Address
                    </Label>
                    <div className="relative group">
                      <Mail className="h-4 w-4 text-primary/70 group-focus-within:text-primary transition-colors absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <Input
                        id="login-email"
                        type="email"
                        placeholder="name@school.edu"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="h-11 pl-10 rounded-xl text-xs bg-background/80 border-border/90 focus-visible:ring-primary transition-shadow"
                        required
                      />
                    </div>
                  </div>

                  <div className="gsap-form-stagger space-y-1.5">
                    <div className="flex items-center justify-between">
                      <Label
                        htmlFor="login-password"
                        className="text-xs font-semibold text-foreground"
                      >
                        Account Password
                      </Label>
                      <span className="text-[11px] font-medium text-muted-foreground">
                        Protected by bcrypt
                      </span>
                    </div>
                    <div className="relative group">
                      <Lock className="h-4 w-4 text-primary/70 group-focus-within:text-primary transition-colors absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <Input
                        id="login-password"
                        type={showPassword ? "text" : "password"}
                        placeholder="••••••••"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="h-11 pl-10 pr-10 rounded-xl text-xs bg-background/80 border-border/90 focus-visible:ring-primary transition-shadow"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={
                          showPassword ? "Hide password" : "Show password"
                        }
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                      >
                        {showPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="gsap-form-stagger pt-1">
                    <Button
                      type="submit"
                      disabled={isLoading}
                      onMouseEnter={(e) => {
                        if (!prefersReducedMotion() && !isLoading) {
                          gsap.to(e.currentTarget, {
                            y: -2,
                            duration: 0.2,
                            ease: "power2.out",
                          });
                        }
                      }}
                      onMouseLeave={(e) => {
                        if (!prefersReducedMotion()) {
                          gsap.to(e.currentTarget, {
                            y: 0,
                            duration: 0.2,
                            ease: "power2.out",
                          });
                        }
                      }}
                      className="w-full h-11 rounded-xl text-xs font-bold cursor-pointer bg-gradient-to-r from-primary to-primary/90 text-primary-foreground hover:opacity-95 shadow-lg shadow-primary/20 flex items-center justify-center gap-2 transition-opacity"
                    >
                      {isLoading ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Authenticating Portal...
                        </>
                      ) : (
                        <>
                          Sign In as {activeRoleMeta.label}
                          <ArrowRight className="h-4 w-4" />
                        </>
                      )}
                    </Button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Subtle Footer */}
      <footer className="gsap-footer relative z-10 py-4 px-4 text-center text-[11px] text-muted-foreground">
        &copy; {new Date().getFullYear()} {branding.name} &bull; Role-Protected Portal
      </footer>
    </div>
  );
}
