"use client";

import { useState, useEffect } from "react";
import { useAppSelector } from "@/redux/hooks";
import {
  useGetStudentsQuery,
  useGetClassesQuery,
  useCreateStudentMutation,
} from "@/redux/api/baseApi";
import {
  GraduationCap,
  Sparkles,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ShadcnSelect } from "@/components/ui/form-field";
import { FormDialog } from "@/components/common/FormDialog";

const GENDER_OPTIONS = [
  { value: "MALE", label: "Male" },
  { value: "FEMALE", label: "Female" },
  { value: "OTHER", label: "Other" },
];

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

const RELIGION_OPTIONS = [
  { value: "Islam", label: "Islam" },
  { value: "Hinduism", label: "Hinduism" },
  { value: "Christianity", label: "Christianity" },
  { value: "Buddhism", label: "Buddhism" },
  { value: "Other", label: "Other" },
];

interface StudentAdmissionModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
}

export function StudentAdmissionModal({
  open,
  onOpenChange,
  onSuccess,
}: StudentAdmissionModalProps) {
  const { activeTenantId } = useAppSelector((state) => state.auth);

  const { data: studentsResponse } = useGetStudentsQuery({
    tenantId: activeTenantId,
  });
  const { data: classesResponse } = useGetClassesQuery({
    tenantId: activeTenantId,
  });
  const [createStudent, { isLoading: isCreating }] = useCreateStudentMutation();

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [fatherName, setFatherName] = useState("");
  const [motherName, setMotherName] = useState("");
  const [fatherPhone, setFatherPhone] = useState("");
  const [gender, setGender] = useState("MALE");
  const [bloodGroup, setBloodGroup] = useState("O_POSITIVE");
  const [dateOfBirth, setDateOfBirth] = useState("2012-01-01");
  const [religion, setReligion] = useState("Islam");
  const [village, setVillage] = useState("");
  const [city, setCity] = useState("");
  const [district, setDistrict] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [admissionNo, setAdmissionNo] = useState("");
  const [rollNo, setRollNo] = useState("");
  const [gradeLevelId, setGradeLevelId] = useState("");
  const [sectionId, setSectionId] = useState("");
  const [feedback, setFeedback] = useState("");

  const students = studentsResponse?.data || [];
  const classes = classesResponse?.data || [];

  const allSections = classes.flatMap((cls: any) =>
    (cls.sections || []).map((sec: any) => ({
      ...sec,
      gradeLevelId: cls.id,
      className: cls.name,
    }))
  );

  const currentYear = new Date().getFullYear();
  const nextAdmissionNo = `ADM-${currentYear}-${String(1001 + students.length).padStart(4, "0")}`;
  const nextRollNo = String(students.length + 1).padStart(2, "0");

  useEffect(() => {
    if (open) {
      if (!admissionNo) setAdmissionNo(nextAdmissionNo);
      if (!rollNo) setRollNo(nextRollNo);
      if (!sectionId && allSections.length > 0) {
        setSectionId(allSections[0].id);
        setGradeLevelId(allSections[0].gradeLevelId);
      }
    }
  }, [open, nextAdmissionNo, nextRollNo, admissionNo, rollNo, sectionId, allSections]);

  const generateAutoIds = () => {
    setAdmissionNo(nextAdmissionNo);
    setRollNo(nextRollNo);
  };

  const resetForm = () => {
    setFirstName("");
    setLastName("");
    setEmail("");
    setPhone("");
    setFatherName("");
    setMotherName("");
    setFatherPhone("");
    setGender("MALE");
    setBloodGroup("O_POSITIVE");
    setDateOfBirth("2012-01-01");
    setReligion("Islam");
    setVillage("");
    setCity("");
    setDistrict("");
    setPostalCode("");
    setAdmissionNo("");
    setRollNo("");
  };

  const handleEnroll = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firstName.trim() || !lastName.trim() || !email.trim()) return;

    let chosenSection = sectionId;
    let chosenGrade = gradeLevelId;

    if (!chosenSection && allSections.length > 0) {
      chosenSection = allSections[0].id;
      chosenGrade = allSections[0].gradeLevelId;
    }

    try {
      const fullName = `${firstName.trim()} ${lastName.trim()}`.trim();
      await createStudent({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        name: fullName,
        email: email.trim(),
        phone: phone.trim() || undefined,
        fatherName: fatherName.trim() || undefined,
        motherName: motherName.trim() || undefined,
        fatherPhone: fatherPhone.trim() || undefined,
        gender,
        bloodGroup,
        dateOfBirth,
        religion,
        village: village.trim() || undefined,
        city: city.trim() || undefined,
        district: district.trim() || undefined,
        postalCode: postalCode.trim() || undefined,
        admissionNumber: admissionNo || nextAdmissionNo,
        rollNumber: rollNo || nextRollNo,
        gradeLevelId: chosenGrade || undefined,
        sectionId: chosenSection || undefined,
        tenantId: activeTenantId || "ideal-school",
      }).unwrap();

      setFeedback(`Successfully enrolled student ${fullName}!`);
      resetForm();
      onSuccess?.();
      setTimeout(() => {
        onOpenChange(false);
        setFeedback("");
      }, 1400);
    } catch (err: any) {
      setFeedback(err?.data?.message || "Failed to enroll student");
    }
  };

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title="New Student Admission"
      description="Complete admission form provisioning student, parent, and academic records in PostgreSQL."
      icon={GraduationCap}
      badgeText="Enrollment Form"
      maxWidth="2xl"
    >
      <form onSubmit={handleEnroll} className="space-y-4 max-h-[78vh] overflow-y-auto pr-1">
        {feedback && (
          <div
            className={`p-3 rounded-lg text-xs font-medium flex items-center gap-2 ${
              feedback.includes("Success") || feedback.includes("enrolled")
                ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20"
                : "bg-destructive/10 text-destructive border border-destructive/20"
            }`}
          >
            {feedback.includes("Success") || feedback.includes("enrolled") ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0" />
            )}
            <span>{feedback}</span>
          </div>
        )}

        {/* 1. Student Identity */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label>First Name *</Label>
            <Input
              placeholder="e.g. Shakib"
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label>Last Name *</Label>
            <Input
              placeholder="e.g. Al Hasan"
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              required
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label>Student Email Address *</Label>
            <Input
              type="email"
              placeholder="student@ideal.edu"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label>Contact Phone</Label>
            <Input
              placeholder="+8801700000000"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
          </div>
        </div>

        {/* 2. Parents / Family Information */}
        <div className="p-3.5 rounded-xl border border-border bg-muted/25 space-y-3">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Parent &amp; Guardian Details
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <Label>Father&apos;s Name *</Label>
              <Input
                placeholder="e.g. Md. Karim Uddin"
                value={fatherName}
                onChange={(e) => setFatherName(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label>Mother&apos;s Name *</Label>
              <Input
                placeholder="e.g. Mrs. Fatema Begum"
                value={motherName}
                onChange={(e) => setMotherName(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label>Guardian Phone</Label>
              <Input
                placeholder="+8801800000000"
                value={fatherPhone}
                onChange={(e) => setFatherPhone(e.target.value)}
              />
            </div>
          </div>
        </div>

        {/* 3. Demographics & Medical */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="space-y-1.5">
            <Label>Gender *</Label>
            <ShadcnSelect
              value={gender}
              onValueChange={setGender}
              options={GENDER_OPTIONS}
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
          <div className="space-y-1.5">
            <Label>Date of Birth</Label>
            <Input
              type="date"
              value={dateOfBirth}
              onChange={(e) => setDateOfBirth(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Religion</Label>
            <ShadcnSelect
              value={religion}
              onValueChange={setReligion}
              options={RELIGION_OPTIONS}
            />
          </div>
        </div>

        {/* 4. Address Details (Village, City, District, Postal Code) */}
        <div className="p-3.5 rounded-xl border border-border bg-muted/25 space-y-3">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Present &amp; Permanent Address
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Village / House / Road</Label>
              <Input
                placeholder="e.g. House 12, Mirpur"
                value={village}
                onChange={(e) => setVillage(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>City / Upazila</Label>
              <Input
                placeholder="e.g. Dhaka North"
                value={city}
                onChange={(e) => setCity(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>District</Label>
              <Input
                placeholder="e.g. Dhaka"
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Postal Code</Label>
              <Input
                placeholder="e.g. 1216"
                value={postalCode}
                onChange={(e) => setPostalCode(e.target.value)}
              />
            </div>
          </div>
        </div>

        {/* 5. Academic Placement */}
        <div className="space-y-1.5">
          <Label>Class &amp; Section Placement</Label>
          <ShadcnSelect
            value={sectionId}
            onValueChange={(val) => {
              const sec = allSections.find((s: any) => s.id === val);
              setSectionId(val);
              if (sec) setGradeLevelId(sec.gradeLevelId);
            }}
            options={
              allSections.length === 0
                ? [{ value: "", label: "Class 10 — Section A (Default Campus Section)" }]
                : allSections.map((sec: any) => {
                    const secDisplay = sec.name?.toLowerCase().startsWith("section")
                      ? sec.name
                      : `Section ${sec.name}`;
                    return {
                      value: sec.id,
                      label: `${sec.className} — ${secDisplay} (Max: ${sec.capacity || 40})`,
                    };
                  })
            }
          />
        </div>

        {/* 5. Auto-Generation Panel for Admission & Roll */}
        <div className="p-3.5 rounded-xl border border-primary/20 bg-primary/5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
              <Sparkles className="h-3.5 w-3.5 text-primary" />
              <span>Student ID &amp; Roll Generation (Auto-Filled)</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setRollNo(nextRollNo)}
                className="h-7 px-2 text-[10px] gap-1 border-primary/30 text-primary hover:bg-primary/10 cursor-pointer"
                title="Auto calculate next roll number"
              >
                <RefreshCw className="h-2.5 w-2.5" />
                Auto Roll
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={generateAutoIds}
                className="h-7 px-2.5 text-[11px] gap-1 border-primary/30 text-primary hover:bg-primary/10 cursor-pointer"
              >
                <RefreshCw className="h-3 w-3" />
                Auto Both
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <Label className="text-[11px] font-medium text-foreground">Admission No</Label>
                <Badge variant="outline" className="text-[9px] py-0 font-mono text-primary border-primary/30">
                  Auto Generated
                </Badge>
              </div>
              <Input
                placeholder={nextAdmissionNo}
                value={admissionNo}
                onChange={(e) => setAdmissionNo(e.target.value)}
                className="h-9 text-xs rounded-lg font-mono bg-card"
              />
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <Label className="text-[11px] font-medium text-foreground">Roll Number</Label>
                <Badge variant="outline" className="text-[9px] py-0 font-mono text-primary border-primary/30">
                  Auto Roll
                </Badge>
              </div>
              <Input
                placeholder={nextRollNo}
                value={rollNo}
                onChange={(e) => setRollNo(e.target.value)}
                className="h-9 text-xs rounded-lg font-mono bg-card"
              />
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-border">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onOpenChange(false)}
            className="h-9 rounded-lg px-3.5 text-xs font-medium cursor-pointer"
          >
            Cancel
          </Button>
          <Button
            type="submit"
            size="sm"
            disabled={isCreating}
            className="h-9 rounded-lg px-4 text-xs font-medium cursor-pointer bg-primary text-primary-foreground hover:bg-primary/90"
          >
            {isCreating ? "Saving..." : "Enroll Student"}
          </Button>
        </div>
      </form>
    </FormDialog>
  );
}
