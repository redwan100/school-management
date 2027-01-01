import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { authorizeBackupRequest } from "@/lib/backup/authHelper";
import {
  BACKUP_RETENTION_DAYS,
  computeNextWeeklyBackupRun,
  getBackupJobDelegate,
  isBackupTableUnavailable,
} from "@/lib/backup/storageService";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const requestedTenantId = searchParams.get("tenantId");
    const limitParam = Number(searchParams.get("limit") || "25");
    const limit = Number.isFinite(limitParam) ? Math.min(Math.max(limitParam, 1), 100) : 25;

    const auth = await authorizeBackupRequest(request, requestedTenantId);
    if (!auth.authorized) return auth.response;

    const { tenantId } = auth;
    const now = new Date();

    const academicYears = await prisma.academicYear.findMany({
      where: { tenantId },
      orderBy: { startDate: "desc" },
      select: { id: true, name: true, isCurrent: true },
    });

    const backupJobModel = getBackupJobDelegate();
    let schemaReady = Boolean(backupJobModel);
    let jobs: Array<{
      id: string;
      type: "AUTOMATED_WEEKLY" | "MANUAL_EXPORT";
      academicYear: string | null;
      status: "PENDING" | "PROCESSING" | "COMPLETED" | "FAILED";
      fileName: string | null;
      fileUrl: string | null;
      storageProvider: string | null;
      fileSizeBytes: number | null;
      recordCounts: unknown;
      errorMessage: string | null;
      expiresAt: Date;
      createdAt: Date;
      completedAt: Date | null;
      requestedBy: { id: string; name: string; email: string; role: unknown } | null;
    }> = [];
    let lastCompleted: {
      id: string;
      type: "AUTOMATED_WEEKLY" | "MANUAL_EXPORT";
      academicYear: string | null;
      fileName: string | null;
      fileSizeBytes: number | null;
      completedAt: Date | null;
      createdAt: Date;
      expiresAt: Date;
    } | null = null;
    let totalCount = 0;
    let completedCount = 0;
    let activeStorageBytes = 0;

    if (backupJobModel) {
      try {
        const [jobRows, lastRow, total, completed, sizeAggregate] = await Promise.all([
          backupJobModel.findMany({
            where: { tenantId },
            orderBy: { createdAt: "desc" },
            take: limit,
            include: {
              requestedBy: {
                select: { id: true, name: true, email: true, role: true },
              },
            },
          }),
          backupJobModel.findFirst({
            where: { tenantId, status: "COMPLETED" },
            orderBy: { createdAt: "desc" },
            select: {
              id: true,
              type: true,
              academicYear: true,
              fileName: true,
              fileSizeBytes: true,
              completedAt: true,
              createdAt: true,
              expiresAt: true,
            },
          }),
          backupJobModel.count({ where: { tenantId } }),
          backupJobModel.count({ where: { tenantId, status: "COMPLETED" } }),
          backupJobModel.aggregate({
            where: { tenantId, status: "COMPLETED", fileUrl: { not: null } },
            _sum: { fileSizeBytes: true },
          }),
        ]);
        jobs = jobRows;
        lastCompleted = lastRow;
        totalCount = total;
        completedCount = completed;
        activeStorageBytes = sizeAggregate._sum.fileSizeBytes || 0;
      } catch (err) {
        if (isBackupTableUnavailable(err)) {
          schemaReady = false;
        } else {
          throw err;
        }
      }
    }

    const currentCalendarYear = String(now.getUTCFullYear());
    const yearOptions: Array<{ value: string; label: string; isCurrent?: boolean }> = [
      { value: "ALL", label: "All Academic Years (Full History)" },
    ];
    const seenYears = new Set<string>(["ALL"]);

    for (const ay of academicYears) {
      if (!seenYears.has(ay.name)) {
        seenYears.add(ay.name);
        yearOptions.push({
          value: ay.name,
          label: ay.isCurrent ? `${ay.name} (Current Session)` : ay.name,
          isCurrent: ay.isCurrent,
        });
      }
    }

    if (!seenYears.has(currentCalendarYear)) {
      yearOptions.push({
        value: currentCalendarYear,
        label: `Calendar Year ${currentCalendarYear}`,
      });
    }

    const formattedJobs = jobs.map((job) => {
      const isExpired = job.expiresAt.getTime() <= now.getTime() || !job.fileUrl;
      return {
        id: job.id,
        type: job.type,
        academicYear: job.academicYear || "ALL",
        status: job.status,
        fileName: job.fileName,
        storageProvider: job.storageProvider || "cloudinary",
        fileSizeBytes: job.fileSizeBytes,
        recordCounts: job.recordCounts,
        errorMessage: job.errorMessage,
        expiresAt: job.expiresAt.toISOString(),
        createdAt: job.createdAt.toISOString(),
        completedAt: job.completedAt ? job.completedAt.toISOString() : null,
        isExpired,
        canDownload: job.status === "COMPLETED" && !isExpired && Boolean(job.fileUrl),
        requestedBy: job.requestedBy
          ? {
              id: job.requestedBy.id,
              name: job.requestedBy.name,
              email: job.requestedBy.email,
              role: String(job.requestedBy.role),
            }
          : null,
      };
    });

    return NextResponse.json({
      success: true,
      data: {
        schemaReady,
        jobs: formattedJobs,
        academicYearOptions: yearOptions,
        schedule: {
          cronExpression: "0 2 * * 0",
          cronDescription: "Every Sunday at 2:00 AM (UTC)",
          nextRunAt: computeNextWeeklyBackupRun(now).toISOString(),
          retentionDays: BACKUP_RETENTION_DAYS,
          storageProvider: "cloudinary",
          lastSuccessfulBackup: lastCompleted
            ? {
                ...lastCompleted,
                completedAt: lastCompleted.completedAt?.toISOString() || null,
                createdAt: lastCompleted.createdAt.toISOString(),
                expiresAt: lastCompleted.expiresAt.toISOString(),
              }
            : null,
        },
        stats: {
          totalBackups: totalCount,
          completedCount,
          activeStorageBytes,
        },
      },
    });
  } catch (error) {
    console.error("GET /api/backups error:", error);
    return NextResponse.json(
      { success: false, message: "Failed to load backup history." },
      { status: 500 }
    );
  }
}
