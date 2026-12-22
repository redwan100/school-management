import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { resolveTenantId } from "@/lib/tenantHelper";
import { getCallerStudentScope } from "@/lib/student-scope";
import { createAuditLog, resolveAuditActor } from "@/lib/audit";
import { buildCsvDocument } from "@/lib/csv";

export const dynamic = "force-dynamic";

export const EXAM_MARKS_CSV_HEADERS = [
  "examGroupName",
  "className",
  "sectionName",
  "rollNumber",
  "admissionNumber",
  "studentName",
  "studentEmail",
  "subjectCode",
  "subjectName",
  "maxMarks",
  "marksObtained",
  "percentage",
  "gradeLetter",
  "gradePoint",
  "remarks",
];

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const tenantParam = searchParams.get("tenantId");
    const isTemplate = searchParams.get("template") === "1";
    const gradeLevelId = (searchParams.get("gradeLevelId") || "").trim();
    const subjectSearch = (searchParams.get("subjectSearch") || "").trim().toLowerCase();
    const studentName = (searchParams.get("studentName") || "").trim().toLowerCase();
    const rollNumber = (searchParams.get("rollNumber") || "").trim().toLowerCase();
    const examGroupId = (searchParams.get("examGroupId") || "").trim();
    const studentId = (searchParams.get("studentId") || "").trim();

    const tenantId = await resolveTenantId(tenantParam);
    const actor = await resolveAuditActor(request);
    const scope = await getCallerStudentScope(request, tenantId);

    if (isTemplate) {
      if (actor.actorRole === "STUDENT" || actor.actorRole === "PARENT") {
        return NextResponse.json(
          { success: false, message: "Forbidden: Only faculty or administrators can download import templates." },
          { status: 403 }
        );
      }

      const [firstExam, firstStudent, firstSubject] = await Promise.all([
        prisma.examGroup.findFirst({
          where: tenantId ? { tenantId } : {},
          orderBy: { startDate: "desc" },
          select: { name: true },
        }),
        prisma.studentProfile.findFirst({
          where: tenantId ? { tenantId } : {},
          include: {
            user: { select: { name: true, email: true } },
            gradeLevel: { select: { name: true } },
            section: { select: { name: true } },
          },
          orderBy: { createdAt: "desc" },
        }),
        prisma.subject.findFirst({
          where: tenantId ? { tenantId } : {},
          orderBy: { name: "asc" },
          select: { name: true, code: true },
        }),
      ]);

      const sampleRow = [
        firstExam?.name || "Annual Final Examination 2026",
        firstStudent?.gradeLevel?.name || "Class 10",
        firstStudent?.section?.name || "Section A",
        firstStudent?.rollNumber || "01",
        firstStudent?.admissionNumber || "ADM-2026-1001",
        firstStudent?.user?.name || "Ayaan Rahman",
        firstStudent?.user?.email || "ayaan.rahman@ideal.edu",
        firstSubject?.code || "MATH-10",
        firstSubject?.name || "Mathematics",
        "100",
        "88",
        "88%",
        "A+",
        "5.00",
        "Excellent performance",
      ];

      const csv = buildCsvDocument(EXAM_MARKS_CSV_HEADERS, [sampleRow]);
      return new NextResponse(csv, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="exam-marks-template.csv"`,
          "Cache-Control": "no-store",
        },
      });
    }

    const markWhere: Record<string, unknown> = {};
    if (tenantId) markWhere.tenantId = tenantId;
    if (scope.isScoped) {
      markWhere.studentId = { in: scope.studentIds };
    } else if (studentId) {
      markWhere.studentId = studentId;
    }

    const scheduleWhere: Record<string, unknown> = {};
    if (gradeLevelId && gradeLevelId !== "ALL") scheduleWhere.gradeLevelId = gradeLevelId;
    if (examGroupId) scheduleWhere.examGroupId = examGroupId;
    if (Object.keys(scheduleWhere).length > 0) {
      markWhere.examSchedule = scheduleWhere;
    }

    const rawMarks = await prisma.examMark.findMany({
      where: markWhere,
      include: {
        student: {
          include: {
            user: { select: { name: true, email: true } },
            gradeLevel: { select: { name: true, orderIndex: true } },
            section: { select: { name: true } },
          },
        },
        examSchedule: {
          include: {
            examGroup: { select: { name: true } },
            subject: { select: { name: true, code: true } },
            gradeLevel: { select: { name: true } },
          },
        },
      },
      orderBy: [{ createdAt: "desc" }],
      take: 5000,
    });

    const filtered = rawMarks.filter((m) => {
      if (subjectSearch) {
        const subName = (m.examSchedule?.subject?.name || "").toLowerCase();
        const subCode = (m.examSchedule?.subject?.code || "").toLowerCase();
        if (!subName.includes(subjectSearch) && !subCode.includes(subjectSearch)) return false;
      }
      if (studentName) {
        const sName = (m.student?.user?.name || "").toLowerCase();
        if (!sName.includes(studentName)) return false;
      }
      if (rollNumber) {
        const rNo = (m.student?.rollNumber || "").toLowerCase();
        if (!rNo.includes(rollNumber)) return false;
      }
      return true;
    });

    const rows = filtered.map((m) => {
      const maxMarks = Number(m.examSchedule?.totalMarks || 100);
      const obtained = Number(m.marksObtained || 0);
      const pct = maxMarks > 0 ? Math.min(100, Math.round((obtained / maxMarks) * 100)) : 0;
      return [
        m.examSchedule?.examGroup?.name || "Examination",
        m.student?.gradeLevel?.name || m.examSchedule?.gradeLevel?.name || "",
        m.student?.section?.name || "",
        m.student?.rollNumber || "",
        m.student?.admissionNumber || "",
        m.student?.user?.name || "Student",
        m.student?.user?.email || "",
        m.examSchedule?.subject?.code || "",
        m.examSchedule?.subject?.name || "",
        maxMarks,
        obtained,
        `${pct}%`,
        m.gradeLetter || "",
        Number(m.gradePoint || 0).toFixed(2),
        m.remarks || "",
      ];
    });

    await createAuditLog({
      tenantId: tenantId || actor.tenantId,
      actorId: actor.actorId,
      actorName: actor.actorName,
      actorRole: actor.actorRole,
      action: "EXPORT",
      module: "EXAMS",
      entityType: "ExamMark",
      severity: "INFO",
      summary: `Exported ${rows.length} student exam mark record(s) to CSV`,
      newValues: {
        exportedCount: rows.length,
        gradeLevelId: gradeLevelId || "ALL",
        examGroupId: examGroupId || "ALL",
        studentId: studentId || null,
      },
      request,
    });

    const csv = buildCsvDocument(EXAM_MARKS_CSV_HEADERS, rows);
    const stamp = new Date().toISOString().slice(0, 10);

    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="exam-marks-${stamp}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("GET /api/exams/export error:", error);
    return NextResponse.json(
      { success: false, message: "Failed to export exam marks", error: String(error) },
      { status: 500 }
    );
  }
}
