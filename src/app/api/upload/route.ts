import { NextResponse } from "next/server";
import { writeFile, mkdir } from "fs/promises";
import path from "path";
import {
  isCloudinaryConfigured,
  uploadBufferToCloudinary,
} from "@/lib/cloudinary";

export const dynamic = "force-dynamic";

const ALLOWED_FOLDERS = new Set([
  "fees",
  "blogs",
  "avatars",
  "photos",
  "branding",
  "documents",
  "expenses",
  "notices",
]);

const PHOTO_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/svg+xml",
  "image/gif",
]);

const DOCUMENT_MIME_TYPES = new Set([
  ...PHOTO_MIME_TYPES,
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "text/plain",
  "text/csv",
]);

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB per file

export async function GET() {
  return NextResponse.json({
    success: true,
    cloudinaryConfigured: isCloudinaryConfigured(),
  });
}

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const singleFile = formData.get("file") as File | null;
    const multiFiles = formData
      .getAll("files")
      .filter((entry): entry is File => entry instanceof File && entry.size > 0);

    const filesToProcess: File[] =
      multiFiles.length > 0
        ? multiFiles
        : singleFile && singleFile.size > 0
        ? [singleFile]
        : [];

    if (filesToProcess.length === 0) {
      return NextResponse.json(
        { success: false, message: "No file uploaded" },
        { status: 400 }
      );
    }

    const rawFolder = String(formData.get("folder") || "notices")
      .trim()
      .toLowerCase();
    const targetFolder = ALLOWED_FOLDERS.has(rawFolder) ? rawFolder : "notices";
    const isPhotoFolder =
      targetFolder === "avatars" || targetFolder === "photos" || targetFolder === "branding";
    const isDocumentFolder = targetFolder === "documents";

    const useCloudinary = isCloudinaryConfigured();
    const uploadedResults: Array<{
      url: string;
      fileName: string;
      fileType: string;
      size: number;
      storage: "cloudinary" | "local";
      publicId: string | null;
    }> = [];

    for (const file of filesToProcess) {
      if (file.size > MAX_FILE_SIZE_BYTES) {
        return NextResponse.json(
          {
            success: false,
            message: `File "${file.name}" exceeds the 10MB limit.`,
          },
          { status: 400 }
        );
      }

      if (isPhotoFolder && !PHOTO_MIME_TYPES.has(file.type)) {
        return NextResponse.json(
          {
            success: false,
            message: `Only image files (JPG, PNG, WebP, GIF) are allowed for photos.`,
          },
          { status: 400 }
        );
      }

      if (!isPhotoFolder && !DOCUMENT_MIME_TYPES.has(file.type)) {
        return NextResponse.json(
          {
            success: false,
            message: isDocumentFolder
              ? `Unsupported document format for "${file.name}". Allowed: PDF, Images, Word (.doc/.docx), Excel (.xls/.xlsx), TXT/CSV.`
              : "Only Images (PNG, JPG, WebP) and PDF documents are allowed",
          },
          { status: 400 }
        );
      }

      const bytes = await file.arrayBuffer();
      const buffer = Buffer.from(bytes);

      if (useCloudinary) {
        const resourceType = PHOTO_MIME_TYPES.has(file.type) ? "auto" : "raw";
        const cloudRes = await uploadBufferToCloudinary({
          buffer,
          folder: targetFolder,
          fileName: file.name,
          resourceType,
        });
        uploadedResults.push({
          url: cloudRes.url,
          fileName: file.name,
          fileType: file.type,
          size: file.size,
          storage: "cloudinary",
          publicId: cloudRes.publicId,
        });
      } else {
        const uploadDir = path.join(
          process.cwd(),
          "public",
          "uploads",
          targetFolder
        );
        await mkdir(uploadDir, { recursive: true });

        const timestamp = Date.now();
        const rand = Math.random().toString(36).slice(2, 7);
        const cleanName = file.name.replace(/[^a-zA-Z0-9.-]/g, "_");
        const uniqueFileName = `${timestamp}-${rand}-${cleanName}`;
        const filePath = path.join(uploadDir, uniqueFileName);

        await writeFile(filePath, buffer);

        uploadedResults.push({
          url: `/uploads/${targetFolder}/${uniqueFileName}`,
          fileName: file.name,
          fileType: file.type,
          size: file.size,
          storage: "local",
          publicId: null,
        });
      }
    }

    const primary = uploadedResults[0];
    return NextResponse.json({
      success: true,
      url: primary.url,
      fileName: primary.fileName,
      fileType: primary.fileType,
      size: primary.size,
      storage: primary.storage,
      publicId: primary.publicId,
      cloudinaryConfigured: useCloudinary,
      files: uploadedResults,
      message:
        uploadedResults.length > 1
          ? `${uploadedResults.length} files uploaded successfully!`
          : "File uploaded successfully!",
    });
  } catch (error: unknown) {
    const detailedMessage =
      error instanceof Error
        ? error.message
        : typeof (error as { message?: unknown } | null)?.message === "string"
        ? String((error as { message?: unknown }).message)
        : "File upload failed";
    return NextResponse.json(
      {
        success: false,
        message: detailedMessage || "File upload failed",
        error: detailedMessage,
      },
      { status: 500 }
    );
  }
}
