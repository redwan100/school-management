import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  getErrorStatusAndMessage,
  getTenantAiUsageSnapshot,
  resolveEducationAiCaller,
} from "@/lib/ai/education-assistant";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const tenantParam = searchParams.get("tenantId");
    const caller = await resolveEducationAiCaller(request, tenantParam);

    const now = new Date();
    const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1, 0, 0, 0, 0));

    const [snapshot, featureBreakdown] = await Promise.all([
      getTenantAiUsageSnapshot(caller.tenantId),
      prisma.aiUsageLog.groupBy({
        by: ["feature"],
        where: {
          tenantId: caller.tenantId,
          createdAt: { gte: monthStart },
        },
        _count: { _all: true },
        _sum: { totalTokens: true },
      }),
    ]);

    return NextResponse.json({
      success: true,
      data: {
        ...snapshot,
        hasApiKeyConfigured: Boolean(
          process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim() ||
            process.env.GEMINI_API_KEY?.trim() ||
            process.env.OPENAI_API_KEY?.trim() ||
            process.env.GROQ_API_KEY?.trim() ||
            process.env.OPENROUTER_API_KEY?.trim()
        ),
        callerAllocations: {
          isAdmin: caller.isAdmin,
          hasExplicitAllocations: caller.hasExplicitAllocations,
          assignedClassIds: caller.assignedClassIds,
          assignedSubjectIds: caller.assignedSubjectIds,
        },
        byFeature: featureBreakdown.map((item) => ({
          feature: item.feature,
          count: item._count._all,
          totalTokens: Number(item._sum.totalTokens || 0),
        })),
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
