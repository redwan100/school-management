import { NextResponse } from "next/server";
import {
  assertClassAndSubjectAccess,
  generateAiLessonPlanWithQuota,
  getErrorStatusAndMessage,
  lessonPlanInputSchema,
  resolveEducationAiCaller,
} from "@/lib/ai/education-assistant";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const rawBody = await request.json();
    const input = lessonPlanInputSchema.parse(rawBody);
    const caller = await resolveEducationAiCaller(request, input.tenantId);

    const { gradeLevel, subject } = await assertClassAndSubjectAccess(
      caller,
      input.classId,
      input.subjectId
    );

    const result = await generateAiLessonPlanWithQuota({
      tenantId: caller.tenantId,
      userId: caller.userId,
      className: gradeLevel.name,
      subjectName: subject.name,
      subjectCode: subject.code,
      topic: input.topic,
      language: input.language,
      difficulty: input.difficulty,
      durationMinutes: input.durationMinutes,
      additionalNotes: input.additionalNotes,
    });

    return NextResponse.json({
      success: true,
      message: "AI lesson plan generated!",
      data: result.lessonPlan,
      meta: {
        classId: gradeLevel.id,
        className: gradeLevel.name,
        subjectId: subject.id,
        subjectName: subject.name,
        subjectCode: subject.code,
        language: input.language,
        difficulty: input.difficulty,
      },
      usage: result.usage,
      quota: result.quota,
    });
  } catch (error) {
    const err = getErrorStatusAndMessage(error);
    return NextResponse.json(
      { success: false, message: err.message, ...(err.details || {}) },
      { status: err.status }
    );
  }
}
