"use client";

import { useState, useEffect, useMemo, type ReactNode } from "react";
import toast from "react-hot-toast";
import { useAppSelector } from "@/redux/hooks";
import { currencyFormatter } from "@/utils/currencyFormatter";
import {
  useGetStaffQuery,
  useCreateStaffMutation,
  useUpdateStaffMutation,
  useDeleteStaffMutation,
  useGetStaffRolesQuery,
  useCreateStaffRoleMutation,
  useDeleteStaffRoleMutation,
  useResetStaffPasswordMutation,
} from "@/redux/api/baseApi";
import {
  Users,
  Plus,
  Briefcase,
  Coins,
  Sparkles,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Search,
  SlidersHorizontal,
  X,
  UserCheck,
  Phone,
  KeyRound,
  Eye,
  EyeOff,
  ShieldCheck,
  Trash2,
  Loader2,
  MoreVertical,
} from "lucide-react";
import { WithiconsEditDuo } from "@/components/icons/EditDuoIcon";
import { IcTwotoneDelete } from "@/components/icons/TrashDuoIcon";
import { KubaiDuotoneUpload } from "@/components/icons/KubaiDuotoneUploadIcon";
import { KubaiDuotoneDownload } from "@/components/icons/KubaiDuotoneDownloadIcon";
import { CooliconsDownloadDuocolorRound } from "@/components/icons/CooliconsDownloadDuocolorRoundIcon";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ShadcnSelect } from "@/components/ui/form-field";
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
import { PhotoUploadField } from "@/components/common/PhotoUploadField";
import { DocumentUploaderCard, type DocumentItem } from "@/components/common/DocumentUploaderCard";
import { StaffImportModal } from "@/components/modules/StaffImportModal";

const FALLBACK_ROLE_OPTIONS = [
  { id: "sys-teacher", label: "Teaching Faculty / Lecturer", baseRole: "TEACHER", isSystem: true },
  { id: "sys-admin", label: "School Administrator / Principal", baseRole: "SCHOOL_ADMIN", isSystem: true },
  { id: "sys-accountant", label: "Accountant / Bursar", baseRole: "ACCOUNTANT", isSystem: true },
  { id: "sys-librarian", label: "Head Librarian", baseRole: "LIBRARIAN", isSystem: true },
];

const BASE_PERMISSION_OPTIONS = [
  { value: "TEACHER", label: "Teacher Access" },
  { value: "SCHOOL_ADMIN", label: "School Admin Access" },
  { value: "ACCOUNTANT", label: "Accountant Access" },
  { value: "LIBRARIAN", label: "Librarian Access" },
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

function getRoleVariableTone(role?: string): string {
  switch (role) {
    case "TEACHER":
      return "bg-chart-2/12 text-chart-2 border-chart-2/30";
    case "SCHOOL_ADMIN":
    case "SUPER_ADMIN":
      return "bg-chart-5/12 text-chart-5 border-chart-5/30";
    case "ACCOUNTANT":
      return "bg-chart-4/12 text-chart-4 border-chart-4/30";
    case "LIBRARIAN":
      return "bg-chart-3/12 text-chart-3 border-chart-3/30";
    default:
      return "bg-primary/12 text-primary border-primary/25";
  }
}

function formatBloodShort(bg?: string | null): string {
  if (!bg) return "A+";
  return bg.replace("_POSITIVE", "+").replace("_NEGATIVE", "-").replace("_", " ");
}

function StaffSectionCard({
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
  const { activeTenantId, activeTenantName, activeRole, user } = useAppSelector(
    (state) => state.auth
  );
  const canAdminManage = activeRole === "SUPER_ADMIN" || activeRole === "SCHOOL_ADMIN";

  // Filter & Search States
  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [designationFilter, setDesignationFilter] = useState("");
  const [showImportModal, setShowImportModal] = useState(false);
  const [openCsvMenu, setOpenCsvMenu] = useState(false);
  const [openActionRowId, setOpenActionRowId] = useState<string | null>(null);
  const [isExportingCsv, setIsExportingCsv] = useState(false);

  // Modal State (Unified Create / Edit)
  const [formOpen, setFormOpen] = useState(false);
  const [editingStaff, setEditingStaff] = useState<any | null>(null);
  const isEditMode = Boolean(editingStaff?.id);

  const { data: staffResponse, isLoading, refetch: refetchStaff } = useGetStaffQuery({
    tenantId: activeTenantId,
  });
  const { data: rolesResponse } = useGetStaffRolesQuery({
    tenantId: activeTenantId,
  });

  const [createStaff, { isLoading: isCreating }] = useCreateStaffMutation();
  const [updateStaff, { isLoading: isUpdating }] = useUpdateStaffMutation();
  const [deleteStaff, { isLoading: isDeleting }] = useDeleteStaffMutation();
  const [createStaffRole, { isLoading: isCreatingRole }] = useCreateStaffRoleMutation();
  const [deleteStaffRole, { isLoading: isDeletingRole }] = useDeleteStaffRoleMutation();
  const [resetStaffPassword, { isLoading: isResettingPassword }] = useResetStaffPasswordMutation();
  const isSubmitting = isCreating || isUpdating;

  const staffRoles: { id: string; label: string; baseRole: string; isSystem?: boolean }[] =
    rolesResponse?.data?.length ? rolesResponse.data : FALLBACK_ROLE_OPTIONS;

  // Shared Form States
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
  const [roleLabel, setRoleLabel] = useState("Teaching Faculty / Lecturer");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [stagedDocuments, setStagedDocuments] = useState<DocumentItem[]>([]);

  // Role Manager States (Inline inside Identity & Role card + standalone dialog)
  const [showInlineRoleManager, setShowInlineRoleManager] = useState(false);
  const [roleManagerDialogOpen, setRoleManagerDialogOpen] = useState(false);
  const [newRoleTitle, setNewRoleTitle] = useState("");
  const [newRoleBase, setNewRoleBase] = useState("TEACHER");
  const [roleFeedback, setRoleFeedback] = useState("");

  // Admin Reset Staff / Teacher Password Modal States
  const [resetTargetStaff, setResetTargetStaff] = useState<any | null>(null);
  const [resetMode, setResetMode] = useState<"DEFAULT" | "CUSTOM">("DEFAULT");
  const [resetCustomPassword, setResetCustomPassword] = useState("");
  const [showResetPwText, setShowResetPwText] = useState(false);
  const [resetPwFeedback, setResetPwFeedback] = useState("");

  // Delete Staff State
  const [deletingStaff, setDeletingStaff] = useState<any | null>(null);
  const [deleteFeedback, setDeleteFeedback] = useState("");

  const staffList: any[] = staffResponse?.data || [];

  // Auto-generate next suggested Employee ID
  const nextEmployeeId = useMemo(() => {
    const maxNum = staffList.reduce((max, item) => {
      const m = String(item.employeeId || "").match(/(\d+)$/);
      const n = m ? Number(m[1]) : 0;
      return n > max ? n : max;
    }, 100);
    return `EMP-${String(maxNum + 1).padStart(3, "0")}`;
  }, [staffList]);

  const filteredStaff = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const desigQ = designationFilter.trim().toLowerCase();

    return staffList.filter((st) => {
      if (roleFilter !== "ALL") {
        const effectiveLabel = st.roleLabel || st.user?.role;
        if (st.user?.role !== roleFilter && effectiveLabel !== roleFilter) return false;
      }

      if (desigQ) {
        const desig = (st.designation || "").toLowerCase();
        const qual = (st.qualification || "").toLowerCase();
        if (!desig.includes(desigQ) && !qual.includes(desigQ)) return false;
      }

      if (q) {
        const sName = (st.user?.name || "").toLowerCase();
        const sEmail = (st.user?.email || "").toLowerCase();
        const sEmpId = (st.employeeId || "").toLowerCase();
        const sPhone = (st.user?.phone || "").toLowerCase();
        const sDesig = (st.designation || "").toLowerCase();
        if (
          !sName.includes(q) &&
          !sEmail.includes(q) &&
          !sEmpId.includes(q) &&
          !sPhone.includes(q) &&
          !sDesig.includes(q)
        ) {
          return false;
        }
      }

      return true;
    });
  }, [staffList, searchQuery, roleFilter, designationFilter]);

  const hasActiveFilters =
    Boolean(searchQuery.trim()) || roleFilter !== "ALL" || Boolean(designationFilter.trim());

  const clearFilters = () => {
    setSearchQuery("");
    setRoleFilter("ALL");
    setDesignationFilter("");
  };

  const handleExportCsv = async () => {
    if (isExportingCsv) return;
    setIsExportingCsv(true);
    try {
      const params = new URLSearchParams();
      if (activeTenantId) params.append("tenantId", activeTenantId);
      if (searchQuery.trim()) params.append("search", searchQuery.trim());
      if (designationFilter.trim()) params.append("designation", designationFilter.trim());
      if (roleFilter !== "ALL") params.append("roleLabel", roleFilter);

      const res = await fetch(`/api/staff/export?${params.toString()}`, {
        headers: {
          ...(activeTenantId ? { "x-tenant-id": activeTenantId } : {}),
          ...(activeRole ? { "x-user-role": activeRole } : {}),
          ...(user?.id ? { "x-user-id": user.id } : {}),
          ...(user?.email ? { "x-user-email": user.email } : {}),
        },
      });

      if (!res.ok) {
        const errJson = await res.json().catch(() => null);
        throw new Error(errJson?.message || "Failed to export staff directory.");
      }

      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `staff-faculty-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      toast.success("Staff & Faculty directory exported to CSV!");
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to export CSV.");
    } finally {
      setIsExportingCsv(false);
    }
  };

  const resetFormFields = () => {
    setName("");
    setEmail("");
    setPhone("");
    setEmployeeId(nextEmployeeId);
    setDesignation("");
    setQualification("M.Sc in Physics / B.Ed");
    setBloodGroup("A_POSITIVE");
    setEmergencyContact("");
    setVillage("");
    setCity("");
    setDistrict("");
    setPostalCode("");
    setSalary("65000");
    const defaultRole = staffRoles[0];
    setRole(defaultRole?.baseRole || "TEACHER");
    setRoleLabel(defaultRole?.label || "Teaching Faculty / Lecturer");
    setShowInlineRoleManager(false);
    setRoleFeedback("");
    setAvatarUrl("");
    setStagedDocuments([]);
  };

  const handleSelectRoleLabel = (selectedLabel: string) => {
    setRoleLabel(selectedLabel);
    const matched = staffRoles.find((r) => r.label === selectedLabel);
    if (matched) {
      setRole(matched.baseRole);
    }
  };

  const handleAddRole = async () => {
    const clean = newRoleTitle.trim();
    if (!clean || clean.length < 2) {
      setRoleFeedback("Role title must be at least 2 characters.");
      return;
    }
    setRoleFeedback("");
    try {
      const res = await createStaffRole({
        label: clean,
        baseRole: newRoleBase,
        tenantId: activeTenantId,
      }).unwrap();
      if (res?.data) {
        setRoleLabel(res.data.label);
        setRole(res.data.baseRole);
      }
      setNewRoleTitle("");
      setRoleFeedback(`Added role "${clean}".`);
    } catch (err: any) {
      setRoleFeedback(err?.data?.message || "Failed to add role");
    }
  };

  const handleRemoveRole = async (roleItem: { id: string; label: string }) => {
    if (staffRoles.length <= 1) {
      setRoleFeedback("At least one institutional role is required.");
      return;
    }
    setRoleFeedback("");
    try {
      await deleteStaffRole({ id: roleItem.id, tenantId: activeTenantId }).unwrap();
      if (roleLabel === roleItem.label) {
        const remaining = staffRoles.find((r) => r.id !== roleItem.id);
        if (remaining) {
          setRoleLabel(remaining.label);
          setRole(remaining.baseRole);
        }
      }
      setRoleFeedback(`Deleted role "${roleItem.label}".`);
    } catch (err: any) {
      setRoleFeedback(err?.data?.message || "Failed to delete role");
    }
  };

  const handleOpenResetPassword = (staff: any) => {
    setResetTargetStaff(staff);
    setResetMode("DEFAULT");
    setResetCustomPassword("");
    setShowResetPwText(false);
    setResetPwFeedback("");
  };

  const handleConfirmResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTargetStaff) return;

    if (resetMode === "CUSTOM" && resetCustomPassword.trim().length < 6) {
      setResetPwFeedback("Custom password must be at least 6 characters long.");
      return;
    }

    try {
      const res = await resetStaffPassword({
        staffId: resetTargetStaff.id,
        mode: resetMode,
        customPassword: resetMode === "CUSTOM" ? resetCustomPassword.trim() : undefined,
        tenantId: activeTenantId,
      }).unwrap();
      setResetPwFeedback(res?.message || "Password updated successfully.");
      setTimeout(() => {
        setResetTargetStaff(null);
        setResetPwFeedback("");
      }, 1000);
    } catch (err: any) {
      setResetPwFeedback(err?.data?.message || "Failed to reset password");
    }
  };

  useEffect(() => {
    if (formOpen && !editingStaff && !employeeId) {
      setEmployeeId(nextEmployeeId);
    }
  }, [formOpen, editingStaff, nextEmployeeId, employeeId]);

  const handleOpenCreate = () => {
    setEditingStaff(null);
    resetFormFields();
    setFormOpen(true);
  };

  const handleOpenEdit = (staff: any) => {
    setEditingStaff(staff);
    setName(staff.user?.name || "");
    setEmail(staff.user?.email || "");
    setPhone(staff.user?.phone || "");
    const userRole = staff.user?.role || "TEACHER";
    setRole(userRole);
    const matchedRole =
      (staff.roleLabel && staffRoles.find((r) => r.label === staff.roleLabel)) ||
      staffRoles.find((r) => r.baseRole === userRole);
    setRoleLabel(staff.roleLabel || matchedRole?.label || "Teaching Faculty / Lecturer");
    setShowInlineRoleManager(false);
    setRoleFeedback("");
    setDesignation(staff.designation || "");
    setQualification(staff.qualification || "");
    const meta = parseStaffMeta(staff.emergencyContact);
    setBloodGroup(meta.bloodGroup);
    setEmergencyContact(meta.emergencyPhone);
    setVillage(meta.village);
    setCity(meta.city);
    setDistrict(meta.district);
    setPostalCode(meta.postalCode);
    setSalary(String(staff.baseSalary || 65000));
    setEmployeeId(staff.employeeId || "");
    setAvatarUrl(staff.user?.avatarUrl || "");
    setStagedDocuments([]);
    setFormOpen(true);
  };

  const handleSubmitStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !designation.trim()) {
      toast.error("Please fill in Name, Email, and Designation.");
      return;
    }

    try {
      const payload = {
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        role,
        roleLabel,
        employeeId: employeeId || nextEmployeeId,
        designation: designation.trim(),
        qualification: qualification.trim(),
        bloodGroup,
        emergencyContact: emergencyContact.trim() || undefined,
        village: village.trim() || undefined,
        city: city.trim() || undefined,
        district: district.trim() || undefined,
        postalCode: postalCode.trim() || undefined,
        baseSalary: Number(salary),
        avatarUrl: avatarUrl || undefined,
      };

      if (isEditMode && editingStaff?.id) {
        await updateStaff({
          id: editingStaff.id,
          ...payload,
        }).unwrap();
      } else {
        await createStaff({
          ...payload,
          documents: stagedDocuments.length > 0 ? stagedDocuments : undefined,
          tenantId: activeTenantId || "ideal-school",
        }).unwrap();
        resetFormFields();
      }

      setFormOpen(false);
      setEditingStaff(null);
    } catch {
      // Handled automatically by rtkQueryToastMiddleware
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

  const teachingCount = staffList.filter((s) => s.user?.role === "TEACHER").length;
  const totalPayroll = staffList.reduce((acc, s) => acc + Number(s.baseSalary || 0), 0);

  return (
    <div className="space-y-6 animate-in fade-in-50 duration-200">
      <DashboardBanner
        badgeText="Human Resources & Faculty"
        badgeSubtext={activeTenantName}
        title="Faculty & Staff Management"
        description="Faculty directory, departmental allocations, designation hierarchy, and monthly base payroll structures."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {canAdminManage && (
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setRoleFeedback("");
                  setRoleManagerDialogOpen(true);
                }}
                className="cursor-pointer bg-card/80 border-primary/25 text-primary hover:bg-primary/10"
              >
                <ShieldCheck className="h-4 w-4" />
                Manage Roles
              </Button>
            )}
            <Button onClick={handleOpenCreate} className="cursor-pointer">
              <Plus className="h-4 w-4" />
              Appoint Faculty / Staff
            </Button>
          </div>
        }
      />

      {/* Bulk CSV Staff Import Modal */}
      <StaffImportModal
        open={showImportModal}
        onOpenChange={setShowImportModal}
        onImported={() => {
          refetchStaff();
        }}
      />

      {/* Unified Appoint / Edit Staff Form Dialog (Single Scroller + CSS Variable Colors) */}
      <FormDialog
        open={formOpen}
        onOpenChange={(open) => {
          setFormOpen(open);
          if (!open) {
            setEditingStaff(null);
          }
        }}
        title={isEditMode ? "Edit Faculty / Staff Member" : "Appoint New Faculty or Staff Member"}
        description={
          isEditMode
            ? "Update profile credentials, address, institutional designation, salary and roles."
            : "Creates staff profile, address details, departmental assignment, and payroll profile in PostgreSQL."
        }
        icon={isEditMode ? WithiconsEditDuo : Users}
        badgeText={isEditMode ? "Update Record" : "HR Onboarding"}
        maxWidth="2xl"
        footer={
          <div className="flex items-center justify-end gap-2 w-full">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setFormOpen(false);
                setEditingStaff(null);
              }}
              className="h-9 rounded-lg px-4 text-xs font-medium cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form="staff-member-form"
              size="sm"
              disabled={isSubmitting}
              className="h-9 rounded-lg px-5 text-xs font-semibold cursor-pointer bg-primary text-primary-foreground hover:bg-primary/90 shadow-xs"
            >
              {isSubmitting
                ? "Saving..."
                : isEditMode
                ? "Update Staff Profile"
                : "Save Appointment"}
            </Button>
          </div>
        }
      >
        <form id="staff-member-form" onSubmit={handleSubmitStaff} className="space-y-4">
          {/* Section 1: Identity & Role */}
          <StaffSectionCard
            title="Identity & Institutional Role"
            icon={UserCheck}
            cardClass="border-primary/25 bg-primary/[0.04]"
            iconClass="bg-primary/15 text-primary"
            titleClass="text-primary"
          >
            <PhotoUploadField
              value={avatarUrl}
              onChange={setAvatarUrl}
              fallbackInitials={name
                .trim()
                .split(/\s+/)
                .map((p) => p[0])
                .join("")
                .slice(0, 2)
                .toUpperCase() || "FM"}
              label="Faculty / Staff Photo (Optional)"
              description="PNG, JPG, WebP up to 5MB"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-[11px] font-semibold text-foreground/85">Full Name *</Label>
                <Input
                  placeholder="e.g. Dr. Mahmudul Hasan"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="h-9 text-xs rounded-lg bg-card border-border/80"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <Label className="text-[11px] font-semibold text-foreground/85">
                    Official Email Address *
                  </Label>
                  {!isEditMode && (
                    <span className="text-[10px] text-chart-2 font-medium">
                      Receives Welcome Email
                    </span>
                  )}
                </div>
                <Input
                  type="email"
                  placeholder="faculty@school.edu"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="h-9 text-xs rounded-lg bg-card border-border/80"
                  required
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Label className="text-[11px] font-semibold text-foreground/85">
                    Institutional Role
                  </Label>
                  {canAdminManage && (
                    <button
                      type="button"
                      onClick={() => {
                        setRoleFeedback("");
                        setShowInlineRoleManager((v) => !v);
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary hover:text-primary/80 cursor-pointer"
                    >
                      <Plus className="h-3 w-3" />
                      {showInlineRoleManager ? "Hide Role Manager" : "Add / Delete Role"}
                    </button>
                  )}
                </div>
                <ShadcnSelect
                  value={roleLabel}
                  onValueChange={handleSelectRoleLabel}
                  options={staffRoles.map((r) => ({
                    value: r.label,
                    label: r.label,
                  }))}
                  className="bg-card border-border/80"
                />

                {canAdminManage && showInlineRoleManager && (
                  <div className="mt-2 p-3 rounded-xl border border-primary/25 bg-card/90 space-y-2.5 animate-in fade-in-50 duration-150">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-primary">
                        Institutional Roles ({staffRoles.length})
                      </span>
                      <span className="text-[10px] text-muted-foreground">
                        Add custom roles or remove existing ones
                      </span>
                    </div>

                    {roleFeedback && (
                      <p
                        className={`text-[11px] font-medium ${
                          roleFeedback.includes("Added") || roleFeedback.includes("Deleted")
                            ? "text-chart-2"
                            : "text-destructive"
                        }`}
                      >
                        {roleFeedback}
                      </p>
                    )}

                    <div className="flex flex-wrap gap-1.5">
                      {staffRoles.map((r) => (
                        <div
                          key={r.id}
                          className={`inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-1 rounded-lg border text-[11px] transition-colors ${
                            roleLabel === r.label
                              ? "border-primary/40 bg-primary/10 text-primary font-semibold"
                              : "border-border bg-muted/40 text-foreground"
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => handleSelectRoleLabel(r.label)}
                            className="cursor-pointer truncate max-w-[180px]"
                            title={`Select ${r.label} (${r.baseRole})`}
                          >
                            {r.label}
                          </button>
                          <span className="text-[9px] px-1 py-0.2 rounded bg-background/80 text-muted-foreground border border-border/60">
                            {r.baseRole.replace("_", " ")}
                          </span>
                          <button
                            type="button"
                            disabled={isDeletingRole || staffRoles.length <= 1}
                            onClick={() => handleRemoveRole(r)}
                            title={
                              staffRoles.length <= 1
                                ? "At least one role is required"
                                : `Delete "${r.label}"`
                            }
                            className="p-0.5 rounded hover:bg-destructive/15 text-muted-foreground hover:text-destructive disabled:opacity-40 cursor-pointer"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      ))}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 pt-1.5 border-t border-border/60">
                      <Input
                        placeholder="New role title (e.g. Vice Principal)"
                        value={newRoleTitle}
                        onChange={(e) => setNewRoleTitle(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            handleAddRole();
                          }
                        }}
                        className="h-8 text-xs sm:col-span-6 bg-background"
                      />
                      <div className="sm:col-span-4">
                        <ShadcnSelect
                          value={newRoleBase}
                          onValueChange={setNewRoleBase}
                          options={BASE_PERMISSION_OPTIONS}
                          className="h-8 text-xs bg-background border-border/80"
                        />
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        disabled={isCreatingRole}
                        onClick={handleAddRole}
                        className="h-8 sm:col-span-2 text-xs gap-1 cursor-pointer"
                      >
                        <Plus className="h-3 w-3" />
                        Add
                      </Button>
                    </div>
                  </div>
                )}
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label className="text-[11px] font-semibold text-foreground/85">
                  Official Designation *
                </Label>
                <Input
                  placeholder="e.g. Senior Lecturer in Physics"
                  value={designation}
                  onChange={(e) => setDesignation(e.target.value)}
                  className="h-9 text-xs rounded-lg bg-card border-border/80"
                  required
                />
              </div>
            </div>
          </StaffSectionCard>

          {/* Section 2: Qualifications, Contact & Medical */}
          <StaffSectionCard
            title="Academic Qualification & Contact"
            icon={Phone}
            cardClass="border-chart-2/25 bg-chart-2/[0.05]"
            iconClass="bg-chart-2/15 text-chart-2"
            titleClass="text-chart-2"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-[11px] font-semibold text-foreground/85">
                  Qualification
                </Label>
                <Input
                  placeholder="e.g. M.Sc in Physics, B.Ed"
                  value={qualification}
                  onChange={(e) => setQualification(e.target.value)}
                  className="h-9 text-xs rounded-lg bg-card border-border/80 focus-visible:border-chart-2 focus-visible:ring-chart-2/25"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-[11px] font-semibold text-foreground/85">
                  Primary Phone
                </Label>
                <Input
                  type="tel"
                  autoComplete="off"
                  placeholder="+8801700112233"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="h-9 text-xs rounded-lg bg-card border-border/80 focus-visible:border-chart-2 focus-visible:ring-chart-2/25"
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
                <Label className="text-[11px] font-semibold text-foreground/85">
                  Emergency Contact
                </Label>
                <Input
                  type="tel"
                  autoComplete="off"
                  placeholder="+8801800000000"
                  value={emergencyContact}
                  onChange={(e) => setEmergencyContact(e.target.value)}
                  className="h-9 text-xs rounded-lg bg-card border-border/80 focus-visible:border-chart-2 focus-visible:ring-chart-2/25"
                />
              </div>
            </div>
          </StaffSectionCard>

          {/* Section 3: Address Details */}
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

          {/* Section 4: Employee ID & Compensation */}
          <StaffSectionCard
            title="Faculty ID & Compensation"
            icon={Sparkles}
            cardClass="border-chart-5/25 bg-chart-5/[0.05]"
            iconClass="bg-chart-5/15 text-chart-5"
            titleClass="text-chart-5"
            rightSlot={
              !isEditMode ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setEmployeeId(nextEmployeeId)}
                  className="h-7 px-2.5 text-[11px] gap-1.5 bg-card border-chart-5/30 text-chart-5 hover:bg-chart-5/10 cursor-pointer shrink-0"
                >
                  <RefreshCw className="h-3 w-3" />
                  Auto-Generate ID
                </Button>
              ) : undefined
            }
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <div className="h-5 flex items-center justify-between gap-2">
                  <Label className="text-[11px] font-semibold text-foreground/85 whitespace-nowrap">
                    Employee ID
                  </Label>
                  <Badge
                    variant="outline"
                    className="text-[9px] py-0 text-chart-5 border-chart-5/30 bg-chart-5/10 whitespace-nowrap shrink-0"
                  >
                    {isEditMode ? "Staff ID" : "Auto-Filled"}
                  </Badge>
                </div>
                <Input
                  placeholder={nextEmployeeId}
                  value={employeeId}
                  onChange={(e) => setEmployeeId(e.target.value)}
                  className="h-9 text-xs rounded-lg bg-card border-border/80 focus-visible:border-chart-5 focus-visible:ring-chart-5/25"
                />
              </div>

              <div className="space-y-1.5">
                <div className="h-5 flex items-center justify-between gap-2">
                  <Label className="text-[11px] font-semibold text-foreground/85 whitespace-nowrap">
                    Base Salary (BDT) *
                  </Label>
                  <Badge
                    variant="outline"
                    className="text-[9px] py-0 text-muted-foreground border-border whitespace-nowrap shrink-0"
                  >
                    Monthly Gross
                  </Badge>
                </div>
                <Input
                  type="number"
                  placeholder="65000"
                  value={salary}
                  onChange={(e) => setSalary(e.target.value)}
                  className="h-9 text-xs rounded-lg bg-card border-border/80 focus-visible:border-chart-5 focus-visible:ring-chart-5/25"
                  required
                />
              </div>
            </div>
          </StaffSectionCard>

          {/* Section 5: Supporting Documents (Optional — Single or Multiple) */}
          {isEditMode && editingStaff?.user?.id ? (
            <DocumentUploaderCard
              mode="persisted"
              userId={editingStaff.user.id}
              title="Faculty & Staff Documents"
              description="Upload or manage single or multiple documents (CV, NID, Academic Certificates, Appointment Letter)."
              optionalBadge={true}
            />
          ) : (
            <DocumentUploaderCard
              mode="staged"
              documents={stagedDocuments}
              onChange={setStagedDocuments}
              title="Faculty & Staff Documents (Optional)"
              description="Attach 1 or multiple supporting files (CV, NID, Certificates — PDF/Images/Docs)."
              optionalBadge={true}
            />
          )}

          {!isEditMode && (
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2.5">
              <KeyRound className="h-4 w-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
              <p className="leading-relaxed">
                New faculty and staff accounts are created with the default password{" "}
                <span className="font-bold">teacher123</span>. Teachers can log in with their email and{" "}
                <span className="font-bold">teacher123</span>, and change or reset their password anytime from their Profile.
              </p>
            </div>
          )}
        </form>
      </FormDialog>

      {/* Variable-Color Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <MetricCard
          title="Total Faculty & Staff"
          value={staffList.length}
          subtitle="All departments"
          icon={Users}
          iconColor="text-primary"
          iconBg="bg-primary/15"
          accentClass="border-t-2 border-t-primary bg-gradient-to-br from-primary/[0.06] to-card"
        />
        <MetricCard
          title="Teaching Faculty"
          value={teachingCount}
          subtitle="Active lecturers"
          icon={Briefcase}
          iconColor="text-chart-2"
          iconBg="bg-chart-2/15"
          accentClass="border-t-2 border-t-chart-2 bg-gradient-to-br from-chart-2/[0.06] to-card"
        />
        <MetricCard
          title="Monthly Payroll Expense"
          value={currencyFormatter(totalPayroll)}
          subtitle="Base salary disbursement"
          icon={Coins}
          iconColor="text-chart-5"
          iconBg="bg-chart-5/15"
          accentClass="border-t-2 border-t-chart-5 bg-gradient-to-br from-chart-5/[0.06] to-card"
        />
      </div>

      {/* Colorful Faculty & Staff Directory Card */}
      <Card className="rounded-xl border border-border bg-card text-card-foreground shadow-xs overflow-hidden">
        <CardHeader className="flex flex-col p-5 pb-4 border-b border-border bg-gradient-to-r from-primary/[0.06] via-card to-chart-5/[0.06] space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 w-full">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <CardTitle className="text-base font-bold text-foreground">
                  Faculty &amp; Staff Directory
                </CardTitle>
                <Badge
                  variant="outline"
                  className="text-[11px] bg-primary/12 text-primary border-primary/25"
                >
                  {filteredStaff.length} / {staffList.length} members
                </Badge>
              </div>
              <CardDescription className="text-xs text-muted-foreground">
                Assigned roles, employee credentials, payroll, and contact details from PostgreSQL.
              </CardDescription>
            </div>

            {hasActiveFilters && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={clearFilters}
                className="h-8 px-3 text-xs font-medium gap-1.5 bg-card hover:bg-destructive/10 hover:text-destructive hover:border-destructive/30 cursor-pointer self-start sm:self-center"
              >
                <X className="h-3.5 w-3.5" />
                Reset Filters
              </Button>
            )}
          </div>

          {/* Search & Role Filter Bar + Import/Export Popover */}
          <div className="w-full p-3 rounded-xl border border-primary/20 bg-card/90 shadow-xs flex flex-col lg:flex-row lg:items-center gap-2.5">
            <div className="flex-1 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center">
              <div className="relative sm:col-span-5">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-primary pointer-events-none" />
                <Input
                  placeholder="Search name, email, Emp ID, or phone..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="h-9 pl-9 text-xs rounded-lg bg-background border-border/80"
                />
              </div>

              <div className="relative sm:col-span-4">
                <Briefcase className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-chart-2 pointer-events-none" />
                <Input
                  placeholder="Filter by designation or subject..."
                  value={designationFilter}
                  onChange={(e) => setDesignationFilter(e.target.value)}
                  className="h-9 pl-9 text-xs rounded-lg bg-background border-border/80 focus-visible:border-chart-2 focus-visible:ring-chart-2/25"
                />
              </div>

              <div className="sm:col-span-3 flex items-center gap-2">
                <div className="h-8 w-8 rounded-lg bg-chart-5/15 text-chart-5 border border-chart-5/25 flex items-center justify-center shrink-0">
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                </div>
                <div className="flex-1 min-w-0">
                  <ShadcnSelect
                    value={roleFilter}
                    onValueChange={setRoleFilter}
                    className="h-9 bg-background border-border/80 rounded-lg text-xs"
                    options={[
                      { value: "ALL", label: "All Roles" },
                      ...staffRoles.map((opt) => ({
                        value: opt.label,
                        label: opt.label,
                      })),
                    ]}
                  />
                </div>
              </div>
            </div>

            {canAdminManage && (
              <div className="flex items-center justify-end lg:pl-2 lg:border-l border-border/60 shrink-0">
                <Popover open={openCsvMenu} onOpenChange={setOpenCsvMenu}>
                  <PopoverTrigger
                    render={
                      <Button
                        type="button"
                        variant="outline"
                        size="icon-sm"
                        title="Import / Export Staff CSV"
                        aria-label="Import or Export Staff CSV"
                        className={cn(
                          "h-9 w-9 rounded-lg cursor-pointer transition-colors shadow-xs",
                          openCsvMenu
                            ? "bg-primary text-primary-foreground border-primary hover:bg-primary/90 hover:text-primary-foreground"
                            : "bg-background border-primary/30 text-primary hover:bg-primary/10 hover:border-primary/45"
                        )}
                      >
                        {isExportingCsv ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <CooliconsDownloadDuocolorRound className="h-4 w-4" />
                        )}
                      </Button>
                    }
                  />
                  <PopoverContent
                    align="end"
                    sideOffset={6}
                    className="w-64 p-0 rounded-2xl border border-border/80 bg-popover shadow-xl overflow-hidden"
                  >
                    <div className="px-3.5 py-2.5 bg-gradient-to-r from-primary/[0.07] via-card to-card border-b border-border/70">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-primary">
                        Staff &amp; Faculty CSV
                      </p>
                      <p className="text-xs font-semibold text-foreground mt-0.5">
                        Bulk Import or Export Directory
                      </p>
                    </div>
                    <div className="p-1.5 space-y-1">
                      <button
                        type="button"
                        onClick={() => {
                          setOpenCsvMenu(false);
                          setShowImportModal(true);
                        }}
                        className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left hover:bg-primary/10 transition-colors cursor-pointer"
                      >
                        <div className="h-8 w-8 rounded-lg bg-primary/12 text-primary flex items-center justify-center shrink-0">
                          <KubaiDuotoneUpload className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-foreground">Import CSV</p>
                          <p className="text-[10px] text-muted-foreground truncate">
                            Upload spreadsheet to appoint or update
                          </p>
                        </div>
                      </button>

                      <button
                        type="button"
                        disabled={isExportingCsv}
                        onClick={() => {
                          setOpenCsvMenu(false);
                          handleExportCsv();
                        }}
                        className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left hover:bg-emerald-500/10 transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <div className="h-8 w-8 rounded-lg bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                          <KubaiDuotoneDownload className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                            {isExportingCsv ? "Exporting CSV..." : "Export CSV"}
                          </p>
                          <p className="text-[10px] text-muted-foreground truncate">
                            Download current filtered staff directory
                          </p>
                        </div>
                      </button>
                    </div>
                  </PopoverContent>
                </Popover>
              </div>
            )}
          </div>
        </CardHeader>

        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader className="bg-gradient-to-r from-primary/[0.08] via-muted/60 to-chart-2/[0.08]">
                <TableRow className="border-b border-border hover:bg-transparent">
                  <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80 pl-5 w-[74px] text-center">
                    Actions
                  </TableHead>
                  <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80">
                    Employee
                  </TableHead>
                  <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80">
                    Emp ID
                  </TableHead>
                  <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80">
                    Designation
                  </TableHead>
                  <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80">
                    Role
                  </TableHead>
                  <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80">
                    Base Salary
                  </TableHead>
                  <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80 pr-5">
                    Contact
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-10 text-xs text-muted-foreground">
                      Loading faculty &amp; staff directory...
                    </TableCell>
                  </TableRow>
                ) : filteredStaff.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-10 text-xs text-muted-foreground">
                      No staff members match the active search or role filter.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredStaff.map((st: any, idx: number) => {
                    const sName = st.user?.name || "Staff";
                    const initials = sName
                      .split(" ")
                      .map((p: string) => p[0])
                      .join("")
                      .slice(0, 2)
                      .toUpperCase();
                    const meta = parseStaffMeta(st.emergencyContact);
                    const roleTone = getRoleVariableTone(st.user?.role);
                    const isMenuOpen = openActionRowId === st.id;

                    return (
                      <TableRow
                        key={st.id}
                        className={`border-b border-border/50 last:border-none transition-colors hover:bg-primary/[0.04] ${
                          idx % 2 === 1 ? "bg-muted/20" : "bg-card"
                        }`}
                      >
                        <TableCell className="py-3 pl-5 text-center">
                          <Popover
                            open={isMenuOpen}
                            onOpenChange={(open) => setOpenActionRowId(open ? st.id : null)}
                          >
                            <PopoverTrigger
                              render={
                                <Button
                                  type="button"
                                  size="icon-sm"
                                  variant="outline"
                                  aria-label={`Actions for ${sName}`}
                                  className={cn(
                                    "h-8 w-8 rounded-full cursor-pointer transition-colors",
                                    isMenuOpen
                                      ? "bg-primary text-primary-foreground border-primary hover:bg-primary/90 hover:text-primary-foreground"
                                      : "bg-card border-border/80 text-muted-foreground hover:text-foreground hover:bg-muted/60"
                                  )}
                                >
                                  <MoreVertical className="h-4 w-4" />
                                </Button>
                              }
                            />
                            <PopoverContent
                              align="start"
                              sideOffset={6}
                              className="w-64 p-0 rounded-2xl border border-border/80 bg-popover shadow-xl overflow-hidden"
                            >
                              <div className="px-3.5 py-2.5 bg-gradient-to-r from-primary/[0.07] via-card to-card border-b border-border/70">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-[10px] font-bold uppercase tracking-wider text-primary">
                                    Staff Actions
                                  </span>
                                  <Badge
                                    variant="outline"
                                    className="text-[9px] font-semibold px-1.5 py-0"
                                  >
                                    {st.employeeId}
                                  </Badge>
                                </div>
                                <p className="text-xs font-semibold text-foreground truncate mt-0.5">
                                  {sName}
                                </p>
                              </div>

                              <div className="p-1.5 space-y-0.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenActionRowId(null);
                                    handleOpenEdit(st);
                                  }}
                                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left hover:bg-primary/10 transition-colors cursor-pointer"
                                >
                                  <div className="h-7 w-7 rounded-lg bg-primary/12 flex items-center justify-center shrink-0">
                                    <WithiconsEditDuo className="h-3.5 w-3.5" />
                                  </div>
                                  <div className="min-w-0">
                                    <p className="text-xs font-semibold text-foreground">
                                      Edit Staff Info
                                    </p>
                                    <p className="text-[10px] text-muted-foreground truncate">
                                      Update profile, salary &amp; role
                                    </p>
                                  </div>
                                </button>

                                {canAdminManage && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpenActionRowId(null);
                                      handleOpenResetPassword(st);
                                    }}
                                    className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left hover:bg-amber-500/12 transition-colors cursor-pointer"
                                  >
                                    <div className="h-7 w-7 rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                                      <KeyRound className="h-3.5 w-3.5" />
                                    </div>
                                    <div className="min-w-0">
                                      <p className="text-xs font-semibold text-amber-700 dark:text-amber-300">
                                        Reset Password
                                      </p>
                                      <p className="text-[10px] text-muted-foreground truncate">
                                        Set default or custom password
                                      </p>
                                    </div>
                                  </button>
                                )}

                                <div className="pt-1.5 mt-1 border-t border-border/70">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpenActionRowId(null);
                                      setDeletingStaff(st);
                                      setDeleteFeedback("");
                                    }}
                                    className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left hover:bg-destructive/12 transition-colors cursor-pointer"
                                  >
                                    <div className="h-7 w-7 rounded-lg bg-destructive/12 flex items-center justify-center shrink-0">
                                      <IcTwotoneDelete className="h-3.5 w-3.5" />
                                    </div>
                                    <div className="min-w-0">
                                      <p className="text-xs font-semibold text-destructive">
                                        Delete Staff
                                      </p>
                                      <p className="text-[10px] text-muted-foreground truncate">
                                        Remove faculty/staff account
                                      </p>
                                    </div>
                                  </button>
                                </div>
                              </div>
                            </PopoverContent>
                          </Popover>
                        </TableCell>
                        <TableCell className="py-3">
                          <div className="flex items-center gap-2.5">
                            <div className="h-8 w-8 rounded-full bg-gradient-to-br from-primary/20 to-chart-5/20 text-primary border border-primary/25 font-bold text-[11px] flex items-center justify-center shrink-0 overflow-hidden">
                              {st.user?.avatarUrl ? (
                                <img
                                  src={st.user.avatarUrl}
                                  alt={sName}
                                  className="h-full w-full object-cover"
                                />
                              ) : (
                                initials
                              )}
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <p className="font-semibold text-xs text-foreground truncate">
                                  {sName}
                                </p>
                                {(st.user?.documents?.length || 0) > 0 && (
                                  <Badge
                                    variant="outline"
                                    className="text-[9px] px-1.5 py-0 bg-chart-3/10 text-chart-3 border-chart-3/25 shrink-0"
                                  >
                                    {st.user.documents.length} Doc{st.user.documents.length === 1 ? "" : "s"}
                                  </Badge>
                                )}
                                {st.user?.isDefaultPassword && (
                                  <Badge
                                    variant="outline"
                                    className="text-[9px] px-1.5 py-0 border-amber-500/35 bg-amber-500/12 text-amber-700 dark:text-amber-300 shrink-0"
                                    title="Using default password (teacher123)"
                                  >
                                    Default PW
                                  </Badge>
                                )}
                              </div>
                              <p className="text-[11px] text-muted-foreground truncate">
                                {st.user?.email}
                              </p>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="py-3">
                          <Badge
                            variant="outline"
                            className="text-[11px] font-medium bg-chart-3/10 text-chart-3 border-chart-3/25"
                          >
                            {st.employeeId}
                          </Badge>
                        </TableCell>
                        <TableCell className="py-3">
                          <p className="text-xs font-medium text-foreground">{st.designation}</p>
                          {st.qualification && (
                            <p className="text-[10px] text-muted-foreground truncate max-w-[200px]">
                              {st.qualification}
                            </p>
                          )}
                        </TableCell>
                        <TableCell className="py-3">
                          <Badge variant="outline" className={`text-[10px] font-semibold ${roleTone}`}>
                            {st.roleLabel || st.user?.role?.replace("_", " ")}
                          </Badge>
                        </TableCell>
                        <TableCell className="py-3">
                          <Badge
                            variant="outline"
                            className="text-[11px] font-bold bg-chart-2/10 text-chart-2 border-chart-2/25"
                          >
                            {currencyFormatter(st.baseSalary || 0)}
                          </Badge>
                        </TableCell>
                        <TableCell className="py-3 pr-5">
                          <div className="space-y-1">
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-medium text-foreground">
                                {st.user?.phone || "+8801711002233"}
                              </span>
                              <Badge
                                variant="outline"
                                className="text-[10px] font-bold px-1.5 py-0 bg-destructive/10 text-destructive border-destructive/25"
                              >
                                {formatBloodShort(meta.bloodGroup)}
                              </Badge>
                            </div>
                            {meta.fullAddress && (
                              <p className="text-[10px] text-muted-foreground truncate max-w-[190px]">
                                {meta.fullAddress}
                              </p>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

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
            <div
              className={`p-3 rounded-lg text-xs font-medium flex items-center gap-2 ${
                deleteFeedback.includes("permanently") || deleteFeedback.includes("removed")
                  ? "bg-chart-2/12 text-chart-2 border border-chart-2/30"
                  : "bg-destructive/10 text-destructive border border-destructive/25"
              }`}
            >
              {deleteFeedback.includes("permanently") || deleteFeedback.includes("removed") ? (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              ) : (
                <AlertCircle className="h-4 w-4 shrink-0" />
              )}
              <span>{deleteFeedback}</span>
            </div>
          )}

          <div className="p-3.5 rounded-xl border border-destructive/25 bg-destructive/5 space-y-2">
            <p className="text-xs font-medium text-foreground">
              Are you sure you want to delete{" "}
              <span className="font-semibold text-destructive">{deletingStaff?.user?.name}</span> (
              {deletingStaff?.employeeId})?
            </p>
            <p className="text-[11px] text-muted-foreground leading-relaxed">
              Designation:{" "}
              <span className="font-medium text-foreground">{deletingStaff?.designation}</span>{" "}
              &bull; Role:{" "}
              <span className="font-medium text-foreground">{deletingStaff?.user?.role}</span>
            </p>
            <p className="text-[11px] text-muted-foreground">
              This action cannot be undone. All login credentials and departmental associations for
              this member will be permanently removed.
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

      {/* Manage Institutional Roles Modal */}
      <FormDialog
        open={roleManagerDialogOpen}
        onOpenChange={(open) => {
          setRoleManagerDialogOpen(open);
          if (!open) {
            setRoleFeedback("");
            setNewRoleTitle("");
          }
        }}
        title="Manage Institutional Roles"
        description="Add custom faculty/staff roles or remove unused roles across the directory."
        icon={ShieldCheck}
        badgeText="Role Directory"
        maxWidth="lg"
      >
        <div className="space-y-4">
          {roleFeedback && (
            <div
              className={`p-3 rounded-lg text-xs font-medium flex items-center gap-2 ${
                roleFeedback.includes("Added") || roleFeedback.includes("Deleted")
                  ? "bg-chart-2/12 text-chart-2 border border-chart-2/30"
                  : "bg-destructive/10 text-destructive border border-destructive/25"
              }`}
            >
              {roleFeedback.includes("Added") || roleFeedback.includes("Deleted") ? (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              ) : (
                <AlertCircle className="h-4 w-4 shrink-0" />
              )}
              <span>{roleFeedback}</span>
            </div>
          )}

          <div className="p-3.5 rounded-xl border border-primary/25 bg-primary/[0.04] space-y-2.5">
            <Label className="text-[11px] font-bold uppercase tracking-wider text-primary">
              Create New Role
            </Label>
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
              <Input
                placeholder="Role name (e.g. Vice Principal, Lab Assistant)"
                value={newRoleTitle}
                onChange={(e) => setNewRoleTitle(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleAddRole();
                  }
                }}
                className="h-9 text-xs sm:col-span-6 bg-card"
              />
              <div className="sm:col-span-4">
                <ShadcnSelect
                  value={newRoleBase}
                  onValueChange={setNewRoleBase}
                  options={BASE_PERMISSION_OPTIONS}
                  className="bg-card border-border/80"
                />
              </div>
              <Button
                type="button"
                disabled={isCreatingRole}
                onClick={handleAddRole}
                className="h-9 sm:col-span-2 text-xs gap-1 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Add
              </Button>
            </div>
          </div>

          <div className="space-y-2">
            <Label className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              Active Institutional Roles ({staffRoles.length})
            </Label>
            <div className="divide-y divide-border/60 rounded-xl border border-border overflow-hidden bg-card">
              {staffRoles.map((r) => (
                <div
                  key={r.id}
                  className="flex items-center justify-between gap-3 px-3.5 py-2.5 hover:bg-muted/30 transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-foreground truncate">{r.label}</p>
                    <p className="text-[10px] text-muted-foreground">
                      Permission Level: {r.baseRole.replace("_", " ")}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isDeletingRole || staffRoles.length <= 1}
                    onClick={() => handleRemoveRole(r)}
                    className="h-7 px-2.5 text-[11px] gap-1 text-destructive border-destructive/25 bg-destructive/8 hover:bg-destructive/15 cursor-pointer shrink-0"
                  >
                    <Trash2 className="h-3 w-3" />
                    Delete
                  </Button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </FormDialog>

      {/* Admin Reset Staff / Teacher Password Modal */}
      <FormDialog
        open={!!resetTargetStaff}
        onOpenChange={(open) => {
          if (!open) {
            setResetTargetStaff(null);
            setResetPwFeedback("");
          }
        }}
        title="Reset Staff / Teacher Password"
        description="Reset a faculty or staff member's password back to default ('teacher123') or assign a custom password."
        icon={KeyRound}
        badgeText="Admin Password Reset"
        maxWidth="md"
      >
        <form onSubmit={handleConfirmResetPassword} className="space-y-4">
          {resetPwFeedback && (
            <div
              className={`p-3 rounded-lg text-xs font-medium flex items-center gap-2 ${
                resetPwFeedback.includes("reset") || resetPwFeedback.includes("updated")
                  ? "bg-chart-2/12 text-chart-2 border border-chart-2/30"
                  : "bg-destructive/10 text-destructive border border-destructive/25"
              }`}
            >
              {resetPwFeedback.includes("reset") || resetPwFeedback.includes("updated") ? (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              ) : (
                <AlertCircle className="h-4 w-4 shrink-0" />
              )}
              <span>{resetPwFeedback}</span>
            </div>
          )}

          {resetTargetStaff && (
            <div className="rounded-xl border border-primary/20 bg-primary/[0.04] p-3.5 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-bold text-foreground truncate">
                  {resetTargetStaff.user?.name}
                </p>
                <p className="text-[11px] text-muted-foreground truncate">
                  {resetTargetStaff.user?.email} &bull; {resetTargetStaff.employeeId}
                </p>
              </div>
              <Badge variant="outline" className="text-[10px] shrink-0">
                {resetTargetStaff.roleLabel || resetTargetStaff.user?.role?.replace("_", " ")}
              </Badge>
            </div>
          )}

          <div className="space-y-2.5">
            <Label className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              Reset Mode
            </Label>

            <button
              type="button"
              onClick={() => setResetMode("DEFAULT")}
              className={`w-full text-left p-3 rounded-xl border transition-all cursor-pointer ${
                resetMode === "DEFAULT"
                  ? "border-primary bg-primary/8 shadow-xs"
                  : "border-border bg-background hover:bg-muted/40"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-foreground">
                  Reset to Default Password (&apos;teacher123&apos;)
                </span>
                <Badge
                  variant="outline"
                  className="text-[10px] border-amber-500/35 bg-amber-500/12 text-amber-700 dark:text-amber-300"
                >
                  Default Reset
                </Badge>
              </div>
              <p className="text-[11px] text-muted-foreground mt-1">
                Sets password back to <span className="font-semibold text-foreground">teacher123</span>. Teachers can also change or reset their password anytime from their Profile.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setResetMode("CUSTOM")}
              className={`w-full text-left p-3 rounded-xl border transition-all cursor-pointer ${
                resetMode === "CUSTOM"
                  ? "border-primary bg-primary/8 shadow-xs"
                  : "border-border bg-background hover:bg-muted/40"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-foreground">Set Custom Password</span>
                <Badge variant="outline" className="text-[10px]">
                  Admin Override
                </Badge>
              </div>
              <p className="text-[11px] text-muted-foreground mt-1">
                Assign a specific password directly for this faculty or staff member.
              </p>
            </button>
          </div>

          {resetMode === "CUSTOM" && (
            <div className="space-y-1.5 pt-1">
              <Label className="text-[11px] font-semibold">New Custom Password *</Label>
              <div className="relative">
                <Input
                  type={showResetPwText ? "text" : "password"}
                  value={resetCustomPassword}
                  onChange={(e) => setResetCustomPassword(e.target.value)}
                  placeholder="Enter at least 6 characters"
                  minLength={6}
                  required
                  className="h-9 pr-9 text-xs"
                />
                <button
                  type="button"
                  onClick={() => setShowResetPwText((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  {showResetPwText ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                </button>
              </div>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setResetTargetStaff(null)}
              className="h-9 rounded-lg px-3.5 text-xs font-medium cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={isResettingPassword}
              className="h-9 rounded-lg px-4 text-xs font-semibold gap-1.5 cursor-pointer"
            >
              <KeyRound className="h-3.5 w-3.5" />
              {isResettingPassword
                ? "Resetting..."
                : resetMode === "DEFAULT"
                ? "Reset to 'teacher123'"
                : "Set Password"}
            </Button>
          </div>
        </form>
      </FormDialog>
    </div>
  );
}
