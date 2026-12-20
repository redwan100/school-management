"use client";

import { useState, useEffect } from "react";
import { useAppSelector, useAppDispatch } from "@/redux/hooks";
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
  Sparkles,
  CheckCircle2,
  Eye,
  EyeOff,
  Camera,
  Upload,
  X,
  Loader2,
  RotateCcw,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ShadcnSelect } from "@/components/ui/form-field";
import { FormDialog } from "@/components/common/FormDialog";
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
  const [avatarError, setAvatarError] = useState("");
  const [editError, setEditError] = useState("");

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
    setAvatarError("");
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
    setEditError("");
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
      const msg = "Please choose an image file (PNG, JPG, WebP).";
      if (saveImmediately) setAvatarError(msg);
      else setEditError(msg);
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      const msg = "Profile picture must be 5MB or smaller.";
      if (saveImmediately) setAvatarError(msg);
      else setEditError(msg);
      return;
    }

    setAvatarError("");
    setEditError("");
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
        const msg = uploadData?.message || "Failed to upload profile photo.";
        if (saveImmediately) setAvatarError(msg);
        else setEditError(msg);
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
      }
    } catch (err: any) {
      const msg = err?.data?.message || err?.message || "Failed to upload photo.";
      if (saveImmediately) setAvatarError(msg);
      else setEditError(msg);
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  const handleRemoveAvatarImmediately = async () => {
    if (!profile?.id) return;
    setAvatarError("");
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
      setAvatarError(err?.data?.message || "Failed to remove profile picture.");
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile?.id) return;

    setEditError("");
    if (!name.trim()) {
      setEditError("Full Name is required.");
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
    } catch (err: any) {
      setEditError(err?.data?.message || "Failed to update profile.");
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
    return (
      <div className="p-12 text-center text-xs text-muted-foreground">
        Loading your institutional profile...
      </div>
    );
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
    <div className="space-y-6 animate-in fade-in-50 duration-200">
      {/* Aesthetic Profile Hero Card */}
      <Card className="rounded-2xl border border-primary/20 bg-gradient-to-br from-primary/[0.08] via-card to-chart-5/[0.06] shadow-xs overflow-hidden">
        <CardContent className="p-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
            <div className="flex items-start sm:items-center gap-4 min-w-0">
              <div className="relative group shrink-0">
                <div className="h-16 w-16 sm:h-20 sm:w-20 rounded-2xl bg-gradient-to-br from-primary to-chart-5 text-primary-foreground font-bold text-xl sm:text-2xl flex items-center justify-center shadow-sm overflow-hidden border border-primary/25">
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
                  title="Upload or change profile picture"
                  className="absolute -bottom-1.5 -right-1.5 h-7 w-7 rounded-xl bg-primary text-primary-foreground border-2 border-card shadow-sm flex items-center justify-center cursor-pointer hover:scale-105 transition-transform"
                >
                  {isUploadingAvatar ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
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
                    title="Remove profile picture"
                    aria-label="Remove profile picture"
                    className="absolute -top-1.5 -right-1.5 h-5 w-5 rounded-full bg-destructive text-destructive-foreground border border-card shadow-xs opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center cursor-pointer"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>

              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge
                    variant="outline"
                    className="text-[10px] font-semibold bg-primary/10 text-primary border-primary/25"
                  >
                    <Sparkles className="h-3 w-3 mr-1" />
                    {isStudent
                      ? "Student Profile Portal"
                      : isTeacher
                      ? "Faculty Profile Portal"
                      : "Administrator Profile"}
                  </Badge>
                  <Badge
                    variant="outline"
                    className="text-[10px] bg-card/80 text-muted-foreground border-border"
                  >
                    {activeTenantName || "Ideal International School"}
                  </Badge>
                </div>

                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground truncate">
                  {displayName}
                </h1>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1.5">
                    <Mail className="h-3.5 w-3.5 text-primary" />
                    {displayEmail}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <Phone className="h-3.5 w-3.5 text-chart-2" />
                    {displayPhone}
                  </span>
                  {isStudent && studentProfile ? (
                    <>
                      <Badge
                        variant="outline"
                        className="text-[10px] font-semibold bg-chart-5/10 text-chart-5 border-chart-5/25"
                      >
                        {studentProfile.gradeLevel?.name} • Section {studentProfile.section?.name || "A"} • Roll #{studentProfile.rollNumber}
                      </Badge>
                      {feeSummary && (
                        <Badge
                          variant="outline"
                          className={`text-[10px] font-semibold ${
                            feeSummary.allActiveFeesPaid && feeSummary.totalDue === 0
                              ? "bg-chart-2/15 text-chart-2 border-chart-2/30"
                              : feeSummary.allActiveFeesPaid
                              ? "bg-chart-2/15 text-chart-2 border-chart-2/30"
                              : feeSummary.totalPaid > 0
                              ? "bg-chart-4/15 text-chart-4 border-chart-4/30"
                              : "bg-destructive/10 text-destructive border-destructive/25"
                          }`}
                        >
                          {feeSummary.allActiveFeesPaid
                            ? "Active Class Fees: Paid"
                            : feeSummary.totalClassFeesCount > 0
                            ? `Class Fees: ${feeSummary.paidClassFeesCount}/${feeSummary.totalClassFeesCount} Paid`
                            : feeSummary.totalDue === 0
                            ? "Account: Cleared"
                            : `Due: ${currencyFormatter(feeSummary.totalDue || 0)}`}
                        </Badge>
                      )}
                    </>
                  ) : staffProfile ? (
                    <Badge
                      variant="outline"
                      className="text-[10px] font-semibold bg-chart-5/10 text-chart-5 border-chart-5/25"
                    >
                      {staffProfile.designation} • {staffProfile.employeeId}
                    </Badge>
                  ) : null}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <Badge
                variant="outline"
                className="text-[11px] py-1.5 px-3 bg-card/90 text-muted-foreground border-border gap-1.5"
              >
                <Lock className="h-3.5 w-3.5 text-chart-3" />
                {isStudent ? "Academic Info Locked" : "Institutional Info Locked"}
              </Badge>
              <Button
                type="button"
                size="sm"
                onClick={handleOpenEditModal}
                className="h-9 px-4 rounded-xl text-xs font-semibold gap-2 cursor-pointer bg-primary text-primary-foreground hover:bg-primary/90 shadow-xs"
              >
                <WithiconsEditDuo
                  primaryColor="currentColor"
                  secondaryColor="currentColor"
                  className="h-4 w-4"
                />
                Edit Personal Info
              </Button>
            </div>
          </div>
          {avatarError && (
            <div className="mt-3 p-2.5 rounded-xl text-xs font-medium flex items-center gap-2 bg-destructive/10 text-destructive border border-destructive/25">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{avatarError}</span>
            </div>
          )}
        </CardContent>
      </Card>

      {isStudent ? (
        <>
          {/* Student 3-Column Details Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Academic Identity (Read-Only) */}
            <Card className="rounded-2xl border border-border/80 bg-card shadow-xs overflow-hidden">
              <CardHeader className="pb-3 border-b border-border/70 bg-gradient-to-r from-primary/[0.06] to-transparent">
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="text-sm font-bold flex items-center gap-2">
                    <span className="h-7 w-7 rounded-lg bg-primary/15 text-primary flex items-center justify-center">
                      <GraduationCap className="h-4 w-4" />
                    </span>
                    Academic Identity
                  </CardTitle>
                  <Badge variant="outline" className="text-[10px] text-muted-foreground">
                    Read-Only
                  </Badge>
                </div>
                <CardDescription className="text-xs">
                  Official enrolled student credentials
                </CardDescription>
              </CardHeader>
              <CardContent className="pt-4 space-y-2.5 text-xs">
                <div className="flex justify-between py-1.5 border-b border-border/50">
                  <span className="text-muted-foreground">Admission No</span>
                  <span className="font-bold text-primary">
                    {studentProfile?.admissionNumber || "N/A"}
                  </span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-border/50">
                  <span className="text-muted-foreground">Class &amp; Section</span>
                  <span className="font-semibold text-foreground">
                    {studentProfile?.gradeLevel?.name || "N/A"} &mdash;{" "}
                    {studentProfile?.section?.name || "Section A"}
                  </span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-border/50">
                  <span className="text-muted-foreground">Roll Number</span>
                  <span className="font-semibold text-foreground">
                    #{studentProfile?.rollNumber || "01"}
                  </span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-border/50">
                  <span className="text-muted-foreground">Email Address</span>
                  <span className="text-foreground truncate max-w-[180px]">{displayEmail}</span>
                </div>
                <div className="flex justify-between py-1.5">
                  <span className="text-muted-foreground">Admission Date</span>
                  <span className="text-foreground">
                    {studentProfile?.admissionDate
                      ? new Date(studentProfile.admissionDate).toLocaleDateString()
                      : "N/A"}
                  </span>
                </div>
              </CardContent>
            </Card>

            {/* Personal & Guardian Details (With Quick Edit Button) */}
            <Card className="rounded-2xl border border-primary/25 bg-card shadow-xs overflow-hidden">
              <CardHeader className="pb-3 border-b border-border/70 bg-gradient-to-r from-chart-5/[0.08] to-transparent">
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="text-sm font-bold flex items-center gap-2">
                    <span className="h-7 w-7 rounded-lg bg-chart-5/15 text-chart-5 flex items-center justify-center">
                      <User className="h-4 w-4" />
                    </span>
                    Personal &amp; Contact Info
                  </CardTitle>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={handleOpenEditModal}
                    className="h-7 px-2.5 text-[11px] font-semibold gap-1 border-primary/25 text-primary bg-primary/5 hover:bg-primary/15 cursor-pointer"
                  >
                    <WithiconsEditDuo className="h-3.5 w-3.5" />
                    Edit
                  </Button>
                </div>
                <CardDescription className="text-xs">
                  Editable personal profile &amp; parent info
                </CardDescription>
              </CardHeader>
              <CardContent className="pt-4 space-y-2.5 text-xs">
                <div className="flex justify-between py-1.5 border-b border-border/50">
                  <span className="text-muted-foreground">Gender</span>
                  <span className="font-medium text-foreground">
                    {studentProfile?.gender || "N/A"}
                  </span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-border/50">
                  <span className="text-muted-foreground flex items-center gap-1">
                    <HeartPulse className="h-3.5 w-3.5 text-destructive" /> Blood Group
                  </span>
                  <Badge
                    variant="outline"
                    className="text-[10px] bg-destructive/10 text-destructive border-destructive/25"
                  >
                    {displayBlood}
                  </Badge>
                </div>
                <div className="flex justify-between py-1.5 border-b border-border/50">
                  <span className="text-muted-foreground">Religion</span>
                  <span className="font-medium text-foreground">
                    {studentProfile?.religion || "Not Specified"}
                  </span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-border/50">
                  <span className="text-muted-foreground">Father&apos;s Name</span>
                  <span className="font-medium text-foreground">
                    {studentProfile?.parent?.fatherName ||
                      studentProfile?.parent?.user?.name ||
                      "Registered Guardian"}
                  </span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-border/50">
                  <span className="text-muted-foreground">Mother&apos;s Name</span>
                  <span className="font-medium text-foreground">
                    {studentProfile?.parent?.motherName || "Recorded"}
                  </span>
                </div>
                <div className="flex justify-between py-1.5">
                  <span className="text-muted-foreground flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-primary" /> Address
                  </span>
                  <span className="text-foreground text-right max-w-[190px] truncate">
                    {studentProfile?.address || "Dhaka, Bangladesh"}
                  </span>
                </div>
              </CardContent>
            </Card>

            {/* Campus Facilities & Summary */}
            <Card className="rounded-2xl border border-border/80 bg-card shadow-xs overflow-hidden">
              <CardHeader className="pb-3 border-b border-border/70 bg-gradient-to-r from-chart-2/[0.08] to-transparent">
                <CardTitle className="text-sm font-bold flex items-center gap-2">
                  <span className="h-7 w-7 rounded-lg bg-chart-2/15 text-chart-2 flex items-center justify-center">
                    <Bus className="h-4 w-4" />
                  </span>
                  Campus Facilities &amp; Summary
                </CardTitle>
                <CardDescription className="text-xs">
                  Transport, library &amp; recent attendance
                </CardDescription>
              </CardHeader>
              <CardContent className="pt-4 space-y-2.5 text-xs">
                <div className="flex justify-between py-1.5 border-b border-border/50">
                  <span className="text-muted-foreground">Recent Attendance</span>
                  <Badge
                    variant="outline"
                    className="text-[10px] bg-chart-2/15 text-chart-2 border-chart-2/30 font-semibold"
                  >
                    {presentCount} / {attendances.length || 0} Days Present
                  </Badge>
                </div>
                <div className="flex justify-between py-1.5 border-b border-border/50">
                  <span className="text-muted-foreground">Transport Route</span>
                  <span className="font-medium text-foreground">
                    {studentProfile?.transportAllocation?.route?.routeName || "Self Commute"}
                  </span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-border/50">
                  <span className="text-muted-foreground flex items-center gap-1">
                    <Library className="h-3.5 w-3.5 text-chart-5" /> Books Borrowed
                  </span>
                  <span className="font-semibold text-foreground">
                    {bookIssues.filter((b: any) => b.status === "ISSUED").length} Active
                  </span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-border/50">
                  <span className="text-muted-foreground flex items-center gap-1">
                    <Coins className="h-3.5 w-3.5 text-chart-3" /> Class Fee Status
                  </span>
                  <Badge
                    variant="outline"
                    className={`text-[10px] font-semibold ${
                      feeSummary?.allActiveFeesPaid
                        ? "bg-chart-2/15 text-chart-2 border-chart-2/30"
                        : feeSummary?.paidClassFeesCount > 0
                        ? "bg-chart-4/15 text-chart-4 border-chart-4/30"
                        : "bg-muted text-muted-foreground border-border"
                    }`}
                  >
                    {feeSummary?.allActiveFeesPaid
                      ? "All Active Fees Paid"
                      : feeSummary?.totalClassFeesCount > 0
                      ? `${feeSummary.paidClassFeesCount} / ${feeSummary.totalClassFeesCount} Paid`
                      : "No Active Fees"}
                  </Badge>
                </div>
                <div className="flex justify-between py-1.5">
                  <span className="text-muted-foreground">Account Balance</span>
                  <span className="font-semibold text-foreground">
                    {feeSummary
                      ? `Paid ${currencyFormatter(feeSummary.totalPaid || 0)} • Due ${currencyFormatter(feeSummary.totalDue || 0)}`
                      : `${invoices.length} Records`}
                  </span>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Academic Results & Fee Ledger Summary */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card className="rounded-2xl border border-border/80 bg-card shadow-xs overflow-hidden">
              <CardHeader className="pb-3 border-b border-border/60">
                <CardTitle className="text-sm font-bold flex items-center gap-2">
                  <span className="h-7 w-7 rounded-lg bg-primary/15 text-primary flex items-center justify-center">
                    <Award className="h-4 w-4" />
                  </span>
                  My Exam Marks &amp; Transcripts
                </CardTitle>
                <CardDescription className="text-xs">
                  Latest published subject scores
                </CardDescription>
              </CardHeader>
              <CardContent className="pt-4">
                {examMarks.length === 0 ? (
                  <p className="text-xs text-muted-foreground py-4 text-center">
                    No exam marks published yet for this student.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {examMarks.slice(0, 6).map((mk: any) => (
                      <div
                        key={mk.id}
                        className="flex items-center justify-between p-3 rounded-xl border border-border bg-muted/20 text-xs"
                      >
                        <div>
                          <p className="font-semibold text-foreground">
                            {mk.examSchedule?.subject?.name || "Subject"}
                          </p>
                          <p className="text-[10px] text-muted-foreground">
                            {mk.examSchedule?.examGroup?.name || "Examination"}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-primary">
                            {mk.marksObtained} / {mk.examSchedule?.maxMarks || 100}
                          </span>
                          <Badge
                            variant="outline"
                            className="text-[10px] bg-chart-2/15 text-chart-2 border-chart-2/30"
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

            <Card className="rounded-2xl border border-border/80 bg-card shadow-xs overflow-hidden">
              <CardHeader className="pb-3 border-b border-border/60">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <CardTitle className="text-sm font-bold flex items-center gap-2">
                      <span className="h-7 w-7 rounded-lg bg-chart-3/15 text-chart-3 flex items-center justify-center">
                        <BookOpen className="h-4 w-4" />
                      </span>
                      My Fee Statements &amp; Dues
                    </CardTitle>
                    <CardDescription className="text-xs">
                      Synced institutional fee payments &amp; billing status
                    </CardDescription>
                  </div>
                  {feeSummary && (
                    <Badge
                      variant="outline"
                      className={`text-[10px] font-semibold ${
                        feeSummary.feeAccountStatus === "PAID" || feeSummary.allActiveFeesPaid
                          ? "bg-chart-2/15 text-chart-2 border-chart-2/30"
                          : feeSummary.feeAccountStatus === "PARTIAL"
                          ? "bg-chart-4/15 text-chart-4 border-chart-4/30"
                          : "bg-destructive/10 text-destructive border-destructive/25"
                      }`}
                    >
                      {feeSummary.allActiveFeesPaid && feeSummary.totalDue === 0
                        ? "PAID & CLEARED"
                        : feeSummary.allActiveFeesPaid
                        ? "ACTIVE FEES PAID"
                        : feeSummary.feeAccountStatus}
                    </Badge>
                  )}
                </div>
              </CardHeader>
              <CardContent className="pt-4">
                {invoices.length === 0 ? (
                  <p className="text-xs text-muted-foreground py-4 text-center">
                    No fee invoices generated yet.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {invoices.slice(0, 6).map((inv: any) => (
                      <div
                        key={inv.id}
                        className="flex items-center justify-between p-3 rounded-xl border border-border bg-muted/20 text-xs"
                      >
                        <div>
                          <p className="font-semibold text-foreground">
                            {inv.items?.[0]?.description || inv.title || "Tuition Fee"}
                          </p>
                          <p className="text-[10px] text-muted-foreground">
                            {inv.invoiceNumber} &bull; Due:{" "}
                            {new Date(inv.dueDate).toLocaleDateString()}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-foreground">
                            {currencyFormatter(inv.totalAmount)}
                          </span>
                          <Badge
                            variant={inv.status === "PAID" ? "outline" : "destructive"}
                            className={`text-[10px] ${
                              inv.status === "PAID"
                                ? "bg-chart-2/15 text-chart-2 border-chart-2/30"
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

          {/* Student One-Time Password Change & Security Card */}
          <Card className="rounded-2xl border border-border/80 bg-card shadow-xs overflow-hidden">
            <CardHeader className="pb-3 border-b border-border/60 bg-gradient-to-r from-primary/[0.06] via-card to-chart-5/[0.05]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-sm font-bold flex items-center gap-2">
                    <span className="h-7 w-7 rounded-lg bg-primary/15 text-primary flex items-center justify-center">
                      <KeyRound className="h-4 w-4" />
                    </span>
                    Account Password &amp; Security
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Students can change their password once while using the default password (student123).
                  </CardDescription>
                </div>

                {canStudentChangePassword ? (
                  <Badge
                    variant="outline"
                    className="text-[10px] font-semibold bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/25"
                  >
                    Default Password Active &bull; 1-Time Change Open
                  </Badge>
                ) : (
                  <Badge
                    variant="outline"
                    className="text-[10px] font-semibold bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/25 gap-1"
                  >
                    <CheckCircle2 className="h-3 w-3" />
                    Custom Password Set (Locked)
                  </Badge>
                )}
              </div>
            </CardHeader>

            <CardContent className="pt-4">
              {canStudentChangePassword ? (
                <form onSubmit={handleStudentOneTimePasswordChange} className="space-y-4">
                  {pwError && (
                    <div className="p-3 rounded-lg text-xs font-medium flex items-center gap-2 bg-destructive/10 text-destructive border border-destructive/25">
                      <AlertCircle className="h-4 w-4 shrink-0" />
                      <span>{pwError}</span>
                    </div>
                  )}

                  <div className="rounded-xl border border-amber-500/25 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2">
                    <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                    <p>
                      You are currently using the default student password (<span className="font-bold">student123</span>). You can set a new personal password <span className="font-semibold">one time</span> below.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                    <div className="space-y-1.5">
                      <Label className="text-[11px] font-semibold">Current Default Password *</Label>
                      <Input
                        type={showStudentPw ? "text" : "password"}
                        value={currentDefaultPw}
                        onChange={(e) => setCurrentDefaultPw(e.target.value)}
                        placeholder="student123"
                        required
                        className="h-9 text-xs bg-background"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label className="text-[11px] font-semibold">New Password *</Label>
                      <Input
                        type={showStudentPw ? "text" : "password"}
                        value={studentNewPw}
                        onChange={(e) => setStudentNewPw(e.target.value)}
                        placeholder="Min 6 characters"
                        minLength={6}
                        required
                        className="h-9 text-xs bg-background"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label className="text-[11px] font-semibold">Confirm New Password *</Label>
                      <div className="relative">
                        <Input
                          type={showStudentPw ? "text" : "password"}
                          value={studentConfirmPw}
                          onChange={(e) => setStudentConfirmPw(e.target.value)}
                          placeholder="Re-enter new password"
                          minLength={6}
                          required
                          className="h-9 pr-9 text-xs bg-background"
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
                  </div>

                  <div className="flex justify-end">
                    <Button
                      type="submit"
                      size="sm"
                      disabled={isSaving}
                      className="h-9 px-5 rounded-xl text-xs font-semibold gap-1.5 cursor-pointer"
                    >
                      <KeyRound className="h-3.5 w-3.5" />
                      {isSaving ? "Updating..." : "Change Password (One-Time)"}
                    </Button>
                  </div>
                </form>
              ) : (
                <div className="rounded-xl border border-border bg-muted/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="h-9 w-9 rounded-xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                      <Lock className="h-4 w-4" />
                    </div>
                    <div className="space-y-0.5 text-xs">
                      <p className="font-bold text-foreground">
                        Student Password Change Locked
                      </p>
                      <p className="text-muted-foreground leading-relaxed">
                        You have already set your personal password (or one-time change is not active). Only a School Administrator can reset your password back to default if needed.
                      </p>
                    </div>
                  </div>
                  <Badge variant="outline" className="text-[10px] shrink-0 self-start sm:self-center">
                    Admin Reset Only
                  </Badge>
                </div>
              )}
            </CardContent>
          </Card>
        </>
      ) : (
        /* Teacher / Admin Read-Only Two-Card Showcase */
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left: Read-Only Institutional Credentials */}
          <Card className="rounded-2xl border border-border/80 bg-card shadow-xs overflow-hidden">
            <CardHeader className="pb-3 border-b border-border/70 bg-gradient-to-r from-primary/[0.06] to-transparent">
              <CardTitle className="text-sm font-bold flex items-center gap-2">
                <span className="h-7 w-7 rounded-lg bg-primary/15 text-primary flex items-center justify-center">
                  <Briefcase className="h-4 w-4" />
                </span>
                Institutional Assignment
              </CardTitle>
              <CardDescription className="text-xs">
                Managed by Super Admin (Read-Only)
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-4 space-y-3 text-xs">
              <div className="flex justify-between py-1.5 border-b border-border/50">
                <span className="text-muted-foreground">Account Role</span>
                <Badge
                  variant="outline"
                  className="text-[10px] bg-primary/10 text-primary border-primary/25"
                >
                  {staffProfile?.roleLabel || profile?.role || activeRole}
                </Badge>
              </div>
              <div className="flex justify-between py-1.5 border-b border-border/50">
                <span className="text-muted-foreground">Email Address</span>
                <span className="font-medium text-foreground truncate max-w-[180px]">
                  {displayEmail}
                </span>
              </div>
              {staffProfile && (
                <>
                  <div className="flex justify-between py-1.5 border-b border-border/50">
                    <span className="text-muted-foreground">Employee ID</span>
                    <span className="font-bold text-primary">
                      {staffProfile.employeeId}
                    </span>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-border/50">
                    <span className="text-muted-foreground">Designation</span>
                    <span className="font-medium text-foreground">{staffProfile.designation}</span>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-border/50">
                    <span className="text-muted-foreground">Base Salary</span>
                    <span className="font-semibold text-foreground">
                      {currencyFormatter(staffProfile.baseSalary || 0)}
                    </span>
                  </div>
                  <div className="flex justify-between py-1.5">
                    <span className="text-muted-foreground flex items-center gap-1">
                      <UimCalender className="h-3.5 w-3.5 text-chart-3" /> Joining Date
                    </span>
                    <span className="text-foreground">
                      {staffProfile.joiningDate
                        ? new Date(staffProfile.joiningDate).toLocaleDateString()
                        : "N/A"}
                    </span>
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          {/* Right: Personal & Contact Overview Card (Opens Edit Modal on Click) */}
          <Card className="lg:col-span-2 rounded-2xl border border-primary/25 bg-card shadow-xs overflow-hidden">
            <CardHeader className="pb-3 border-b border-border/70 bg-gradient-to-r from-chart-5/[0.08] via-card to-chart-2/[0.06]">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <CardTitle className="text-sm font-bold flex items-center gap-2">
                    <span className="h-7 w-7 rounded-lg bg-chart-5/15 text-chart-5 flex items-center justify-center">
                      <ShieldCheck className="h-4 w-4" />
                    </span>
                    Personal &amp; Contact Information
                  </CardTitle>
                  <CardDescription className="text-xs mt-0.5">
                    Click Edit to update your name, phone, qualification, blood group, or password.
                  </CardDescription>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleOpenEditModal}
                  className="h-8 px-3 text-xs font-semibold gap-1.5 border-primary/25 text-primary bg-primary/5 hover:bg-primary/15 cursor-pointer self-start sm:self-center"
                >
                  <WithiconsEditDuo className="h-3.5 w-3.5" />
                  Edit Personal Info
                </Button>
              </div>
            </CardHeader>
            <CardContent className="pt-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
                <div className="p-3.5 rounded-xl border border-border/70 bg-muted/20 space-y-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    Full Name
                  </span>
                  <p className="text-sm font-semibold text-foreground">{displayName}</p>
                </div>

                <div className="p-3.5 rounded-xl border border-border/70 bg-muted/20 space-y-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    Primary Phone Number
                  </span>
                  <p className="text-sm font-semibold text-foreground">{displayPhone}</p>
                </div>

                {staffProfile && (
                  <>
                    <div className="p-3.5 rounded-xl border border-border/70 bg-muted/20 space-y-1">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                        Academic Qualification
                      </span>
                      <p className="text-sm font-semibold text-foreground">
                        {staffProfile.qualification || "Not Specified"}
                      </p>
                    </div>

                    <div className="p-3.5 rounded-xl border border-border/70 bg-muted/20 space-y-1">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                        Blood Group
                      </span>
                      <div>
                        <Badge
                          variant="outline"
                          className="text-xs bg-destructive/10 text-destructive border-destructive/25"
                        >
                          {displayBlood}
                        </Badge>
                      </div>
                    </div>

                    <div className="p-3.5 rounded-xl border border-border/70 bg-muted/20 space-y-1">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                        Emergency Contact
                      </span>
                      <p className="text-sm font-semibold text-foreground">
                        {cleanStaffEmergency || "Not Provided"}
                      </p>
                    </div>
                  </>
                )}

                <div className="p-3.5 rounded-xl border border-border/70 bg-muted/20 space-y-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1">
                    <KeyRound className="h-3 w-3 text-primary" /> Account Security
                  </span>
                  <p className="text-xs text-muted-foreground">
                    Password protected &bull; Change or reset anytime below
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Faculty / Staff Account Password & Security Card (Unlimited Changes & Reset) */}
          <Card className="lg:col-span-3 rounded-2xl border border-primary/25 bg-card shadow-xs overflow-hidden">
            <CardHeader className="pb-3 border-b border-border/70 bg-gradient-to-r from-primary/[0.06] via-card to-chart-5/[0.06]">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-sm font-bold flex items-center gap-2">
                    <span className="h-7 w-7 rounded-lg bg-primary/15 text-primary flex items-center justify-center">
                      <KeyRound className="h-4 w-4" />
                    </span>
                    Account Password &amp; Security
                  </CardTitle>
                  <CardDescription className="text-xs mt-0.5">
                    Teachers and staff can update or reset their account password anytime.
                  </CardDescription>
                </div>
                <div className="flex flex-wrap items-center gap-2 self-start sm:self-center">
                  {profile?.isDefaultPassword ? (
                    <Badge
                      variant="outline"
                      className="text-[10px] border-amber-500/35 bg-amber-500/12 text-amber-700 dark:text-amber-300"
                    >
                      Default Password Active (teacher123)
                    </Badge>
                  ) : (
                    <Badge
                      variant="outline"
                      className="text-[10px] border-emerald-500/35 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
                    >
                      Custom Password Active
                    </Badge>
                  )}
                  <Badge variant="outline" className="text-[10px]">
                    Unlimited Changes
                  </Badge>
                </div>
              </div>
            </CardHeader>

            <CardContent className="pt-4">
              <form onSubmit={handleStaffPasswordChange} className="space-y-4">
                {staffPwError && (
                  <div className="p-3 rounded-lg text-xs font-medium flex items-center gap-2 bg-destructive/10 text-destructive border border-destructive/25">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>{staffPwError}</span>
                  </div>
                )}

                {staffPwSuccess && (
                  <div className="p-3 rounded-lg text-xs font-medium flex items-center gap-2 bg-chart-2/12 text-chart-2 border border-chart-2/30">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    <span>{staffPwSuccess}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                  <div className="space-y-1.5">
                    <Label className="text-[11px] font-semibold">Current Password (Optional)</Label>
                    <Input
                      type={showStaffPw ? "text" : "password"}
                      value={staffCurrentPw}
                      onChange={(e) => setStaffCurrentPw(e.target.value)}
                      placeholder="Leave blank if resetting"
                      className="h-9 text-xs bg-background"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-[11px] font-semibold">New Password *</Label>
                    <Input
                      type={showStaffPw ? "text" : "password"}
                      value={staffNewPw}
                      onChange={(e) => setStaffNewPw(e.target.value)}
                      placeholder="Min 6 characters"
                      minLength={6}
                      required
                      className="h-9 text-xs bg-background"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-[11px] font-semibold">Confirm New Password *</Label>
                    <div className="relative">
                      <Input
                        type={showStaffPw ? "text" : "password"}
                        value={staffConfirmPw}
                        onChange={(e) => setStaffConfirmPw(e.target.value)}
                        placeholder="Re-enter new password"
                        minLength={6}
                        required
                        className="h-9 pr-9 text-xs bg-background"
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

                <div className="flex flex-wrap items-center justify-end gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isSaving}
                    onClick={handleStaffResetToDefault}
                    className="h-9 px-4 rounded-xl text-xs font-semibold gap-1.5 border-amber-500/35 text-amber-700 dark:text-amber-300 bg-amber-500/8 hover:bg-amber-500/15 cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Reset to Default (&apos;teacher123&apos;)
                  </Button>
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
            </CardContent>
          </Card>
        </div>
      )}

      {/* Edit Personal Info Modal (Opens on Edit button click) */}
      <FormDialog
        open={showEditModal}
        onOpenChange={(open) => {
          setShowEditModal(open);
          if (!open) {
            setEditError("");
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
          {editError && (
            <div className="p-3 rounded-lg text-xs font-medium flex items-center gap-2 bg-destructive/10 text-destructive border border-destructive/25">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{editError}</span>
            </div>
          )}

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
                  <Upload className="h-3.5 w-3.5" />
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
