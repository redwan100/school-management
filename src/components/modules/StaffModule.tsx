"use client";

import { useState, useEffect } from "react";
import { useAppSelector } from "@/redux/hooks";
import {
  useGetStaffQuery,
  useCreateStaffMutation,
  useUpdateStaffMutation,
  useDeleteStaffMutation,
} from "@/redux/api/baseApi";
import {
  Users,
  Plus,
  Briefcase,
  BadgePercent,
  Coins,
  Sparkles,
  RefreshCw,
  HeartPulse,
  GraduationCap,
  Calendar,
  Phone,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { WithiconsEditDuo } from "@/components/icons/EditDuoIcon";
import { IcTwotoneDelete } from "@/components/icons/TrashDuoIcon";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ShadcnSelect } from "@/components/ui/form-field";

const ROLE_OPTIONS = [
  { value: "TEACHER", label: "Teaching Faculty / Lecturer" },
  { value: "SCHOOL_ADMIN", label: "School Administrator / Principal" },
  { value: "ACCOUNTANT", label: "Accountant / Bursar" },
  { value: "LIBRARIAN", label: "Head Librarian" },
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { MetricCard } from "@/components/common/MetricCard";
import { DashboardBanner } from "@/components/common/DashboardBanner";
import { FormDialog } from "@/components/common/FormDialog";
import { AddressFieldsCard } from "@/components/common/AddressFieldsCard";

function parseStaffMeta(raw?: string | null) {
  let bloodGroup = "A_POSITIVE";
  let emergencyPhone = "";
  let village = "";
  let city = "";
  let district = "";
  let postalCode = "";
  let fullAddress = "";

  if (!raw) {
    return { bloodGroup, emergencyPhone, village, city, district, postalCode, fullAddress };
  }

  const segments = raw.split("|").map((s) => s.trim());
  for (const seg of segments) {
    if (seg.startsWith("Blood:")) {
      bloodGroup = seg.replace("Blood:", "").trim() || "A_POSITIVE";
    } else if (seg.startsWith("Village:")) {
      village = seg.replace("Village:", "").trim();
    } else if (seg.startsWith("City:")) {
      city = seg.replace("City:", "").trim();
    } else if (seg.startsWith("District:")) {
      district = seg.replace("District:", "").trim();
    } else if (seg.startsWith("Post:")) {
      postalCode = seg.replace("Post:", "").trim();
    } else if (seg.startsWith("Address:")) {
      fullAddress = seg.replace("Address:", "").trim();
      const addrParts = fullAddress.split(",").map((p) => p.trim());
      const nonPost = addrParts.filter((p) => !p.startsWith("Post:"));
      const postPart = addrParts.find((p) => p.startsWith("Post:"));
      if (nonPost.length >= 3) {
        district = nonPost[nonPost.length - 1];
        city = nonPost[nonPost.length - 2];
        village = nonPost.slice(0, nonPost.length - 2).join(", ");
      } else {
        if (nonPost[0]) village = nonPost[0];
        if (nonPost[1]) city = nonPost[1];
      }
      if (postPart) postalCode = postPart.replace("Post:", "").trim();
    } else if (seg) {
      emergencyPhone = seg;
    }
  }

  if (!fullAddress) {
    fullAddress = [village, city, district, postalCode ? `Post: ${postalCode}` : ""]
      .filter(Boolean)
      .join(", ");
  }

  return { bloodGroup, emergencyPhone, village, city, district, postalCode, fullAddress };
}

export default function StaffModule() {
  const { activeTenantId, activeTenantName } = useAppSelector((state) => state.auth);
  const [showAddModal, setShowAddModal] = useState(false);

  const { data: staffResponse } = useGetStaffQuery({
    tenantId: activeTenantId,
  });

  const [createStaff, { isLoading: isCreating }] = useCreateStaffMutation();
  const [updateStaff, { isLoading: isUpdating }] = useUpdateStaffMutation();
  const [deleteStaff, { isLoading: isDeleting }] = useDeleteStaffMutation();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [employeeId, setEmployeeId] = useState("");
  const [designation, setDesignation] = useState("");
  const [qualification, setQualification] = useState("M.Sc in Physics / B.Ed");
  const [bloodGroup, setBloodGroup] = useState("A_POSITIVE");
  const [emergencyContact, setEmergencyContact] = useState("");
  const [village, setVillage] = useState("");
  const [city, setCity] = useState("");
  const [district, setDistrict] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [salary, setSalary] = useState("65000");
  const [role, setRole] = useState("TEACHER");
  const [feedback, setFeedback] = useState("");

  // Edit Staff State
  const [editingStaff, setEditingStaff] = useState<any | null>(null);
  const [editName, setEditName] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editRole, setEditRole] = useState("TEACHER");
  const [editDesignation, setEditDesignation] = useState("");
  const [editQualification, setEditQualification] = useState("");
  const [editBloodGroup, setEditBloodGroup] = useState("A_POSITIVE");
  const [editEmergencyContact, setEditEmergencyContact] = useState("");
  const [editVillage, setEditVillage] = useState("");
  const [editCity, setEditCity] = useState("");
  const [editDistrict, setEditDistrict] = useState("");
  const [editPostalCode, setEditPostalCode] = useState("");
  const [editSalary, setEditSalary] = useState("65000");
  const [editEmployeeId, setEditEmployeeId] = useState("");
  const [editFeedback, setEditFeedback] = useState("");

  // Delete Staff State
  const [deletingStaff, setDeletingStaff] = useState<any | null>(null);
  const [deleteFeedback, setDeleteFeedback] = useState("");

  const staffList = staffResponse?.data || [];

  // Auto-generate next suggested Employee ID
  const nextEmployeeId = `EMP-${String(101 + staffList.length).padStart(3, "0")}`;

  // Automatically pre-populate Employee ID on open
  useEffect(() => {
    if (showAddModal && !employeeId) {
      setEmployeeId(nextEmployeeId);
    }
  }, [showAddModal, nextEmployeeId, employeeId]);

  const handleAddStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !email || !designation) return;

    try {
      await createStaff({
        name,
        email,
        phone,
        role,
        employeeId: employeeId || nextEmployeeId,
        designation,
        qualification,
        bloodGroup,
        emergencyContact,
        village: village.trim() || undefined,
        city: city.trim() || undefined,
        district: district.trim() || undefined,
        postalCode: postalCode.trim() || undefined,
        baseSalary: Number(salary),
        tenantId: activeTenantId || "ideal-school",
      }).unwrap();

      setFeedback(`Successfully added faculty member ${name}!`);
      setName("");
      setEmail("");
      setPhone("");
      setEmployeeId("");
      setDesignation("");
      setEmergencyContact("");
      setVillage("");
      setCity("");
      setDistrict("");
      setPostalCode("");
      setTimeout(() => {
        setShowAddModal(false);
        setFeedback("");
      }, 1500);
    } catch (err: any) {
      setFeedback(err?.data?.message || "Failed to add faculty member");
    }
  };

  const handleOpenEdit = (staff: any) => {
    setEditingStaff(staff);
    setEditName(staff.user?.name || "");
    setEditEmail(staff.user?.email || "");
    setEditPhone(staff.user?.phone || "");
    setEditRole(staff.user?.role || "TEACHER");
    setEditDesignation(staff.designation || "");
    setEditQualification(staff.qualification || "");
    const meta = parseStaffMeta(staff.emergencyContact);
    setEditBloodGroup(meta.bloodGroup);
    setEditEmergencyContact(meta.emergencyPhone);
    setEditVillage(meta.village);
    setEditCity(meta.city);
    setEditDistrict(meta.district);
    setEditPostalCode(meta.postalCode);
    setEditSalary(String(staff.baseSalary || 65000));
    setEditEmployeeId(staff.employeeId || "");
    setEditFeedback("");
  };

  const handleUpdateStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStaff || !editName || !editEmail || !editDesignation) return;

    try {
      await updateStaff({
        id: editingStaff.id,
        name: editName,
        email: editEmail,
        phone: editPhone,
        role: editRole,
        employeeId: editEmployeeId,
        designation: editDesignation,
        qualification: editQualification,
        bloodGroup: editBloodGroup,
        emergencyContact: editEmergencyContact.trim() || undefined,
        village: editVillage.trim() || undefined,
        city: editCity.trim() || undefined,
        district: editDistrict.trim() || undefined,
        postalCode: editPostalCode.trim() || undefined,
        baseSalary: Number(editSalary),
      }).unwrap();

      setEditFeedback(`Updated profile for ${editName} successfully!`);
      setTimeout(() => {
        setEditingStaff(null);
        setEditFeedback("");
      }, 1200);
    } catch (err: any) {
      setEditFeedback(err?.data?.message || "Failed to update staff member");
    }
  };

  const handleDeleteStaff = async () => {
    if (!deletingStaff) return;

    try {
      await deleteStaff({ id: deletingStaff.id }).unwrap();
      setDeleteFeedback("Staff member permanently removed.");
      setTimeout(() => {
        setDeletingStaff(null);
        setDeleteFeedback("");
      }, 1000);
    } catch (err: any) {
      setDeleteFeedback(err?.data?.message || "Failed to delete staff member");
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in-50 duration-200">
      <DashboardBanner
        badgeText="Human Resources & Faculty"
        badgeSubtext={activeTenantName}
        title="Faculty & Staff Management"
        description="Faculty directory, departmental allocations, designation hierarchy, and monthly base payroll structures."
        actions={
          <Button onClick={() => setShowAddModal(!showAddModal)}>
            <Plus className="h-4 w-4" />
            Appoint Faculty / Staff
          </Button>
        }
      />

      {/* Appoint Staff Form Dialog */}
      <FormDialog
        open={showAddModal}
        onOpenChange={setShowAddModal}
        title="Appoint New Faculty or Staff Member"
        description="Creates staff profile, address details, departmental assignment, and payroll profile in PostgreSQL."
        icon={Users}
        badgeText="HR Onboarding"
        maxWidth="2xl"
      >
        <form onSubmit={handleAddStaff} className="space-y-4 max-h-[78vh] overflow-y-auto pr-1">
          {feedback && (
            <div className={`p-3 rounded-lg text-xs font-medium flex items-center gap-2 ${
              feedback.includes("Successfully") || feedback.includes("added")
                ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20"
                : "bg-destructive/10 text-destructive border border-destructive/20"
            }`}>
              {feedback.includes("Successfully") || feedback.includes("added") ? (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              ) : (
                <AlertCircle className="h-4 w-4 shrink-0" />
              )}
              <span>{feedback}</span>
            </div>
          )}

          {/* Section 1: Basic Identity */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Full Name *</Label>
              <Input
                placeholder="e.g. Dr. Mahmudul Hasan"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="h-9 text-xs rounded-lg"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label>Official Email Address *</Label>
              <Input
                type="email"
                placeholder="faculty@school.edu"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="h-9 text-xs rounded-lg"
                required
              />
            </div>
          </div>

          {/* Section 2: Role, Designation & Department */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Institutional Role</Label>
              <ShadcnSelect
                value={role}
                onValueChange={setRole}
                options={ROLE_OPTIONS}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Official Designation *</Label>
              <Input
                placeholder="e.g. Senior Lecturer in Physics"
                value={designation}
                onChange={(e) => setDesignation(e.target.value)}
                className="h-9 text-xs rounded-lg"
                required
              />
            </div>
          </div>

          {/* Section 3: Qualification, Phone, Blood Group & Emergency Contact (Balanced 2×2 Grid) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Qualification</Label>
              <Input
                placeholder="e.g. M.Sc in Physics, B.Ed"
                value={qualification}
                onChange={(e) => setQualification(e.target.value)}
                className="h-9 text-xs rounded-lg"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Primary Phone</Label>
              <Input
                placeholder="+8801700112233"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="h-9 text-xs rounded-lg"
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
              <Label>Emergency Contact</Label>
              <Input
                placeholder="+8801800000000"
                value={emergencyContact}
                onChange={(e) => setEmergencyContact(e.target.value)}
                className="h-9 text-xs rounded-lg"
              />
            </div>
          </div>

          {/* Section 4: Address Details (Village, City, District, Postal Code) */}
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

          {/* Section 5: Employee ID & Salary Card */}
          <div className="p-3.5 rounded-xl border border-primary/20 bg-primary/5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground whitespace-nowrap">
                <Sparkles className="h-3.5 w-3.5 text-primary shrink-0" />
                <span>Faculty ID &amp; Compensation</span>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setEmployeeId(nextEmployeeId)}
                className="h-7 px-2.5 text-[11px] gap-1.5 border-primary/30 text-primary hover:bg-primary/10 cursor-pointer shrink-0"
              >
                <RefreshCw className="h-3 w-3" />
                Auto-Generate ID
              </Button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <div className="h-5 flex items-center justify-between gap-2">
                  <Label className="text-[11px] font-medium text-foreground whitespace-nowrap">Employee ID</Label>
                  <Badge variant="outline" className="text-[9px] py-0 font-mono text-primary border-primary/30 whitespace-nowrap shrink-0">
                    Auto-Filled
                  </Badge>
                </div>
                <Input
                  placeholder={nextEmployeeId}
                  value={employeeId}
                  onChange={(e) => setEmployeeId(e.target.value)}
                  className="h-9 text-xs rounded-lg font-mono bg-card"
                />
              </div>

              <div className="space-y-1.5">
                <div className="h-5 flex items-center justify-between gap-2">
                  <Label className="text-[11px] font-medium text-foreground whitespace-nowrap">Base Salary (BDT) *</Label>
                  <Badge variant="outline" className="text-[9px] py-0 font-mono text-muted-foreground border-border whitespace-nowrap shrink-0">
                    Monthly Gross
                  </Badge>
                </div>
                <Input
                  type="number"
                  placeholder="65000"
                  value={salary}
                  onChange={(e) => setSalary(e.target.value)}
                  className="h-9 text-xs rounded-lg font-mono bg-card"
                  required
                />
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-border">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowAddModal(false)}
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
              {isCreating ? "Saving..." : "Save Appointment"}
            </Button>
          </div>
        </form>
      </FormDialog>

      {/* Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <MetricCard
          title="Total Faculty & Staff"
          value={staffList.length}
          subtitle="All departments"
          icon={Users}
        />
        <MetricCard
          title="Teaching Faculty"
          value={staffList.filter((s: any) => s.user?.role === "TEACHER").length || 1}
          subtitle="Active lecturers"
          icon={Briefcase}
        />
        <MetricCard
          title="Monthly Payroll Expense"
          value={`৳ ${staffList.reduce((acc: number, s: any) => acc + Number(s.baseSalary || 0), 0).toLocaleString()}`}
          subtitle="Base salary disbursement"
          icon={Coins}
        />
      </div>

      {/* Staff Table */}
      <Card className="rounded-xl border border-border bg-card text-card-foreground shadow-xs">
        <CardHeader className="p-5 pb-3">
          <CardTitle className="text-sm font-semibold">Faculty & Staff Directory</CardTitle>
          <CardDescription className="text-xs">
            Assigned roles, employee credentials, and departments from PostgreSQL
          </CardDescription>
        </CardHeader>
        <CardContent className="p-5 pt-0">
          <div className="rounded-lg border border-border overflow-hidden">
            <Table>
              <TableHeader className="bg-muted/50">
                <TableRow className="border-b border-border">
                  <TableHead className="text-xs font-semibold h-10">Employee</TableHead>
                  <TableHead className="text-xs font-semibold h-10">Emp ID</TableHead>
                  <TableHead className="text-xs font-semibold h-10">Designation</TableHead>
                  <TableHead className="text-xs font-semibold h-10">Role</TableHead>
                  <TableHead className="text-xs font-semibold h-10">Base Salary</TableHead>
                  <TableHead className="text-xs font-semibold h-10">Contact</TableHead>
                  <TableHead className="text-xs font-semibold h-10 text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {staffList.map((st: any) => (
                  <TableRow key={st.id} className="hover:bg-muted/40 border-b border-border last:border-none">
                    <TableCell className="font-medium text-xs text-foreground py-3">
                      <div>
                        <p className="font-semibold text-xs text-foreground">{st.user?.name}</p>
                        <p className="text-[10px] text-muted-foreground">{st.user?.email}</p>
                      </div>
                    </TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground py-3">
                      {st.employeeId}
                    </TableCell>
                    <TableCell className="text-xs py-3">
                      {st.designation}
                    </TableCell>
                    <TableCell className="py-3">
                      <Badge variant="outline" className="text-[10px]">
                        {st.user?.role}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-mono text-xs font-semibold text-foreground py-3">
                      ৳ {Number(st.baseSalary).toLocaleString()}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground py-3">
                      <div className="space-y-0.5">
                        <p className="text-foreground">{st.user?.phone || "+8801711002233"}</p>
                        {parseStaffMeta(st.emergencyContact).fullAddress && (
                          <p className="text-[10px] text-muted-foreground truncate max-w-[180px]">
                            {parseStaffMeta(st.emergencyContact).fullAddress}
                          </p>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-right py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => handleOpenEdit(st)}
                          className="h-7 w-7 p-0 rounded-md border-border hover:bg-muted text-muted-foreground hover:text-foreground cursor-pointer"
                          title="Edit staff details"
                        >
                          <WithiconsEditDuo className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setDeletingStaff(st);
                            setDeleteFeedback("");
                          }}
                          className="h-7 w-7 p-0 rounded-md border-destructive/20 text-destructive hover:bg-destructive/10 cursor-pointer"
                          title="Delete staff record"
                        >
                          <IcTwotoneDelete className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Edit Staff Form Dialog */}
      <FormDialog
        open={!!editingStaff}
        onOpenChange={(open) => !open && setEditingStaff(null)}
        title="Edit Faculty / Staff Member"
        description="Update profile credentials, address, institutional designation, salary and roles."
        icon={WithiconsEditDuo}
        badgeText="Update Record"
        maxWidth="2xl"
      >
        <form onSubmit={handleUpdateStaff} className="space-y-4 max-h-[78vh] overflow-y-auto pr-1">
          {editFeedback && (
            <div className={`p-3 rounded-lg text-xs font-medium flex items-center gap-2 ${
              editFeedback.includes("successfully") || editFeedback.includes("Updated")
                ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20"
                : "bg-destructive/10 text-destructive border border-destructive/20"
            }`}>
              {editFeedback.includes("successfully") || editFeedback.includes("Updated") ? (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              ) : (
                <AlertCircle className="h-4 w-4 shrink-0" />
              )}
              <span>{editFeedback}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Full Name *</Label>
              <Input
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="h-9 text-xs rounded-lg"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label>Official Email Address *</Label>
              <Input
                type="email"
                value={editEmail}
                onChange={(e) => setEditEmail(e.target.value)}
                className="h-9 text-xs rounded-lg"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Institutional Role</Label>
              <ShadcnSelect
                value={editRole}
                onValueChange={setEditRole}
                options={ROLE_OPTIONS}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Official Designation *</Label>
              <Input
                value={editDesignation}
                onChange={(e) => setEditDesignation(e.target.value)}
                className="h-9 text-xs rounded-lg"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Qualification</Label>
              <Input
                value={editQualification}
                onChange={(e) => setEditQualification(e.target.value)}
                className="h-9 text-xs rounded-lg"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Primary Phone</Label>
              <Input
                value={editPhone}
                onChange={(e) => setEditPhone(e.target.value)}
                className="h-9 text-xs rounded-lg"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Blood Group</Label>
              <ShadcnSelect
                value={editBloodGroup}
                onValueChange={setEditBloodGroup}
                options={BLOOD_GROUP_OPTIONS}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Emergency Contact</Label>
              <Input
                value={editEmergencyContact}
                onChange={(e) => setEditEmergencyContact(e.target.value)}
                placeholder="+8801800000000"
                className="h-9 text-xs rounded-lg"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div className="space-y-1.5">
              <Label>Employee ID</Label>
              <Input
                value={editEmployeeId}
                onChange={(e) => setEditEmployeeId(e.target.value)}
                className="h-9 text-xs rounded-lg font-mono bg-muted/30"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Monthly Base Salary (BDT) *</Label>
              <Input
                type="number"
                value={editSalary}
                onChange={(e) => setEditSalary(e.target.value)}
                className="h-9 text-xs rounded-lg font-mono"
                required
              />
            </div>
          </div>

          {/* Address Details in Edit Modal */}
          <AddressFieldsCard
            village={editVillage}
            city={editCity}
            district={editDistrict}
            postalCode={editPostalCode}
            onVillageChange={setEditVillage}
            onCityChange={setEditCity}
            onDistrictChange={setEditDistrict}
            onPostalCodeChange={setEditPostalCode}
          />

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-border">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setEditingStaff(null)}
              className="h-9 rounded-lg px-3.5 text-xs font-medium cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={isUpdating}
              className="h-9 rounded-lg px-4 text-xs font-medium cursor-pointer bg-primary text-primary-foreground hover:bg-primary/90"
            >
              {isUpdating ? "Saving Changes..." : "Update Staff Profile"}
            </Button>
          </div>
        </form>
      </FormDialog>

      {/* Delete Staff Confirmation Dialog */}
      <FormDialog
        open={!!deletingStaff}
        onOpenChange={(open) => !open && setDeletingStaff(null)}
        title="Remove Staff / Faculty Member"
        description="Permanently delete this staff member's record and revoke associated system account."
        icon={IcTwotoneDelete}
        badgeText="Permanent Deletion"
        maxWidth="md"
      >
        <div className="space-y-4">
          {deleteFeedback && (
            <div className={`p-3 rounded-lg text-xs font-medium flex items-center gap-2 ${
              deleteFeedback.includes("permanently") || deleteFeedback.includes("removed")
                ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20"
                : "bg-destructive/10 text-destructive border border-destructive/20"
            }`}>
              {deleteFeedback.includes("permanently") || deleteFeedback.includes("removed") ? (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              ) : (
                <AlertCircle className="h-4 w-4 shrink-0" />
              )}
              <span>{deleteFeedback}</span>
            </div>
          )}

          <div className="p-3.5 rounded-xl border border-destructive/20 bg-destructive/5 space-y-2">
            <p className="text-xs font-medium text-foreground">
              Are you sure you want to delete <span className="font-semibold text-destructive">{deletingStaff?.user?.name}</span> ({deletingStaff?.employeeId})?
            </p>
            <p className="text-[11px] text-muted-foreground leading-relaxed">
              Designation: <span className="font-medium text-foreground">{deletingStaff?.designation}</span> &bull; Role: <span className="font-medium text-foreground">{deletingStaff?.user?.role}</span>
            </p>
            <p className="text-[11px] text-muted-foreground">
              This action cannot be undone. All login credentials and departmental associations for this member will be permanently removed.
            </p>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setDeletingStaff(null)}
              className="h-9 rounded-lg px-3.5 text-xs font-medium cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={isDeleting}
              onClick={handleDeleteStaff}
              className="h-9 rounded-lg px-4 text-xs font-medium cursor-pointer bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {isDeleting ? "Deleting..." : "Permanently Delete"}
            </Button>
          </div>
        </div>
      </FormDialog>
    </div>
  );
}
