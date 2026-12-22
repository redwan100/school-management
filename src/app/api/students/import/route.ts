import { NextResponse } from "next/server";
import { BloodGroup, Gender } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/auth";
import { resolveTenantId } from "@/lib/tenantHelper";
import { createAuditLog, resolveAuditActor } from "@/lib/audit";
import { parseCsvRows } from "@/lib/csv";
import { computeNextClassRoll } from "@/utils/rollNumber";

export const dynamic = "force-dynamic";

const HEADER_ALIASES: Record<string, string> = {
  name: "name",
  fullname: "name",
  studentname: "name",
  firstname: "firstName",
  lastname: "lastName",
  email: "email",
  studentemail: "email",
  emailaddress: "email",
  phone: "phone",
  contactphone: "phone",
  mobile: "phone",
  phonenumber: "phone",
  admissionnumber: "admissionNumber",
  admissionno: "admissionNumber",
  admissionid: "admissionNumber",
  rollnumber: "rollNumber",
  rollno: "rollNumber",
  roll: "rollNumber",
  classname: "className",
  class: "className",
  grade: "className",
  gradelevel: "className",
  sectionname: "sectionName",
  section: "sectionName",
  gender: "gender",
  sex: "gender",
  dateofbirth: "dateOfBirth",
  dob: "dateOfBirth",
  birthdate: "dateOfBirth",
  admissiondate: "admissionDate",
  bloodgroup: "bloodGroup",
  blood: "bloodGroup",
  religion: "religion",
  address: "address",
  residentialaddress: "address",
  isactive: "isActive",
  status: "isActive",
  fathername: "fatherName",
  fatherphone: "fatherPhone",
  fatheroccupation: "fatherOccupation",
  mothername: "motherName",
  motherphone: "motherPhone",
  motheroccupation: "motherOccupation",
  guardianname: "guardianName",
  guardianphone: "guardianPhone",
  guardianrelation: "guardianRelation",
};

function normalizeHeaderKey(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9]/g, "").toLowerCase();
  return HEADER_ALIASES[cleaned] || raw.trim();
}

function normalizeGender(raw?: string): Gender {
  const v = (raw || "").trim().toUpperCase();
  if (v === "F" || v === "FEMALE") return "FEMALE";
  if (v === "O" || v === "OTHER") return "OTHER";
  return "MALE";
}

function normalizeBloodGroup(raw?: string): BloodGroup {
  const v = (raw || "").trim().toUpperCase().replace(/\s+/g, "");
  const map: Record<string, BloodGroup> = {
    "A+": "A_POSITIVE",
    A_POSITIVE: "A_POSITIVE",
    APOSITIVE: "A_POSITIVE",
    "A-": "A_NEGATIVE",
    A_NEGATIVE: "A_NEGATIVE",
    ANEGATIVE: "A_NEGATIVE",
    "B+": "B_POSITIVE",
    B_POSITIVE: "B_POSITIVE",
    BPOSITIVE: "B_POSITIVE",
    "B-": "B_NEGATIVE",
    B_NEGATIVE: "B_NEGATIVE",
    BNEGATIVE: "B_NEGATIVE",
    "AB+": "AB_POSITIVE",
    AB_POSITIVE: "AB_POSITIVE",
    ABPOSITIVE: "AB_POSITIVE",
    "AB-": "AB_NEGATIVE",
    AB_NEGATIVE: "AB_NEGATIVE",
    ABNEGATIVE: "AB_NEGATIVE",
    "O+": "O_POSITIVE",
    O_POSITIVE: "O_POSITIVE",
    OPOSITIVE: "O_POSITIVE",
    "O-": "O_NEGATIVE",
    O_NEGATIVE: "O_NEGATIVE",
    ONEGATIVE: "O_NEGATIVE",
  };
  return map[v] || "O_POSITIVE";
}

function parseOptionalDate(raw?: string, fallback?: Date): Date {
  if (!raw || !raw.trim()) return fallback || new Date();
  const parsed = new Date(raw.trim());
  if (!Number.isNaN(parsed.getTime())) return parsed;
  return fallback || new Date();
}

function parseIsActive(raw?: string): boolean {
  if (!raw || !raw.trim()) return true;
  const v = raw.trim().toLowerCase();
  return !["false", "0", "no", "inactive", "suspended"].includes(v);
}

export async function POST(request: Request) {
  try {
    const actor = await resolveAuditActor(request);
    if (actor.actorRole !== "SUPER_ADMIN" && actor.actorRole !== "SCHOOL_ADMIN") {
      return NextResponse.json(
        { success: false, message: "Forbidden: Only Administrators can import student admissions." },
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
          message: "CSV must include a header row and at least one student data row.",
        },
        { status: 400 }
      );
    }

    const headers = rows[0].map(normalizeHeaderKey);
    const dataRows = rows.slice(1);

    const [gradeLevels, existingStudentCount, existingStudents] = await Promise.all([
      prisma.gradeLevel.findMany({
        where: { tenantId },
        include: { sections: { orderBy: { name: "asc" } } },
        orderBy: { orderIndex: "asc" },
      }),
      prisma.studentProfile.count({ where: { tenantId } }),
      prisma.studentProfile.findMany({
        where: { tenantId },
        select: { gradeLevelId: true, rollNumber: true },
      }),
    ]);

    if (gradeLevels.length === 0 || gradeLevels.every((g) => g.sections.length === 0)) {
      return NextResponse.json(
        {
          success: false,
          message: "Please configure at least one Class and Section in this school before importing.",
        },
        { status: 400 }
      );
    }

    const defaultGrade = gradeLevels.find((g) => g.sections.length > 0) || gradeLevels[0];
    const defaultPasswordHash = await hashPassword("student123");
    const currentYear = new Date().getFullYear();

    // Track used rolls per grade so auto-generated rolls increment smoothly across the batch
    const rollsByGrade = new Map<string, Array<{ rollNumber: string }>>();
    for (const s of existingStudents) {
      const list = rollsByGrade.get(s.gradeLevelId) || [];
      list.push({ rollNumber: s.rollNumber });
      rollsByGrade.set(s.gradeLevelId, list);
    }

    let admSequence = existingStudentCount;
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

      const fullName = (
        record.name || [record.firstName, record.lastName].filter(Boolean).join(" ")
      ).trim();
      const email = (record.email || "").toLowerCase().trim();

      if (!fullName || !email || !email.includes("@")) {
        errors.push({
          row: rowNum,
          email: email || undefined,
          reason: "Missing or invalid student name / email address.",
        });
        continue;
      }

      // Resolve GradeLevel & Section
      const requestedClass = (record.className || "").trim().toLowerCase();
      let matchedGrade = requestedClass
        ? gradeLevels.find(
            (g) =>
              g.name.toLowerCase() === requestedClass ||
              g.name.toLowerCase().replace(/^class\s*/i, "") ===
                requestedClass.replace(/^class\s*/i, "")
          )
        : defaultGrade;

      if (!matchedGrade || matchedGrade.sections.length === 0) {
        matchedGrade = defaultGrade;
      }

      const requestedSection = (record.sectionName || "").trim().toLowerCase();
      let matchedSection = requestedSection
        ? matchedGrade.sections.find(
            (sec) =>
              sec.name.toLowerCase() === requestedSection ||
              sec.name.toLowerCase().replace(/^section\s*/i, "") ===
                requestedSection.replace(/^section\s*/i, "")
          )
        : matchedGrade.sections[0];

      if (!matchedSection) {
        matchedSection = matchedGrade.sections[0];
      }

      const phone = record.phone || null;
      const fatherName = record.fatherName || null;
      const fatherPhone = record.fatherPhone || null;
      const fatherOccupation = record.fatherOccupation || null;
      const motherName = record.motherName || null;
      const motherPhone = record.motherPhone || null;
      const motherOccupation = record.motherOccupation || null;
      const guardianName = record.guardianName || fatherName || motherName || null;
      const guardianPhone = record.guardianPhone || fatherPhone || motherPhone || phone || null;
      const guardianRelation = record.guardianRelation || null;
      const address = record.address || null;
      const gender = normalizeGender(record.gender);
      const bloodGroup = normalizeBloodGroup(record.bloodGroup);
      const dob = parseOptionalDate(record.dateOfBirth, new Date("2012-01-01"));
      const admDate = parseOptionalDate(record.admissionDate, new Date());
      const religion = record.religion || null;
      const isActive = parseIsActive(record.isActive);

      try {
        const existingStudent = await prisma.studentProfile.findFirst({
          where: {
            tenantId,
            OR: [
              ...(record.admissionNumber ? [{ admissionNumber: record.admissionNumber }] : []),
              { user: { email } },
            ],
          },
          include: { user: true, parent: true },
        });

        if (existingStudent) {
          await prisma.$transaction(async (tx) => {
            await tx.user.update({
              where: { id: existingStudent.userId },
              data: {
                name: fullName,
                ...(phone !== null ? { phone } : {}),
                isActive,
              },
            });

            if (existingStudent.parentId) {
              await tx.parentProfile.update({
                where: { id: existingStudent.parentId },
                data: {
                  ...(fatherName !== null ? { fatherName } : {}),
                  ...(fatherPhone !== null ? { fatherPhone } : {}),
                  ...(fatherOccupation !== null ? { fatherOccupation } : {}),
                  ...(motherName !== null ? { motherName } : {}),
                  ...(motherPhone !== null ? { motherPhone } : {}),
                  ...(motherOccupation !== null ? { motherOccupation } : {}),
                  ...(guardianName !== null ? { guardianName } : {}),
                  ...(guardianPhone !== null ? { guardianPhone } : {}),
                  ...(guardianRelation !== null ? { guardianRelation } : {}),
                  ...(address !== null ? { residentialAddress: address } : {}),
                },
              });
            }

            await tx.studentProfile.update({
              where: { id: existingStudent.id },
              data: {
                ...(record.rollNumber ? { rollNumber: record.rollNumber } : {}),
                gender,
                dateOfBirth: dob,
                admissionDate: admDate,
                bloodGroup,
                ...(religion !== null ? { religion } : {}),
                ...(address !== null ? { address } : {}),
                gradeLevelId: matchedGrade.id,
                sectionId: matchedSection.id,
              },
            });
          });
          updatedCount += 1;
          continue;
        }

        // Check if email already exists under a non-student role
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

        admSequence += 1;
        const admissionNumber =
          record.admissionNumber ||
          `ADM-${currentYear}-${String(1001 + admSequence).padStart(4, "0")}`;

        const gradeRolls = rollsByGrade.get(matchedGrade.id) || [];
        const rollNumber = record.rollNumber || computeNextClassRoll(gradeRolls);
        gradeRolls.push({ rollNumber });
        rollsByGrade.set(matchedGrade.id, gradeRolls);

        await prisma.$transaction(async (tx) => {
          let parentId: string | undefined;
          if (
            fatherName ||
            motherName ||
            fatherPhone ||
            motherPhone ||
            guardianName ||
            guardianPhone
          ) {
            const parentEmail = `parent.${admissionNumber.toLowerCase()}.${Date.now()}.${idx}@ideal.edu`;
            const parentUser = await tx.user.create({
              data: {
                name: guardianName || fatherName || motherName || `${fullName}'s Guardian`,
                email: parentEmail,
                phone: guardianPhone || phone,
                role: "PARENT",
                tenantId,
                passwordHash: defaultPasswordHash,
                parentProfile: {
                  create: {
                    tenantId,
                    fatherName,
                    fatherPhone,
                    fatherOccupation,
                    motherName,
                    motherPhone,
                    motherOccupation,
                    guardianName,
                    guardianPhone,
                    guardianRelation,
                    residentialAddress: address,
                  },
                },
              },
              include: { parentProfile: true },
            });
            parentId = parentUser.parentProfile?.id;
          }

          await tx.studentProfile.create({
            data: {
              admissionNumber,
              rollNumber,
              gender,
              dateOfBirth: dob,
              admissionDate: admDate,
              bloodGroup,
              religion,
              address,
              gradeLevel: { connect: { id: matchedGrade.id } },
              section: { connect: { id: matchedSection.id } },
              tenant: { connect: { id: tenantId } },
              ...(parentId ? { parent: { connect: { id: parentId } } } : {}),
              user: {
                create: {
                  name: fullName,
                  email,
                  phone: phone || fatherPhone || null,
                  role: "STUDENT",
                  tenantId,
                  isActive,
                  passwordHash: defaultPasswordHash,
                  isDefaultPassword: true,
                },
              },
            },
          });
        });

        createdCount += 1;
      } catch (rowError) {
        errors.push({
          row: rowNum,
          email,
          reason: rowError instanceof Error ? rowError.message : "Failed to persist student row.",
        });
      }
    }

    await createAuditLog({
      tenantId,
      actorId: actor.actorId,
      actorName: actor.actorName,
      actorRole: actor.actorRole,
      action: "CREATE",
      module: "STUDENTS",
      entityType: "StudentProfile",
      severity: "WARNING",
      summary: `Imported admissions CSV: ${createdCount} enrolled, ${updatedCount} updated, ${errors.length} skipped`,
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
            ? errors[0]?.reason || "No student records were imported from the CSV."
            : `CSV import complete: ${createdCount} enrolled, ${updatedCount} updated${
                errors.length > 0 ? `, ${errors.length} skipped` : ""
              }!`,
      },
      { status: createdCount > 0 || updatedCount > 0 ? 200 : 400 }
    );
  } catch (error) {
    console.error("POST /api/students/import error:", error);
    return NextResponse.json(
      { success: false, message: "Failed to import student admissions", error: String(error) },
      { status: 500 }
    );
  }
}
