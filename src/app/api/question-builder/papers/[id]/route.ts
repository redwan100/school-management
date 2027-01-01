import { NextResponse } from "next/server";
import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { createAuditLog } from "@/lib/audit";
import {
  getErrorStatusAndMessage,
  resolveEducationAiCaller,
  type StructuredQuestionPaper,
} from "@/lib/ai/education-assistant";
import { questionPaperDocumentSchema } from "@/features/question-paper-builder/schemas/paper.schema";
import {
  convertAiPaperToBuilderDocument,
  isBuilderV2Document,
} from "@/features/question-paper-builder/utils/ai-paper-adapter";

export const dynamic = "force-dynamic";

const patchBuilderPaperSchema = z.object({
  tenantId: z.string().trim().optional().nullable(),
  document: questionPaperDocumentSchema,
  status: z.enum(["DRAFT", "FINALIZED"]).optional(),
});

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const { searchParams } = new URL(request.url);
    const caller = await resolveEducationAiCaller(
      request,
      searchParams.get("tenantId")
    );

    const existing = await prisma.questionPaper.findFirst({
      where: { id, tenantId: caller.tenantId },
      include: {
        tenant: { select: { name: true, address: true, logoUrl: true } },
        gradeLevel: { select: { id: true, name: true } },
        subject: { select: { id: true, name: true, code: true } },
        createdBy: { select: { id: true, name: true, email: true, role: true } },
      },
    });

    if (!existing) {
      return NextResponse.json(
        { success: false, message: "Question paper not found." },
        { status: 404 }
      );
    }

    const rawQuestions = existing.questions as unknown;
    const doc = isBuilderV2Document(rawQuestions)
      ? {
          ...rawQuestions,
          status: existing.status,
          metadata: { ...rawQuestions.metadata, paperId: existing.id },
        }
      : convertAiPaperToBuilderDocument({
          id: existing.id,
          title: existing.title,
          topic: existing.topic,
          language: existing.language,
          difficulty: existing.difficulty,
          totalMarks: existing.totalMarks,
          durationMinutes: existing.durationMinutes,
          classId: existing.classId,
          className: existing.gradeLevel?.name || "",
          subjectId: existing.subjectId,
          subjectName: existing.subject?.name || "",
          subjectCode: existing.subject?.code || null,
          schoolName: existing.tenant?.name || "Institution Name",
          schoolAddress: existing.tenant?.address || "",
          schoolLogoUrl: existing.tenant?.logoUrl || null,
          status: existing.status,
          instructions: Array.isArray(existing.instructions)
            ? (existing.instructions as string[])
            : [],
          sections: Array.isArray(rawQuestions)
            ? (rawQuestions as StructuredQuestionPaper["sections"])
            : [],
        });

    return NextResponse.json({
      success: true,
      data: {
        id: existing.id,
        tenantId: existing.tenantId,
        createdById: existing.createdById,
        classId: existing.classId,
        subjectId: existing.subjectId,
        title: existing.title,
        topic: existing.topic,
        language: existing.language,
        difficulty: existing.difficulty,
        totalMarks: existing.totalMarks,
        durationMinutes: existing.durationMinutes,
        status: existing.status,
        createdAt: existing.createdAt.toISOString(),
        updatedAt: existing.updatedAt.toISOString(),
        gradeLevel: existing.gradeLevel,
        subject: existing.subject,
        createdBy: existing.createdBy,
        document: doc,
      },
    });
  } catch (error) {
    const err = getErrorStatusAndMessage(error);
    return NextResponse.json(
      { success: false, message: err.message },
      { status: err.status }
    );
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const rawBody = await request.json();
    const input = patchBuilderPaperSchema.parse(rawBody);
    const caller = await resolveEducationAiCaller(request, input.tenantId);

    const existing = await prisma.questionPaper.findFirst({
      where: { id, tenantId: caller.tenantId },
    });

    if (!existing) {
      return NextResponse.json(
        { success: false, message: "Question paper not found." },
        { status: 404 }
      );
    }

    if (caller.role === "TEACHER" && existing.createdById !== caller.userId) {
      return NextResponse.json(
        {
          success: false,
          message: "Forbidden: Teachers can only modify their own question papers.",
        },
        { status: 403 }
      );
    }

    const nextStatus = input.status || input.document.status;
    const nowIso = new Date().toISOString();
    const cleanDoc = {
      ...input.document,
      status: nextStatus,
      metadata: {
        ...input.document.metadata,
        paperId: existing.id,
      },
      updatedAtIso: nowIso,
    };

    const updated = await prisma.questionPaper.update({
      where: { id: existing.id },
      data: {
        classId: cleanDoc.metadata.classId,
        subjectId: cleanDoc.metadata.subjectId,
        title: cleanDoc.metadata.title,
        topic:
          cleanDoc.metadata.chapterTag?.trim() ||
          cleanDoc.metadata.examTitle?.trim() ||
          existing.topic,
        language: cleanDoc.metadata.language,
        difficulty: cleanDoc.metadata.difficulty,
        totalMarks: Math.max(1, Math.round(cleanDoc.metadata.targetFullMarks)),
        durationMinutes: cleanDoc.metadata.durationMinutes,
        instructions: cleanDoc.metadata.instructions as Prisma.InputJsonValue,
        questions: cleanDoc as unknown as Prisma.InputJsonValue,
        status: nextStatus,
      },
      include: {
        gradeLevel: { select: { id: true, name: true } },
        subject: { select: { id: true, name: true, code: true } },
        createdBy: { select: { id: true, name: true, email: true, role: true } },
      },
    });

    return NextResponse.json({
      success: true,
      message: "Question paper saved.",
      savedAt: nowIso,
      data: {
        id: updated.id,
        tenantId: updated.tenantId,
        createdById: updated.createdById,
        classId: updated.classId,
        subjectId: updated.subjectId,
        title: updated.title,
        topic: updated.topic,
        language: updated.language,
        difficulty: updated.difficulty,
        totalMarks: updated.totalMarks,
        durationMinutes: updated.durationMinutes,
        status: updated.status,
        createdAt: updated.createdAt.toISOString(),
        updatedAt: updated.updatedAt.toISOString(),
        gradeLevel: updated.gradeLevel,
        subject: updated.subject,
        createdBy: updated.createdBy,
        document: cleanDoc,
      },
    });
  } catch (error) {
    const err = getErrorStatusAndMessage(error);
    return NextResponse.json(
      { success: false, message: err.message, ...(err.details || {}) },
      { status: err.status }
    );
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const { searchParams } = new URL(request.url);
    const caller = await resolveEducationAiCaller(
      request,
      searchParams.get("tenantId")
    );

    const existing = await prisma.questionPaper.findFirst({
      where: { id, tenantId: caller.tenantId },
    });

    if (!existing) {
      return NextResponse.json(
        { success: false, message: "Question paper not found." },
        { status: 404 }
      );
    }

    if (caller.role === "TEACHER" && existing.createdById !== caller.userId) {
      return NextResponse.json(
        {
          success: false,
          message: "Forbidden: Teachers can only delete their own question papers.",
        },
        { status: 403 }
      );
    }

    await prisma.questionPaper.delete({ where: { id: existing.id } });

    await createAuditLog({
      tenantId: caller.tenantId,
      actorId: caller.userId,
      actorName: caller.userName,
      actorRole: caller.role,
      action: "DELETE",
      module: "ACADEMICS",
      entityType: "QuestionPaper",
      entityId: existing.id,
      severity: "WARNING",
      summary: `Deleted question paper "${existing.title}"`,
      oldValues: { title: existing.title, status: existing.status },
      request,
    });

    return NextResponse.json({
      success: true,
      message: "Question paper deleted.",
    });
  } catch (error) {
    const err = getErrorStatusAndMessage(error);
    return NextResponse.json(
      { success: false, message: err.message },
      { status: err.status }
    );
  }
}
