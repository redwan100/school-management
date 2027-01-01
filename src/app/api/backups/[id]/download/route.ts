import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { createAuditLog } from "@/lib/audit";
import { authorizeBackupRequest } from "@/lib/backup/authHelper";
import { fetchBackupBufferFromCloudinary } from "@/lib/backup/storageService";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const auth = await authorizeBackupRequest(request);
    if (!auth.authorized) return auth.response;

    const { actor, tenantId } = auth;

    const job = await prisma.backupJob.findUnique({
      where: { id },
    });

    if (!job) {
      return NextResponse.json(
        { success: false, message: "Backup archive record not found." },
        { status: 404 }
      );
    }

    if (actor.actorRole !== "SUPER_ADMIN" && job.tenantId !== tenantId) {
      return NextResponse.json(
        {
          success: false,
          message: "Forbidden: You cannot download another institution's backup archive.",
        },
        { status: 403 }
      );
    }

    if (job.status !== "COMPLETED") {
      return NextResponse.json(
        {
          success: false,
          message: `Backup is not ready for download (status: ${job.status}).`,
        },
        { status: 409 }
      );
    }

    if (!job.fileUrl || job.expiresAt.getTime() <= Date.now()) {
      return NextResponse.json(
        {
          success: false,
          message: "This backup archive has expired after the 30-day retention window.",
        },
        { status: 410 }
      );
    }

    const fileName = (job.fileName || `school-backup-${job.id}.zip`).replace(/["\r\n]/g, "_");
    const zipBuffer = await fetchBackupBufferFromCloudinary({
      fileUrl: job.fileUrl,
      storageKey: job.storageKey,
      fileName,
    });

    await createAuditLog({
      tenantId: job.tenantId,
      actorId: actor.actorId,
      actorName: actor.actorName,
      actorRole: actor.actorRole,
      action: "EXPORT",
      module: "SECURITY",
      entityType: "BackupJob",
      entityId: job.id,
      severity: "WARNING",
      summary: `Downloaded school backup archive ${fileName}`,
      newValues: {
        backupType: job.type,
        academicYear: job.academicYear || "ALL",
        fileName,
        fileSizeBytes: zipBuffer.length,
      },
      request,
    });

    return new NextResponse(new Uint8Array(zipBuffer), {
      status: 200,
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="${fileName}"`,
        "Content-Length": String(zipBuffer.length),
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("GET /api/backups/[id]/download error:", error);
    return NextResponse.json(
      {
        success: false,
        message:
          error instanceof Error ? error.message : "Failed to download backup archive.",
      },
      { status: 500 }
    );
  }
}
