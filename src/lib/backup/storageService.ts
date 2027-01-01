import {
  deleteFromCloudinary,
  getCloudinaryCandidateUrls,
  isCloudinaryConfigured,
  uploadBufferToCloudinary,
} from "@/lib/cloudinary";
import { prisma } from "@/lib/prisma";

export const BACKUP_RETENTION_DAYS = 30;

export function getBackupJobDelegate() {
  const candidate = (prisma as unknown as { backupJob?: typeof prisma.backupJob }).backupJob;
  return candidate && typeof candidate.findFirst === "function" ? candidate : null;
}

export function isBackupTableUnavailable(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const code = (error as { code?: string }).code;
  if (code === "P2021" || code === "P2022") return true;
  const msg = String((error as { message?: string }).message || "");
  return (
    msg.includes("BackupJob") &&
    (msg.includes("does not exist") || msg.includes("not found"))
  );
}

export function computeBackupExpiryDate(from: Date = new Date()): Date {
  return new Date(from.getTime() + BACKUP_RETENTION_DAYS * 24 * 60 * 60 * 1000);
}

/**
 * Computes the next scheduled UTC Sunday 02:00:00 timestamp matching cron `0 2 * * 0`.
 */
export function computeNextWeeklyBackupRun(from: Date = new Date()): Date {
  const next = new Date(
    Date.UTC(
      from.getUTCFullYear(),
      from.getUTCMonth(),
      from.getUTCDate(),
      2,
      0,
      0,
      0
    )
  );
  const daysUntilSunday = (7 - next.getUTCDay()) % 7;
  next.setUTCDate(next.getUTCDate() + daysUntilSunday);
  if (next.getTime() <= from.getTime()) {
    next.setUTCDate(next.getUTCDate() + 7);
  }
  return next;
}

export interface UploadedBackupArtifact {
  fileUrl: string;
  storageProvider: "cloudinary";
  storageKey: string;
  fileSizeBytes: number;
}

export async function uploadBackupZipToCloudinary(
  tenantId: string,
  fileName: string,
  buffer: Buffer
): Promise<UploadedBackupArtifact> {
  if (!isCloudinaryConfigured()) {
    throw new Error(
      "Cloudinary storage is not configured. Please verify CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET."
    );
  }

  const uploaded = await uploadBufferToCloudinary({
    buffer,
    folder: `backups/${tenantId}`,
    fileName,
    resourceType: "raw",
  });

  return {
    fileUrl: uploaded.url,
    storageProvider: "cloudinary",
    storageKey: uploaded.publicId,
    fileSizeBytes: uploaded.bytes || buffer.length,
  };
}

export async function fetchBackupBufferFromCloudinary({
  fileUrl,
  storageKey,
  fileName,
}: {
  fileUrl: string;
  storageKey?: string | null;
  fileName?: string | null;
}): Promise<Buffer> {
  const candidateUrls = getCloudinaryCandidateUrls({
    url: fileUrl,
    publicId: storageKey,
    fileType: "application/zip",
    fileName: fileName || "school-backup.zip",
  });

  let lastStatus = 404;
  for (const candidateUrl of candidateUrls) {
    const res = await fetch(candidateUrl, { cache: "no-store" }).catch(() => null);
    if (res && res.ok) {
      const arrayBuf = await res.arrayBuffer();
      return Buffer.from(arrayBuf);
    }
    if (res) {
      lastStatus = res.status;
    }
  }

  throw new Error(`Failed to retrieve backup archive from Cloudinary (HTTP ${lastStatus}).`);
}

export async function deleteBackupFromCloudinary(storageKey?: string | null): Promise<void> {
  if (!storageKey) return;
  await deleteFromCloudinary(storageKey, "application/zip");
}

/**
 * Deletes expired backup archives from Cloudinary after the 30-day retention window
 * and clears stale download links while keeping historical job metadata auditable.
 */
export async function cleanupExpiredBackups(tenantId?: string): Promise<number> {
  const now = new Date();
  const expiredJobs = await prisma.backupJob.findMany({
    where: {
      ...(tenantId ? { tenantId } : {}),
      expiresAt: { lte: now },
      OR: [{ storageKey: { not: null } }, { fileUrl: { not: null } }],
    },
    select: {
      id: true,
      storageKey: true,
      storageProvider: true,
    },
  });

  if (expiredJobs.length === 0) return 0;

  let cleaned = 0;
  for (const job of expiredJobs) {
    if (job.storageKey && (!job.storageProvider || job.storageProvider === "cloudinary")) {
      await deleteBackupFromCloudinary(job.storageKey);
    }
    await prisma.backupJob.update({
      where: { id: job.id },
      data: {
        fileUrl: null,
        storageKey: null,
      },
    });
    cleaned += 1;
  }

  return cleaned;
}
