import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@/generated/prisma/client";
import { createAuditLog } from "@/lib/audit";
import {
  aiLanguageSchema,
  assertClassAndSubjectAccess,
  getErrorStatusAndMessage,
  questionDifficultySchema,
  questionSectionSchema,
  resolveEducationAiCaller,
} from "@/lib/ai/education-assistant";

export const dynamic = "force-dynamic";

const createQuestionPaperSchema = z.object({
  tenantId: z.string().optional().nullable(),
  classId: z.string().min(1),
  subjectId: z.string().min(1),
  title: z.string().trim().min(2).max(200),
  topic: z.string().trim().min(1).max(300),
  language: aiLanguageSchema.default("EN"),
  difficulty: questionDifficultySchema.default("MIXED"),
  totalMarks: z.number().int().min(1).max(500),
  durationMinutes: z.number().int().min(10).max(300).default(60),
  instructions: z.array(z.string()).optional(),
  questions: z.array(questionSectionSchema).min(1),
  status: z.enum(["DRAFT", "FINALIZED"]).default("DRAFT"),
});

const patchQuestionPaperSchema = z.object({
  tenantId: z.string().optional().nullable(),
  id: z.string().min(1),
  title: z.string().trim().min(2).max(200).optional(),
  topic: z.string().trim().min(1).max(300).optional(),
  language: aiLanguageSchema.optional(),
  difficulty: questionDifficultySchema.optional(),
  totalMarks: z.number().int().min(1).max(500).optional(),
  durationMinutes: z.number().int().min(10).max(300).optional(),
  instructions: z.array(z.string()).optional(),
  questions: z.array(questionSectionSchema).min(1).optional(),
  status: z.enum(["DRAFT", "FINALIZED"]).optional(),
});

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const tenantParam = searchParams.get("tenantId");
    const classId = (searchParams.get("classId") || "").trim();
    const subjectId = (searchParams.get("subjectId") || "").trim();
    const status = (searchParams.get("status") || "").trim();
    const search = (searchParams.get("search") || "").trim();

    const caller = await resolveEducationAiCaller(request, tenantParam);

    const where: Prisma.QuestionPaperWhereInput = {
      tenantId: caller.tenantId,
    };

    if (classId && classId !== "ALL") where.classId = classId;
    if (subjectId && subjectId !== "ALL") where.subjectId = subjectId;
    if (status === "DRAFT" || status === "FINALIZED") where.status = status;

    if (caller.role === "TEACHER") {
      if (caller.hasExplicitAllocations) {
        where.OR = [
          { createdById: caller.userId },
          { subjectId: { in: caller.assignedSubjectIds } },
          { classId: { in: caller.assignedClassIds } },
        ];
      }
    }

    if (search) {
      where.AND = [
        {
          OR: [
            { title: { contains: search, mode: "insensitive" } },
            { topic: { contains: search, mode: "insensitive" } },
            { subject: { name: { contains: search, mode: "insensitive" } } },
          ],
        },
      ];
    }

    const papers = await prisma.questionPaper.findMany({
      where,
      include: {
        gradeLevel: { select: { id: true, name: true } },
        subject: { select: { id: true, name: true, code: true } },
        createdBy: { select: { id: true, name: true, email: true, role: true } },
      },
      orderBy: [{ createdAt: "desc" }],
      take: 100,
    });

    return NextResponse.json({
      success: true,
      data: papers,
    });
  } catch (error) {
    const err = getErrorStatusAndMessage(error);
    return NextResponse.json(
      { success: false, message: err.message },
      { status: err.status }
    );
  }
}

export async function POST(request: Request) {
  try {
    const rawBody = await request.json();
    const input = createQuestionPaperSchema.parse(rawBody);
    const caller = await resolveEducationAiCaller(request, input.tenantId);

    await assertClassAndSubjectAccess(caller, input.classId, input.subjectId);

    const created = await prisma.questionPaper.create({
      data: {
        tenantId: caller.tenantId,
        createdById: caller.userId,
        classId: input.classId,
        subjectId: input.subjectId,
        title: input.title,
        topic: input.topic,
        language: input.language,
        difficulty: input.difficulty,
        totalMarks: input.totalMarks,
        durationMinutes: input.durationMinutes,
        instructions: (input.instructions || []) as Prisma.InputJsonValue,
        questions: input.questions as Prisma.InputJsonValue,
        status: input.status,
      },
      include: {
        gradeLevel: { select: { id: true, name: true } },
        subject: { select: { id: true, name: true, code: true } },
        createdBy: { select: { id: true, name: true, email: true, role: true } },
      },
    });

    await createAuditLog({
      tenantId: caller.tenantId,
      actorId: caller.userId,
      actorName: caller.userName,
      actorRole: caller.role,
      action: "CREATE",
      module: "ACADEMICS",
      entityType: "QuestionPaper",
      entityId: created.id,
      summary: `Saved question paper "${created.title}" (${created.totalMarks} marks, ${created.status})`,
      newValues: {
        title: created.title,
        subjectId: created.subjectId,
        classId: created.classId,
        status: created.status,
        totalMarks: created.totalMarks,
      },
      request,
    });

    return NextResponse.json(
      { success: true, data: created, message: "Question paper saved!" },
      { status: 201 }
    );
  } catch (error) {
    const err = getErrorStatusAndMessage(error);
    return NextResponse.json(
      { success: false, message: err.message, ...(err.details || {}) },
      { status: err.status }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const rawBody = await request.json();
    const input = patchQuestionPaperSchema.parse(rawBody);
    const caller = await resolveEducationAiCaller(request, input.tenantId);

    const existing = await prisma.questionPaper.findFirst({
      where: { id: input.id, tenantId: caller.tenantId },
    });

    if (!existing) {
      return NextResponse.json(
        { success: false, message: "Question paper not found." },
        { status: 404 }
      );
    }

    if (caller.role === "TEACHER" && existing.createdById !== caller.userId) {
      return NextResponse.json(
        { success: false, message: "Forbidden: Teachers can only modify their own question papers." },
        { status: 403 }
      );
    }

    const updated = await prisma.questionPaper.update({
      where: { id: existing.id },
      data: {
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.topic !== undefined ? { topic: input.topic } : {}),
        ...(input.language !== undefined ? { language: input.language } : {}),
        ...(input.difficulty !== undefined ? { difficulty: input.difficulty } : {}),
        ...(input.totalMarks !== undefined ? { totalMarks: input.totalMarks } : {}),
        ...(input.durationMinutes !== undefined
          ? { durationMinutes: input.durationMinutes }
          : {}),
        ...(input.instructions !== undefined
          ? { instructions: input.instructions as Prisma.InputJsonValue }
          : {}),
        ...(input.questions !== undefined
          ? { questions: input.questions as Prisma.InputJsonValue }
          : {}),
        ...(input.status !== undefined ? { status: input.status } : {}),
      },
      include: {
        gradeLevel: { select: { id: true, name: true } },
        subject: { select: { id: true, name: true, code: true } },
        createdBy: { select: { id: true, name: true, email: true, role: true } },
      },
    });

    await createAuditLog({
      tenantId: caller.tenantId,
      actorId: caller.userId,
      actorName: caller.userName,
      actorRole: caller.role,
      action: "UPDATE",
      module: "ACADEMICS",
      entityType: "QuestionPaper",
      entityId: updated.id,
      summary: `Updated question paper "${updated.title}" (${updated.status})`,
      before: { title: existing.title, status: existing.status, totalMarks: existing.totalMarks },
      after: { title: updated.title, status: updated.status, totalMarks: updated.totalMarks },
      request,
    });

    return NextResponse.json({
      success: true,
      data: updated,
      message: "Question paper updated!",
    });
  } catch (error) {
    const err = getErrorStatusAndMessage(error);
    return NextResponse.json(
      { success: false, message: err.message, ...(err.details || {}) },
      { status: err.status }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = (searchParams.get("id") || "").trim();
    const tenantParam = searchParams.get("tenantId");

    if (!id) {
      return NextResponse.json(
        { success: false, message: "Question paper id is required." },
        { status: 400 }
      );
    }

    const caller = await resolveEducationAiCaller(request, tenantParam);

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
        { success: false, message: "Forbidden: Teachers can only delete their own question papers." },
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
      oldValues: { title: existing.title, topic: existing.topic, status: existing.status },
      request,
    });

    return NextResponse.json({
      success: true,
      message: "Question paper deleted!",
    });
  } catch (error) {
    const err = getErrorStatusAndMessage(error);
    return NextResponse.json(
      { success: false, message: err.message },
      { status: err.status }
    );
  }
}
