import { NextResponse } from "next/server";
import { writeFile, mkdir } from "fs/promises";
import path from "path";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get("file") as File | null;
    const rawFolder = String(formData.get("folder") || "notices").trim().toLowerCase();
    const targetFolder =
      rawFolder === "fees"
        ? "fees"
        : rawFolder === "blogs"
        ? "blogs"
        : rawFolder === "avatars"
        ? "avatars"
        : rawFolder === "expenses"
        ? "expenses"
        : "notices";

    if (!file) {
      return NextResponse.json({ success: false, message: "No file uploaded" }, { status: 400 });
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    // Validate mime types: images (png, jpg, jpeg, webp, svg) and PDF
    const allowedMime = [
      "image/jpeg",
      "image/png",
      "image/webp",
      "image/svg+xml",
      "image/gif",
      "application/pdf",
    ];

    if (!allowedMime.includes(file.type)) {
      return NextResponse.json(
        { success: false, message: "Only Images (PNG, JPG, WebP) and PDF documents are allowed" },
        { status: 400 }
      );
    }

    // Target upload folder in public/uploads/{notices|fees}
    const uploadDir = path.join(process.cwd(), "public", "uploads", targetFolder);
    await mkdir(uploadDir, { recursive: true });

    // Sanitize filename and create unique timestamped name
    const timestamp = Date.now();
    const cleanName = file.name.replace(/[^a-zA-Z0-9.-]/g, "_");
    const uniqueFileName = `${timestamp}-${cleanName}`;
    const filePath = path.join(uploadDir, uniqueFileName);

    await writeFile(filePath, buffer);

    const publicUrl = `/uploads/${targetFolder}/${uniqueFileName}`;

    return NextResponse.json({
      success: true,
      url: publicUrl,
      fileName: file.name,
      fileType: file.type,
      size: file.size,
      message: "File uploaded successfully!",
    });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        message: "File upload failed",
        error: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
