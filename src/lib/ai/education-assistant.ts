import { generateText, Output } from "ai";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { resolveTenantId } from "@/lib/tenantHelper";
import { resolveAuditActor } from "@/lib/audit";

// ==========================================
// 1. ZOD INPUT & STRUCTURED OUTPUT SCHEMAS
// ==========================================

export const aiLanguageSchema = z.enum(["EN", "BN", "AR"]);
export type AiLanguageCode = z.infer<typeof aiLanguageSchema>;

export const questionDifficultySchema = z.enum(["EASY", "MEDIUM", "HARD", "MIXED"]);
export type QuestionDifficultyLevel = z.infer<typeof questionDifficultySchema>;

export const questionTypeSchema = z.enum([
  "MCQ",
  "SHORT",
  "CREATIVE",
  "FILL_IN_BLANKS",
]);
export type QuestionSectionType = z.infer<typeof questionTypeSchema>;

export const lessonPlanInputSchema = z.object({
  tenantId: z.string().optional().nullable(),
  classId: z.string().min(1, "Class is required"),
  subjectId: z.string().min(1, "Subject is required"),
  topic: z.string().trim().min(2, "Chapter or topic is required").max(200),
  language: aiLanguageSchema.default("EN"),
  difficulty: questionDifficultySchema.default("MEDIUM"),
  durationMinutes: z.number().int().min(15).max(180).default(45),
  additionalNotes: z.string().trim().max(500).optional(),
});
export type LessonPlanGenerateInput = z.infer<typeof lessonPlanInputSchema>;

export const lessonPlanTimelineItemSchema = z.object({
  phase: z.string().min(1),
  minutes: z.number().int().min(1),
  teacherActivity: z.string().min(1),
  studentActivity: z.string().min(1),
});

export const lessonPlanOutputSchema = z.object({
  title: z.string().min(1),
  durationMinutes: z.number().int().min(1),
  learningObjectives: z.array(z.string().min(1)).min(2).max(8),
  materialsNeeded: z.array(z.string().min(1)).min(1).max(10),
  timeline: z.array(lessonPlanTimelineItemSchema).min(3).max(8),
  classworkAssessment: z.string().min(1),
  homework: z.string().min(1),
});
export type StructuredLessonPlan = z.infer<typeof lessonPlanOutputSchema>;

export const questionCountsSchema = z
  .object({
    mcq: z.number().int().min(0).max(50).default(5),
    short: z.number().int().min(0).max(30).default(5),
    creative: z.number().int().min(0).max(15).default(2),
    fillInBlanks: z.number().int().min(0).max(30).default(0),
  })
  .refine(
    (counts) =>
      counts.mcq + counts.short + counts.creative + counts.fillInBlanks > 0,
    { message: "Select at least one question to generate." }
  );

export const marksPerTypeSchema = z.object({
  mcq: z.number().int().min(1).max(10).default(1),
  short: z.number().int().min(1).max(15).default(2),
  creative: z.number().int().min(1).max(25).default(10),
  fillInBlanks: z.number().int().min(1).max(10).default(1),
});

export const questionPaperInputSchema = z.object({
  tenantId: z.string().optional().nullable(),
  classId: z.string().min(1, "Class is required"),
  subjectId: z.string().min(1, "Subject is required"),
  topic: z.string().trim().min(2, "Topic or syllabus is required").max(300),
  language: aiLanguageSchema.default("EN"),
  difficulty: questionDifficultySchema.default("MIXED"),
  durationMinutes: z.number().int().min(15).max(240).default(60),
  counts: questionCountsSchema,
  marksPerType: marksPerTypeSchema.optional(),
  totalMarks: z.number().int().min(1).max(500).optional(),
  additionalNotes: z.string().trim().max(500).optional(),
});
export type QuestionPaperGenerateInput = z.infer<typeof questionPaperInputSchema>;

export const creativeSubQuestionSchema = z.object({
  label: z.string().min(1),
  prompt: z.string().min(1),
  marks: z.number().int().min(1),
  answer: z.string().min(1),
});

export const generatedQuestionItemSchema = z.object({
  questionText: z.string().min(1),
  options: z.array(z.string()).max(4).optional(),
  correctAnswer: z.string().min(1),
  markingRubric: z.string().optional(),
  explanation: z.string().optional(),
  subQuestions: z.array(creativeSubQuestionSchema).max(4).optional(),
  marks: z.number().int().min(1),
});

export const questionSectionSchema = z.object({
  sectionTitle: z.string().min(1),
  questionType: questionTypeSchema,
  marksPerQuestion: z.number().int().min(1),
  questions: z.array(generatedQuestionItemSchema).min(1),
});

export const questionPaperOutputSchema = z.object({
  title: z.string().min(1),
  instructions: z.array(z.string().min(1)).min(1).max(8),
  sections: z.array(questionSectionSchema).min(1).max(6),
});
export type StructuredQuestionPaper = z.infer<typeof questionPaperOutputSchema>;

// ==========================================
// 2. PLAN QUOTAS & USAGE GUARD
// ==========================================

export type AiFeatureKind = "LESSON_PLAN" | "QUESTION_PAPER";

export interface AiQuotaSnapshot {
  tenantId: string;
  month: string;
  plan: string;
  monthlyTokenLimit: number;
  dailyRequestLimit: number;
  usedTokensThisMonth: number;
  remainingTokensThisMonth: number;
  requestsToday: number;
  remainingRequestsToday: number;
  isExceeded: boolean;
}

const PLAN_MONTHLY_TOKEN_LIMITS: Record<string, number> = {
  BASIC: 150_000,
  PRO: 500_000,
  ENTERPRISE: 2_000_000,
};

const PLAN_DAILY_REQUEST_LIMITS: Record<string, number> = {
  BASIC: 40,
  PRO: 150,
  ENTERPRISE: 500,
};

export class AiQuotaExceededError extends Error {
  public readonly statusCode = 429;
  public readonly quota: AiQuotaSnapshot;

  constructor(message: string, quota: AiQuotaSnapshot) {
    super(message);
    this.name = "AiQuotaExceededError";
    this.quota = quota;
  }
}

export class AiConfigurationError extends Error {
  public readonly statusCode = 503;

  constructor(message: string) {
    super(message);
    this.name = "AiConfigurationError";
  }
}

export class AiAccessError extends Error {
  public readonly statusCode: number;

  constructor(message: string, statusCode = 403) {
    super(message);
    this.name = "AiAccessError";
    this.statusCode = statusCode;
  }
}

export interface EducationAiCaller {
  tenantId: string;
  userId: string;
  userName: string;
  role: "TEACHER" | "SCHOOL_ADMIN" | "SUPER_ADMIN";
  isAdmin: boolean;
  staffProfileId: string | null;
  hasExplicitAllocations: boolean;
  assignedClassIds: string[];
  assignedSubjectIds: string[];
}

export async function resolveEducationAiCaller(
  request: Request,
  rawTenantId?: string | null
): Promise<EducationAiCaller> {
  const actor = await resolveAuditActor(request);
  const role = actor.actorRole.toUpperCase();

  if (role !== "TEACHER" && role !== "SCHOOL_ADMIN" && role !== "SUPER_ADMIN") {
    throw new AiAccessError(
      "Forbidden: Only teachers and administrators can access AI lesson & question tools.",
      403
    );
  }

  const tenantId = await resolveTenantId(rawTenantId || actor.tenantId);
  if (!tenantId) {
    throw new AiAccessError("Valid tenant context is required.", 400);
  }

  const headerEmail = (request.headers.get("x-user-email") || "").trim().toLowerCase();
  let resolvedUser = actor.actorId
    ? await prisma.user.findFirst({
        where: {
          id: actor.actorId,
          ...(role === "SUPER_ADMIN" ? {} : { tenantId }),
        },
        select: { id: true, name: true, email: true, role: true },
      })
    : null;

  if (!resolvedUser && headerEmail) {
    resolvedUser = await prisma.user.findFirst({
      where: {
        email: headerEmail,
        ...(role === "SUPER_ADMIN" ? {} : { tenantId }),
      },
      select: { id: true, name: true, email: true, role: true },
    });
  }

  if (!resolvedUser && (role === "SCHOOL_ADMIN" || role === "SUPER_ADMIN")) {
    resolvedUser = await prisma.user.findFirst({
      where: { role: role === "SUPER_ADMIN" ? "SUPER_ADMIN" : "SCHOOL_ADMIN", ...(role === "SUPER_ADMIN" ? {} : { tenantId }) },
      select: { id: true, name: true, email: true, role: true },
    });
  }

  if (!resolvedUser) {
    throw new AiAccessError("Authenticated user account could not be resolved.", 401);
  }

  let staffProfileId: string | null = null;
  const assignedClassSet = new Set<string>();
  const assignedSubjectSet = new Set<string>();

  if (role === "TEACHER") {
    const staff = await prisma.staffProfile.findFirst({
      where: { tenantId, userId: resolvedUser.id },
      include: {
        classSubjects: { select: { subjectId: true, subject: { select: { gradeLevelId: true } } } },
        classRoutines: { select: { subjectId: true, section: { select: { gradeLevelId: true } } } },
      },
    });

    if (staff) {
      staffProfileId = staff.id;
      for (const cs of staff.classSubjects) {
        assignedSubjectSet.add(cs.subjectId);
        if (cs.subject?.gradeLevelId) assignedClassSet.add(cs.subject.gradeLevelId);
      }
      for (const cr of staff.classRoutines) {
        assignedSubjectSet.add(cr.subjectId);
        if (cr.section?.gradeLevelId) assignedClassSet.add(cr.section.gradeLevelId);
      }
    }
  }

  return {
    tenantId,
    userId: resolvedUser.id,
    userName: resolvedUser.name,
    role,
    isAdmin: role === "SCHOOL_ADMIN" || role === "SUPER_ADMIN",
    staffProfileId,
    hasExplicitAllocations: assignedSubjectSet.size > 0 || assignedClassSet.size > 0,
    assignedClassIds: Array.from(assignedClassSet),
    assignedSubjectIds: Array.from(assignedSubjectSet),
  };
}

export async function assertClassAndSubjectAccess(
  caller: EducationAiCaller,
  classId: string,
  subjectId: string
): Promise<{
  gradeLevel: { id: string; name: string };
  subject: { id: string; name: string; code: string; gradeLevelId: string };
}> {
  const [gradeLevel, subject] = await Promise.all([
    prisma.gradeLevel.findFirst({
      where: { id: classId, tenantId: caller.tenantId },
      select: { id: true, name: true },
    }),
    prisma.subject.findFirst({
      where: { id: subjectId, tenantId: caller.tenantId },
      select: { id: true, name: true, code: true, gradeLevelId: true },
    }),
  ]);

  if (!gradeLevel) {
    throw new AiAccessError("Selected class was not found in this institution.", 404);
  }
  if (!subject || subject.gradeLevelId !== gradeLevel.id) {
    throw new AiAccessError("Selected subject does not belong to the chosen class.", 400);
  }

  if (caller.role === "TEACHER" && caller.hasExplicitAllocations) {
    if (
      !caller.assignedSubjectIds.includes(subject.id) &&
      !caller.assignedClassIds.includes(gradeLevel.id)
    ) {
      throw new AiAccessError(
        "Forbidden: Teachers can only generate or save materials for their assigned classes/subjects.",
        403
      );
    }
  }

  return { gradeLevel, subject };
}

export function getErrorStatusAndMessage(error: unknown): {
  status: number;
  message: string;
  details?: Record<string, unknown>;
} {
  if (error instanceof AiQuotaExceededError) {
    return { status: 429, message: error.message, details: { quota: error.quota } };
  }
  if (error instanceof AiConfigurationError) {
    return { status: 503, message: error.message };
  }
  if (error instanceof AiAccessError) {
    return { status: error.statusCode, message: error.message };
  }
  if (error instanceof z.ZodError) {
    return {
      status: 400,
      message: error.issues[0]?.message || "Invalid request payload.",
      details: { issues: error.issues },
    };
  }
  return {
    status: 500,
    message: error instanceof Error ? error.message : "AI operation failed.",
  };
}

function getCurrentMonthStartUtc(): Date {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1, 0, 0, 0, 0));
}

function getCurrentDayStartUtc(): Date {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 0, 0, 0, 0));
}

export async function getTenantAiUsageSnapshot(tenantId: string): Promise<AiQuotaSnapshot> {
  const now = new Date();
  const monthKey = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
  const monthStart = getCurrentMonthStartUtc();
  const dayStart = getCurrentDayStartUtc();

  const [tenant, monthlyAgg, dailyCount] = await Promise.all([
    prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { subscriptionPlan: true },
    }),
    prisma.aiUsageLog.aggregate({
      where: {
        tenantId,
        createdAt: { gte: monthStart },
      },
      _sum: { totalTokens: true },
    }),
    prisma.aiUsageLog.count({
      where: {
        tenantId,
        createdAt: { gte: dayStart },
      },
    }),
  ]);

  const plan = (tenant?.subscriptionPlan || "BASIC").toUpperCase();
  const envTokenOverride = Number(process.env.AI_MONTHLY_TOKEN_LIMIT || "0");
  const envDailyOverride = Number(process.env.AI_DAILY_REQUEST_LIMIT || "0");

  const monthlyTokenLimit =
    Number.isFinite(envTokenOverride) && envTokenOverride > 0
      ? envTokenOverride
      : PLAN_MONTHLY_TOKEN_LIMITS[plan] || PLAN_MONTHLY_TOKEN_LIMITS.BASIC;

  const dailyRequestLimit =
    Number.isFinite(envDailyOverride) && envDailyOverride > 0
      ? envDailyOverride
      : PLAN_DAILY_REQUEST_LIMITS[plan] || PLAN_DAILY_REQUEST_LIMITS.BASIC;

  const usedTokensThisMonth = Number(monthlyAgg._sum.totalTokens || 0);
  const remainingTokensThisMonth = Math.max(0, monthlyTokenLimit - usedTokensThisMonth);
  const remainingRequestsToday = Math.max(0, dailyRequestLimit - dailyCount);
  const isExceeded = remainingTokensThisMonth <= 0 || remainingRequestsToday <= 0;

  return {
    tenantId,
    month: monthKey,
    plan,
    monthlyTokenLimit,
    dailyRequestLimit,
    usedTokensThisMonth,
    remainingTokensThisMonth,
    requestsToday: dailyCount,
    remainingRequestsToday,
    isExceeded,
  };
}

export async function assertTenantAiQuota(tenantId: string): Promise<AiQuotaSnapshot> {
  const snapshot = await getTenantAiUsageSnapshot(tenantId);
  if (snapshot.remainingTokensThisMonth <= 0) {
    throw new AiQuotaExceededError(
      `Monthly AI token quota (${snapshot.monthlyTokenLimit.toLocaleString()} tokens) reached for this institution.`,
      snapshot
    );
  }
  if (snapshot.remainingRequestsToday <= 0) {
    throw new AiQuotaExceededError(
      `Daily AI request limit (${snapshot.dailyRequestLimit} generations/day) reached for this institution.`,
      snapshot
    );
  }
  return snapshot;
}

export async function recordAiUsageLog(params: {
  tenantId: string;
  userId: string;
  feature: AiFeatureKind;
  model: string;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
}) {
  return prisma.aiUsageLog.create({
    data: {
      tenantId: params.tenantId,
      userId: params.userId,
      feature: params.feature,
      model: params.model,
      promptTokens: Math.max(0, Math.round(params.promptTokens)),
      completionTokens: Math.max(0, Math.round(params.completionTokens)),
      totalTokens: Math.max(0, Math.round(params.totalTokens)),
    },
  });
}

// ==========================================
// 3. CURRICULUM-AWARE PROMPT BUILDERS
// ==========================================

export function buildLessonPlanPrompts(params: {
  className: string;
  subjectName: string;
  subjectCode?: string | null;
  topic: string;
  language: AiLanguageCode;
  difficulty: QuestionDifficultyLevel;
  durationMinutes: number;
  additionalNotes?: string;
}): { systemPrompt: string; userPrompt: string } {
  const langLabel =
    params.language === "AR"
      ? "Arabic (العربية - Modern Standard Academic Arabic with clear tashkeel/harakat where appropriate)"
      : params.language === "BN"
      ? "Bangla (বাংলা - standard NCTB academic Bengali script)"
      : "English (clear academic English)";

  const systemPrompt = [
    "You are an expert K-12 curriculum designer and senior subject pedagogue.",
    "Return ONLY valid JSON matching the exact schema provided. Do NOT wrap output in markdown fences or prose.",
    `Write ALL instructional fields in ${langLabel}. Keep JSON keys strictly in English as specified by the schema.`,
    "Align learning objectives and classroom activities with Bloom's Taxonomy difficulty: " + params.difficulty + ".",
    `Ensure the sum of timeline[].minutes equals exactly ${params.durationMinutes} minutes.`,
    "Include practical, classroom-ready warm-up, core explanation, interactive practice, formative classwork assessment, and meaningful homework.",
  ].join("\n");

  const userPrompt = [
    `Class / Grade Level: ${params.className}`,
    `Subject: ${params.subjectName}${params.subjectCode ? ` (${params.subjectCode})` : ""}`,
    `Chapter / Topic: ${params.topic}`,
    `Target Language: ${langLabel}`,
    `Difficulty Level (Bloom's): ${params.difficulty}`,
    `Total Class Duration: ${params.durationMinutes} minutes`,
    params.additionalNotes ? `Teacher Notes: ${params.additionalNotes}` : "",
    "",
    "Generate a structured lesson plan JSON object with:",
    "- title: Concise lesson title",
    "- durationMinutes: Must equal requested duration",
    "- learningObjectives: 3 to 6 measurable student learning outcomes",
    "- materialsNeeded: Teaching aids & classroom materials",
    "- timeline: Ordered phases (Warm-Up, Direct Instruction, Guided Practice, Wrap-Up) whose minutes sum strictly to total duration",
    "- classworkAssessment: Quick in-class formative check",
    "- homework: Clear take-home assignment aligned with the topic",
  ]
    .filter(Boolean)
    .join("\n");

  return { systemPrompt, userPrompt };
}

export function buildQuestionPaperPrompts(params: {
  className: string;
  subjectName: string;
  subjectCode?: string | null;
  topic: string;
  language: AiLanguageCode;
  difficulty: QuestionDifficultyLevel;
  durationMinutes: number;
  counts: {
    mcq: number;
    short: number;
    creative: number;
    fillInBlanks: number;
  };
  marksPerType: {
    mcq: number;
    short: number;
    creative: number;
    fillInBlanks: number;
  };
  totalMarks: number;
  additionalNotes?: string;
}): { systemPrompt: string; userPrompt: string } {
  const langLabel =
    params.language === "AR"
      ? "Arabic (العربية - standard Madrasa/Academic Arabic script with helpful harakat)"
      : params.language === "BN"
      ? "Bangla (বাংলা - standard NCTB exam Bengali script)"
      : "English (formal board-exam English)";

  const requestedSections: string[] = [];
  if (params.counts.mcq > 0) {
    requestedSections.push(
      `- Section MCQ (questionType: "MCQ"): Exactly ${params.counts.mcq} questions, ${params.marksPerType.mcq} mark(s) each (subtotal ${params.counts.mcq * params.marksPerType.mcq}). Every MCQ MUST have exactly 4 distinct options[], a correctAnswer matching one option, and a brief explanation.`
    );
  }
  if (params.counts.short > 0) {
    requestedSections.push(
      `- Section Short Questions (questionType: "SHORT"): Exactly ${params.counts.short} questions, ${params.marksPerType.short} mark(s) each (subtotal ${params.counts.short * params.marksPerType.short}). Include model correctAnswer and markingRubric.`
    );
  }
  if (params.counts.creative > 0) {
    requestedSections.push(
      `- Section Creative / Structured CQ (questionType: "CREATIVE"): Exactly ${params.counts.creative} questions, ${params.marksPerType.creative} mark(s) each (subtotal ${params.counts.creative * params.marksPerType.creative}). Put the stem/উদ্দীপক in questionText, provide subQuestions[] labeled ${
        params.language === "AR"
          ? "أ, ب, ج, د"
          : params.language === "BN"
          ? "ক, খ, গ, ঘ"
          : "a, b, c, d"
      } whose sub-marks sum to ${params.marksPerType.creative}, plus consolidated correctAnswer & markingRubric.`
    );
  }
  if (params.counts.fillInBlanks > 0) {
    requestedSections.push(
      `- Section Fill-in-the-Blanks (questionType: "FILL_IN_BLANKS"): Exactly ${params.counts.fillInBlanks} questions, ${params.marksPerType.fillInBlanks} mark(s) each (subtotal ${params.counts.fillInBlanks * params.marksPerType.fillInBlanks}). Include ____ blank marker in questionText and exact correctAnswer.`
    );
  }

  const systemPrompt = [
    "You are a senior board examination paper setter and assessment specialist.",
    "Return ONLY valid JSON matching the exact schema provided. No markdown code fences, no commentary.",
    `Write ALL exam titles, instructions, stems, questions, options, and answer keys in ${langLabel}. Keep JSON keys strictly in English.`,
    `Align rigor with Bloom's Taxonomy difficulty: ${params.difficulty}.`,
    `Strictly match exact question counts and marks so the grand total across all sections equals EXACTLY ${params.totalMarks} marks.`,
  ].join("\n");

  const userPrompt = [
    `Class / Grade: ${params.className}`,
    `Subject: ${params.subjectName}${params.subjectCode ? ` (${params.subjectCode})` : ""}`,
    `Chapter / Syllabus Topic: ${params.topic}`,
    `Language: ${langLabel}`,
    `Difficulty: ${params.difficulty}`,
    `Exam Duration: ${params.durationMinutes} minutes`,
    `Grand Total Marks Required: ${params.totalMarks}`,
    params.additionalNotes ? `Additional Notes: ${params.additionalNotes}` : "",
    "",
    "Required Sections (generate ONLY the non-zero sections below):",
    ...requestedSections,
  ]
    .filter(Boolean)
    .join("\n");

  return { systemPrompt, userPrompt };
}

// ==========================================
// 4. PROVIDER-AGNOSTIC STRUCTURED LLM CALLER
// ==========================================

interface ProviderResolution {
  provider: "OPENAI" | "GEMINI" | "GROQ" | "OPENROUTER";
  apiKey: string;
  model: string;
}

export function resolveAiProvider(): ProviderResolution {
  if (process.env.OPENAI_API_KEY?.trim()) {
    return {
      provider: "OPENAI",
      apiKey: process.env.OPENAI_API_KEY.trim(),
      model: process.env.AI_MODEL?.trim() || "gpt-4o-mini",
    };
  }
  const geminiKey =
    process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim() ||
    process.env.GEMINI_API_KEY?.trim();
  if (geminiKey) {
    return {
      provider: "GEMINI",
      apiKey: geminiKey,
      model: process.env.AI_MODEL?.trim() || "gemini-3.5-flash",
    };
  }
  if (process.env.GROQ_API_KEY?.trim()) {
    return {
      provider: "GROQ",
      apiKey: process.env.GROQ_API_KEY.trim(),
      model: process.env.AI_MODEL?.trim() || "llama-3.3-70b-versatile",
    };
  }
  if (process.env.OPENROUTER_API_KEY?.trim()) {
    return {
      provider: "OPENROUTER",
      apiKey: process.env.OPENROUTER_API_KEY.trim(),
      model: process.env.AI_MODEL?.trim() || "openai/gpt-4o-mini",
    };
  }

  throw new AiConfigurationError(
    "No AI provider API key is configured. Please set OPENAI_API_KEY, GOOGLE_GENERATIVE_AI_API_KEY, GROQ_API_KEY, or OPENROUTER_API_KEY in .env."
  );
}

interface StructuredCompletionResult<T> {
  object: T;
  model: string;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
}

function stripJsonCodeFences(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith("```")) {
    return trimmed
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/i, "")
      .trim();
  }
  return trimmed;
}

const GEMINI_FALLBACK_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-3.5-flash",
  "gemini-3-flash-preview",
  "gemini-3.6-flash",
  "gemini-3.7-flash",
  "gemini-3.8-flash",
  "gemini-4-hydrogen",
  "gemini-2.5-flash",
  "gemini-flash-latest",
] as const;

function isTransientCapacityError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message.toLowerCase() : String(err || "").toLowerCase();
  return (
    msg.includes("high demand") ||
    msg.includes("overloaded") ||
    msg.includes("temporarily") ||
    msg.includes("rate limit") ||
    msg.includes("quota") ||
    msg.includes("503") ||
    msg.includes("429") ||
    msg.includes("resource_exhausted") ||
    msg.includes("unavailable") ||
    msg.includes("no longer available") ||
    msg.includes("not found")
  );
}

export async function generateStructuredObject<TSchema extends z.ZodTypeAny>(params: {
  schema: TSchema;
  schemaName: string;
  systemPrompt: string;
  userPrompt: string;
}): Promise<StructuredCompletionResult<z.infer<TSchema>>> {
  const { provider, apiKey, model } = resolveAiProvider();

  if (provider === "GEMINI") {
    const googleProvider = createGoogleGenerativeAI({ apiKey });
    const candidateModels = Array.from(new Set([model, ...GEMINI_FALLBACK_MODELS]));
    let lastError: unknown = null;

    for (let i = 0; i < candidateModels.length; i++) {
      const candidateModel = candidateModels[i];
      try {
        const result = await generateText({
          model: googleProvider(candidateModel),
          output: Output.object({ schema: params.schema }),
          system: params.systemPrompt,
          prompt: params.userPrompt,
          temperature: 0.4,
          maxRetries: 0,
        });

        const promptTokens = Number(result.usage?.inputTokens || 0);
        const completionTokens = Number(result.usage?.outputTokens || 0);
        const totalTokens = Number(result.usage?.totalTokens || promptTokens + completionTokens);

        return {
          object: params.schema.parse(result.output),
          model: candidateModel,
          promptTokens,
          completionTokens,
          totalTokens,
        };
      } catch (err) {
        lastError = err;
        if (i < candidateModels.length - 1 && isTransientCapacityError(err)) {
          continue;
        }
        throw err;
      }
    }

    throw lastError instanceof Error
      ? lastError
      : new Error("All Gemini models are temporarily unavailable. Please try again.");
  }

  const jsonSchema = z.toJSONSchema(params.schema) as Record<string, unknown>;
  delete jsonSchema.$schema;

  let rawText = "";
  let promptTokens = 0;
  let completionTokens = 0;
  let totalTokens = 0;

  const endpoint =
    provider === "GROQ"
      ? "https://api.groq.com/openai/v1/chat/completions"
      : provider === "OPENROUTER"
      ? "https://openrouter.ai/api/v1/chat/completions"
      : "https://api.openai.com/v1/chat/completions";

  const responseFormat =
    provider === "OPENAI"
      ? {
          type: "json_schema",
          json_schema: {
            name: params.schemaName,
            strict: false,
            schema: jsonSchema,
          },
        }
      : { type: "json_object" };

  const schemaGuidance =
    provider === "OPENAI"
      ? params.userPrompt
      : `${params.userPrompt}\n\nRespond ONLY with JSON strictly adhering to this JSON Schema:\n${JSON.stringify(
          jsonSchema
        )}`;

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0.4,
      response_format: responseFormat,
      messages: [
        { role: "system", content: params.systemPrompt },
        { role: "user", content: schemaGuidance },
      ],
    }),
  });

  const payload = await response.json();
  if (!response.ok) {
    throw new Error(payload?.error?.message || `${provider} request failed (${response.status})`);
  }
  rawText = payload?.choices?.[0]?.message?.content || "";
  promptTokens = Number(payload?.usage?.prompt_tokens || 0);
  completionTokens = Number(payload?.usage?.completion_tokens || 0);
  totalTokens = Number(payload?.usage?.total_tokens || promptTokens + completionTokens);

  const parsedJson = JSON.parse(stripJsonCodeFences(rawText));
  const validated = params.schema.parse(parsedJson);

  return {
    object: validated,
    model,
    promptTokens,
    completionTokens,
    totalTokens,
  };
}

// ==========================================
// 5. HIGH-LEVEL ORCHESTRATORS (QUOTA + LOG)
// ==========================================

export async function generateAiLessonPlanWithQuota(params: {
  tenantId: string;
  userId: string;
  className: string;
  subjectName: string;
  subjectCode?: string | null;
  topic: string;
  language: AiLanguageCode;
  difficulty: QuestionDifficultyLevel;
  durationMinutes: number;
  additionalNotes?: string;
}): Promise<{
  lessonPlan: StructuredLessonPlan;
  usage: { model: string; promptTokens: number; completionTokens: number; totalTokens: number };
  quota: AiQuotaSnapshot;
}> {
  await assertTenantAiQuota(params.tenantId);

  const { systemPrompt, userPrompt } = buildLessonPlanPrompts(params);
  const result = await generateStructuredObject({
    schema: lessonPlanOutputSchema,
    schemaName: "lesson_plan_output",
    systemPrompt,
    userPrompt,
  });

  await recordAiUsageLog({
    tenantId: params.tenantId,
    userId: params.userId,
    feature: "LESSON_PLAN",
    model: result.model,
    promptTokens: result.promptTokens,
    completionTokens: result.completionTokens,
    totalTokens: result.totalTokens,
  });

  const quota = await getTenantAiUsageSnapshot(params.tenantId);
  return {
    lessonPlan: result.object,
    usage: {
      model: result.model,
      promptTokens: result.promptTokens,
      completionTokens: result.completionTokens,
      totalTokens: result.totalTokens,
    },
    quota,
  };
}

export async function generateAiQuestionPaperWithQuota(params: {
  tenantId: string;
  userId: string;
  className: string;
  subjectName: string;
  subjectCode?: string | null;
  topic: string;
  language: AiLanguageCode;
  difficulty: QuestionDifficultyLevel;
  durationMinutes: number;
  counts: {
    mcq: number;
    short: number;
    creative: number;
    fillInBlanks: number;
  };
  marksPerType: {
    mcq: number;
    short: number;
    creative: number;
    fillInBlanks: number;
  };
  totalMarks: number;
  additionalNotes?: string;
}): Promise<{
  questionPaper: StructuredQuestionPaper;
  usage: { model: string; promptTokens: number; completionTokens: number; totalTokens: number };
  quota: AiQuotaSnapshot;
}> {
  await assertTenantAiQuota(params.tenantId);

  const { systemPrompt, userPrompt } = buildQuestionPaperPrompts(params);
  const result = await generateStructuredObject({
    schema: questionPaperOutputSchema,
    schemaName: "question_paper_output",
    systemPrompt,
    userPrompt,
  });

  await recordAiUsageLog({
    tenantId: params.tenantId,
    userId: params.userId,
    feature: "QUESTION_PAPER",
    model: result.model,
    promptTokens: result.promptTokens,
    completionTokens: result.completionTokens,
    totalTokens: result.totalTokens,
  });

  const quota = await getTenantAiUsageSnapshot(params.tenantId);
  return {
    questionPaper: result.object,
    usage: {
      model: result.model,
      promptTokens: result.promptTokens,
      completionTokens: result.completionTokens,
      totalTokens: result.totalTokens,
    },
    quota,
  };
}
