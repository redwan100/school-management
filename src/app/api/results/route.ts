import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { resolveTenantId } from "@/lib/tenantHelper";
import { getCallerStudentScope } from "@/lib/student-scope";
import {
  calculateGradeFromPercentage,
  calculateOverallGradeFromSubjects,
} from "@/lib/grading";
import { Prisma } from "@/generated/prisma/client";
import { createAuditLog, resolveAuditActor } from "@/lib/audit";

export const dynamic = "force-dynamic";

interface SubjectMarkPayload {
  examScheduleId?: string;
  subjectName?: string;
  subjectCode?: string;
  maxMarks?: number;
  marksObtained?: number | string;
}

async function upsertSubjectMarks(
  {
    examGroupId,
    studentId,
    tenantId,
    subjectMarks,
  }: {
    examGroupId: string;
    studentId: string;
    tenantId: string;
    subjectMarks: SubjectMarkPayload[];
  },
  db: Prisma.TransactionClient = prisma as unknown as Prisma.TransactionClient
) {
  if (!Array.isArray(subjectMarks) || subjectMarks.length === 0) return;

  const [student, examGroup] = await Promise.all([
    db.studentProfile.findUnique({
      where: { id: studentId },
      select: { gradeLevelId: true },
    }),
    db.examGroup.findUnique({
      where: { id: examGroupId },
      select: { startDate: true },
    }),
  ]);

  for (const item of subjectMarks) {
    if (item.marksObtained === "" || item.marksObtained === undefined || item.marksObtained === null) {
      continue;
    }

    const score = Number(item.marksObtained);
    if (!Number.isFinite(score)) continue;

    let scheduleId = item.examScheduleId || "";
    let maxMarks = Number(item.maxMarks || 100);

    if (scheduleId) {
      const existingSchedule = await db.examSchedule.findUnique({
        where: { id: scheduleId },
        select: { totalMarks: true },
      });
      if (existingSchedule) {
        maxMarks = Number(existingSchedule.totalMarks || 100);
      }
    } else if (item.subjectName?.trim() && student?.gradeLevelId) {
      const cleanName = item.subjectName.trim();
      const rawCode =
        item.subjectCode?.trim() ||
        cleanName
          .toUpperCase()
          .replace(/[^A-Z0-9]/g, "")
          .slice(0, 4) +
          "-" +
          Math.floor(100 + Math.random() * 900);

      let subject = await db.subject.findFirst({
        where: {
          tenantId,
          gradeLevelId: student.gradeLevelId,
          OR: [{ name: { equals: cleanName, mode: "insensitive" } }, { code: rawCode }],
        },
      });

      if (!subject) {
        subject = await db.subject.create({
          data: {
            name: cleanName,
            code: rawCode,
            gradeLevelId: student.gradeLevelId,
            tenantId,
          },
        });
      }

      const schedule = await db.examSchedule.upsert({
        where: {
          examGroupId_gradeLevelId_subjectId: {
            examGroupId,
            gradeLevelId: student.gradeLevelId,
            subjectId: subject.id,
          },
        },
        update: {},
        create: {
          examGroupId,
          gradeLevelId: student.gradeLevelId,
          subjectId: subject.id,
          examDate: examGroup?.startDate || new Date(),
          startTime: "10:00 AM",
          durationMinutes: 120,
          totalMarks: maxMarks > 0 ? maxMarks : 100,
          passMarks: Math.round((maxMarks > 0 ? maxMarks : 100) * 0.33),
          tenantId,
        },
      });

      scheduleId = schedule.id;
      maxMarks = Number(schedule.totalMarks || 100);
    }

    if (!scheduleId) continue;

    const pct = maxMarks > 0 ? (score / maxMarks) * 100 : score;
    const graded = calculateGradeFromPercentage(pct);

    await db.examMark.upsert({
      where: {
        examScheduleId_studentId: {
          examScheduleId: scheduleId,
          studentId,
        },
      },
      update: {
        marksObtained: score,
        gradeLetter: graded.letterGrade,
        gradePoint: graded.gradePoint,
      },
      create: {
        examScheduleId: scheduleId,
        studentId,
        marksObtained: score,
        gradeLetter: graded.letterGrade,
        gradePoint: graded.gradePoint,
        tenantId,
      },
    });
  }
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const tenantParam = searchParams.get("tenantId");
    const examGroupId = searchParams.get("examGroupId");
    const studentId = searchParams.get("studentId");
    const email = searchParams.get("email");

    const tenantId = await resolveTenantId(tenantParam);
    const scope = await getCallerStudentScope(request, tenantId);

    const where: any = {};
    if (tenantId) where.tenantId = tenantId;
    if (examGroupId) where.examGroupId = examGroupId;
    if (scope.isScoped) {
      where.studentId = { in: scope.studentIds };
      where.isFinalized = true;
    } else {
      if (studentId) where.studentId = studentId;
      if (email) {
        where.student = { user: { email } };
      }
    }

    const [reportCards, examGroups, subjects, classes] = await Promise.all([
      prisma.reportCard.findMany({
        where,
        include: {
          examGroup: {
            select: {
              id: true,
              name: true,
              startDate: true,
              endDate: true,
              isPublished: true,
            },
          },
          student: {
            include: {
              user: { select: { id: true, name: true, email: true } },
              gradeLevel: { select: { id: true, name: true } },
              section: { select: { id: true, name: true } },
              examMarks: {
                include: {
                  examSchedule: {
                    include: {
                      subject: { select: { id: true, name: true, code: true } },
                    },
                  },
                },
              },
            },
          },
        },
        orderBy: [{ createdAt: "desc" }],
      }),
      prisma.examGroup.findMany({
        where: tenantId ? { tenantId } : {},
        include: {
          schedules: {
            ...(scope.isScoped ? { where: { gradeLevelId: { in: scope.gradeLevelIds } } } : {}),
            include: {
              subject: { select: { id: true, name: true, code: true } },
              gradeLevel: { select: { id: true, name: true } },
            },
          },
        },
        orderBy: { startDate: "desc" },
      }),
      prisma.subject.findMany({
        where: {
          ...(tenantId ? { tenantId } : {}),
          ...(scope.isScoped ? { gradeLevelId: { in: scope.gradeLevelIds } } : {}),
        },
        select: { id: true, name: true, code: true, gradeLevelId: true },
        orderBy: { name: "asc" },
      }),
      prisma.gradeLevel.findMany({
        where: {
          ...(tenantId ? { tenantId } : {}),
          ...(scope.isScoped ? { id: { in: scope.gradeLevelIds } } : {}),
        },
        select: { id: true, name: true, orderIndex: true },
        orderBy: { orderIndex: "asc" },
      }),
    ]);

    return NextResponse.json({
      success: true,
      data: reportCards,
      examGroups,
      subjects,
      classes,
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Failed to fetch result sheets", error: String(error) },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const {
      examGroupId,
      studentId,
      totalMarks,
      gpa,
      letterGrade,
      meritRank,
      attendanceRatio,
      remarks,
      isFinalized,
      subjectMarks,
      tenantId: rawTenantId,
    } = body;

    if (!examGroupId || !studentId) {
      return NextResponse.json(
        { success: false, message: "Exam session and Student are required." },
        { status: 400 }
      );
    }

    const tenantId = await resolveTenantId(rawTenantId);

    const validStudent = await prisma.studentProfile.findFirst({
      where: { id: studentId, tenantId },
      select: { id: true, gradeLevelId: true },
    });

    if (!validStudent) {
      return NextResponse.json(
        {
          success: false,
          message: "Cannot create result sheet: no enrolled student found for the selected class.",
        },
        { status: 400 }
      );
    }

    const existing = await prisma.reportCard.findUnique({
      where: {
        examGroupId_studentId: { examGroupId, studentId },
      },
    });

    if (existing) {
      return NextResponse.json(
        {
          success: false,
          message: "A result sheet already exists for this student in the selected exam. Please edit the existing record.",
        },
        { status: 409 }
      );
    }

    if (Array.isArray(subjectMarks) && subjectMarks.length > 0) {
      await upsertSubjectMarks({ examGroupId, studentId, tenantId, subjectMarks });
    }

    let resolvedTotalMarks = totalMarks !== undefined && totalMarks !== "" ? Number(totalMarks) : null;
    let resolvedGpa = gpa !== undefined && gpa !== "" ? Number(gpa) : null;
    let resolvedLetter = letterGrade || "";

    if (resolvedTotalMarks === null || resolvedGpa === null || !resolvedLetter) {
      const recordedMarks = await prisma.examMark.findMany({
        where: {
          studentId,
          examSchedule: { examGroupId },
        },
        include: { examSchedule: { select: { totalMarks: true } } },
      });
      const computed = calculateOverallGradeFromSubjects(
        recordedMarks.map((m) => ({
          obtained: Number(m.marksObtained),
          max: Number(m.examSchedule?.totalMarks || 100),
        }))
      );

      if (resolvedTotalMarks === null) resolvedTotalMarks = computed.totalMarks;
      if (resolvedGpa === null) resolvedGpa = computed.gpa;
      if (!resolvedLetter) resolvedLetter = computed.letterGrade;
    }

    const created = await prisma.reportCard.create({
      data: {
        examGroupId,
        studentId,
        totalMarks: resolvedTotalMarks,
        gpa: resolvedGpa,
        letterGrade: resolvedLetter,
        meritRank: meritRank !== undefined && meritRank !== "" ? Number(meritRank) : null,
        attendanceRatio: attendanceRatio || null,
        remarks: remarks || null,
        isFinalized: Boolean(isFinalized),
        tenantId,
      },
      include: {
        examGroup: { select: { id: true, name: true } },
        student: {
          include: {
            user: { select: { name: true, email: true } },
            gradeLevel: { select: { name: true } },
            section: { select: { name: true } },
          },
        },
      },
    });

    return NextResponse.json(
      { success: true, data: created, message: "Result sheet created successfully!" },
      { status: 201 }
    );
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Failed to create result sheet", error: String(error) },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await request.json();
    const {
      id,
      totalMarks,
      gpa,
      letterGrade,
      meritRank,
      attendanceRatio,
      remarks,
      isFinalized,
      subjectMarks,
      tenantId: rawTenantId,
    } = body;

    if (!id) {
      return NextResponse.json(
        { success: false, message: "Result sheet ID is required" },
        { status: 400 }
      );
    }

    const existing = await prisma.reportCard.findUnique({
      where: { id },
      include: {
        examGroup: { select: { name: true, isPublished: true } },
        student: {
          select: {
            rollNumber: true,
            user: { select: { name: true } },
            examMarks: {
              include: { examSchedule: { include: { subject: { select: { name: true } } } } },
            },
          },
        },
      },
    });
    if (!existing) {
      return NextResponse.json(
        { success: false, message: "Result sheet not found" },
        { status: 404 }
      );
    }

    const tenantId = await resolveTenantId(rawTenantId || existing.tenantId);
    const actor = await resolveAuditActor(request);

    const beforeSubjectMarksMap = Object.fromEntries(
      existing.student.examMarks
        .filter((m) => m.examSchedule?.examGroupId === existing.examGroupId)
        .map((m) => [m.examSchedule?.subject?.name || m.examScheduleId, Number(m.marksObtained)])
    );

    const beforeSnapshot: Record<string, unknown> = {
      totalMarks: existing.totalMarks !== null ? Number(existing.totalMarks) : null,
      gpa: existing.gpa !== null ? Number(existing.gpa) : null,
      letterGrade: existing.letterGrade,
      meritRank: existing.meritRank,
      attendanceRatio: existing.attendanceRatio,
      remarks: existing.remarks,
      isFinalized: existing.isFinalized,
      subjectMarks: beforeSubjectMarksMap,
    };

    const updateData: any = {};
    if (totalMarks !== undefined && totalMarks !== "") updateData.totalMarks = Number(totalMarks);
    if (gpa !== undefined && gpa !== "") updateData.gpa = Number(gpa);
    if (letterGrade !== undefined && letterGrade !== "") updateData.letterGrade = letterGrade;
    if (meritRank !== undefined) {
      updateData.meritRank = meritRank === "" || meritRank === null ? null : Number(meritRank);
    }
    if (attendanceRatio !== undefined) updateData.attendanceRatio = attendanceRatio || null;
    if (remarks !== undefined) updateData.remarks = remarks || null;
    if (isFinalized !== undefined) updateData.isFinalized = Boolean(isFinalized);

    const updated = await prisma.$transaction(async (tx) => {
      if (Array.isArray(subjectMarks) && subjectMarks.length > 0) {
        await upsertSubjectMarks(
          {
            examGroupId: existing.examGroupId,
            studentId: existing.studentId,
            tenantId,
            subjectMarks,
          },
          tx
        );
      }

      const nextCard = await tx.reportCard.update({
        where: { id },
        data: updateData,
        include: {
          examGroup: { select: { id: true, name: true } },
          student: {
            include: {
              user: { select: { name: true, email: true } },
              gradeLevel: { select: { name: true } },
              section: { select: { name: true } },
              examMarks: {
                include: { examSchedule: { include: { subject: { select: { name: true } } } } },
              },
            },
          },
        },
      });

      const afterSubjectMarksMap = Object.fromEntries(
        nextCard.student.examMarks
          .filter((m) => m.examSchedule?.examGroupId === existing.examGroupId)
          .map((m) => [m.examSchedule?.subject?.name || m.examScheduleId, Number(m.marksObtained)])
      );

      const afterSnapshot: Record<string, unknown> = {
        totalMarks: nextCard.totalMarks !== null ? Number(nextCard.totalMarks) : null,
        gpa: nextCard.gpa !== null ? Number(nextCard.gpa) : null,
        letterGrade: nextCard.letterGrade,
        meritRank: nextCard.meritRank,
        attendanceRatio: nextCard.attendanceRatio,
        remarks: nextCard.remarks,
        isFinalized: nextCard.isFinalized,
        subjectMarks: afterSubjectMarksMap,
      };

      const studentLabel = `${nextCard.student?.user?.name || "Student"}${
        existing.student?.rollNumber ? ` (Roll #${existing.student.rollNumber})` : ""
      }`;

      await createAuditLog(
        {
          tenantId,
          actorId: actor.actorId,
          actorName: actor.actorName,
          actorRole: actor.actorRole,
          action: "UPDATE",
          module: "EXAMS",
          entityType: "ReportCard",
          entityId: id,
          severity: "CRITICAL",
          summary: `Modified ${existing.examGroup?.name || "Exam"} marks/result for ${studentLabel}${
            existing.isFinalized || existing.examGroup?.isPublished ? " (Published/Finalized)" : ""
          }`,
          before: beforeSnapshot,
          after: afterSnapshot,
          request,
        },
        tx
      );

      return nextCard;
    });

    return NextResponse.json({
      success: true,
      data: updated,
      message: "Result sheet updated successfully!",
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Failed to update result sheet", error: String(error) },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    let id = searchParams.get("id");

    if (!id) {
      try {
        const body = await request.json();
        id = body?.id;
      } catch {
        // Ignore empty body
      }
    }

    if (!id) {
      return NextResponse.json(
        { success: false, message: "Result sheet ID is required" },
        { status: 400 }
      );
    }

    const existing = await prisma.reportCard.findUnique({
      where: { id },
      include: {
        examGroup: { select: { name: true } },
        student: {
          select: { rollNumber: true, user: { select: { name: true } } },
        },
      },
    });

    if (!existing) {
      return NextResponse.json(
        { success: false, message: "Result sheet not found" },
        { status: 404 }
      );
    }

    const actor = await resolveAuditActor(request);

    await prisma.$transaction(async (tx) => {
      await tx.reportCard.delete({ where: { id } });

      await createAuditLog(
        {
          tenantId: existing.tenantId,
          actorId: actor.actorId,
          actorName: actor.actorName,
          actorRole: actor.actorRole,
          action: "DELETE",
          module: "EXAMS",
          entityType: "ReportCard",
          entityId: id,
          severity: "CRITICAL",
          summary: `Deleted ${existing.examGroup?.name || "Exam"} result sheet for ${
            existing.student?.user?.name || "Student"
          }${existing.student?.rollNumber ? ` (Roll #${existing.student.rollNumber})` : ""}`,
          oldValues: {
            totalMarks: existing.totalMarks !== null ? Number(existing.totalMarks) : null,
            gpa: existing.gpa !== null ? Number(existing.gpa) : null,
            letterGrade: existing.letterGrade,
            isFinalized: existing.isFinalized,
          },
          request,
        },
        tx
      );
    });

    return NextResponse.json({
      success: true,
      message: "Result sheet deleted successfully!",
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Failed to delete result sheet", error: String(error) },
      { status: 500 }
    );
  }
}
