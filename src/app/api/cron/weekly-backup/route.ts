import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { createAuditLog } from "@/lib/audit";
import { generateSchoolBackupArchiveBuffer } from "@/lib/backup/exportService";
import {
  cleanupExpiredBackups,
  computeBackupExpiryDate,
  uploadBackupZipToCloudinary,
} from "@/lib/backup/storageService";

export const dynamic = "force-dynamic";

function isAuthorizedCronRequest(request: Request): { ok: true } | { ok: false; status: number; message: string } {
  const secret = (process.env.CRON_SECRET || "").trim();
  if (!secret) {
    return {
      ok: false,
      status: 500,
      message: "CRON_SECRET is not configured on the server.",
    };
  }

  const authHeader = (request.headers.get("authorization") || "").trim();
  const expected = `Bearer ${secret}`;

  const authBuf = Buffer.from(authHeader, "utf8");
  const expectedBuf = Buffer.from(expected, "utf8");
  if (
    authBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(authBuf, expectedBuf)
  ) {
    return {
      ok: false,
      status: 401,
      message: "Unauthorized: Invalid cron bearer token.",
    };
  }

  return { ok: true };
}

async function runWeeklyBackupCron(request: Request) {
  const authCheck = isAuthorizedCronRequest(request);
  if (!authCheck.ok) {
    return NextResponse.json(
      { success: false, message: authCheck.message },
      { status: authCheck.status }
    );
  }

  const now = new Date();
  const activeTenants = await prisma.tenant.findMany({
    where: { isActive: true },
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      name: true,
      slug: true,
      academicYears: {
        where: { isCurrent: true },
        take: 1,
        select: { name: true },
      },
    },
  });

  const results: Array<{
    tenantId: string;
    tenantName: string;
    jobId?: string;
    status: "COMPLETED" | "FAILED";
    fileName?: string;
    fileSizeBytes?: number;
    error?: string;
  }> = [];

  for (const tenant of activeTenants) {
    const academicYear = tenant.academicYears[0]?.name || String(now.getUTCFullYear());
    const expiresAt = computeBackupExpiryDate(now);

    const job = await prisma.backupJob.create({
      data: {
        tenantId: tenant.id,
        requestedById: null,
        type: "AUTOMATED_WEEKLY",
        academicYear,
        status: "PROCESSING",
        expiresAt,
      },
    });

    try {
      const archive = await generateSchoolBackupArchiveBuffer({
        tenantId: tenant.id,
        academicYear,
      });

      const uploaded = await uploadBackupZipToCloudinary(
        tenant.id,
        archive.fileName,
        archive.buffer
      );

      await prisma.backupJob.update({
        where: { id: job.id },
        data: {
          status: "COMPLETED",
          fileName: archive.fileName,
          fileUrl: uploaded.fileUrl,
          storageProvider: uploaded.storageProvider,
          storageKey: uploaded.storageKey,
          fileSizeBytes: uploaded.fileSizeBytes,
          recordCounts: archive.metadata.recordCounts as unknown as Prisma.InputJsonValue,
          completedAt: new Date(),
        },
      });

      await createAuditLog({
        tenantId: tenant.id,
        actorId: null,
        actorName: "Automated Weekly Backup",
        actorRole: "SYSTEM",
        action: "EXPORT",
        module: "SECURITY",
        entityType: "BackupJob",
        entityId: job.id,
        severity: "INFO",
        summary: `Completed automated weekly backup (${archive.fileName}) for ${tenant.name}`,
        newValues: {
          type: "AUTOMATED_WEEKLY",
          academicYear,
          fileName: archive.fileName,
          fileSizeBytes: uploaded.fileSizeBytes,
          storageProvider: uploaded.storageProvider,
        },
        request,
      });

      results.push({
        tenantId: tenant.id,
        tenantName: tenant.name,
        jobId: job.id,
        status: "COMPLETED",
        fileName: archive.fileName,
        fileSizeBytes: uploaded.fileSizeBytes,
      });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Weekly backup failed.";
      await prisma.backupJob.update({
        where: { id: job.id },
        data: {
          status: "FAILED",
          errorMessage,
        },
      });

      results.push({
        tenantId: tenant.id,
        tenantName: tenant.name,
        jobId: job.id,
        status: "FAILED",
        error: errorMessage,
      });
    }
  }

  const expiredCleanedCount = await cleanupExpiredBackups();

  return NextResponse.json({
    success: true,
    processedTenants: activeTenants.length,
    expiredCleanedCount,
    results,
  });
}

// Vercel Cron invokes configured paths with GET; external schedulers commonly use POST.
export async function GET(request: Request) {
  return runWeeklyBackupCron(request);
}

export async function POST(request: Request) {
  return runWeeklyBackupCron(request);
}
