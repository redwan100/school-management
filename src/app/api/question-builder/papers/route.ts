import { NextResponse } from "next/server";
import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { createAuditLog } from "@/lib/audit";
import {
  assertClassAndSubjectAccess,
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

const createBuilderPaperSchema = z.object({
  tenantId: z.string().trim().optional().nullable(),
  document: questionPaperDocumentSchema,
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

    if (caller.role === "TEACHER" && caller.hasExplicitAllocations) {
      where.OR = [
        { createdById: caller.userId },
        { subjectId: { in: caller.assignedSubjectIds } },
        { classId: { in: caller.assignedClassIds } },
      ];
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

    const [papers, tenant] = await Promise.all([
      prisma.questionPaper.findMany({
        where,
        include: {
          gradeLevel: { select: { id: true, name: true } },
          subject: { select: { id: true, name: true, code: true } },
          createdBy: { select: { id: true, name: true, email: true, role: true } },
        },
        orderBy: { updatedAt: "desc" },
        take: 200,
      }),
      prisma.tenant.findUnique({
        where: { id: caller.tenantId },
        select: { name: true, address: true, logoUrl: true },
      }),
    ]);

    const normalized = papers.map((row) => {
      const rawQuestions = row.questions as unknown;
      const doc = isBuilderV2Document(rawQuestions)
        ? {
            ...rawQuestions,
            status: row.status,
            metadata: {
              ...rawQuestions.metadata,
              paperId: row.id,
            },
          }
        : convertAiPaperToBuilderDocument({
            id: row.id,
            title: row.title,
            topic: row.topic,
            language: row.language,
            difficulty: row.difficulty,
            totalMarks: row.totalMarks,
            durationMinutes: row.durationMinutes,
            classId: row.classId,
            className: row.gradeLevel?.name || "",
            subjectId: row.subjectId,
            subjectName: row.subject?.name || "",
            subjectCode: row.subject?.code || null,
            schoolName: tenant?.name || "Institution Name",
            schoolAddress: tenant?.address || "",
            schoolLogoUrl: tenant?.logoUrl || null,
            status: row.status,
            instructions: Array.isArray(row.instructions)
              ? (row.instructions as string[])
              : [],
            sections: Array.isArray(rawQuestions)
              ? (rawQuestions as StructuredQuestionPaper["sections"])
              : [],
          });

      return {
        id: row.id,
        tenantId: row.tenantId,
        createdById: row.createdById,
        classId: row.classId,
        subjectId: row.subjectId,
        title: row.title,
        topic: row.topic,
        language: row.language,
        difficulty: row.difficulty,
        totalMarks: row.totalMarks,
        durationMinutes: row.durationMinutes,
        status: row.status,
        createdAt: row.createdAt.toISOString(),
        updatedAt: row.updatedAt.toISOString(),
        gradeLevel: row.gradeLevel,
        subject: row.subject,
        createdBy: row.createdBy,
        document: doc,
      };
    });

    return NextResponse.json({
      success: true,
      data: normalized,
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
    const input = createBuilderPaperSchema.parse(rawBody);
    const caller = await resolveEducationAiCaller(request, input.tenantId);

    const { classId, subjectId } = input.document.metadata;
    await assertClassAndSubjectAccess(caller, classId, subjectId);

    const nowIso = new Date().toISOString();
    const cleanDoc = {
      ...input.document,
      updatedAtIso: nowIso,
    };

    const created = await prisma.questionPaper.create({
      data: {
        tenantId: caller.tenantId,
        createdById: caller.userId,
        classId,
        subjectId,
        title: cleanDoc.metadata.title,
        topic:
          cleanDoc.metadata.chapterTag?.trim() ||
          cleanDoc.metadata.examTitle?.trim() ||
          "General Assessment",
        language: cleanDoc.metadata.language,
        difficulty: cleanDoc.metadata.difficulty,
        totalMarks: Math.max(1, Math.round(cleanDoc.metadata.targetFullMarks)),
        durationMinutes: cleanDoc.metadata.durationMinutes,
        instructions: cleanDoc.metadata.instructions as Prisma.InputJsonValue,
        questions: cleanDoc as unknown as Prisma.InputJsonValue,
        status: cleanDoc.status,
      },
      include: {
        gradeLevel: { select: { id: true, name: true } },
        subject: { select: { id: true, name: true, code: true } },
        createdBy: { select: { id: true, name: true, email: true, role: true } },
      },
    });

    const persistedDoc = {
      ...cleanDoc,
      metadata: {
        ...cleanDoc.metadata,
        paperId: created.id,
      },
    };

    await prisma.questionPaper.update({
      where: { id: created.id },
      data: { questions: persistedDoc as unknown as Prisma.InputJsonValue },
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
      summary: `Created studio question paper "${created.title}" (Set ${cleanDoc.metadata.setCode}, ${created.totalMarks} marks)`,
      newValues: {
        title: created.title,
        classId: created.classId,
        subjectId: created.subjectId,
        setCode: cleanDoc.metadata.setCode,
        totalMarks: created.totalMarks,
        status: created.status,
      },
      request,
    });

    return NextResponse.json(
      {
        success: true,
        message: "Question paper saved to studio!",
        data: {
          ...created,
          createdAt: created.createdAt.toISOString(),
          updatedAt: created.updatedAt.toISOString(),
          document: persistedDoc,
        },
      },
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
