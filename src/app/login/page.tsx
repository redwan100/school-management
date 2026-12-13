"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";
import { setCredentials } from "@/redux/features/authSlice";
import { baseApi, useLoginMutation } from "@/redux/api/baseApi";
import {
  GraduationCap,
  Briefcase,
  Building2,
  Shield,
  Key,
  Mail,
  Lock,
  ArrowRight,
  AlertCircle,
  CheckCircle2,
  Sparkles,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FormCheckbox } from "@/components/ui/form-field";
import { ThemeSwitcher } from "@/components/common/ThemeSwitcher";

export default function LoginPage() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { isAuthenticated, hydrated } = useAppSelector((state) => state.auth);
  const [login, { isLoading }] = useLoginMutation();

  const [selectedRole, setSelectedRole] = useState<"STUDENT" | "TEACHER" | "SCHOOL_ADMIN" | "SUPER_ADMIN">("SUPER_ADMIN");
  const [email, setEmail] = useState("superadmin@saas.com");
  const [password, setPassword] = useState("password123");
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  useEffect(() => {
    if (hydrated && isAuthenticated) {
      router.replace("/dashboard");
    }
  }, [hydrated, isAuthenticated, router]);

  const handleRoleSelect = (role: "STUDENT" | "TEACHER" | "SCHOOL_ADMIN" | "SUPER_ADMIN") => {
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
      setPassword("password123");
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
        setTimeout(() => {
          router.push("/dashboard");
        }, 500);
      }
    } catch (err: any) {
      setErrorMessage(err?.data?.message || "Invalid email or password. Please verify your credentials.");
    }
  };

  return (
    <div className="min-h-screen w-full bg-background flex flex-col justify-between p-4 sm:p-6 md:p-8 font-sans">
      {/* Top Header */}
      <div className="flex items-center justify-between max-w-5xl mx-auto w-full">
        <Link href="/" className="flex items-center gap-2.5 group">
          <div className="h-9 w-9 rounded-xl bg-primary text-primary-foreground flex items-center justify-center font-bold text-sm shadow-xs">
            <GraduationCap className="h-5 w-5" />
          </div>
          <div>
            <h1 className="font-bold text-sm text-foreground tracking-tight group-hover:text-primary transition-colors">
              Ideal International School
            </h1>
            <p className="text-[11px] text-muted-foreground">Official Institutional Portal</p>
          </div>
        </Link>
        <div className="flex items-center gap-2.5">
          <Link href="/">
            <Button variant="outline" size="sm" className="h-9 text-xs cursor-pointer">
              Public Home
            </Button>
          </Link>
          <ThemeSwitcher />
        </div>
      </div>

      {/* Main Login Card */}
      <div className="max-w-md mx-auto w-full my-8">
        <Card className="rounded-2xl border border-border bg-card shadow-lg overflow-hidden animate-in fade-in-50 zoom-in-95">
          <CardHeader className="text-center pb-4 pt-6">
            <div className="mx-auto h-12 w-12 rounded-xl bg-primary/10 text-primary flex items-center justify-center mb-3">
              <Sparkles className="h-6 w-6" />
            </div>
            <CardTitle className="text-xl font-bold text-foreground">Sign In to Campus Portal</CardTitle>
            <CardDescription className="text-xs text-muted-foreground mt-1">
              Select your institutional role for instantaneous 1-click access
            </CardDescription>
          </CardHeader>

          {/* Quick Role Selector Tabs */}
          <div className="px-6 pb-2">
            <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-muted/60 border border-border">
              <button
                type="button"
                onClick={() => handleRoleSelect("SCHOOL_ADMIN")}
                className={`py-2 px-1 text-center rounded-lg text-xs font-semibold flex flex-col items-center gap-1 transition-all cursor-pointer ${
                  selectedRole === "SCHOOL_ADMIN"
                    ? "bg-card text-foreground shadow-xs border border-border/80"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Building2 className="h-4 w-4" />
                <span>Admin</span>
              </button>
              <button
                type="button"
                onClick={() => handleRoleSelect("TEACHER")}
                className={`py-2 px-1 text-center rounded-lg text-xs font-semibold flex flex-col items-center gap-1 transition-all cursor-pointer ${
                  selectedRole === "TEACHER"
                    ? "bg-card text-foreground shadow-xs border border-border/80"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Briefcase className="h-4 w-4" />
                <span>Teacher</span>
              </button>
              <button
                type="button"
                onClick={() => handleRoleSelect("STUDENT")}
                className={`py-2 px-1 text-center rounded-lg text-xs font-semibold flex flex-col items-center gap-1 transition-all cursor-pointer ${
                  selectedRole === "STUDENT"
                    ? "bg-card text-foreground shadow-xs border border-border/80"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <GraduationCap className="h-4 w-4" />
                <span>Student</span>
              </button>
            </div>
          </div>

          <form onSubmit={handleLogin}>
            <CardContent className="space-y-4 pt-3 px-6">
              {errorMessage && (
                <div className="p-3 rounded-lg text-xs font-medium bg-destructive/10 text-destructive border border-destructive/20 flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{errorMessage}</span>
                </div>
              )}

              {successMessage && (
                <div className="p-3 rounded-lg text-xs font-medium bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>{successMessage}</span>
                </div>
              )}

              <div className="space-y-1.5">
                <Label className="flex items-center gap-1.5 normal-case font-medium">
                  <Mail className="h-3.5 w-3.5 text-muted-foreground" />
                  Email Address
                </Label>
                <Input
                  type="email"
                  placeholder="name@school.edu"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="h-10 rounded-lg text-xs"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label className="flex items-center gap-1.5 normal-case font-medium">
                    <Lock className="h-3.5 w-3.5 text-muted-foreground" />
                    Account Password
                  </Label>
                  <span className="text-[11px] text-primary cursor-pointer hover:underline">
                    Forgot?
                  </span>
                </div>
                <Input
                  type="password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="h-10 rounded-lg text-xs"
                  required
                />
              </div>

              <div className="flex items-center justify-between pt-0.5">
                <FormCheckbox
                  label="Remember this device"
                  defaultChecked={true}
                />
                <span className="text-[11px] text-muted-foreground">30-day session</span>
              </div>

              <div className="p-2.5 rounded-lg bg-muted/40 border border-border text-[11px] text-muted-foreground flex items-center justify-between">
                <span>Selected Portal:</span>
                <Badge variant="outline" className="text-[10px] bg-primary/5 text-primary border-primary/20">
                  {selectedRole}
                </Badge>
              </div>
            </CardContent>

            <CardFooter className="px-6 pb-6 pt-2 flex flex-col gap-3">
              <Button
                type="submit"
                disabled={isLoading}
                className="w-full h-10 rounded-lg text-xs font-semibold cursor-pointer bg-primary text-primary-foreground hover:bg-primary/90 flex items-center justify-center gap-2"
              >
                {isLoading ? "Authenticating..." : `Sign In as ${selectedRole.replace("_", " ")}`}
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>

              <button
                type="button"
                onClick={() => handleRoleSelect("SUPER_ADMIN")}
                className="text-[11px] text-muted-foreground hover:text-foreground transition-colors cursor-pointer text-center"
              >
                Institution Super Admin? Click for full-access credentials
              </button>
            </CardFooter>
          </form>
        </Card>
      </div>

      {/* Footer */}
      <div className="max-w-md mx-auto text-center text-xs text-muted-foreground">
        &copy; 2026 Ideal International School &bull; Role-Protected Institutional Portal
      </div>
    </div>
  );
}
