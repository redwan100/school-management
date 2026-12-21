import { NextResponse } from "next/server";
import { readFile } from "fs/promises";
import path from "path";
import { prisma } from "@/lib/prisma";
import {
  getCloudinaryCloudName,
  getCloudinarySignedDownloadUrl,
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

    const signedDownloadUrl = getCloudinarySignedDownloadUrl({
      url: fileUrl,
      publicId,
      fileType,
      fileName: safeName,
    });

    let upstream = await fetch(signedDownloadUrl || fileUrl);
    if (!upstream.ok && signedDownloadUrl && fileUrl !== signedDownloadUrl) {
      upstream = await fetch(fileUrl);
    }

    if (!upstream.ok) {
      return NextResponse.json(
        {
          success: false,
          message: `Failed to fetch document preview (${upstream.status}).`,
        },
        { status: upstream.status }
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
  } catch (error: any) {
    return NextResponse.json(
      {
        success: false,
        message: error?.message || "Failed to preview document.",
      },
      { status: 500 }
    );
  }
}
