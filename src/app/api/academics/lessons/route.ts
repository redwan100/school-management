import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { resolveTenantId } from "@/lib/tenantHelper";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const tenantParam = searchParams.get("tenantId");
    const subjectId = searchParams.get("subjectId");
    const teacherId = searchParams.get("teacherId");

    const tenantId = await resolveTenantId(tenantParam);

    const where: any = {};
    if (tenantId) where.tenantId = tenantId;
    if (subjectId) where.subjectId = subjectId;
    if (teacherId) where.teacherId = teacherId;

    const lessonPlans = await prisma.lessonPlan.findMany({
      where,
      include: {
        subject: {
          select: {
            id: true,
            name: true,
            code: true,
            gradeLevelId: true,
            gradeLevel: { select: { id: true, name: true } },
          },
        },
        teacher: { include: { user: { select: { name: true } } } },
      },
      orderBy: { targetDate: "asc" },
    });

    return NextResponse.json({ success: true, data: lessonPlans });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Failed to fetch lesson plans", error: String(error) },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { type, lessonId, isCompleted, title, objectives, topicsCovered, targetDate, subjectId, teacherId, tenantId: rawTenantId } = body;

    const tenantId = await resolveTenantId(rawTenantId);

    // 1. Toggle completion
    if (type === "TOGGLE_COMPLETE") {
      if (!lessonId) {
        return NextResponse.json({ success: false, message: "lessonId is required" }, { status: 400 });
      }

      const updated = await prisma.lessonPlan.update({
        where: { id: lessonId },
        data: { isCompleted: isCompleted ?? true },
      });

      return NextResponse.json({ success: true, data: updated });
    }

    // 2. Default: Create Lesson Plan
    const {
      durationMinutes,
      materialsNeeded,
      timeline,
      classworkAssessment,
      homework,
      language,
      aiGenerated,
    } = body;

    if (!title) {
      return NextResponse.json({ success: false, message: "Title is required" }, { status: 400 });
    }

    let resolvedSubjectId = subjectId;
    if (!resolvedSubjectId) {
      const firstSubject = await prisma.subject.findFirst({ where: { tenantId } });
      resolvedSubjectId = firstSubject?.id;
    }

    let resolvedTeacherId = teacherId;
    if (!resolvedTeacherId) {
      const callerUserId = (request.headers.get("x-user-id") || "").trim();
      const callerEmail = (request.headers.get("x-user-email") || "").trim().toLowerCase();
      const orConds: Array<Record<string, unknown>> = [];
      if (callerUserId) orConds.push({ userId: callerUserId });
      if (callerEmail) orConds.push({ user: { email: callerEmail } });

      if (orConds.length > 0) {
        const callerStaff = await prisma.staffProfile.findFirst({
          where: { tenantId, OR: orConds },
          select: { id: true },
        });
        resolvedTeacherId = callerStaff?.id;
      }

      if (!resolvedTeacherId) {
        const firstStaff = await prisma.staffProfile.findFirst({ where: { tenantId } });
        resolvedTeacherId = firstStaff?.id;
      }
    }

    if (!resolvedSubjectId || !resolvedTeacherId) {
      return NextResponse.json({ success: false, message: "Subject and Teacher are required to plan lesson" }, { status: 400 });
    }

    const lessonPlan = await prisma.lessonPlan.create({
      data: {
        title,
        objectives: objectives || null,
        topicsCovered: topicsCovered || null,
        durationMinutes: durationMinutes ? Number(durationMinutes) : null,
        materialsNeeded: materialsNeeded ?? undefined,
        timeline: timeline ?? undefined,
        classworkAssessment: classworkAssessment || null,
        homework: homework || null,
        language: language === "BN" ? "BN" : "EN",
        aiGenerated: Boolean(aiGenerated),
        targetDate: targetDate ? new Date(targetDate) : new Date(Date.now() + 7 * 86400000),
        subjectId: resolvedSubjectId,
        teacherId: resolvedTeacherId,
        tenantId,
      },
      include: {
        subject: {
          select: {
            id: true,
            name: true,
            code: true,
            gradeLevelId: true,
            gradeLevel: { select: { id: true, name: true } },
          },
        },
        teacher: { include: { user: { select: { name: true } } } },
      },
    });

    return NextResponse.json({ success: true, data: lessonPlan, message: "Lesson plan created!" }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Failed to create lesson plan", error: String(error) },
      { status: 500 }
    );
  }
}
