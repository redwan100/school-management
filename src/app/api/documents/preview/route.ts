import { NextResponse } from "next/server";
import { readFile } from "fs/promises";
import path from "path";
import { prisma } from "@/lib/prisma";
import {
  getCloudinaryCandidateUrls,
  getCloudinaryCloudName,
} from "@/lib/cloudinary";

export const dynamic = "force-dynamic";

function guessContentType(fileName: string, fallback?: string | null): string {
  if (fallback) return fallback;
  const lower = fileName.toLowerCase();
  if (lower.endsWith(".pdf")) return "application/pdf";
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
  if (lower.endsWith(".webp")) return "image/webp";
  if (lower.endsWith(".gif")) return "image/gif";
  if (lower.endsWith(".txt")) return "text/plain; charset=utf-8";
  if (lower.endsWith(".csv")) return "text/csv; charset=utf-8";
  if (lower.endsWith(".docx")) {
    return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  }
  if (lower.endsWith(".doc")) return "application/msword";
  if (lower.endsWith(".xlsx")) {
    return "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
  }
  if (lower.endsWith(".xls")) return "application/vnd.ms-excel";
  return "application/octet-stream";
}

function sanitizeFilenameForHeader(name: string): string {
  return name.replace(/["\r\n]/g, "_").trim() || "document";
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = (searchParams.get("id") || "").trim();
    const download = searchParams.get("download") === "1";

    let fileUrl = (searchParams.get("url") || "").trim();
    let publicId = (searchParams.get("publicId") || "").trim() || null;
    let fileType = (searchParams.get("fileType") || "").trim() || null;
    let fileName = (searchParams.get("fileName") || "").trim() || "document";
    let storage = "";

    if (id) {
      const doc = await prisma.userDocument.findUnique({ where: { id } });
      if (!doc) {
        return NextResponse.json(
          { success: false, message: "Document not found." },
          { status: 404 }
        );
      }
      fileUrl = doc.fileUrl;
      publicId = doc.publicId;
      fileType = doc.fileType;
      fileName = doc.fileName || doc.title || "document";
      storage = doc.storage;
    }

    if (!fileUrl) {
      return NextResponse.json(
        { success: false, message: "Document URL or ID is required." },
        { status: 400 }
      );
    }

    const dispositionType = download ? "attachment" : "inline";
    const safeName = sanitizeFilenameForHeader(fileName);
    const contentType = guessContentType(safeName, fileType);

    // 1. Local file stored under /uploads/...
    if (fileUrl.startsWith("/uploads/")) {
      const cleanRel = fileUrl.replace(/^\/+/, "");
      const uploadsRoot = path.resolve(process.cwd(), "public", "uploads");
      const fullPath = path.resolve(process.cwd(), "public", cleanRel);
      if (!fullPath.startsWith(uploadsRoot)) {
        return NextResponse.json({ success: false, message: "Invalid file path." }, { status: 403 });
      }
      const buffer = await readFile(fullPath);
      return new NextResponse(buffer, {
        status: 200,
        headers: {
          "Content-Type": contentType,
          "Content-Disposition": `${dispositionType}; filename="${safeName}"`,
          "Cache-Control": "private, max-age=300",
        },
      });
    }

    // 2. Cloudinary file — validate host matches configured Cloudinary CDN
    let parsedUrl: URL;
    try {
      parsedUrl = new URL(fileUrl);
    } catch {
      return NextResponse.json(
        { success: false, message: "Invalid document URL." },
        { status: 400 }
      );
    }

    const cloudName = getCloudinaryCloudName();
    const isCloudinaryUrl =
      storage === "cloudinary" ||
      (parsedUrl.hostname === "res.cloudinary.com" &&
        (!cloudName || parsedUrl.pathname.startsWith(`/${cloudName}/`)));

    if (!isCloudinaryUrl) {
      return NextResponse.json(
        { success: false, message: "Unsupported document host." },
        { status: 403 }
      );
    }

    const candidateUrls = getCloudinaryCandidateUrls({
      url: fileUrl,
      publicId,
      fileType,
      fileName: safeName,
    });

    let upstream: Response | null = null;
    for (const candidateUrl of candidateUrls) {
      const attempt = await fetch(candidateUrl).catch(() => null);
      if (attempt && attempt.ok) {
        upstream = attempt;
        break;
      }
      if (attempt && !upstream) {
        upstream = attempt;
      }
    }

    if (!upstream || !upstream.ok) {
      const status = upstream?.status || 404;
      const friendlyMessage =
        status === 404
          ? "This document file is no longer available in cloud storage (404). Please remove this record and re-upload the file."
          : `Failed to fetch document preview (${status}).`;

      const acceptHeader = request.headers.get("accept") || "";
      if (acceptHeader.includes("text/html")) {
        const html = `<!doctype html><html><head><meta charset="utf-8"><title>Document Unavailable</title><style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;font-family:system-ui,-apple-system,sans-serif;background:#f8fafc;color:#0f172a;padding:24px}.card{max-width:440px;background:#fff;border:1px solid #e2e8f0;border-radius:16px;padding:28px;text-align:center;box-shadow:0 8px 24px rgba(15,23,42,.06)}.badge{display:inline-block;padding:4px 10px;border-radius:999px;background:#fef2f2;color:#dc2626;font-size:12px;font-weight:700;margin-bottom:12px}h1{margin:0 0 8px;font-size:18px}p{margin:0;font-size:13px;line-height:1.6;color:#475569}</style></head><body><div class="card"><span class="badge">HTTP ${status}</span><h1>Document Unavailable</h1><p>${friendlyMessage}</p></div></body></html>`;
        return new NextResponse(html, {
          status,
          headers: { "Content-Type": "text/html; charset=utf-8" },
        });
      }

      return NextResponse.json(
        {
          success: false,
          message: friendlyMessage,
        },
        { status }
      );
    }

    const arrayBuffer = await upstream.arrayBuffer();
    const resolvedType =
      fileType || upstream.headers.get("content-type") || contentType;

    return new NextResponse(arrayBuffer, {
      status: 200,
      headers: {
        "Content-Type": resolvedType,
        "Content-Disposition": `${dispositionType}; filename="${safeName}"`,
        "Cache-Control": "private, max-age=300",
      },
    });
  } catch (error: unknown) {
    return NextResponse.json(
      {
        success: false,
        message: error instanceof Error ? error.message : "Failed to preview document.",
      },
      { status: 500 }
    );
  }
}
