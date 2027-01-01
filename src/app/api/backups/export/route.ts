import { NextResponse } from "next/server";
import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { createAuditLog } from "@/lib/audit";
import { authorizeBackupRequest } from "@/lib/backup/authHelper";
import { generateSchoolBackupArchiveBuffer } from "@/lib/backup/exportService";
import {
  computeBackupExpiryDate,
  getBackupJobDelegate,
  isBackupTableUnavailable,
  uploadBackupZipToCloudinary,
} from "@/lib/backup/storageService";

export const dynamic = "force-dynamic";

const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;

const exportPayloadSchema = z.object({
  tenantId: z.string().trim().optional().nullable(),
  academicYear: z.string().trim().max(40).optional().nullable(),
});

function buildZipDownloadResponse(
  buffer: Buffer,
  fileName: string,
  extraHeaders?: Record<string, string>
) {
  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="${fileName}"`,
      "Content-Length": String(buffer.length),
      "Cache-Control": "no-store",
      ...extraHeaders,
    },
  });
}

export async function POST(request: Request) {
  let jobId: string | null = null;
  const backupJobModel = getBackupJobDelegate();

  try {
    const rawBody = await request.json().catch(() => ({}));
    const parsed = exportPayloadSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          message: parsed.error.issues[0]?.message || "Invalid backup export parameters.",
        },
        { status: 400 }
      );
    }

    const { tenantId: explicitTenantId, academicYear } = parsed.data;
    const auth = await authorizeBackupRequest(request, explicitTenantId);
    if (!auth.authorized) return auth.response;

    const { actor, tenantId } = auth;
    const now = new Date();
    const requestedYear = academicYear?.trim() || "ALL";
    const expiresAt = computeBackupExpiryDate(now);

    // Track whether the BackupJob table is active in this runtime & database
    let persistBackupJob = Boolean(backupJobModel);

    if (backupJobModel) {
      try {
        const rateWindowStart = new Date(now.getTime() - RATE_LIMIT_WINDOW_MS);
        const recentManualJob = await backupJobModel.findFirst({
          where: {
            tenantId,
            type: "MANUAL_EXPORT",
            status: { in: ["PENDING", "PROCESSING", "COMPLETED"] },
            createdAt: { gte: rateWindowStart },
          },
          orderBy: { createdAt: "desc" },
          select: { id: true, createdAt: true },
        });

        if (recentManualJob) {
          const elapsedMs = now.getTime() - recentManualJob.createdAt.getTime();
          const retryAfterSeconds = Math.max(
            1,
            Math.ceil((RATE_LIMIT_WINDOW_MS - elapsedMs) / 1000)
          );
          const retryMinutes = Math.ceil(retryAfterSeconds / 60);
          return NextResponse.json(
            {
              success: false,
              message: `Export rate limit reached. Please wait about ${retryMinutes} minute(s) before generating another full-school backup.`,
              retryAfterSeconds,
            },
            {
              status: 429,
              headers: { "Retry-After": String(retryAfterSeconds) },
            }
          );
        }

        const job = await backupJobModel.create({
          data: {
            tenantId,
            requestedById: actor.actorId || null,
            type: "MANUAL_EXPORT",
            academicYear: requestedYear,
            status: "PROCESSING",
            expiresAt,
          },
        });
        jobId = job.id;
      } catch (err) {
        if (isBackupTableUnavailable(err)) {
          persistBackupJob = false;
        } else {
          throw err;
        }
      }
    }

    const archive = await generateSchoolBackupArchiveBuffer({
      tenantId,
      academicYear: requestedYear,
    });

    // If BackupJob table is unavailable (pending schema push / dev server restart),
    // return the real multi-sheet Excel ZIP directly so manual export still succeeds.
    if (!persistBackupJob || !backupJobModel || !jobId) {
      await createAuditLog({
        tenantId,
        actorId: actor.actorId,
        actorName: actor.actorName,
        actorRole: actor.actorRole,
        action: "EXPORT",
        module: "SECURITY",
        entityType: "BackupJob",
        entityId: null,
        severity: "WARNING",
        summary: `Generated direct full-school ZIP backup (${archive.fileName}) for academic year ${archive.metadata.academicYear}`,
        newValues: {
          type: "MANUAL_EXPORT",
          academicYear: archive.metadata.academicYear,
          fileName: archive.fileName,
          fileSizeBytes: archive.fileSizeBytes,
          recordCounts: archive.metadata.recordCounts,
          mode: "direct-stream-fallback",
        },
        request,
      });

      return buildZipDownloadResponse(archive.buffer, archive.fileName, {
        "X-Backup-Fallback": "1",
      });
    }

    const uploaded = await uploadBackupZipToCloudinary(
      tenantId,
      archive.fileName,
      archive.buffer
    );

    const completedJob = await backupJobModel.update({
      where: { id: jobId },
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
      tenantId,
      actorId: actor.actorId,
      actorName: actor.actorName,
      actorRole: actor.actorRole,
      action: "EXPORT",
      module: "SECURITY",
      entityType: "BackupJob",
      entityId: completedJob.id,
      severity: "WARNING",
      summary: `Generated full-school ZIP backup (${archive.fileName}) for academic year ${archive.metadata.academicYear}`,
      newValues: {
        type: "MANUAL_EXPORT",
        academicYear: archive.metadata.academicYear,
        fileName: archive.fileName,
        fileSizeBytes: uploaded.fileSizeBytes,
        storageProvider: uploaded.storageProvider,
        recordCounts: archive.metadata.recordCounts,
      },
      request,
    });

    const { searchParams } = new URL(request.url);
    if (searchParams.get("stream") === "1") {
      return buildZipDownloadResponse(archive.buffer, archive.fileName, {
        "X-Backup-Job-Id": completedJob.id,
      });
    }

    return NextResponse.json({
      success: true,
      message: "Full school data backup generated and archived successfully.",
      data: {
        id: completedJob.id,
        type: completedJob.type,
        academicYear: completedJob.academicYear,
        status: completedJob.status,
        fileName: completedJob.fileName,
        fileSizeBytes: completedJob.fileSizeBytes,
        storageProvider: completedJob.storageProvider,
        recordCounts: completedJob.recordCounts,
        expiresAt: completedJob.expiresAt.toISOString(),
        createdAt: completedJob.createdAt.toISOString(),
        completedAt: completedJob.completedAt?.toISOString() || null,
        downloadUrl: `/api/backups/${completedJob.id}/download`,
      },
    });
  } catch (error) {
    console.error("POST /api/backups/export error:", error);
    const errorMessage =
      error instanceof Error ? error.message : "Failed to generate full-school backup.";

    if (jobId && backupJobModel) {
      await backupJobModel
        .update({
          where: { id: jobId },
          data: {
            status: "FAILED",
            errorMessage,
          },
        })
        .catch(() => null);
    }

    return NextResponse.json(
      { success: false, message: errorMessage },
      { status: 500 }
    );
  }
}
