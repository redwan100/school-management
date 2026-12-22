import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { resolveTenantId } from "@/lib/tenantHelper";
import { createAuditLog, resolveAuditActor } from "@/lib/audit";
import { parseCsvRows } from "@/lib/csv";
import {
  calculateGradeFromPercentage,
  calculateOverallGradeFromSubjects,
} from "@/lib/grading";

export const dynamic = "force-dynamic";

const HEADER_ALIASES: Record<string, string> = {
  examgroupname: "examGroupName",
  examname: "examGroupName",
  examsession: "examGroupName",
  session: "examGroupName",
  exam: "examGroupName",
  classname: "className",
  class: "className",
  gradelevel: "className",
  sectionname: "sectionName",
  section: "sectionName",
  rollnumber: "rollNumber",
  rollno: "rollNumber",
  roll: "rollNumber",
  admissionnumber: "admissionNumber",
  admissionno: "admissionNumber",
  admissionid: "admissionNumber",
  studentname: "studentName",
  name: "studentName",
  studentemail: "studentEmail",
  email: "studentEmail",
  subjectcode: "subjectCode",
  code: "subjectCode",
  subjectname: "subjectName",
  subject: "subjectName",
  maxmarks: "maxMarks",
  totalmarks: "maxMarks",
  fullmarks: "maxMarks",
  marksobtained: "marksObtained",
  marks: "marksObtained",
  score: "marksObtained",
  obtained: "marksObtained",
  remarks: "remarks",
  note: "remarks",
};

function normalizeHeaderKey(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9]/g, "").toLowerCase();
  return HEADER_ALIASES[cleaned] || raw.trim();
}

export async function POST(request: Request) {
  try {
    const actor = await resolveAuditActor(request);
    if (
      actor.actorRole !== "SUPER_ADMIN" &&
      actor.actorRole !== "SCHOOL_ADMIN" &&
      actor.actorRole !== "TEACHER"
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Forbidden: Only faculty or administrators can import exam marks.",
        },
        { status: 403 }
      );
    }

    const contentType = request.headers.get("content-type") || "";
    let csvText = "";
    let rawTenantId: string | null = null;
    let fallbackExamGroupId = "";

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const file = formData.get("file");
      const tenantField = formData.get("tenantId");
      const examGroupField = formData.get("examGroupId");
      rawTenantId = typeof tenantField === "string" ? tenantField : null;
      fallbackExamGroupId = typeof examGroupField === "string" ? examGroupField.trim() : "";

      if (!file || !(file instanceof File)) {
        return NextResponse.json(
          { success: false, message: "Please upload a valid CSV file." },
          { status: 400 }
        );
      }
      csvText = await file.text();
    } else {
      const body = await request.json();
      csvText = typeof body?.csvText === "string" ? body.csvText : "";
      rawTenantId = typeof body?.tenantId === "string" ? body.tenantId : null;
      fallbackExamGroupId =
        typeof body?.examGroupId === "string" ? body.examGroupId.trim() : "";
    }

    if (!csvText.trim()) {
      return NextResponse.json(
        { success: false, message: "CSV file is empty." },
        { status: 400 }
      );
    }

    const rows = parseCsvRows(csvText);
    if (rows.length < 2) {
      return NextResponse.json(
        {
          success: false,
          message: "CSV must include a header row and at least 1 mark record row.",
        },
        { status: 400 }
      );
    }

    const tenantId = await resolveTenantId(rawTenantId);
    const headers = rows[0].map(normalizeHeaderKey);
    const dataRows = rows.slice(1);

    const [students, examGroups, subjects] = await Promise.all([
      prisma.studentProfile.findMany({
        where: { tenantId },
        include: {
          user: { select: { name: true, email: true } },
          gradeLevel: { select: { id: true, name: true } },
        },
      }),
      prisma.examGroup.findMany({
        where: { tenantId },
        orderBy: { startDate: "desc" },
      }),
      prisma.subject.findMany({
        where: { tenantId },
      }),
    ]);

    const studentByAdmission = new Map<string, (typeof students)[number]>();
    const studentByEmail = new Map<string, (typeof students)[number]>();
    const studentByClassRoll = new Map<string, (typeof students)[number]>();
    for (const st of students) {
      if (st.admissionNumber) {
        studentByAdmission.set(st.admissionNumber.trim().toLowerCase(), st);
      }
      if (st.user?.email) {
        studentByEmail.set(st.user.email.trim().toLowerCase(), st);
      }
      if (st.gradeLevel?.name && st.rollNumber) {
        studentByClassRoll.set(
          `${st.gradeLevel.name.trim().toLowerCase()}::${st.rollNumber.trim().toLowerCase()}`,
          st
        );
      }
    }

    const examByName = new Map<string, (typeof examGroups)[number]>();
    const examById = new Map<string, (typeof examGroups)[number]>();
    for (const eg of examGroups) {
      examByName.set(eg.name.trim().toLowerCase(), eg);
      examById.set(eg.id, eg);
    }

    const fallbackExamGroup =
      (fallbackExamGroupId ? examById.get(fallbackExamGroupId) : null) || examGroups[0] || null;

    let createdCount = 0;
    let updatedCount = 0;
    let skippedCount = 0;
    const errors: Array<{ row: number; student?: string; reason: string }> = [];
    const affectedReportPairs = new Set<string>();

    for (let idx = 0; idx < dataRows.length; idx += 1) {
      const lineNum = idx + 2;
      const cells = dataRows[idx];
      const record: Record<string, string> = {};
      headers.forEach((key, colIdx) => {
        record[key] = (cells[colIdx] ?? "").trim();
      });

      const adm = record.admissionNumber || "";
      const email = record.studentEmail || "";
      const clsName = record.className || "";
      const roll = record.rollNumber || "";
      const subCode = record.subjectCode || "";
      const subName = record.subjectName || "";
      const rawMarks = record.marksObtained;

      if (!rawMarks || rawMarks === "") {
        skippedCount += 1;
        errors.push({ row: lineNum, student: adm || email || roll, reason: "Missing marksObtained value." });
        continue;
      }

      const obtained = Number(rawMarks);
      if (!Number.isFinite(obtained) || obtained < 0) {
        skippedCount += 1;
        errors.push({ row: lineNum, student: adm || email || roll, reason: `Invalid marksObtained "${rawMarks}".` });
        continue;
      }

      const student =
        (adm ? studentByAdmission.get(adm.toLowerCase()) : undefined) ||
        (email ? studentByEmail.get(email.toLowerCase()) : undefined) ||
        (clsName && roll
          ? studentByClassRoll.get(`${clsName.toLowerCase()}::${roll.toLowerCase()}`)
          : undefined);

      if (!student) {
        skippedCount += 1;
        errors.push({
          row: lineNum,
          student: record.studentName || adm || email || roll || "Unknown",
          reason: "Student not found (match by admissionNumber, studentEmail, or className + rollNumber).",
        });
        continue;
      }

      let examGroup = record.examGroupName
        ? examByName.get(record.examGroupName.toLowerCase())
        : fallbackExamGroup;

      if (!examGroup && record.examGroupName) {
        let academicYear = await prisma.academicYear.findFirst({
          where: { tenantId },
          orderBy: { startDate: "desc" },
        });
        if (!academicYear) {
          const yearNow = new Date().getFullYear();
          academicYear = await prisma.academicYear.create({
            data: {
              name: `${yearNow}-${yearNow + 1}`,
              startDate: new Date(`${yearNow}-01-01`),
              endDate: new Date(`${yearNow}-12-31`),
              isCurrent: true,
              tenantId,
            },
          });
        }
        examGroup = await prisma.examGroup.create({
          data: {
            name: record.examGroupName,
            academicYearId: academicYear.id,
            startDate: new Date(),
            endDate: new Date(),
            isPublished: false,
            tenantId,
          },
        });
        examByName.set(examGroup.name.toLowerCase(), examGroup);
        examById.set(examGroup.id, examGroup);
      }

      if (!examGroup) {
        skippedCount += 1;
        errors.push({
          row: lineNum,
          student: student.user?.name || adm,
          reason: "No exam session found or specified (examGroupName).",
        });
        continue;
      }

      if (!subCode && !subName) {
        skippedCount += 1;
        errors.push({
          row: lineNum,
          student: student.user?.name || adm,
          reason: "Subject name or subject code is required.",
        });
        continue;
      }

      let subject = subjects.find(
        (s) =>
          s.gradeLevelId === student.gradeLevelId &&
          ((subCode && s.code.toLowerCase() === subCode.toLowerCase()) ||
            (subName && s.name.toLowerCase() === subName.toLowerCase()))
      );

      if (!subject) {
        const cleanSubName = subName || subCode;
        const cleanSubCode = (
          subCode ||
          cleanSubName
            .toUpperCase()
            .replace(/[^A-Z0-9]/g, "")
            .slice(0, 4) + "-101"
        ).toUpperCase();

        subject = await prisma.subject.create({
          data: {
            name: cleanSubName,
            code: cleanSubCode,
            gradeLevelId: student.gradeLevelId,
            tenantId,
          },
        });
        subjects.push(subject);
      }

      const requestedMax = Number(record.maxMarks);
      const safeMax =
        Number.isFinite(requestedMax) && requestedMax > 0 ? requestedMax : 100;

      const schedule = await prisma.examSchedule.upsert({
        where: {
          examGroupId_gradeLevelId_subjectId: {
            examGroupId: examGroup.id,
            gradeLevelId: student.gradeLevelId,
            subjectId: subject.id,
          },
        },
        update: Number.isFinite(requestedMax) && requestedMax > 0 ? { totalMarks: safeMax } : {},
        create: {
          examGroupId: examGroup.id,
          gradeLevelId: student.gradeLevelId,
          subjectId: subject.id,
          examDate: examGroup.startDate || new Date(),
          startTime: "10:00 AM",
          durationMinutes: 120,
          totalMarks: safeMax,
          passMarks: Math.round(safeMax * 0.33),
          tenantId,
        },
      });

      const effectiveMax = Number(schedule.totalMarks || safeMax || 100);
      if (obtained > effectiveMax) {
        skippedCount += 1;
        errors.push({
          row: lineNum,
          student: student.user?.name || adm,
          reason: `marksObtained (${obtained}) exceeds schedule maxMarks (${effectiveMax}).`,
        });
        continue;
      }

      const pct = effectiveMax > 0 ? (obtained / effectiveMax) * 100 : obtained;
      const graded = calculateGradeFromPercentage(pct);

      const existingMark = await prisma.examMark.findUnique({
        where: {
          examScheduleId_studentId: {
            examScheduleId: schedule.id,
            studentId: student.id,
          },
        },
        select: { id: true },
      });

      await prisma.examMark.upsert({
        where: {
          examScheduleId_studentId: {
            examScheduleId: schedule.id,
            studentId: student.id,
          },
        },
        update: {
          marksObtained: obtained,
          gradeLetter: graded.letterGrade,
          gradePoint: graded.gradePoint,
          remarks: record.remarks || null,
        },
        create: {
          examScheduleId: schedule.id,
          studentId: student.id,
          marksObtained: obtained,
          gradeLetter: graded.letterGrade,
          gradePoint: graded.gradePoint,
          remarks: record.remarks || null,
          tenantId,
        },
      });

      if (existingMark) updatedCount += 1;
      else createdCount += 1;

      affectedReportPairs.add(`${examGroup.id}::${student.id}`);
    }

    // Recalculate ReportCard totals for all affected students
    let affectedReportCards = 0;
    for (const pair of affectedReportPairs) {
      const [egId, stId] = pair.split("::");
      const studentMarks = await prisma.examMark.findMany({
        where: {
          studentId: stId,
          examSchedule: { examGroupId: egId },
        },
        include: {
          examSchedule: { select: { totalMarks: true } },
        },
      });
      if (studentMarks.length === 0) continue;

      const summary = calculateOverallGradeFromSubjects(
        studentMarks.map((m) => ({
          obtained: Number(m.marksObtained || 0),
          max: Number(m.examSchedule?.totalMarks || 100),
        }))
      );

      await prisma.reportCard.upsert({
        where: {
          examGroupId_studentId: { examGroupId: egId, studentId: stId },
        },
        update: {
          totalMarks: summary.totalMarks,
          gpa: summary.gpa,
          letterGrade: summary.letterGrade,
          remarks:
            summary.letterGrade === "F"
              ? "Requires academic improvement in failed subject(s)."
              : "Merit evaluation recorded.",
        },
        create: {
          examGroupId: egId,
          studentId: stId,
          totalMarks: summary.totalMarks,
          gpa: summary.gpa,
          letterGrade: summary.letterGrade,
          remarks:
            summary.letterGrade === "F"
              ? "Requires academic improvement in failed subject(s)."
              : "Merit evaluation recorded.",
          tenantId,
        },
      });
      affectedReportCards += 1;
    }

    await createAuditLog({
      tenantId: tenantId || actor.tenantId,
      actorId: actor.actorId,
      actorName: actor.actorName,
      actorRole: actor.actorRole,
      action: "CREATE",
      module: "EXAMS",
      entityType: "ExamMark",
      severity: "WARNING",
      summary: `Imported CSV exam marks: ${createdCount} created, ${updatedCount} updated, ${skippedCount} skipped`,
      newValues: {
        totalRows: dataRows.length,
        createdCount,
        updatedCount,
        skippedCount,
        affectedReportCards,
      },
      request,
    });

    return NextResponse.json(
      {
        success: true,
        message: `Imported ${createdCount + updatedCount} mark(s) (${createdCount} new, ${updatedCount} updated${skippedCount ? `, ${skippedCount} skipped` : ""}).`,
        data: {
          totalRows: dataRows.length,
          createdCount,
          updatedCount,
          skippedCount,
          affectedReportCards,
          errors,
        },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("POST /api/exams/import error:", error);
    return NextResponse.json(
      { success: false, message: "Failed to import exam marks CSV", error: String(error) },
      { status: 500 }
    );
  }
}
