import { NextResponse } from "next/server";
import {
  assertClassAndSubjectAccess,
  generateAiQuestionPaperWithQuota,
  getErrorStatusAndMessage,
  questionPaperInputSchema,
  resolveEducationAiCaller,
} from "@/lib/ai/education-assistant";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const rawBody = await request.json();
    const input = questionPaperInputSchema.parse(rawBody);
    const caller = await resolveEducationAiCaller(request, input.tenantId);

    const { gradeLevel, subject } = await assertClassAndSubjectAccess(
      caller,
      input.classId,
      input.subjectId
    );

    const marksPerType = {
      mcq: input.marksPerType?.mcq ?? 1,
      short: input.marksPerType?.short ?? 2,
      creative: input.marksPerType?.creative ?? 10,
      fillInBlanks: input.marksPerType?.fillInBlanks ?? 1,
    };

    const computedTotalMarks =
      input.counts.mcq * marksPerType.mcq +
      input.counts.short * marksPerType.short +
      input.counts.creative * marksPerType.creative +
      input.counts.fillInBlanks * marksPerType.fillInBlanks;

    const totalMarks = computedTotalMarks > 0 ? computedTotalMarks : input.totalMarks || 25;

    const result = await generateAiQuestionPaperWithQuota({
      tenantId: caller.tenantId,
      userId: caller.userId,
      className: gradeLevel.name,
      subjectName: subject.name,
      subjectCode: subject.code,
      topic: input.topic,
      language: input.language,
      difficulty: input.difficulty,
      durationMinutes: input.durationMinutes,
      counts: input.counts,
      marksPerType,
      totalMarks,
      additionalNotes: input.additionalNotes,
    });

    return NextResponse.json({
      success: true,
      message: "AI question paper generated!",
      data: result.questionPaper,
      meta: {
        classId: gradeLevel.id,
        className: gradeLevel.name,
        subjectId: subject.id,
        subjectName: subject.name,
        subjectCode: subject.code,
        language: input.language,
        difficulty: input.difficulty,
        durationMinutes: input.durationMinutes,
        totalMarks,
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
