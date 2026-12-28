"use client";

import { useState, useEffect } from "react";
import toast from "react-hot-toast";
import { useAppSelector, useAppDispatch } from "@/redux/hooks";
import { ProfilePageSkeleton } from "@/components/common/PageSkeletons";
import { updateUserProfile } from "@/redux/features/authSlice";
import { useGetProfileQuery, useUpdateProfileMutation } from "@/redux/api/baseApi";
import { currencyFormatter } from "@/utils/currencyFormatter";
import {
  User,
  Mail,
  Phone,
  ShieldCheck,
  GraduationCap,
  Briefcase,
  Lock,
  AlertCircle,
  BookOpen,
  Coins,
  MapPin,
  HeartPulse,
  Bus,
  Library,
  Award,
  KeyRound,
  CheckCircle2,
  Eye,
  EyeOff,
  Camera,
  X,
  Loader2,
  RotateCcw,
  Sparkles,
  Building2,
  BadgeCheck,
} from "lucide-react";
import { KubaiDuotoneUpload } from "@/components/icons/KubaiDuotoneUploadIcon";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ShadcnSelect } from "@/components/ui/form-field";
import { FormDialog } from "@/components/common/FormDialog";
import { DocumentUploaderCard } from "@/components/common/DocumentUploaderCard";
import { WithiconsEditDuo } from "@/components/icons/EditDuoIcon";
import { UimCalender } from "@/components/icons/UimCalenderIcon";

const BLOOD_GROUP_OPTIONS = [
  { value: "A_POSITIVE", label: "A+ (A Positive)" },
  { value: "A_NEGATIVE", label: "A- (A Negative)" },
  { value: "B_POSITIVE", label: "B+ (B Positive)" },
  { value: "B_NEGATIVE", label: "B- (B Negative)" },
  { value: "O_POSITIVE", label: "O+ (O Positive)" },
  { value: "O_NEGATIVE", label: "O- (O Negative)" },
  { value: "AB_POSITIVE", label: "AB+ (AB Positive)" },
  { value: "AB_NEGATIVE", label: "AB- (AB Negative)" },
];

function getInitials(name?: string | null): string {
  const clean = String(name || "").trim();
  if (!clean) return "U";
  return clean
    .split(/\s+/)
    .map((part) => part[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

function formatBloodGroup(bg?: string | null): string {
  if (!bg) return "Not Recorded";
  const found = BLOOD_GROUP_OPTIONS.find((o) => o.value === bg);
  return found ? found.label.split(" ")[0] : bg.replace("_", " ");
}

export default function ProfileModule() {
  const dispatch = useAppDispatch();
  const { user, activeRole, activeTenantName } = useAppSelector((state) => state.auth);

  const { data: profileRes, isLoading, refetch } = useGetProfileQuery(
    { userId: user?.id, email: user?.email },
    { skip: !user?.id && !user?.email }
  );

  const [updateProfile, { isLoading: isSaving }] = useUpdateProfileMutation();

  const profile = profileRes?.data;
  const staffProfile = profile?.staffProfile;
  const studentProfile = profile?.studentProfile;

  const isStudent = activeRole === "STUDENT" || activeRole === "PARENT";
  const isTeacher = activeRole === "TEACHER";

  // Edit Modal State (personal info editable only after clicking Edit)
  const [showEditModal, setShowEditModal] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [qualification, setQualification] = useState("");
  const [bloodGroup, setBloodGroup] = useState("O_POSITIVE");
  const [emergencyContact, setEmergencyContact] = useState("");
  const [address, setAddress] = useState("");
  const [religion, setReligion] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);

  // Student One-Time Password Change States
  const [currentDefaultPw, setCurrentDefaultPw] = useState("");
  const [studentNewPw, setStudentNewPw] = useState("");
  const [studentConfirmPw, setStudentConfirmPw] = useState("");
  const [showStudentPw, setShowStudentPw] = useState(false);
  const [pwError, setPwError] = useState("");

  // Teacher / Staff Unlimited Password Change & Reset States
  const [staffCurrentPw, setStaffCurrentPw] = useState("");
  const [staffNewPw, setStaffNewPw] = useState("");
  const [staffConfirmPw, setStaffConfirmPw] = useState("");
  const [showStaffPw, setShowStaffPw] = useState(false);
  const [staffPwError, setStaffPwError] = useState("");
  const [staffPwSuccess, setStaffPwSuccess] = useState("");

  const canStudentChangePassword = Boolean(profile?.isDefaultPassword);

  const syncFormFromProfile = (p: any) => {
    if (!p) return;
    setName(p.name || "");
    setPhone(p.phone || "");
    setAvatarUrl(p.avatarUrl || "");
    if (p.staffProfile) {
      setQualification(p.staffProfile.qualification || "");
      const ec = p.staffProfile.emergencyContact || "";
      if (ec.includes("Blood:")) {
        const [contactPart, bloodPart] = ec.split("Blood:");
        setEmergencyContact(contactPart.replace("|", "").trim());
        const bg = bloodPart?.trim();
        if (BLOOD_GROUP_OPTIONS.some((o) => o.value === bg)) {
          setBloodGroup(bg);
        }
      } else {
        setEmergencyContact(ec);
      }
    }
    if (p.studentProfile) {
      setBloodGroup(p.studentProfile.bloodGroup || "O_POSITIVE");
      setAddress(p.studentProfile.address || "");
      setReligion(p.studentProfile.religion || "");
    }
  };

  useEffect(() => {
    if (profile) {
      syncFormFromProfile(profile);
    }
  }, [profile]);

  const handleOpenEditModal = () => {
    syncFormFromProfile(profile);
    setNewPassword("");
    setShowEditModal(true);
  };

  const handleAvatarUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    saveImmediately: boolean
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast.error("Please choose an image file (PNG, JPG, WebP).");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Profile picture must be 5MB or smaller.");
      return;
    }

    setIsUploadingAvatar(true);

    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("folder", "avatars");

      const uploadRes = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });
      const uploadData = await uploadRes.json();

      if (!uploadData?.success || !uploadData?.url) {
        toast.error(uploadData?.message || "Failed to upload profile photo.");
        return;
      }

      setAvatarUrl(uploadData.url);

      if (saveImmediately && profile?.id) {
        const res = await updateProfile({
          userId: profile.id,
          avatarUrl: uploadData.url,
        }).unwrap();
        if (res?.success) {
          dispatch(updateUserProfile({ avatarUrl: uploadData.url }));
          refetch();
        }
      } else {
        toast.success("Photo uploaded successfully!");
      }
    } catch (err: any) {
      toast.error(err?.data?.message || err?.message || "Failed to upload photo.");
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  const handleRemoveAvatarImmediately = async () => {
    if (!profile?.id) return;
    setIsUploadingAvatar(true);
    try {
      const res = await updateProfile({
        userId: profile.id,
        avatarUrl: null,
      }).unwrap();
      if (res?.success) {
        setAvatarUrl("");
        dispatch(updateUserProfile({ avatarUrl: null }));
        refetch();
      }
    } catch (err: any) {
      toast.error(err?.data?.message || "Failed to remove profile picture.");
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile?.id) return;

    if (!name.trim()) {
      toast.error("Full Name is required.");
      return;
    }

    try {
      const payload = isStudent
        ? {
            userId: profile.id,
            name: name.trim(),
            phone: phone.trim(),
            avatarUrl: avatarUrl || null,
            bloodGroup,
            address: address.trim(),
            religion: religion.trim(),
          }
        : {
            userId: profile.id,
            name: name.trim(),
            phone: phone.trim(),
            avatarUrl: avatarUrl || null,
            qualification: qualification.trim(),
            bloodGroup,
            emergencyContact: emergencyContact.trim(),
            newPassword: newPassword.trim() || undefined,
          };

      const res = await updateProfile(payload).unwrap();

      if (res?.success) {
        setNewPassword("");
        dispatch(
          updateUserProfile({
            name: res.user?.name || name.trim(),
            avatarUrl: res.user?.avatarUrl ?? (avatarUrl || null),
          })
        );
        setShowEditModal(false);
        refetch();
      }
    } catch {
      // Handled by rtkQueryToastMiddleware
    }
  };

  const handleStudentOneTimePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile?.id) return;
    setPwError("");

    if (!canStudentChangePassword) {
      setPwError("One-time password change is only available while using the default password.");
      return;
    }

    if (!currentDefaultPw.trim()) {
      setPwError("Please enter your current default password (student123).");
      return;
    }

    if (studentNewPw.trim().length < 6) {
      setPwError("New password must be at least 6 characters long.");
      return;
    }

    if (studentNewPw.trim() === "student123") {
      setPwError("Please choose a new password different from 'student123'.");
      return;
    }

    if (studentNewPw !== studentConfirmPw) {
      setPwError("New password and confirmation do not match.");
      return;
    }

    try {
      const res = await updateProfile({
        userId: profile.id,
        currentPassword: currentDefaultPw.trim(),
        newPassword: studentNewPw.trim(),
      }).unwrap();

      if (res?.success) {
        setCurrentDefaultPw("");
        setStudentNewPw("");
        setStudentConfirmPw("");
        refetch();
      }
    } catch (err: any) {
      setPwError(err?.data?.message || "Failed to update password.");
    }
  };

  const handleStaffPasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile?.id) return;
    setStaffPwError("");
    setStaffPwSuccess("");

    if (staffNewPw.trim().length < 6) {
      setStaffPwError("New password must be at least 6 characters long.");
      return;
    }

    if (staffNewPw !== staffConfirmPw) {
      setStaffPwError("New password and confirmation do not match.");
      return;
    }

    try {
      const res = await updateProfile({
        userId: profile.id,
        currentPassword: staffCurrentPw.trim() || undefined,
        newPassword: staffNewPw.trim(),
      }).unwrap();

      if (res?.success) {
        setStaffCurrentPw("");
        setStaffNewPw("");
        setStaffConfirmPw("");
        setStaffPwSuccess("Your password has been updated successfully.");
        refetch();
      }
    } catch (err: any) {
      setStaffPwError(err?.data?.message || "Failed to update password.");
    }
  };

  const handleStaffResetToDefault = async () => {
    if (!profile?.id) return;
    setStaffPwError("");
    setStaffPwSuccess("");

    try {
      const res = await updateProfile({
        userId: profile.id,
        resetToDefault: true,
      }).unwrap();

      if (res?.success) {
        setStaffCurrentPw("");
        setStaffNewPw("");
        setStaffConfirmPw("");
        setStaffPwSuccess("Password reset back to default ('teacher123').");
        refetch();
      }
    } catch (err: any) {
      setStaffPwError(err?.data?.message || "Failed to reset password.");
    }
  };

  if (isLoading) {
    return <ProfilePageSkeleton />;
  }

  const displayName = profile?.name || user?.name || "User Profile";
  const displayEmail = profile?.email || user?.email || "";
  const displayPhone = profile?.phone || studentProfile?.parent?.user?.phone || "Not provided";
  const displayBlood = isStudent
    ? formatBloodGroup(studentProfile?.bloodGroup)
    : (() => {
        const ec = staffProfile?.emergencyContact || "";
        if (ec.includes("Blood:")) {
          return formatBloodGroup(ec.split("Blood:")[1]?.trim());
        }
        return "Not Recorded";
      })();

  const cleanStaffEmergency = (() => {
    const ec = staffProfile?.emergencyContact || "";
    return ec.includes("Blood:") ? ec.split("Blood:")[0].replace("|", "").trim() : ec;
  })();

  const attendances = studentProfile?.attendances || [];
  const presentCount = attendances.filter((a: any) => a.status === "PRESENT").length;
  const examMarks = studentProfile?.examMarks || [];
  const invoices = studentProfile?.invoices || [];
  const bookIssues = studentProfile?.bookIssues || [];
  const feeSummary = profile?.feeStatusSummary || null;

  return (
    <div className="max-w-6xl mx-auto space-y-6 animate-in fade-in-50 duration-200">
      {/* Modern Aurora Mesh Profile Hero */}
      <Card className="p-0 gap-0 rounded-2xl border border-border/80 bg-card shadow-xs overflow-hidden">
        <div
          className="relative h-28 sm:h-32 w-full overflow-hidden border-b border-border/50"
          style={{
            background:
              "radial-gradient(60% 120% at 12% 15%, color-mix(in oklch, var(--primary) 34%, transparent) 0%, transparent 70%), radial-gradient(55% 110% at 52% 0%, color-mix(in oklch, var(--chart-3) 30%, transparent) 0%, transparent 72%), radial-gradient(60% 120% at 92% 20%, color-mix(in oklch, var(--chart-5) 28%, transparent) 0%, transparent 72%), linear-gradient(135deg, color-mix(in oklch, var(--primary) 12%, var(--card)) 0%, color-mix(in oklch, var(--chart-3) 10%, var(--card)) 50%, color-mix(in oklch, var(--chart-5) 12%, var(--card)) 100%)",
          }}
        >
          {/* Soft Aurora Glows & Subtle Architectural Grid */}
          <div className="pointer-events-none absolute -top-10 left-10 h-40 w-56 rounded-full bg-primary/20 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-12 right-16 h-44 w-56 rounded-full bg-chart-5/20 blur-3xl" />
          <div
            className="pointer-events-none absolute inset-0 opacity-[0.22] dark:opacity-[0.14]"
            style={{
              backgroundImage:
                "linear-gradient(to right, color-mix(in oklch, var(--border) 65%, transparent) 1px, transparent 1px), linear-gradient(to bottom, color-mix(in oklch, var(--border) 65%, transparent) 1px, transparent 1px)",
              backgroundSize: "28px 28px",
            }}
          />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-card/55 to-transparent" />

          <div className="relative z-10 h-full px-5 sm:px-7 pt-4 flex items-start justify-between gap-3">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-card/85 backdrop-blur-md border border-border/75 text-[11px] font-semibold text-foreground shadow-2xs">
              <Sparkles className="h-3 w-3 text-primary" />
              {activeTenantName || "Institutional Portal"}
            </span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-card/85 backdrop-blur-md border border-emerald-500/30 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 shadow-2xs">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Verified Account
            </span>
          </div>
        </div>

        <CardContent className="px-5 sm:px-7 pb-6 pt-0">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pt-4">
            <div className="flex flex-col sm:flex-row sm:items-center gap-4 min-w-0">
              <div className="relative z-10 group shrink-0 self-start -mt-14 sm:-mt-16">
                <div className="h-22 w-22 sm:h-24 sm:w-24 rounded-2xl bg-primary text-primary-foreground font-bold text-2xl flex items-center justify-center shadow-md overflow-hidden ring-4 ring-card border border-border/70">
                  {profile?.avatarUrl || user?.avatarUrl ? (
                    <img
                      src={profile?.avatarUrl || user?.avatarUrl || ""}
                      alt={displayName}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    getInitials(displayName)
                  )}
                </div>

                <label
                  title="Change profile photo"
                  className="absolute -bottom-1.5 -right-1.5 h-8 w-8 rounded-xl bg-card text-foreground border border-border shadow-md flex items-center justify-center cursor-pointer hover:text-primary hover:border-primary/50 hover:scale-105 transition-all"
                >
                  {isUploadingAvatar ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
                  ) : (
                    <Camera className="h-3.5 w-3.5" />
                  )}
                  <input
                    type="file"
                    accept="image/*"
                    disabled={isUploadingAvatar}
                    onChange={(e) => handleAvatarUpload(e, true)}
                    className="hidden"
                  />
                </label>

                {(profile?.avatarUrl || user?.avatarUrl) && (
                  <button
                    type="button"
                    disabled={isUploadingAvatar}
                    onClick={handleRemoveAvatarImmediately}
                    title="Remove profile photo"
                    aria-label="Remove profile photo"
                    className="absolute -top-1.5 -right-1.5 h-5.5 w-5.5 rounded-full bg-destructive text-destructive-foreground border-2 border-card shadow-xs opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center cursor-pointer"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>

              <div className="space-y-2 min-w-0">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-foreground truncate">
                    {displayName}
                  </h1>
                  <span className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full text-[11px] font-semibold bg-gradient-to-r from-primary/15 via-chart-3/15 to-chart-5/15 text-primary border border-primary/25 shadow-2xs">
                    <BadgeCheck className="h-3.5 w-3.5" />
                    {isStudent
                      ? "Student"
                      : isTeacher
                      ? staffProfile?.designation || "Faculty"
                      : staffProfile?.designation || activeRole.replace(/_/g, " ")}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-muted/65 border border-border/60 text-foreground/85">
                    <Mail className="h-3.5 w-3.5 text-primary" />
                    {displayEmail}
                  </span>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-muted/65 border border-border/60 text-foreground/85">
                    <Phone className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                    {displayPhone}
                  </span>
                  {isStudent && studentProfile ? (
                    <>
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-sky-500/10 border border-sky-500/20 text-sky-700 dark:text-sky-300 font-medium">
                        <GraduationCap className="h-3.5 w-3.5" />
                        {studentProfile.gradeLevel?.name} ({studentProfile.section?.name || "Section A"}) &middot; Roll #{studentProfile.rollNumber}
                      </span>
                      {feeSummary && (
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border font-semibold ${
                            feeSummary.allActiveFeesPaid
                              ? "bg-emerald-500/10 border-emerald-500/25 text-emerald-700 dark:text-emerald-300"
                              : feeSummary.totalPaid > 0
                              ? "bg-amber-500/10 border-amber-500/25 text-amber-700 dark:text-amber-300"
                              : "bg-destructive/10 border-destructive/25 text-destructive"
                          }`}
                        >
                          {feeSummary.allActiveFeesPaid
                            ? "Fees Paid"
                            : feeSummary.totalDue === 0
                            ? "Account Cleared"
                            : `Due ${currencyFormatter(feeSummary.totalDue || 0)}`}
                        </span>
                      )}
                    </>
                  ) : staffProfile?.employeeId ? (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-primary/10 border border-primary/20 text-primary font-mono font-semibold">
                      ID {staffProfile.employeeId}
                    </span>
                  ) : null}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0 pt-1">
              <Button
                type="button"
                size="sm"
                onClick={handleOpenEditModal}
                className="h-9.5 px-4.5 rounded-xl text-xs font-semibold gap-2 cursor-pointer shadow-xs bg-primary text-primary-foreground hover:bg-primary/90 transition-colors"
              >
                <WithiconsEditDuo
                  primaryColor="currentColor"
                  secondaryColor="currentColor"
                  className="h-3.5 w-3.5"
                />
                Edit Profile
              </Button>
            </div>
          </div>

          {/* Colorful Summary Metric Strip */}
          <div className="mt-5 pt-5 border-t border-border/60 grid grid-cols-2 lg:grid-cols-4 gap-3">
            {isStudent ? (
              <>
                <div className="rounded-xl border border-primary/20 bg-gradient-to-br from-primary/10 via-primary/[0.03] to-transparent px-3.5 py-2.5 flex items-center gap-3">
                  <div className="h-8 w-8 rounded-lg bg-primary/15 text-primary flex items-center justify-center shrink-0">
                    <GraduationCap className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Admission ID
                    </p>
                    <p className="text-xs font-bold text-foreground truncate font-mono">
                      {studentProfile?.admissionNumber || "N/A"}
                    </p>
                  </div>
                </div>
                <div className="rounded-xl border border-sky-500/20 bg-gradient-to-br from-sky-500/10 via-sky-500/[0.03] to-transparent px-3.5 py-2.5 flex items-center gap-3">
                  <div className="h-8 w-8 rounded-lg bg-sky-500/15 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
                    <BookOpen className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Placement
                    </p>
                    <p className="text-xs font-bold text-foreground truncate">
                      {studentProfile?.gradeLevel?.name || "N/A"} &bull; #{studentProfile?.rollNumber || "01"}
                    </p>
                  </div>
                </div>
                <div className="rounded-xl border border-emerald-500/20 bg-gradient-to-br from-emerald-500/10 via-emerald-500/[0.03] to-transparent px-3.5 py-2.5 flex items-center gap-3">
                  <div className="h-8 w-8 rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                    <CheckCircle2 className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Attendance
                    </p>
                    <p className="text-xs font-bold text-emerald-700 dark:text-emerald-300 truncate">
                      {presentCount} / {attendances.length || 0} Days
                    </p>
                  </div>
                </div>
                <div className="rounded-xl border border-rose-500/20 bg-gradient-to-br from-rose-500/10 via-rose-500/[0.03] to-transparent px-3.5 py-2.5 flex items-center gap-3">
                  <div className="h-8 w-8 rounded-lg bg-rose-500/15 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                    <HeartPulse className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Blood Group
                    </p>
                    <p className="text-xs font-bold text-rose-600 dark:text-rose-400 truncate">
                      {displayBlood}
                    </p>
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className="rounded-xl border border-primary/20 bg-gradient-to-br from-primary/10 via-primary/[0.03] to-transparent px-3.5 py-2.5 flex items-center gap-3">
                  <div className="h-8 w-8 rounded-lg bg-primary/15 text-primary flex items-center justify-center shrink-0">
                    <ShieldCheck className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Portal Role
                    </p>
                    <p className="text-xs font-bold text-foreground truncate">
                      {staffProfile?.roleLabel || activeRole.replace(/_/g, " ")}
                    </p>
                  </div>
                </div>
                <div className="rounded-xl border border-sky-500/20 bg-gradient-to-br from-sky-500/10 via-sky-500/[0.03] to-transparent px-3.5 py-2.5 flex items-center gap-3">
                  <div className="h-8 w-8 rounded-lg bg-sky-500/15 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
                    <Building2 className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Employee ID
                    </p>
                    <p className="text-xs font-bold text-sky-700 dark:text-sky-300 truncate font-mono">
                      {staffProfile?.employeeId || "SUPER-ADMIN"}
                    </p>
                  </div>
                </div>
                <div className="rounded-xl border border-emerald-500/20 bg-gradient-to-br from-emerald-500/10 via-emerald-500/[0.03] to-transparent px-3.5 py-2.5 flex items-center gap-3">
                  <div className="h-8 w-8 rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                    <Coins className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Base Salary
                    </p>
                    <p className="text-xs font-bold text-emerald-700 dark:text-emerald-300 truncate">
                      {staffProfile ? currencyFormatter(staffProfile.baseSalary || 0) : "System Level"}
                    </p>
                  </div>
                </div>
                <div className="rounded-xl border border-violet-500/20 bg-gradient-to-br from-violet-500/10 via-violet-500/[0.03] to-transparent px-3.5 py-2.5 flex items-center gap-3">
                  <div className="h-8 w-8 rounded-lg bg-violet-500/15 text-violet-600 dark:text-violet-400 flex items-center justify-center shrink-0">
                    <UimCalender className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Joining Date
                    </p>
                    <p className="text-xs font-bold text-foreground truncate">
                      {staffProfile?.joiningDate
                        ? new Date(staffProfile.joiningDate).toLocaleDateString()
                        : "Active Session"}
                    </p>
                  </div>
                </div>
              </>
            )}
          </div>
        </CardContent>
      </Card>

      {isStudent ? (
        <>
          {/* Student 3-Column Colorful Bento Cards */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {/* Academic Identity (Read-Only) */}
            <Card className="p-0 gap-0 rounded-2xl border border-border/80 bg-card shadow-xs overflow-hidden">
              <CardHeader className="px-5 pt-5 pb-3 border-b border-border/50 bg-gradient-to-r from-primary/[0.06] to-transparent">
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="text-sm font-semibold flex items-center gap-2 text-foreground">
                    <span className="h-7 w-7 rounded-lg bg-primary/15 text-primary flex items-center justify-center">
                      <GraduationCap className="h-4 w-4" />
                    </span>
                    Academic Identity
                  </CardTitle>
                  <Badge variant="outline" className="text-[10px] gap-1 border-border/80 bg-muted/50 text-muted-foreground">
                    <Lock className="h-3 w-3" />
                    Read-only
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="px-5 py-3 divide-y divide-border/50 text-xs">
                <div className="flex justify-between items-center py-2.5">
                  <span className="text-muted-foreground">Admission No</span>
                  <span className="font-semibold text-primary font-mono bg-primary/10 px-2 py-0.5 rounded-md">
                    {studentProfile?.admissionNumber || "N/A"}
                  </span>
                </div>
                <div className="flex justify-between py-2.5">
                  <span className="text-muted-foreground">Class &amp; Section</span>
                  <span className="font-semibold text-foreground">
                    {studentProfile?.gradeLevel?.name || "N/A"} &mdash;{" "}
                    {studentProfile?.section?.name || "Section A"}
                  </span>
                </div>
                <div className="flex justify-between py-2.5">
                  <span className="text-muted-foreground">Roll Number</span>
                  <span className="font-semibold text-sky-600 dark:text-sky-400">
                    #{studentProfile?.rollNumber || "01"}
                  </span>
                </div>
                <div className="flex justify-between py-2.5">
                  <span className="text-muted-foreground">Email Address</span>
                  <span className="text-foreground truncate max-w-[180px]">{displayEmail}</span>
                </div>
                <div className="flex justify-between py-2.5">
                  <span className="text-muted-foreground">Admission Date</span>
                  <span className="text-foreground">
                    {studentProfile?.admissionDate
                      ? new Date(studentProfile.admissionDate).toLocaleDateString()
                      : "N/A"}
                  </span>
                </div>
              </CardContent>
            </Card>

            {/* Personal & Guardian Details */}
            <Card className="p-0 gap-0 rounded-2xl border border-border/80 bg-card shadow-xs overflow-hidden">
              <CardHeader className="px-5 pt-5 pb-3 border-b border-border/50 bg-gradient-to-r from-violet-500/[0.06] to-transparent">
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="text-sm font-semibold flex items-center gap-2 text-foreground">
                    <span className="h-7 w-7 rounded-lg bg-violet-500/15 text-violet-600 dark:text-violet-400 flex items-center justify-center">
                      <User className="h-4 w-4" />
                    </span>
                    Personal &amp; Guardian Info
                  </CardTitle>
                  <button
                    type="button"
                    onClick={handleOpenEditModal}
                    className="text-[11px] font-semibold text-primary hover:underline cursor-pointer"
                  >
                    Edit
                  </button>
                </div>
              </CardHeader>
              <CardContent className="px-5 py-3 divide-y divide-border/50 text-xs">
                <div className="flex justify-between py-2.5">
                  <span className="text-muted-foreground">Gender</span>
                  <span className="font-medium text-foreground">
                    {studentProfile?.gender || "N/A"}
                  </span>
                </div>
                <div className="flex justify-between py-2.5 items-center">
                  <span className="text-muted-foreground flex items-center gap-1.5">
                    <HeartPulse className="h-3.5 w-3.5 text-rose-500" /> Blood Group
                  </span>
                  <span className="font-semibold text-rose-600 dark:text-rose-400 bg-rose-500/10 px-2 py-0.5 rounded-md">
                    {displayBlood}
                  </span>
                </div>
                <div className="flex justify-between py-2.5">
                  <span className="text-muted-foreground">Religion</span>
                  <span className="font-medium text-foreground">
                    {studentProfile?.religion || "Not Specified"}
                  </span>
                </div>
                <div className="flex justify-between py-2.5">
                  <span className="text-muted-foreground">Father&apos;s Name</span>
                  <span className="font-medium text-foreground">
                    {studentProfile?.parent?.fatherName ||
                      studentProfile?.parent?.user?.name ||
                      "Registered Guardian"}
                  </span>
                </div>
                <div className="flex justify-between py-2.5">
                  <span className="text-muted-foreground">Mother&apos;s Name</span>
                  <span className="font-medium text-foreground">
                    {studentProfile?.parent?.motherName || "Recorded"}
                  </span>
                </div>
                <div className="flex justify-between py-2.5">
                  <span className="text-muted-foreground flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-amber-500" /> Address
                  </span>
                  <span className="text-foreground text-right max-w-[190px] truncate">
                    {studentProfile?.address || "Dhaka, Bangladesh"}
                  </span>
                </div>
              </CardContent>
            </Card>

            {/* Campus Facilities & Summary */}
            <Card className="p-0 gap-0 rounded-2xl border border-border/80 bg-card shadow-xs overflow-hidden">
              <CardHeader className="px-5 pt-5 pb-3 border-b border-border/50 bg-gradient-to-r from-emerald-500/[0.06] to-transparent">
                <CardTitle className="text-sm font-semibold flex items-center gap-2 text-foreground">
                  <span className="h-7 w-7 rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                    <Bus className="h-4 w-4" />
                  </span>
                  Campus Summary
                </CardTitle>
              </CardHeader>
              <CardContent className="px-5 py-3 divide-y divide-border/50 text-xs">
                <div className="flex justify-between py-2.5">
                  <span className="text-muted-foreground">Attendance</span>
                  <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                    {presentCount} / {attendances.length || 0} Days
                  </span>
                </div>
                <div className="flex justify-between py-2.5">
                  <span className="text-muted-foreground">Transport Route</span>
                  <span className="font-medium text-foreground">
                    {studentProfile?.transportAllocation?.route?.routeName || "Self Commute"}
                  </span>
                </div>
                <div className="flex justify-between py-2.5">
                  <span className="text-muted-foreground flex items-center gap-1.5">
                    <Library className="h-3.5 w-3.5 text-violet-500" /> Books Borrowed
                  </span>
                  <span className="font-medium text-foreground">
                    {bookIssues.filter((b: any) => b.status === "ISSUED").length} Active
                  </span>
                </div>
                <div className="flex justify-between py-2.5">
                  <span className="text-muted-foreground flex items-center gap-1.5">
                    <Coins className="h-3.5 w-3.5 text-amber-500" /> Fee Status
                  </span>
                  <span className="font-medium text-foreground">
                    {feeSummary?.allActiveFeesPaid
                      ? "All Active Fees Paid"
                      : feeSummary?.totalClassFeesCount > 0
                      ? `${feeSummary.paidClassFeesCount} / ${feeSummary.totalClassFeesCount} Paid`
                      : "No Active Fees"}
                  </span>
                </div>
                <div className="flex justify-between py-2.5">
                  <span className="text-muted-foreground">Account Balance</span>
                  <span className="font-medium text-foreground">
                    {feeSummary
                      ? `Paid ${currencyFormatter(feeSummary.totalPaid || 0)} • Due ${currencyFormatter(feeSummary.totalDue || 0)}`
                      : `${invoices.length} Records`}
                  </span>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Academic Results & Fee Ledger Summary */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <Card className="p-0 gap-0 rounded-2xl border border-border/80 bg-card shadow-xs overflow-hidden">
              <CardHeader className="px-5 pt-5 pb-3 border-b border-border/50 bg-gradient-to-r from-indigo-500/[0.06] to-transparent">
                <CardTitle className="text-sm font-semibold flex items-center gap-2 text-foreground">
                  <span className="h-7 w-7 rounded-lg bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                    <Award className="h-4 w-4" />
                  </span>
                  Exam Marks &amp; Transcripts
                </CardTitle>
                <CardDescription className="text-xs">
                  Latest published subject scores
                </CardDescription>
              </CardHeader>
              <CardContent className="p-5">
                {examMarks.length === 0 ? (
                  <p className="text-xs text-muted-foreground py-4 text-center">
                    No exam marks published yet for this student.
                  </p>
                ) : (
                  <div className="divide-y divide-border/50">
                    {examMarks.slice(0, 6).map((mk: any) => (
                      <div
                        key={mk.id}
                        className="flex items-center justify-between py-2.5 first:pt-0 last:pb-0 text-xs"
                      >
                        <div>
                          <p className="font-medium text-foreground">
                            {mk.examSchedule?.subject?.name || "Subject"}
                          </p>
                          <p className="text-[11px] text-muted-foreground">
                            {mk.examSchedule?.examGroup?.name || "Examination"}
                          </p>
                        </div>
                        <div className="flex items-center gap-2.5">
                          <span className="font-semibold text-foreground">
                            {mk.marksObtained} / {mk.examSchedule?.maxMarks || 100}
                          </span>
                          <Badge
                            variant="outline"
                            className="text-[10px] font-semibold bg-primary/8 text-primary border-primary/20"
                          >
                            {mk.gradeLetter || mk.grade || "A"}
                          </Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className="p-0 gap-0 rounded-2xl border border-border/80 bg-card shadow-xs overflow-hidden">
              <CardHeader className="px-5 pt-5 pb-3 border-b border-border/50 bg-gradient-to-r from-emerald-500/[0.06] to-transparent">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <CardTitle className="text-sm font-semibold flex items-center gap-2 text-foreground">
                      <span className="h-7 w-7 rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                        <BookOpen className="h-4 w-4" />
                      </span>
                      Fee Statements &amp; Dues
                    </CardTitle>
                    <CardDescription className="text-xs mt-0.5">
                      Synced institutional payments &amp; billing
                    </CardDescription>
                  </div>
                  {feeSummary && (
                    <span
                      className={`inline-flex items-center gap-1.5 text-[11px] font-semibold ${
                        feeSummary.feeAccountStatus === "PAID" || feeSummary.allActiveFeesPaid
                          ? "text-emerald-600 dark:text-emerald-400"
                          : feeSummary.feeAccountStatus === "PARTIAL"
                          ? "text-amber-600 dark:text-amber-400"
                          : "text-destructive"
                      }`}
                    >
                      <span className="h-1.5 w-1.5 rounded-full bg-current" />
                      {feeSummary.allActiveFeesPaid && feeSummary.totalDue === 0
                        ? "Cleared"
                        : feeSummary.allActiveFeesPaid
                        ? "Active Paid"
                        : feeSummary.feeAccountStatus}
                    </span>
                  )}
                </div>
              </CardHeader>
              <CardContent className="p-5">
                {invoices.length === 0 ? (
                  <p className="text-xs text-muted-foreground py-4 text-center">
                    No fee invoices generated yet.
                  </p>
                ) : (
                  <div className="divide-y divide-border/50">
                    {invoices.slice(0, 6).map((inv: any) => (
                      <div
                        key={inv.id}
                        className="flex items-center justify-between py-2.5 first:pt-0 last:pb-0 text-xs"
                      >
                        <div>
                          <p className="font-medium text-foreground">
                            {inv.items?.[0]?.description || inv.title || "Tuition Fee"}
                          </p>
                          <p className="text-[11px] text-muted-foreground">
                            {inv.invoiceNumber} &bull; Due{" "}
                            {new Date(inv.dueDate).toLocaleDateString()}
                          </p>
                        </div>
                        <div className="flex items-center gap-2.5">
                          <span className="font-semibold text-foreground">
                            {currencyFormatter(inv.totalAmount)}
                          </span>
                          <Badge
                            variant={inv.status === "PAID" ? "outline" : "destructive"}
                            className={`text-[10px] ${
                              inv.status === "PAID"
                                ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/25"
                                : ""
                            }`}
                          >
                            {inv.status}
                          </Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Student Security + Documents Bento Row */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            <Card className="lg:col-span-5 p-0 gap-0 rounded-2xl border border-border/80 bg-card shadow-xs overflow-hidden flex flex-col">
              <CardHeader className="px-5 pt-5 pb-3 border-b border-border/50 bg-gradient-to-r from-amber-500/[0.06] via-primary/[0.03] to-transparent">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <CardTitle className="text-sm font-semibold flex items-center gap-2 text-foreground">
                      <span className="h-7 w-7 rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                        <KeyRound className="h-4 w-4" />
                      </span>
                      Password &amp; Security
                    </CardTitle>
                    <CardDescription className="text-xs mt-1">
                      One-time update for default password accounts.
                    </CardDescription>
                  </div>

                  {canStudentChangePassword ? (
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-amber-600 dark:text-amber-400">
                      <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                      1-Time Open
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Custom Set
                    </span>
                  )}
                </div>
              </CardHeader>

              <CardContent className="p-5 flex-1 flex flex-col justify-center">
                {canStudentChangePassword ? (
                  <form onSubmit={handleStudentOneTimePasswordChange} className="space-y-3.5">
                    {pwError && (
                      <div className="p-3 rounded-xl text-xs font-medium flex items-center gap-2 bg-destructive/10 text-destructive border border-destructive/20">
                        <AlertCircle className="h-4 w-4 shrink-0" />
                        <span>{pwError}</span>
                      </div>
                    )}

                    <div className="space-y-1.5">
                      <Label className="text-[11px] font-medium text-muted-foreground">Current Default Password *</Label>
                      <Input
                        type={showStudentPw ? "text" : "password"}
                        value={currentDefaultPw}
                        onChange={(e) => setCurrentDefaultPw(e.target.value)}
                        placeholder="student123"
                        required
                        className="h-9.5 text-xs rounded-xl bg-muted/20 focus:bg-card"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label className="text-[11px] font-medium text-muted-foreground">New Password *</Label>
                      <Input
                        type={showStudentPw ? "text" : "password"}
                        value={studentNewPw}
                        onChange={(e) => setStudentNewPw(e.target.value)}
                        placeholder="Min 6 characters"
                        minLength={6}
                        required
                        className="h-9.5 text-xs rounded-xl bg-muted/20 focus:bg-card"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label className="text-[11px] font-medium text-muted-foreground">Confirm New Password *</Label>
                      <div className="relative">
                        <Input
                          type={showStudentPw ? "text" : "password"}
                          value={studentConfirmPw}
                          onChange={(e) => setStudentConfirmPw(e.target.value)}
                          placeholder="Re-enter new password"
                          minLength={6}
                          required
                          className="h-9.5 pr-9 text-xs rounded-xl bg-muted/20 focus:bg-card"
                        />
                        <button
                          type="button"
                          onClick={() => setShowStudentPw((v) => !v)}
                          aria-label={showStudentPw ? "Hide passwords" : "Show passwords"}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                        >
                          {showStudentPw ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                        </button>
                      </div>
                    </div>

                    <div className="flex justify-end pt-1">
                      <Button
                        type="submit"
                        size="sm"
                        disabled={isSaving}
                        className="h-9 px-5 rounded-xl text-xs font-semibold gap-1.5 cursor-pointer"
                      >
                        <KeyRound className="h-3.5 w-3.5" />
                        {isSaving ? "Updating..." : "Update Password"}
                      </Button>
                    </div>
                  </form>
                ) : (
                  <div className="flex items-start gap-3 py-2">
                    <div className="h-9 w-9 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                      <Lock className="h-4 w-4" />
                    </div>
                    <div className="text-xs space-y-1">
                      <p className="font-semibold text-foreground">
                        Personal password is already active
                      </p>
                      <p className="text-muted-foreground leading-relaxed">
                        Contact a School Administrator if you ever need a password reset.
                      </p>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            {(profile?.id || user?.id) && (
              <div className="lg:col-span-7">
                <DocumentUploaderCard
                  mode="persisted"
                  userId={profile?.id || user?.id}
                  title="Documents & Certificates"
                  description="Upload Birth Certificate, NID, transcripts, or supporting files."
                  optionalBadge={false}
                />
              </div>
            )}
          </div>
        </>
      ) : (
        /* Teacher / Admin Colorful Modern Bento Layout */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left: Colorful Key-Value Institutional Credentials */}
          <Card className="lg:col-span-4 p-0 gap-0 rounded-2xl border border-border/80 bg-card shadow-xs overflow-hidden">
            <CardHeader className="px-5 pt-5 pb-3 border-b border-border/50 bg-gradient-to-r from-primary/[0.06] to-transparent">
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="text-sm font-semibold flex items-center gap-2 text-foreground">
                  <span className="h-7 w-7 rounded-lg bg-primary/15 text-primary flex items-center justify-center">
                    <Briefcase className="h-4 w-4" />
                  </span>
                  Institutional Record
                </CardTitle>
                <Badge
                  variant="outline"
                  className="text-[10px] gap-1 border-border/80 bg-muted/50 text-muted-foreground"
                >
                  <Lock className="h-3 w-3" />
                  Locked
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="px-5 py-3 divide-y divide-border/50 text-xs">
              <div className="flex items-center justify-between py-3">
                <span className="text-muted-foreground">Role</span>
                <span className="font-semibold px-2.5 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20 text-[11px]">
                  {staffProfile?.roleLabel || profile?.role || activeRole}
                </span>
              </div>
              <div className="flex items-center justify-between py-3 gap-3">
                <span className="text-muted-foreground shrink-0">Official Email</span>
                <span className="font-medium text-foreground truncate">{displayEmail}</span>
              </div>
              {staffProfile && (
                <>
                  <div className="flex items-center justify-between py-3">
                    <span className="text-muted-foreground">Employee ID</span>
                    <span className="font-semibold text-sky-700 dark:text-sky-300 bg-sky-500/10 border border-sky-500/20 px-2 py-0.5 rounded-md font-mono">
                      {staffProfile.employeeId}
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-3 gap-3">
                    <span className="text-muted-foreground shrink-0">Designation</span>
                    <span className="font-semibold text-foreground text-right">
                      {staffProfile.designation}
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-3">
                    <span className="text-muted-foreground">Base Salary</span>
                    <span className="font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-md">
                      {currencyFormatter(staffProfile.baseSalary || 0)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-3">
                    <span className="text-muted-foreground inline-flex items-center gap-1.5">
                      <UimCalender className="h-3.5 w-3.5 text-violet-500" />
                      Joining Date
                    </span>
                    <span className="font-medium text-foreground">
                      {staffProfile.joiningDate
                        ? new Date(staffProfile.joiningDate).toLocaleDateString()
                        : "N/A"}
                    </span>
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          {/* Right: Vibrant Tinted Personal & Contact Info Tiles */}
          <Card className="lg:col-span-8 p-0 gap-0 rounded-2xl border border-border/80 bg-card shadow-xs overflow-hidden flex flex-col justify-between">
            <div>
              <CardHeader className="px-6 pt-5 pb-3.5 border-b border-border/50 bg-gradient-to-r from-sky-500/[0.06] via-primary/[0.03] to-transparent">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <CardTitle className="text-sm font-semibold flex items-center gap-2 text-foreground">
                      <span className="h-7 w-7 rounded-lg bg-sky-500/15 text-sky-600 dark:text-sky-400 flex items-center justify-center">
                        <ShieldCheck className="h-4 w-4" />
                      </span>
                      Personal &amp; Contact Information
                    </CardTitle>
                    <CardDescription className="text-xs mt-1">
                      Personal contact, qualification, and medical metadata.
                    </CardDescription>
                  </div>
                </div>
              </CardHeader>
            </div>

            <CardContent className="p-5 sm:p-6 flex-1">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="rounded-xl border border-primary/15 bg-gradient-to-br from-primary/[0.06] to-transparent p-3.5 space-y-1">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-primary flex items-center gap-1.5">
                    <User className="h-3 w-3" />
                    Full Name
                  </span>
                  <p className="text-sm font-bold text-foreground">{displayName}</p>
                </div>

                <div className="rounded-xl border border-emerald-500/20 bg-gradient-to-br from-emerald-500/[0.07] to-transparent p-3.5 space-y-1">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                    <Phone className="h-3 w-3" />
                    Primary Phone
                  </span>
                  <p className="text-sm font-bold text-foreground">{displayPhone}</p>
                </div>

                {staffProfile && (
                  <>
                    <div className="rounded-xl border border-sky-500/20 bg-gradient-to-br from-sky-500/[0.07] to-transparent p-3.5 space-y-1">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-sky-600 dark:text-sky-400 flex items-center gap-1.5">
                        <Award className="h-3 w-3" />
                        Academic Qualification
                      </span>
                      <p className="text-sm font-semibold text-foreground">
                        {staffProfile.qualification || "Not specified"}
                      </p>
                    </div>

                    <div className="rounded-xl border border-rose-500/20 bg-gradient-to-br from-rose-500/[0.07] to-transparent p-3.5 space-y-1.5">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-rose-600 dark:text-rose-400 flex items-center gap-1.5">
                        <HeartPulse className="h-3 w-3" />
                        Blood Group
                      </span>
                      <div>
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-500/15 text-rose-600 dark:text-rose-300 border border-rose-500/25">
                          {displayBlood}
                        </span>
                      </div>
                    </div>

                    <div className="rounded-xl border border-amber-500/20 bg-gradient-to-br from-amber-500/[0.07] to-transparent p-3.5 space-y-1">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
                        <AlertCircle className="h-3 w-3" />
                        Emergency Contact
                      </span>
                      <p className="text-sm font-semibold text-foreground">
                        {cleanStaffEmergency || "Not provided"}
                      </p>
                    </div>
                  </>
                )}

                <div className="rounded-xl border border-violet-500/20 bg-gradient-to-br from-violet-500/[0.07] to-transparent p-3.5 space-y-1">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-violet-600 dark:text-violet-400 flex items-center gap-1.5">
                    <KeyRound className="h-3 w-3" />
                    Account Security
                  </span>
                  <p className="text-xs font-semibold text-foreground flex items-center gap-1.5 pt-0.5">
                    <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                    Password protected &bull; Editable below
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Faculty / Staff Account Password & Security Card */}
          <Card className="lg:col-span-5 p-0 gap-0 rounded-2xl border border-border/80 bg-card shadow-xs overflow-hidden flex flex-col">
            <CardHeader className="px-5 pt-5 pb-3.5 border-b border-border/50 bg-gradient-to-r from-amber-500/[0.06] via-primary/[0.03] to-transparent">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-sm font-semibold flex items-center gap-2 text-foreground">
                    <span className="h-7 w-7 rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                      <KeyRound className="h-4 w-4" />
                    </span>
                    Password &amp; Security
                  </CardTitle>
                  <CardDescription className="text-xs mt-1">
                    Update or reset your password anytime.
                  </CardDescription>
                </div>
                <div className="flex items-center gap-2 text-[11px] font-medium">
                  {profile?.isDefaultPassword ? (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/25">
                      <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                      Default Active
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                      Custom Active
                    </span>
                  )}
                </div>
              </div>
            </CardHeader>

            <CardContent className="p-5 flex-1">
              <form onSubmit={handleStaffPasswordChange} className="space-y-3.5">
                {staffPwError && (
                  <div className="p-3 rounded-xl text-xs font-medium flex items-center gap-2 bg-destructive/10 text-destructive border border-destructive/20">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>{staffPwError}</span>
                  </div>
                )}

                {staffPwSuccess && (
                  <div className="p-3 rounded-xl text-xs font-medium flex items-center gap-2 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    <span>{staffPwSuccess}</span>
                  </div>
                )}

                <div className="space-y-3">
                  <div className="space-y-1.5">
                    <Label className="text-[11px] font-medium text-muted-foreground">
                      Current Password (Optional)
                    </Label>
                    <Input
                      type={showStaffPw ? "text" : "password"}
                      value={staffCurrentPw}
                      onChange={(e) => setStaffCurrentPw(e.target.value)}
                      placeholder="Leave blank if resetting"
                      className="h-9.5 text-xs rounded-xl bg-muted/20 focus:bg-card"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label className="text-[11px] font-medium text-muted-foreground">
                        New Password *
                      </Label>
                      <Input
                        type={showStaffPw ? "text" : "password"}
                        value={staffNewPw}
                        onChange={(e) => setStaffNewPw(e.target.value)}
                        placeholder="Min 6 characters"
                        minLength={6}
                        required
                        className="h-9.5 text-xs rounded-xl bg-muted/20 focus:bg-card"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label className="text-[11px] font-medium text-muted-foreground">
                        Confirm Password *
                      </Label>
                      <div className="relative">
                        <Input
                          type={showStaffPw ? "text" : "password"}
                          value={staffConfirmPw}
                          onChange={(e) => setStaffConfirmPw(e.target.value)}
                          placeholder="Re-enter password"
                          minLength={6}
                          required
                          className="h-9.5 pr-9 text-xs rounded-xl bg-muted/20 focus:bg-card"
                        />
                        <button
                          type="button"
                          onClick={() => setShowStaffPw((v) => !v)}
                          aria-label={showStaffPw ? "Hide passwords" : "Show passwords"}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                        >
                          {showStaffPw ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={isSaving}
                    onClick={handleStaffResetToDefault}
                    className="h-9 px-3 rounded-xl text-xs font-medium gap-1.5 text-muted-foreground hover:text-foreground cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Reset Default
                  </Button>
                  <Button
                    type="submit"
                    size="sm"
                    disabled={isSaving}
                    className="h-9 px-4.5 rounded-xl text-xs font-semibold gap-1.5 cursor-pointer shadow-2xs"
                  >
                    <KeyRound className="h-3.5 w-3.5" />
                    {isSaving ? "Updating..." : "Update Password"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          {/* Documents Vault Side-by-Side Bento Card */}
          {(profile?.id || user?.id) && (
            <div className="lg:col-span-7">
              <DocumentUploaderCard
                mode="persisted"
                userId={profile?.id || user?.id}
                title="Documents & Certificates"
                description="Upload Birth Certificate, NID, transcripts, CV, or letters."
                optionalBadge={false}
              />
            </div>
          )}
        </div>
      )}

      {/* Edit Personal Info Modal (Opens on Edit button click) */}
      <FormDialog
        open={showEditModal}
        onOpenChange={(open) => {
          setShowEditModal(open);
          if (!open) {
            setNewPassword("");
            syncFormFromProfile(profile);
          }
        }}
        title="Edit Personal Information"
        description={
          isStudent
            ? "Update your personal contact details, blood group, address, or password. Academic records remain read-only."
            : "Update your personal profile details and account password."
        }
        icon={WithiconsEditDuo}
        badgeText="Personal Info Only"
        maxWidth="lg"
        footer={
          <div className="flex items-center justify-end gap-2 w-full">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowEditModal(false)}
              className="h-9 rounded-lg px-4 text-xs font-medium cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form="edit-profile-form"
              size="sm"
              disabled={isSaving}
              className="h-9 rounded-lg px-5 text-xs font-semibold cursor-pointer bg-primary text-primary-foreground hover:bg-primary/90"
            >
              {isSaving ? "Saving..." : "Save Changes"}
            </Button>
          </div>
        }
      >
        <form id="edit-profile-form" onSubmit={handleSaveProfile} className="space-y-4">
          {/* Profile Picture Upload Box (All Roles) */}
          <div className="p-3.5 rounded-xl border border-primary/20 bg-primary/[0.03] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="h-12 w-12 rounded-xl bg-gradient-to-br from-primary to-chart-5 text-primary-foreground font-bold text-sm flex items-center justify-center overflow-hidden border border-primary/20 shrink-0">
                {avatarUrl ? (
                  <img src={avatarUrl} alt={name || "Avatar"} className="h-full w-full object-cover" />
                ) : (
                  getInitials(name || displayName)
                )}
              </div>
              <div className="space-y-0.5">
                <p className="text-xs font-bold text-foreground">Profile Picture</p>
                <p className="text-[11px] text-muted-foreground">
                  PNG, JPG, or WebP up to 5MB
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <label className="cursor-pointer inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-primary/30 bg-card hover:bg-primary/10 text-xs font-semibold text-primary transition-colors">
                {isUploadingAvatar ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <KubaiDuotoneUpload className="h-3.5 w-3.5" />
                )}
                <span>{isUploadingAvatar ? "Uploading..." : avatarUrl ? "Change Photo" : "Upload Photo"}</span>
                <input
                  type="file"
                  accept="image/*"
                  disabled={isUploadingAvatar}
                  onChange={(e) => handleAvatarUpload(e, false)}
                  className="hidden"
                />
              </label>
              {avatarUrl && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => setAvatarUrl("")}
                  className="h-8 px-2.5 text-xs text-destructive hover:bg-destructive/10 cursor-pointer"
                >
                  Remove
                </Button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="space-y-1.5">
              <Label className="text-[11px] font-semibold text-foreground/85">
                Full Name *
              </Label>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your full name"
                className="h-9 text-xs bg-card border-border/80"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-[11px] font-semibold text-foreground/85">
                Phone Number
              </Label>
              <Input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+8801700000000"
                className="h-9 text-xs bg-card border-border/80"
              />
            </div>
          </div>

          {isStudent ? (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1.5">
                  <Label className="text-[11px] font-semibold text-foreground/85">
                    Blood Group
                  </Label>
                  <ShadcnSelect
                    value={bloodGroup}
                    onValueChange={setBloodGroup}
                    className="bg-card border-border/80"
                    options={BLOOD_GROUP_OPTIONS}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className="text-[11px] font-semibold text-foreground/85">
                    Religion
                  </Label>
                  <Input
                    value={religion}
                    onChange={(e) => setReligion(e.target.value)}
                    placeholder="Optional"
                    className="h-9 text-xs bg-card border-border/80"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-[11px] font-semibold text-foreground/85">
                  Residential Address
                </Label>
                <Input
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Your residential address"
                  className="h-9 text-xs bg-card border-border/80"
                />
              </div>
            </>
          ) : (
            staffProfile && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="space-y-1.5">
                    <Label className="text-[11px] font-semibold text-foreground/85">
                      Academic Qualification
                    </Label>
                    <Input
                      value={qualification}
                      onChange={(e) => setQualification(e.target.value)}
                      placeholder="e.g. M.Sc in Mathematics, B.Ed"
                      className="h-9 text-xs bg-card border-border/80"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-[11px] font-semibold text-foreground/85">
                      Blood Group
                    </Label>
                    <ShadcnSelect
                      value={bloodGroup}
                      onValueChange={setBloodGroup}
                      className="bg-card border-border/80"
                      options={BLOOD_GROUP_OPTIONS}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-[11px] font-semibold text-foreground/85">
                    Emergency Contact Number
                  </Label>
                  <Input
                    value={emergencyContact}
                    onChange={(e) => setEmergencyContact(e.target.value)}
                    placeholder="Family / emergency phone"
                    className="h-9 text-xs bg-card border-border/80"
                  />
                </div>
              </>
            )
          )}

          {!isStudent ? (
            <div className="space-y-1.5">
              <Label className="text-[11px] font-semibold text-foreground/85">
                New Password (Optional)
              </Label>
              <Input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Min 6 chars (leave blank to keep current password)"
                minLength={6}
                className="h-9 text-xs bg-card border-border/80"
              />
            </div>
          ) : (
            <div className="rounded-xl border border-border bg-muted/30 p-3 text-[11px] text-muted-foreground flex items-center gap-2">
              <Lock className="h-3.5 w-3.5 text-primary shrink-0" />
              <span>
                {canStudentChangePassword
                  ? "Use the Account Password & Security card on your profile page for your one-time password change."
                  : "Password change is locked. Contact an Administrator if you need your password reset."}
              </span>
            </div>
          )}
        </form>
      </FormDialog>
    </div>
  );
}
