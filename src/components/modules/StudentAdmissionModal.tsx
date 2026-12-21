"use client";

import { useState, useEffect, type ReactNode } from "react";
import toast from "react-hot-toast";
import { useAppSelector } from "@/redux/hooks";
import {
  useGetStudentsQuery,
  useGetClassesQuery,
  useCreateStudentMutation,
  useUpdateStudentMutation,
} from "@/redux/api/baseApi";
import {
  GraduationCap,
  Sparkles,
  RefreshCw,
  User,
  Users,
  HeartPulse,
  Layers,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DatePicker, formatDateToIsoLocal } from "@/components/ui/date-picker";
import { FormSwitch, ShadcnSelect } from "@/components/ui/form-field";
import { FormDialog } from "@/components/common/FormDialog";
import { AddressFieldsCard, parseAddressString } from "@/components/common/AddressFieldsCard";
import { PhotoUploadField } from "@/components/common/PhotoUploadField";
import { DocumentUploaderCard, type DocumentItem } from "@/components/common/DocumentUploaderCard";
import { computeNextClassRoll } from "@/utils/rollNumber";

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

function FormSectionCard({
  title,
  icon: Icon,
  cardClass,
  iconClass,
  titleClass,
  rightSlot,
  children,
}: {
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  cardClass: string;
  iconClass: string;
  titleClass: string;
  rightSlot?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className={`p-4 rounded-xl border space-y-3 ${cardClass}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className={`h-6 w-6 rounded-md flex items-center justify-center shrink-0 ${iconClass}`}>
            <Icon className="h-3.5 w-3.5" />
          </div>
          <p className={`text-[11px] font-bold uppercase tracking-wider ${titleClass}`}>{title}</p>
        </div>
        {rightSlot}
      </div>
      {children}
    </div>
  );
}

interface StudentAdmissionModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
  student?: any | null;
}

export function StudentAdmissionModal({
  open,
  onOpenChange,
  onSuccess,
  student = null,
}: StudentAdmissionModalProps) {
  const { activeTenantId } = useAppSelector((state) => state.auth);
  const isEditMode = Boolean(student?.id);

  const { data: studentsResponse } = useGetStudentsQuery({
    tenantId: activeTenantId,
  });
  const { data: classesResponse } = useGetClassesQuery({
    tenantId: activeTenantId,
  });
  const [createStudent, { isLoading: isCreating }] = useCreateStudentMutation();
  const [updateStudent, { isLoading: isUpdating }] = useUpdateStudentMutation();
  const isSubmitting = isCreating || isUpdating;

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [fatherName, setFatherName] = useState("");
  const [fatherPhone, setFatherPhone] = useState("");
  const [fatherOccupation, setFatherOccupation] = useState("");
  const [motherName, setMotherName] = useState("");
  const [motherPhone, setMotherPhone] = useState("");
  const [motherOccupation, setMotherOccupation] = useState("");
  const [guardianName, setGuardianName] = useState("");
  const [guardianPhone, setGuardianPhone] = useState("");
  const [guardianRelation, setGuardianRelation] = useState("");
  const [gender, setGender] = useState("MALE");
  const [bloodGroup, setBloodGroup] = useState("O_POSITIVE");
  const [dateOfBirth, setDateOfBirth] = useState("2012-01-01");
  const [admissionDate, setAdmissionDate] = useState(formatDateToIsoLocal(new Date()));
  const [religion, setReligion] = useState("Islam");
  const [village, setVillage] = useState("");
  const [city, setCity] = useState("");
  const [district, setDistrict] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [admissionNo, setAdmissionNo] = useState("");
  const [rollNo, setRollNo] = useState("");
  const [isRollManuallyEdited, setIsRollManuallyEdited] = useState(false);
  const [gradeLevelId, setGradeLevelId] = useState("");
  const [sectionId, setSectionId] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [stagedDocuments, setStagedDocuments] = useState<DocumentItem[]>([]);

  const students = studentsResponse?.data || [];
  const classes = classesResponse?.data || [];

  const allSections = classes.flatMap((cls: any) =>
    (cls.sections || []).map((sec: any) => ({
      ...sec,
      gradeLevelId: cls.id,
      className: cls.name,
    }))
  );

  const activeGradeId = gradeLevelId || allSections[0]?.gradeLevelId || "";

  const computeClassWiseNextRoll = (targetGradeId: string) => {
    const classStudents = targetGradeId
      ? students.filter(
          (st: any) => (st.gradeLevelId || st.gradeLevel?.id) === targetGradeId
        )
      : students;

    return computeNextClassRoll(classStudents);
  };

  const currentYear = new Date().getFullYear();
  const nextAdmissionNo = `ADM-${currentYear}-${String(1001 + students.length).padStart(4, "0")}`;
  const nextRollNo = computeClassWiseNextRoll(activeGradeId);

  const resetForm = () => {
    setFirstName("");
    setLastName("");
    setEmail("");
    setPhone("");
    setIsActive(true);
    setFatherName("");
    setFatherPhone("");
    setFatherOccupation("");
    setMotherName("");
    setMotherPhone("");
    setMotherOccupation("");
    setGuardianName("");
    setGuardianPhone("");
    setGuardianRelation("");
    setGender("MALE");
    setBloodGroup("O_POSITIVE");
    setDateOfBirth("2012-01-01");
    setAdmissionDate(formatDateToIsoLocal(new Date()));
    setReligion("Islam");
    setVillage("");
    setCity("");
    setDistrict("");
    setPostalCode("");
    setAdmissionNo("");
    setRollNo("");
    setAvatarUrl("");
    setStagedDocuments([]);
    setIsRollManuallyEdited(false);
  };

  useEffect(() => {
    if (!open) return;
    setIsRollManuallyEdited(false);

    if (student?.id) {
      const nameParts = (student.user?.name || "").trim().split(/\s+/).filter(Boolean);
      setFirstName(nameParts[0] || "");
      setLastName(nameParts.slice(1).join(" "));
      setEmail(student.user?.email || "");
      setPhone(student.user?.phone || "");
      setIsActive(student.user?.isActive !== undefined ? Boolean(student.user.isActive) : true);
      setFatherName(student.parent?.fatherName || "");
      setFatherPhone(student.parent?.fatherPhone || "");
      setFatherOccupation(student.parent?.fatherOccupation || "");
      setMotherName(student.parent?.motherName || "");
      setMotherPhone(student.parent?.motherPhone || "");
      setMotherOccupation(student.parent?.motherOccupation || "");
      setGuardianName(student.parent?.guardianName || "");
      setGuardianPhone(student.parent?.guardianPhone || student.parent?.fatherPhone || "");
      setGuardianRelation(student.parent?.guardianRelation || "");
      setGender(student.gender || "MALE");
      setBloodGroup(student.bloodGroup || "O_POSITIVE");
      setDateOfBirth(
        student.dateOfBirth
          ? new Date(student.dateOfBirth).toISOString().split("T")[0]
          : "2012-01-01"
      );
      setAdmissionDate(
        student.admissionDate
          ? new Date(student.admissionDate).toISOString().split("T")[0]
          : formatDateToIsoLocal(new Date())
      );
      setReligion(student.religion || "Islam");
      const parsedAddr = parseAddressString(
        student.address || student.parent?.residentialAddress || ""
      );
      setVillage(parsedAddr.village);
      setCity(parsedAddr.city);
      setDistrict(parsedAddr.district);
      setPostalCode(parsedAddr.postalCode);
      setAdmissionNo(student.admissionNumber || "");
      setRollNo(student.rollNumber || "");
      setGradeLevelId(student.gradeLevelId || student.gradeLevel?.id || "");
      setSectionId(student.sectionId || student.section?.id || "");
      setAvatarUrl(student.user?.avatarUrl || "");
      setStagedDocuments([]);
    } else {
      resetForm();
      const initialSection = allSections[0];
      const initialGradeId = initialSection?.gradeLevelId || "";
      if (initialSection) {
        setSectionId(initialSection.id);
        setGradeLevelId(initialGradeId);
      }
      setAdmissionNo(nextAdmissionNo);
      setRollNo(computeClassWiseNextRoll(initialGradeId));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, student?.id]);

  // Keep class-wise roll serial synced when classes/students load or class changes (unless user manually typed a roll)
  useEffect(() => {
    if (!open || isEditMode || isRollManuallyEdited) return;
    setRollNo(nextRollNo);
  }, [open, isEditMode, isRollManuallyEdited, nextRollNo]);

  const generateAutoIds = () => {
    setIsRollManuallyEdited(false);
    setAdmissionNo(nextAdmissionNo);
    setRollNo(nextRollNo);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firstName.trim() || (!isEditMode && !lastName.trim()) || !email.trim()) {
      toast.error("Please fill in the required name and email fields.");
      return;
    }

    let chosenSection = sectionId;
    let chosenGrade = gradeLevelId;

    if (!chosenSection && allSections.length > 0) {
      chosenSection = allSections[0].id;
      chosenGrade = allSections[0].gradeLevelId;
    }

    try {
      const fullName = [firstName.trim(), lastName.trim()].filter(Boolean).join(" ").trim();
      const payload = {
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        name: fullName,
        email: email.trim(),
        phone: phone.trim(),
        isActive,
        fatherName: fatherName.trim(),
        fatherPhone: fatherPhone.trim(),
        fatherOccupation: fatherOccupation.trim(),
        motherName: motherName.trim(),
        motherPhone: motherPhone.trim(),
        motherOccupation: motherOccupation.trim(),
        guardianName: guardianName.trim(),
        guardianPhone: guardianPhone.trim(),
        guardianRelation: guardianRelation.trim(),
        gender,
        bloodGroup,
        dateOfBirth,
        admissionDate,
        religion,
        village: village.trim(),
        city: city.trim(),
        district: district.trim(),
        postalCode: postalCode.trim(),
        admissionNumber: admissionNo || nextAdmissionNo,
        rollNumber: rollNo || nextRollNo,
        gradeLevelId: chosenGrade || undefined,
        sectionId: chosenSection || undefined,
        avatarUrl: avatarUrl || undefined,
      };

      if (isEditMode && student?.id) {
        await updateStudent({
          id: student.id,
          ...payload,
        }).unwrap();
      } else {
        await createStudent({
          ...payload,
          documents: stagedDocuments.length > 0 ? stagedDocuments : undefined,
          tenantId: activeTenantId || "ideal-school",
        }).unwrap();
        resetForm();
      }

      onSuccess?.();
      onOpenChange(false);
    } catch {
      // Handled automatically by rtkQueryToastMiddleware
    }
  };

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={isEditMode ? "Update Student Information" : "New Student Admission"}
      description={
        isEditMode
          ? "Edit student profile, parent/guardian details, address, and class placement in PostgreSQL."
          : "Complete admission form provisioning student, parent, and academic records in PostgreSQL."
      }
      icon={GraduationCap}
      badgeText={isEditMode ? "Edit Record" : "Enrollment Form"}
      maxWidth="2xl"
      footer={
        <div className="flex items-center justify-end gap-2 w-full">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onOpenChange(false)}
            className="h-9 rounded-lg px-4 text-xs font-medium cursor-pointer"
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form="student-admission-form"
            size="sm"
            disabled={isSubmitting}
            className="h-9 rounded-lg px-5 text-xs font-semibold cursor-pointer bg-primary text-primary-foreground hover:bg-primary/90 shadow-xs"
          >
            {isSubmitting ? "Saving..." : isEditMode ? "Update Student" : "Enroll Student"}
          </Button>
        </div>
      }
    >
      <form id="student-admission-form" onSubmit={handleSubmit} className="space-y-4">
        {/* 1. Student Identity & Contact */}
        <FormSectionCard
          title="Student Identity & Contact"
          icon={User}
          cardClass="border-primary/25 bg-primary/[0.04]"
          iconClass="bg-primary/15 text-primary"
          titleClass="text-primary"
        >
          <PhotoUploadField
            value={avatarUrl}
            onChange={setAvatarUrl}
            fallbackInitials={`${firstName.trim()[0] || "S"}${lastName.trim()[0] || ""}`.toUpperCase()}
            label="Student Photo (Optional)"
            description="PNG, JPG, WebP up to 5MB"
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-[11px] font-semibold text-foreground/85">First Name *</Label>
              <Input
                placeholder="e.g. Shakib"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                required
                className="bg-card border-border/80"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-[11px] font-semibold text-foreground/85">
                {isEditMode ? "Last Name" : "Last Name *"}
              </Label>
              <Input
                placeholder="e.g. Al Hasan"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                required={!isEditMode}
                className="bg-card border-border/80"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label className="text-[11px] font-semibold text-foreground/85">
                  Student Email Address *
                </Label>
                {!isEditMode && (
                  <span className="text-[10px] text-primary font-medium">
                    Receives Admission Email
                  </span>
                )}
              </div>
              <Input
                type="email"
                placeholder="student@ideal.edu"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="bg-card border-border/80"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-[11px] font-semibold text-foreground/85">Contact Phone</Label>
              <Input
                type="tel"
                autoComplete="off"
                placeholder="+8801700000000"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="bg-card border-border/80"
              />
            </div>
          </div>

          {isEditMode && (
            <div className="pt-1 flex items-center justify-between rounded-lg border border-primary/20 bg-card/90 px-3 py-2">
              <div className="space-y-0.5">
                <p className="text-xs font-semibold text-foreground">Portal Login Status</p>
                <p className="text-[11px] text-muted-foreground">
                  Allow or temporarily suspend this student&apos;s portal access.
                </p>
              </div>
              <FormSwitch
                label={isActive ? "Active" : "Suspended"}
                checked={isActive}
                onCheckedChange={setIsActive}
              />
            </div>
          )}
        </FormSectionCard>

        {/* 2. Parents / Family Information */}
        <FormSectionCard
          title="Parent & Guardian Details"
          icon={Users}
          cardClass="border-chart-2/25 bg-chart-2/[0.05]"
          iconClass="bg-chart-2/15 text-chart-2"
          titleClass="text-chart-2"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <Label className="text-[11px] font-semibold text-foreground/85">
                {isEditMode ? "Father's Name" : "Father's Name *"}
              </Label>
              <Input
                placeholder="e.g. Md. Karim Uddin"
                value={fatherName}
                onChange={(e) => setFatherName(e.target.value)}
                required={!isEditMode}
                className="bg-card border-border/80 focus-visible:border-chart-2 focus-visible:ring-chart-2/25"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-[11px] font-semibold text-foreground/85">Father&apos;s Phone</Label>
              <Input
                type="tel"
                autoComplete="off"
                placeholder="+8801800000000"
                value={fatherPhone}
                onChange={(e) => setFatherPhone(e.target.value)}
                className="bg-card border-border/80 focus-visible:border-chart-2 focus-visible:ring-chart-2/25"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-[11px] font-semibold text-foreground/85">Father&apos;s Occupation</Label>
              <Input
                placeholder="e.g. Engineer, Business"
                value={fatherOccupation}
                onChange={(e) => setFatherOccupation(e.target.value)}
                className="bg-card border-border/80 focus-visible:border-chart-2 focus-visible:ring-chart-2/25"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <Label className="text-[11px] font-semibold text-foreground/85">
                {isEditMode ? "Mother's Name" : "Mother's Name *"}
              </Label>
              <Input
                placeholder="e.g. Mrs. Fatema Begum"
                value={motherName}
                onChange={(e) => setMotherName(e.target.value)}
                required={!isEditMode}
                className="bg-card border-border/80 focus-visible:border-chart-2 focus-visible:ring-chart-2/25"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-[11px] font-semibold text-foreground/85">Mother&apos;s Phone</Label>
              <Input
                type="tel"
                autoComplete="off"
                placeholder="+8801900000000"
                value={motherPhone}
                onChange={(e) => setMotherPhone(e.target.value)}
                className="bg-card border-border/80 focus-visible:border-chart-2 focus-visible:ring-chart-2/25"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-[11px] font-semibold text-foreground/85">Mother&apos;s Occupation</Label>
              <Input
                placeholder="e.g. Educator, Homemaker"
                value={motherOccupation}
                onChange={(e) => setMotherOccupation(e.target.value)}
                className="bg-card border-border/80 focus-visible:border-chart-2 focus-visible:ring-chart-2/25"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <Label className="text-[11px] font-semibold text-foreground/85">Guardian Name</Label>
              <Input
                placeholder="Local guardian (if different)"
                value={guardianName}
                onChange={(e) => setGuardianName(e.target.value)}
                className="bg-card border-border/80 focus-visible:border-chart-2 focus-visible:ring-chart-2/25"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-[11px] font-semibold text-foreground/85">Guardian Phone</Label>
              <Input
                type="tel"
                autoComplete="off"
                placeholder="+8801800000000"
                value={guardianPhone}
                onChange={(e) => setGuardianPhone(e.target.value)}
                className="bg-card border-border/80 focus-visible:border-chart-2 focus-visible:ring-chart-2/25"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-[11px] font-semibold text-foreground/85">Guardian Relation</Label>
              <Input
                placeholder="e.g. Father, Uncle"
                value={guardianRelation}
                onChange={(e) => setGuardianRelation(e.target.value)}
                className="bg-card border-border/80 focus-visible:border-chart-2 focus-visible:ring-chart-2/25"
              />
            </div>
          </div>
        </FormSectionCard>

        {/* 3. Demographics & Medical */}
        <FormSectionCard
          title="Demographics & Medical Profile"
          icon={HeartPulse}
          cardClass="border-chart-3/25 bg-chart-3/[0.05]"
          iconClass="bg-chart-3/15 text-chart-3"
          titleClass="text-chart-3"
        >
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="space-y-1.5">
              <Label className="text-[11px] font-semibold text-foreground/85">Gender *</Label>
              <ShadcnSelect
                value={gender}
                onValueChange={setGender}
                options={GENDER_OPTIONS}
                className="bg-card border-border/80"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-[11px] font-semibold text-foreground/85">Blood Group</Label>
              <ShadcnSelect
                value={bloodGroup}
                onValueChange={setBloodGroup}
                options={BLOOD_GROUP_OPTIONS}
                className="bg-card border-border/80"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-[11px] font-semibold text-foreground/85">Date of Birth</Label>
              <DatePicker
                value={dateOfBirth}
                maxDate={formatDateToIsoLocal(new Date())}
                onChange={setDateOfBirth}
                placeholder="Select date"
                className="bg-card border-border/80"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-[11px] font-semibold text-foreground/85">Religion</Label>
              <ShadcnSelect
                value={religion}
                onValueChange={setReligion}
                options={RELIGION_OPTIONS}
                className="bg-card border-border/80"
              />
            </div>
          </div>
        </FormSectionCard>

        {/* 4. Address Details (Village, City, District, Postal Code) */}
        <AddressFieldsCard
          village={village}
          city={city}
          district={district}
          postalCode={postalCode}
          onVillageChange={setVillage}
          onCityChange={setCity}
          onDistrictChange={setDistrict}
          onPostalCodeChange={setPostalCode}
        />

        {/* 5. Academic Placement & Auto-IDs */}
        <FormSectionCard
          title="Academic Placement & Student IDs"
          icon={Layers}
          cardClass="border-chart-5/25 bg-chart-5/[0.05]"
          iconClass="bg-chart-5/15 text-chart-5"
          titleClass="text-chart-5"
          rightSlot={
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setIsRollManuallyEdited(false);
                  setRollNo(nextRollNo);
                }}
                className="h-7 px-2 text-[10px] gap-1 bg-card border-chart-5/30 text-chart-5 hover:bg-chart-5/10 cursor-pointer"
                title="Auto calculate next class-wise roll number"
              >
                <RefreshCw className="h-2.5 w-2.5" />
                Auto Roll
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={generateAutoIds}
                className="h-7 px-2.5 text-[11px] gap-1 bg-card border-chart-5/30 text-chart-5 hover:bg-chart-5/10 cursor-pointer"
              >
                <Sparkles className="h-3 w-3" />
                Auto Both
              </Button>
            </div>
          }
        >
          <div className="space-y-1.5">
            <Label className="text-[11px] font-semibold text-foreground/85">
              Class &amp; Section Placement
            </Label>
            <ShadcnSelect
              value={sectionId}
              onValueChange={(val) => {
                const sec = allSections.find((s: any) => s.id === val);
                setSectionId(val);
                if (sec) {
                  setGradeLevelId(sec.gradeLevelId);
                  if (!isEditMode && !isRollManuallyEdited) {
                    setRollNo(computeClassWiseNextRoll(sec.gradeLevelId));
                  }
                }
              }}
              className="bg-card border-border/80"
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

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <Label className="text-[11px] font-semibold text-foreground/85">Admission No</Label>
                <Badge
                  variant="outline"
                  className="text-[9px] py-0 text-chart-5 border-chart-5/30 bg-chart-5/10"
                >
                  Auto Generated
                </Badge>
              </div>
              <Input
                placeholder={nextAdmissionNo}
                value={admissionNo}
                onChange={(e) => setAdmissionNo(e.target.value)}
                className="h-9 text-xs rounded-lg bg-card border-border/80 focus-visible:border-chart-5 focus-visible:ring-chart-5/25"
              />
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <Label className="text-[11px] font-semibold text-foreground/85">Roll Number</Label>
                <Badge
                  variant="outline"
                  className="text-[9px] py-0 text-chart-5 border-chart-5/30 bg-chart-5/10"
                >
                  Auto Roll
                </Badge>
              </div>
              <Input
                placeholder={nextRollNo}
                value={rollNo}
                onChange={(e) => {
                  setIsRollManuallyEdited(true);
                  setRollNo(e.target.value);
                }}
                className="h-9 text-xs rounded-lg bg-card border-border/80 focus-visible:border-chart-5 focus-visible:ring-chart-5/25"
              />
            </div>

            <div className="space-y-1">
              <Label className="text-[11px] font-semibold text-foreground/85">Admission Date</Label>
              <DatePicker
                value={admissionDate}
                maxDate={formatDateToIsoLocal(new Date())}
                onChange={setAdmissionDate}
                placeholder="Select admission date"
                className="bg-card border-border/80"
              />
            </div>
          </div>
        </FormSectionCard>

        {/* 6. Student Supporting Documents (Optional — Single or Multiple) */}
        {isEditMode && student?.user?.id ? (
          <DocumentUploaderCard
            mode="persisted"
            userId={student.user.id}
            title="Student Documents & Certificates"
            description="Upload or manage single or multiple student files (Birth Certificate, TC, Marksheets, Photo ID)."
            optionalBadge={true}
          />
        ) : (
          <DocumentUploaderCard
            mode="staged"
            documents={stagedDocuments}
            onChange={setStagedDocuments}
            title="Student Documents (Optional)"
            description="Attach 1 or multiple supporting files (Birth Certificate, Previous Marksheet, TC — PDF/Images/Docs)."
            optionalBadge={true}
          />
        )}
      </form>
    </FormDialog>
  );
}
