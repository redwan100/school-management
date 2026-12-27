"use client";

import { BrandLogo } from "@/components/common/BrandLogo";
import { useInstitutionBranding } from "@/components/providers/BrandingProvider";
import { ThemeSwitcher } from "@/components/common/ThemeSwitcher";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FormCheckbox } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { baseApi, useLoginMutation } from "@/redux/api/baseApi";
import { setCredentials } from "@/redux/features/authSlice";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";
import {
  AlertCircle,
  ArrowRight,
  Award,
  BookOpen,
  Briefcase,
  Building2,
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
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

type RoleOption = "SUPER_ADMIN" | "SCHOOL_ADMIN" | "TEACHER" | "STUDENT";

const ROLE_CARDS: Array<{
  id: RoleOption;
  label: string;
  shortLabel: string;
  desc: string;
  icon: any;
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

  useEffect(() => {
    if (hydrated && isAuthenticated) {
      router.replace("/dashboard");
    }
  }, [hydrated, isAuthenticated, router]);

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
          }),
        );
        setTimeout(() => {
          router.push("/dashboard");
        }, 450);
      }
    } catch (err: any) {
      setErrorMessage(
        err?.data?.message ||
          "Invalid email or password. Please verify your credentials.",
      );
    }
  };

  const activeRoleMeta =
    ROLE_CARDS.find((r) => r.id === selectedRole) || ROLE_CARDS[0];
  const ActiveRoleIcon = activeRoleMeta.icon;

  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-gradient-to-br from-primary/[0.06] via-background to-chart-5/[0.07] flex flex-col justify-between font-sans">
      {/* Subtle Decorative Ambient Glows */}
      <div className="pointer-events-none absolute -top-32 -left-24 h-96 w-96 rounded-full bg-primary/12 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-32 -right-24 h-96 w-96 rounded-full bg-chart-5/12 blur-3xl" />

      {/* Top Glassmorphic Navigation Bar */}
      <header className="relative z-10 border-b border-border/70 bg-background/75 backdrop-blur-lg">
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
                className="h-9 rounded-xl px-3.5 text-xs font-medium gap-1.5 cursor-pointer bg-card/80"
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
            <div className="rounded-3xl border border-border/80 bg-card/90 p-2.5 shadow-xl backdrop-blur-sm">
              <div className="relative overflow-hidden rounded-2xl aspect-[16/10] bg-muted">
                <img
                  src={branding.bannerUrl || "/images/campus-hero.jpg"}
                  alt={`${branding.name} Campus`}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
                <div className="absolute top-3.5 left-3.5">
                  <Badge className="bg-card/90 text-foreground backdrop-blur-md border border-border/60 text-[10px] font-semibold gap-1.5 px-2.5 py-1">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    Academic Session 2026
                  </Badge>
                </div>
                <div className="absolute bottom-4 left-4 right-4 text-white space-y-1">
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

            {/* 3 Highlight Pills */}
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-2xl border border-border/80 bg-card/85 backdrop-blur-sm p-3.5 space-y-1.5 shadow-2xs">
                <div className="h-8 w-8 rounded-xl bg-primary/12 text-primary flex items-center justify-center">
                  <BookOpen className="h-4 w-4" />
                </div>
                <p className="text-xs font-bold text-foreground">Academics</p>
                <p className="text-[11px] text-muted-foreground leading-snug">
                  Routines, subjects &amp; attendance
                </p>
              </div>
              <div className="rounded-2xl border border-border/80 bg-card/85 backdrop-blur-sm p-3.5 space-y-1.5 shadow-2xs">
                <div className="h-8 w-8 rounded-xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                  <Award className="h-4 w-4" />
                </div>
                <p className="text-xs font-bold text-foreground">Evaluations</p>
                <p className="text-[11px] text-muted-foreground leading-snug">
                  Result sheets &amp; GPA ledgers
                </p>
              </div>
              <div className="rounded-2xl border border-border/80 bg-card/85 backdrop-blur-sm p-3.5 space-y-1.5 shadow-2xs">
                <div className="h-8 w-8 rounded-xl bg-chart-5/15 text-chart-5 flex items-center justify-center">
                  <Newspaper className="h-4 w-4" />
                </div>
                <p className="text-xs font-bold text-foreground">Blog Studio</p>
                <p className="text-[11px] text-muted-foreground leading-snug">
                  Rich editor &amp; campus stories
                </p>
              </div>
            </div>

            {/* Live Selected Role Clearance Card */}
            <div className="rounded-2xl border border-primary/20 bg-primary/[0.06] px-4 py-3.5 flex items-center gap-3">
              <div
                className={cn(
                  "h-10 w-10 rounded-xl border flex items-center justify-center shrink-0",
                  activeRoleMeta.tone,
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
          </div>

          {/* Right Modern Login Form Card */}
          <div className="lg:col-span-6 w-full max-w-md mx-auto lg:max-w-none">
            <div className="rounded-3xl border border-border/90 bg-card/95 backdrop-blur-xl shadow-2xl overflow-hidden">
              {/* Top Gradient Accent Strip */}
              <div className="h-1.5 w-full bg-gradient-to-r from-primary via-chart-3 to-chart-5" />

              <div className="p-6 sm:p-8 space-y-6">
                {/* Form Header */}
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-primary/10 border border-primary/20 text-primary text-[10px] font-bold uppercase tracking-wider">
                      <Sparkles className="h-3 w-3" />
                      Secure Portal Access
                    </div>
                    <h1 className="text-2xl font-extrabold tracking-tight text-foreground">
                      Welcome Back
                    </h1>
                    <p className="text-xs text-muted-foreground">
                      Choose your role or enter your institutional credentials
                      to continue.
                    </p>
                  </div>
                  <div className="h-11 w-11 rounded-2xl bg-gradient-to-br from-primary to-chart-5 text-primary-foreground flex items-center justify-center shadow-md shrink-0">
                    <GraduationCap className="h-5 w-5" />
                  </div>
                </div>

                {/* 4-Role Modern Quick Switcher */}
                <div className="space-y-2">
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
                            "p-2.5 rounded-2xl border text-center flex flex-col items-center justify-center gap-1.5 transition-all duration-150 cursor-pointer",
                            active
                              ? "bg-primary/10 border-primary text-primary shadow-xs ring-1 ring-primary/30"
                              : "bg-muted/35 border-border/80 text-muted-foreground hover:bg-muted/70 hover:text-foreground",
                          )}
                        >
                          <div
                            className={cn(
                              "h-7 w-7 rounded-xl flex items-center justify-center transition-colors",
                              active
                                ? "bg-primary text-primary-foreground"
                                : "bg-card text-muted-foreground border border-border/80",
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

                  {/* {successMessage && (
                    <div className="p-3 rounded-xl text-xs font-medium bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25 flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                      <span>{successMessage}</span>
                    </div>
                  )} */}

                  <div className="space-y-1.5">
                    <Label
                      htmlFor="login-email"
                      className="text-xs font-semibold text-foreground"
                    >
                      Email Address
                    </Label>
                    <div className="relative">
                      <Mail className="h-4 w-4 text-primary/70 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <Input
                        id="login-email"
                        type="email"
                        placeholder="name@ideal.edu"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="h-11 pl-10 rounded-xl text-xs bg-background/80 border-border/90 focus-visible:ring-primary"
                        required
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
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
                    <div className="relative">
                      <Lock className="h-4 w-4 text-primary/70 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <Input
                        id="login-password"
                        type={showPassword ? "text" : "password"}
                        placeholder="••••••••"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="h-11 pl-10 pr-10 rounded-xl text-xs bg-background/80 border-border/90 focus-visible:ring-primary"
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

                  <div className="flex items-center justify-between pt-0.5">
                    <FormCheckbox
                      label="Remember this device"
                      defaultChecked={true}
                    />
                    <Badge
                      variant="outline"
                      className="text-[10px] font-semibold bg-primary/8 text-primary border-primary/20"
                    >
                      {selectedRole.replace("_", " ")}
                    </Badge>
                  </div>

                  <Button
                    type="submit"
                    disabled={isLoading}
                    className="w-full h-11 rounded-xl text-xs font-bold cursor-pointer bg-gradient-to-r from-primary to-primary/90 text-primary-foreground hover:opacity-95 shadow-lg shadow-primary/20 flex items-center justify-center gap-2 transition-all"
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
                </form>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Subtle Footer */}
      <footer className="relative z-10 py-4 px-4 text-center text-[11px] text-muted-foreground">
        &copy; {new Date().getFullYear()} {branding.name} &bull; Role-Protected Portal
      </footer>
    </div>
  );
}
