import { NextResponse } from "next/server";
import { UserRole } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/auth";
import { resolveTenantId } from "@/lib/tenantHelper";
import { createAuditLog, resolveAuditActor } from "@/lib/audit";
import { parseCsvRows } from "@/lib/csv";

export const dynamic = "force-dynamic";

const ALLOWED_STAFF_ROLES = new Set<UserRole>([
  "TEACHER",
  "SCHOOL_ADMIN",
  "ACCOUNTANT",
  "LIBRARIAN",
]);

const HEADER_ALIASES: Record<string, string> = {
  name: "name",
  fullname: "name",
  staffname: "name",
  employeename: "name",
  email: "email",
  officialemail: "email",
  emailaddress: "email",
  phone: "phone",
  primaryphone: "phone",
  mobile: "phone",
  phonenumber: "phone",
  employeeid: "employeeId",
  empid: "employeeId",
  role: "role",
  rolelabel: "roleLabel",
  institutionalrole: "roleLabel",
  designation: "designation",
  qualification: "qualification",
  department: "departmentName",
  departmentname: "departmentName",
  basesalary: "baseSalary",
  salary: "baseSalary",
  joiningdate: "joiningDate",
  bloodgroup: "bloodGroup",
  blood: "bloodGroup",
  emergencycontact: "emergencyContact",
  address: "address",
};

function normalizeHeaderKey(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9]/g, "").toLowerCase();
  return HEADER_ALIASES[cleaned] || raw.trim();
}

function normalizeStaffRole(rawRole?: string, rawRoleLabel?: string): UserRole {
  const r = (rawRole || "").trim().toUpperCase().replace(/[\s-]+/g, "_");
  if (ALLOWED_STAFF_ROLES.has(r as UserRole)) return r as UserRole;

  const combined = `${rawRole || ""} ${rawRoleLabel || ""}`.toLowerCase();
  if (combined.includes("admin") || combined.includes("principal")) return "SCHOOL_ADMIN";
  if (combined.includes("account") || combined.includes("bursar")) return "ACCOUNTANT";
  if (combined.includes("librarian")) return "LIBRARIAN";
  return "TEACHER";
}

function normalizeBloodGroup(raw?: string): string {
  const v = (raw || "").trim().toUpperCase().replace(/\s+/g, "");
  const map: Record<string, string> = {
    "A+": "A_POSITIVE",
    A_POSITIVE: "A_POSITIVE",
    "A-": "A_NEGATIVE",
    A_NEGATIVE: "A_NEGATIVE",
    "B+": "B_POSITIVE",
    B_POSITIVE: "B_POSITIVE",
    "B-": "B_NEGATIVE",
    B_NEGATIVE: "B_NEGATIVE",
    "AB+": "AB_POSITIVE",
    AB_POSITIVE: "AB_POSITIVE",
    "AB-": "AB_NEGATIVE",
    AB_NEGATIVE: "AB_NEGATIVE",
    "O+": "O_POSITIVE",
    O_POSITIVE: "O_POSITIVE",
    "O-": "O_NEGATIVE",
    O_NEGATIVE: "O_NEGATIVE",
  };
  return map[v] || "A_POSITIVE";
}

function parseOptionalDate(raw?: string): Date {
  if (!raw || !raw.trim()) return new Date();
  const parsed = new Date(raw.trim());
  return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
}

export async function POST(request: Request) {
  try {
    const actor = await resolveAuditActor(request);
    if (actor.actorRole !== "SUPER_ADMIN" && actor.actorRole !== "SCHOOL_ADMIN") {
      return NextResponse.json(
        { success: false, message: "Forbidden: Only Administrators can import staff members." },
        { status: 403 }
      );
    }

    const contentType = request.headers.get("content-type") || "";
    let csvText = "";
    let rawTenantId: string | null = null;

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const file = formData.get("file");
      const tenantField = formData.get("tenantId");
      rawTenantId = typeof tenantField === "string" ? tenantField : null;
      if (!file || !(file instanceof File)) {
        return NextResponse.json(
          { success: false, message: "Please upload a valid CSV file." },
          { status: 400 }
        );
      }
      csvText = await file.text();
    } else {
      const body = await request.json();
      csvText = String(body?.csvText || "");
      rawTenantId = body?.tenantId || null;
    }

    if (!csvText.trim()) {
      return NextResponse.json(
        { success: false, message: "The uploaded CSV file is empty." },
        { status: 400 }
      );
    }

    const tenantId = await resolveTenantId(rawTenantId || actor.tenantId);
    if (!tenantId) {
      return NextResponse.json(
        { success: false, message: "Valid school tenant is required." },
        { status: 400 }
      );
    }

    const rows = parseCsvRows(csvText);
    if (rows.length < 2) {
      return NextResponse.json(
        {
          success: false,
          message: "CSV must include a header row and at least one staff data row.",
        },
        { status: 400 }
      );
    }

    const headers = rows[0].map(normalizeHeaderKey);
    const dataRows = rows.slice(1);

    const [departments, existingStaffIds] = await Promise.all([
      prisma.department.findMany({
        where: { tenantId },
        orderBy: { name: "asc" },
      }),
      prisma.staffProfile.findMany({
        where: { tenantId },
        select: { employeeId: true },
      }),
    ]);

    let maxEmpNum = existingStaffIds.reduce((max, item) => {
      const m = String(item.employeeId || "").match(/(\d+)$/);
      const n = m ? Number(m[1]) : 0;
      return n > max ? n : max;
    }, 100);

    const defaultPasswordHash = await hashPassword("teacher123");
    let createdCount = 0;
    let updatedCount = 0;
    const errors: Array<{ row: number; email?: string; reason: string }> = [];

    for (let idx = 0; idx < dataRows.length; idx += 1) {
      const rowCells = dataRows[idx];
      const rowNum = idx + 2;
      const record: Record<string, string> = {};
      headers.forEach((h, cIdx) => {
        if (h) record[h] = (rowCells[cIdx] || "").trim();
      });

      const fullName = (record.name || "").trim();
      const email = (record.email || "").toLowerCase().trim();

      if (!fullName || !email || !email.includes("@")) {
        errors.push({
          row: rowNum,
          email: email || undefined,
          reason: "Missing or invalid staff name / email address.",
        });
        continue;
      }

      const role = normalizeStaffRole(record.role, record.roleLabel);
      const roleLabel = record.roleLabel || null;
      const designation = record.designation || "Teacher";
      const qualification = record.qualification || "B.Sc / M.Sc in Education";
      const phone = record.phone || null;
      const parsedSalary = Number(record.baseSalary);
      const baseSalary = Number.isFinite(parsedSalary) && parsedSalary > 0 ? parsedSalary : 45000;
      const joiningDate = parseOptionalDate(record.joiningDate);

      const requestedDept = (record.departmentName || "").trim().toLowerCase();
      const matchedDept = requestedDept
        ? departments.find((d) => d.name.toLowerCase() === requestedDept) || departments[0]
        : departments[0];

      const metaParts: string[] = [];
      if (record.emergencyContact) metaParts.push(record.emergencyContact);
      metaParts.push(`Blood: ${normalizeBloodGroup(record.bloodGroup)}`);
      if (record.address) metaParts.push(`Address: ${record.address}`);
      const formattedEmergency = metaParts.join(" | ");

      try {
        const existingStaff = await prisma.staffProfile.findFirst({
          where: {
            tenantId,
            OR: [
              ...(record.employeeId ? [{ employeeId: record.employeeId }] : []),
              { user: { email } },
            ],
          },
          include: { user: true },
        });

        if (existingStaff) {
          await prisma.$transaction(async (tx) => {
            await tx.user.update({
              where: { id: existingStaff.userId },
              data: {
                name: fullName,
                ...(phone !== null ? { phone } : {}),
                role,
              },
            });

            await tx.staffProfile.update({
              where: { id: existingStaff.id },
              data: {
                designation,
                ...(roleLabel !== null ? { roleLabel } : {}),
                qualification,
                emergencyContact: formattedEmergency,
                baseSalary,
                joiningDate,
                ...(matchedDept ? { departmentId: matchedDept.id } : {}),
              },
            });
          });
          updatedCount += 1;
          continue;
        }

        const conflictingUser = await prisma.user.findFirst({
          where: { email, tenantId },
          select: { id: true, role: true },
        });
        if (conflictingUser) {
          errors.push({
            row: rowNum,
            email,
            reason: `Email "${email}" is already assigned to another ${conflictingUser.role} account.`,
          });
          continue;
        }

        maxEmpNum += 1;
        const employeeId =
          record.employeeId || `EMP-${String(maxEmpNum).padStart(3, "0")}`;

        await prisma.$transaction(async (tx) => {
          const newUser = await tx.user.create({
            data: {
              name: fullName,
              email,
              phone,
              role,
              isDefaultPassword: true,
              tenantId,
              passwordHash: defaultPasswordHash,
            },
          });

          await tx.staffProfile.create({
            data: {
              employeeId,
              designation,
              roleLabel,
              qualification,
              emergencyContact: formattedEmergency,
              baseSalary,
              joiningDate,
              departmentId: matchedDept?.id || null,
              userId: newUser.id,
              tenantId,
            },
          });
        });

        createdCount += 1;
      } catch (rowError) {
        errors.push({
          row: rowNum,
          email,
          reason: rowError instanceof Error ? rowError.message : "Failed to persist staff row.",
        });
      }
    }

    await createAuditLog({
      tenantId,
      actorId: actor.actorId,
      actorName: actor.actorName,
      actorRole: actor.actorRole,
      action: "CREATE",
      module: "STAFF",
      entityType: "StaffProfile",
      severity: "WARNING",
      summary: `Imported staff CSV: ${createdCount} appointed, ${updatedCount} updated, ${errors.length} skipped`,
      newValues: {
        totalRows: dataRows.length,
        createdCount,
        updatedCount,
        skippedCount: errors.length,
      },
      request,
    });

    return NextResponse.json(
      {
        success: createdCount > 0 || updatedCount > 0,
        data: {
          totalRows: dataRows.length,
          createdCount,
          updatedCount,
          skippedCount: errors.length,
          errors: errors.slice(0, 20),
        },
        message:
          createdCount === 0 && updatedCount === 0
            ? errors[0]?.reason || "No staff records were imported from the CSV."
            : `Staff CSV import complete: ${createdCount} appointed, ${updatedCount} updated${
                errors.length > 0 ? `, ${errors.length} skipped` : ""
              }!`,
      },
      { status: createdCount > 0 || updatedCount > 0 ? 200 : 400 }
    );
  } catch (error) {
    console.error("POST /api/staff/import error:", error);
    return NextResponse.json(
      { success: false, message: "Failed to import staff directory", error: String(error) },
      { status: 500 }
    );
  }
}
