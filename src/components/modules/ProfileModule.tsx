"use client";

import { useState, useEffect } from "react";
import { useAppSelector, useAppDispatch } from "@/redux/hooks";
import { updateUserProfile } from "@/redux/features/authSlice";
import { useGetProfileQuery, useUpdateProfileMutation } from "@/redux/api/baseApi";
import {
  User,
  Mail,
  Phone,
  ShieldCheck,
  GraduationCap,
  Briefcase,
  Lock,
  CheckCircle2,
  AlertCircle,
  Calendar,
  BookOpen,
  Coins,
  MapPin,
  HeartPulse,
  Bus,
  Library,
  Award,
  Save,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ShadcnSelect } from "@/components/ui/form-field";
import { DashboardBanner } from "@/components/common/DashboardBanner";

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

  // Form states (for Teacher & Admin self-update)
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [qualification, setQualification] = useState("");
  const [bloodGroup, setBloodGroup] = useState("A_POSITIVE");
  const [emergencyContact, setEmergencyContact] = useState("");
  const [address, setAddress] = useState("");
  const [religion, setReligion] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [feedback, setFeedback] = useState("");
  const [isError, setIsError] = useState(false);

  useEffect(() => {
    if (profile) {
      setName(profile.name || "");
      setPhone(profile.phone || "");
      if (profile.staffProfile) {
        setQualification(profile.staffProfile.qualification || "");
        const ec = profile.staffProfile.emergencyContact || "";
        if (ec.includes("Blood: ")) {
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
      if (profile.studentProfile) {
        if (profile.studentProfile.bloodGroup) {
          setBloodGroup(profile.studentProfile.bloodGroup);
        }
        setAddress(profile.studentProfile.address || "");
        setReligion(profile.studentProfile.religion || "");
      }
    }
  }, [profile]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile?.id) return;

    setFeedback("");
    setIsError(false);

    try {
      const payload = isStudent
        ? {
            userId: profile.id,
            name,
            phone,
            bloodGroup,
            address,
            religion,
            newPassword: newPassword.trim() || undefined,
          }
        : {
            userId: profile.id,
            name,
            phone,
            qualification,
            bloodGroup,
            emergencyContact,
            newPassword: newPassword.trim() || undefined,
          };

      const res = await updateProfile(payload).unwrap();

      if (res?.success) {
        setFeedback(res.message || "Profile updated successfully!");
        setNewPassword("");
        if (res.user?.name) {
          dispatch(updateUserProfile({ name: res.user.name }));
        }
        refetch();
      }
    } catch (err: any) {
      setIsError(true);
      setFeedback(err?.data?.message || "Failed to update profile.");
    }
  };

  if (isLoading) {
    return (
      <div className="p-12 text-center text-xs text-muted-foreground">
        Loading your institutional profile...
      </div>
    );
  }

  // ================================================================
  // STUDENT / PARENT COMPLETE READ-ONLY INFORMATION VIEW
  // ================================================================
  if (isStudent) {
    const attendances = studentProfile?.attendances || [];
    const presentCount = attendances.filter((a: any) => a.status === "PRESENT").length;
    const examMarks = studentProfile?.examMarks || [];
    const invoices = studentProfile?.invoices || [];
    const bookIssues = studentProfile?.bookIssues || [];

    return (
      <div className="space-y-6 animate-in fade-in-50 duration-200">
        <DashboardBanner
          badgeText="Student Information & Profile Portal"
          badgeSubtext={activeTenantName}
          title={profile?.name || user?.name || "Student Profile"}
          description="View all your academic, attendance, exam marks, and fee records (Read-Only). You may update only your personal contact & profile info below."
          actions={
            <Badge variant="outline" className="gap-1.5 text-xs py-1 px-3 bg-muted/40">
              <Lock className="h-3.5 w-3.5 text-muted-foreground" />
              Profile Info Editable • Academic Info Read-Only
            </Badge>
          }
        />

        {/* Identity & Placement Overview */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Card className="rounded-xl border border-border bg-card shadow-xs">
            <CardHeader className="pb-3 border-b border-border">
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <GraduationCap className="h-4 w-4 text-primary" />
                Academic Identity
              </CardTitle>
              <CardDescription className="text-xs">Official enrolled student credentials</CardDescription>
            </CardHeader>
            <CardContent className="pt-4 space-y-2.5 text-xs">
              <div className="flex justify-between py-1 border-b border-border/50">
                <span className="text-muted-foreground">Admission No</span>
                <span className="font-mono font-semibold text-primary">
                  {studentProfile?.admissionNumber || "N/A"}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-border/50">
                <span className="text-muted-foreground">Class &amp; Section</span>
                <span className="font-semibold text-foreground">
                  {studentProfile?.gradeLevel?.name || "N/A"} &mdash; Sec {studentProfile?.section?.name || "A"}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-border/50">
                <span className="text-muted-foreground">Roll Number</span>
                <span className="font-mono font-semibold text-foreground">
                  #{studentProfile?.rollNumber || "01"}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-border/50">
                <span className="text-muted-foreground">Email Address</span>
                <span className="text-foreground truncate max-w-[180px]">{profile?.email}</span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-muted-foreground">Admission Date</span>
                <span className="font-mono text-foreground">
                  {studentProfile?.admissionDate
                    ? new Date(studentProfile.admissionDate).toLocaleDateString()
                    : "N/A"}
                </span>
              </div>
            </CardContent>
          </Card>

          <Card className="rounded-xl border border-border bg-card shadow-xs">
            <CardHeader className="pb-3 border-b border-border">
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <User className="h-4 w-4 text-primary" />
                Personal &amp; Guardian Details
              </CardTitle>
              <CardDescription className="text-xs">Demographics, medical &amp; parent contact</CardDescription>
            </CardHeader>
            <CardContent className="pt-4 space-y-2.5 text-xs">
              <div className="flex justify-between py-1 border-b border-border/50">
                <span className="text-muted-foreground">Gender</span>
                <span className="font-medium text-foreground">{studentProfile?.gender || "N/A"}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-border/50">
                <span className="text-muted-foreground flex items-center gap-1">
                  <HeartPulse className="h-3 w-3 text-destructive" /> Blood Group
                </span>
                <Badge variant="outline" className="text-[10px] font-mono">
                  {studentProfile?.bloodGroup?.replace("_", " ") || "Not Recorded"}
                </Badge>
              </div>
              <div className="flex justify-between py-1 border-b border-border/50">
                <span className="text-muted-foreground">Father&apos;s Name</span>
                <span className="font-medium text-foreground">
                  {studentProfile?.parent?.fatherName || studentProfile?.parent?.user?.name || "Registered Guardian"}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-border/50">
                <span className="text-muted-foreground">Mother&apos;s Name</span>
                <span className="font-medium text-foreground">
                  {studentProfile?.parent?.motherName || "Recorded"}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-border/50">
                <span className="text-muted-foreground">Contact Phone</span>
                <span className="font-mono text-foreground">
                  {studentProfile?.parent?.user?.phone || profile?.phone || "N/A"}
                </span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-muted-foreground flex items-center gap-1">
                  <MapPin className="h-3 w-3" /> Address
                </span>
                <span className="text-foreground truncate max-w-[180px]">
                  {studentProfile?.address || "Dhaka, Bangladesh"}
                </span>
              </div>
            </CardContent>
          </Card>

          <Card className="rounded-xl border border-border bg-card shadow-xs">
            <CardHeader className="pb-3 border-b border-border">
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <Bus className="h-4 w-4 text-primary" />
                Campus Facilities &amp; Summary
              </CardTitle>
              <CardDescription className="text-xs">Transport, library &amp; recent attendance</CardDescription>
            </CardHeader>
            <CardContent className="pt-4 space-y-2.5 text-xs">
              <div className="flex justify-between py-1 border-b border-border/50">
                <span className="text-muted-foreground">Recent Attendance</span>
                <Badge variant="outline" className="text-[10px] text-emerald-600 border-emerald-500/30">
                  {presentCount} / {attendances.length || 0} Days Present
                </Badge>
              </div>
              <div className="flex justify-between py-1 border-b border-border/50">
                <span className="text-muted-foreground">Transport Route</span>
                <span className="font-medium text-foreground">
                  {studentProfile?.transportAllocation?.route?.routeName || "Self Commute"}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-border/50">
                <span className="text-muted-foreground flex items-center gap-1">
                  <Library className="h-3 w-3" /> Books Borrowed
                </span>
                <span className="font-mono font-semibold text-foreground">
                  {bookIssues.filter((b: any) => b.status === "ISSUED").length} Active
                </span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-muted-foreground flex items-center gap-1">
                  <Coins className="h-3 w-3" /> Fee Invoices
                </span>
                <span className="font-mono text-foreground">{invoices.length} Records</span>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Student Self-Service Personal Profile Update Form */}
        <Card className="rounded-xl border border-primary/20 bg-card shadow-xs">
          <CardHeader className="pb-3 border-b border-border">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <CardTitle className="text-sm font-semibold flex items-center gap-2">
                  <User className="h-4 w-4 text-primary" />
                  Update My Personal Profile Info
                </CardTitle>
                <CardDescription className="text-xs">
                  You can update only your personal profile info. Academic records, marks, attendance, and fees cannot be modified or deleted.
                </CardDescription>
              </div>
              <Badge variant="outline" className="text-[10px] font-mono text-primary border-primary/25 shrink-0">
                Personal Info Only
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="pt-5">
            <form onSubmit={handleSaveProfile} className="space-y-4">
              {feedback && (
                <div
                  className={`p-3 rounded-lg text-xs font-medium flex items-center gap-2 ${
                    !isError
                      ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20"
                      : "bg-destructive/10 text-destructive border border-destructive/20"
                  }`}
                >
                  {!isError ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                  ) : (
                    <AlertCircle className="h-4 w-4 shrink-0" />
                  )}
                  <span>{feedback}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <Label>Full Name *</Label>
                  <Input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your full name"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Phone Number</Label>
                  <Input
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+8801700000000"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Blood Group</Label>
                  <ShadcnSelect
                    value={bloodGroup}
                    onValueChange={setBloodGroup}
                    options={BLOOD_GROUP_OPTIONS}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <Label>Residential Address</Label>
                  <Input
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Your residential address"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Religion</Label>
                  <Input
                    value={religion}
                    onChange={(e) => setReligion(e.target.value)}
                    placeholder="Optional"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>New Password (Optional)</Label>
                  <Input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Min 6 chars (or leave blank)"
                    minLength={6}
                  />
                </div>
              </div>

              <div className="flex items-center justify-end pt-2 border-t border-border">
                <Button
                  type="submit"
                  disabled={isSaving}
                  className="h-9 px-5 rounded-lg text-xs font-semibold gap-2 cursor-pointer"
                >
                  <Save className="h-3.5 w-3.5" />
                  {isSaving ? "Saving..." : "Update My Profile"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        {/* Academic Results & Fee Ledger Read-Only Summary */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card className="rounded-xl border border-border bg-card shadow-xs">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <Award className="h-4 w-4 text-primary" />
                My Exam Marks &amp; Transcripts
              </CardTitle>
              <CardDescription className="text-xs">Latest published subject scores</CardDescription>
            </CardHeader>
            <CardContent>
              {examMarks.length === 0 ? (
                <p className="text-xs text-muted-foreground py-4 text-center">
                  No exam marks published yet for this student.
                </p>
              ) : (
                <div className="space-y-2">
                  {examMarks.slice(0, 6).map((mk: any) => (
                    <div
                      key={mk.id}
                      className="flex items-center justify-between p-2.5 rounded-lg border border-border bg-muted/20 text-xs"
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
                        <span className="font-mono font-bold text-foreground">
                          {mk.marksObtained} / {mk.examSchedule?.maxMarks || 100}
                        </span>
                        <Badge variant="outline" className="text-[10px]">
                          {mk.grade || "A"}
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="rounded-xl border border-border bg-card shadow-xs">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <BookOpen className="h-4 w-4 text-primary" />
                My Fee Statements &amp; Dues
              </CardTitle>
              <CardDescription className="text-xs">Institutional tuition billing records</CardDescription>
            </CardHeader>
            <CardContent>
              {invoices.length === 0 ? (
                <p className="text-xs text-muted-foreground py-4 text-center">
                  No fee invoices generated yet.
                </p>
              ) : (
                <div className="space-y-2">
                  {invoices.slice(0, 6).map((inv: any) => (
                    <div
                      key={inv.id}
                      className="flex items-center justify-between p-2.5 rounded-lg border border-border bg-muted/20 text-xs"
                    >
                      <div>
                        <p className="font-semibold text-foreground">{inv.title}</p>
                        <p className="text-[10px] font-mono text-muted-foreground">
                          {inv.invoiceNumber} &bull; Due: {new Date(inv.dueDate).toLocaleDateString()}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-foreground">
                          ৳{Number(inv.totalAmount).toLocaleString()}
                        </span>
                        <Badge
                          variant={inv.status === "PAID" ? "outline" : "destructive"}
                          className={`text-[10px] ${
                            inv.status === "PAID" ? "text-emerald-600 border-emerald-500/30" : ""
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
      </div>
    );
  }

  // ================================================================
  // TEACHER / ADMIN SELF-PROFILE MANAGEMENT VIEW
  // ================================================================
  return (
    <div className="space-y-6 animate-in fade-in-50 duration-200">
      <DashboardBanner
        badgeText={isTeacher ? "Teacher Self-Service Profile" : "Administrator Profile"}
        badgeSubtext={activeTenantName}
        title={profile?.name || user?.name || "My Profile"}
        description={
          isTeacher
            ? "Teachers can update their personal profile details, contact information, and password here. Institutional designation and salary are managed by Super Admin."
            : "Manage your personal profile credentials and account security settings."
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Read-Only Institutional Credentials */}
        <Card className="rounded-xl border border-border bg-card shadow-xs">
          <CardHeader className="pb-3 border-b border-border">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <Briefcase className="h-4 w-4 text-primary" />
              Institutional Assignment
            </CardTitle>
            <CardDescription className="text-xs">
              Managed by Super Admin (Read-Only)
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-4 space-y-3 text-xs">
            <div className="flex justify-between py-1.5 border-b border-border/50">
              <span className="text-muted-foreground">Account Role</span>
              <Badge variant="outline" className="font-mono text-[10px] text-primary border-primary/30">
                {profile?.role || activeRole}
              </Badge>
            </div>
            <div className="flex justify-between py-1.5 border-b border-border/50">
              <span className="text-muted-foreground">Email Address</span>
              <span className="font-medium text-foreground truncate max-w-[180px]">{profile?.email}</span>
            </div>
            {staffProfile && (
              <>
                <div className="flex justify-between py-1.5 border-b border-border/50">
                  <span className="text-muted-foreground">Employee ID</span>
                  <span className="font-mono font-semibold text-foreground">{staffProfile.employeeId}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-border/50">
                  <span className="text-muted-foreground">Designation</span>
                  <span className="font-medium text-foreground">{staffProfile.designation}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-border/50">
                  <span className="text-muted-foreground">Base Salary</span>
                  <span className="font-mono font-semibold text-foreground">
                    ৳ {Number(staffProfile.baseSalary || 0).toLocaleString()}
                  </span>
                </div>
                <div className="flex justify-between py-1.5">
                  <span className="text-muted-foreground flex items-center gap-1">
                    <Calendar className="h-3 w-3" /> Joining Date
                  </span>
                  <span className="font-mono text-foreground">
                    {staffProfile.joiningDate
                      ? new Date(staffProfile.joiningDate).toLocaleDateString()
                      : "N/A"}
                  </span>
                </div>
              </>
            )}

            {isTeacher && (
              <div className="p-3 rounded-lg bg-muted/40 border border-border text-[11px] text-muted-foreground flex items-start gap-2 mt-2">
                <Lock className="h-3.5 w-3.5 text-amber-500 shrink-0 mt-0.5" />
                <span>
                  As a faculty member, you can update your personal details on the right. Other institutional modules remain read-only.
                </span>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Right: Editable Personal Profile Form */}
        <Card className="lg:col-span-2 rounded-xl border border-border bg-card shadow-xs">
          <CardHeader className="pb-3 border-b border-border">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-primary" />
              Update Personal Profile Details
            </CardTitle>
            <CardDescription className="text-xs">
              Changes save directly to PostgreSQL and sync across your portal session.
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-5">
            <form onSubmit={handleSaveProfile} className="space-y-4">
              {feedback && (
                <div
                  className={`p-3 rounded-lg text-xs font-medium flex items-center gap-2 ${
                    !isError
                      ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20"
                      : "bg-destructive/10 text-destructive border border-destructive/20"
                  }`}
                >
                  {!isError ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                  ) : (
                    <AlertCircle className="h-4 w-4 shrink-0" />
                  )}
                  <span>{feedback}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label>Full Name *</Label>
                  <Input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your full name"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Primary Phone Number</Label>
                  <Input
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+8801700000000"
                  />
                </div>
              </div>

              {staffProfile && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label>Academic Qualification</Label>
                    <Input
                      value={qualification}
                      onChange={(e) => setQualification(e.target.value)}
                      placeholder="e.g. M.Sc in Mathematics, B.Ed"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Blood Group</Label>
                    <ShadcnSelect
                      value={bloodGroup}
                      onValueChange={setBloodGroup}
                      options={BLOOD_GROUP_OPTIONS}
                    />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {staffProfile && (
                  <div className="space-y-1.5">
                    <Label>Emergency Contact Number</Label>
                    <Input
                      value={emergencyContact}
                      onChange={(e) => setEmergencyContact(e.target.value)}
                      placeholder="Family / emergency phone"
                    />
                  </div>
                )}
                <div className="space-y-1.5">
                  <Label>New Account Password (Optional)</Label>
                  <Input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Leave blank to keep current password"
                    minLength={6}
                  />
                </div>
              </div>

              <div className="flex items-center justify-end pt-3 border-t border-border">
                <Button
                  type="submit"
                  disabled={isSaving}
                  className="h-9 px-5 rounded-lg text-xs font-semibold gap-2 cursor-pointer"
                >
                  <Save className="h-3.5 w-3.5" />
                  {isSaving ? "Saving Profile..." : "Update My Profile"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
