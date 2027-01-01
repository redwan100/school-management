import { v2 as cloudinary } from "cloudinary";

export function isCloudinaryConfigured(): boolean {
  const url = (process.env.CLOUDINARY_URL || "").trim();
  const cloudName = (process.env.CLOUDINARY_CLOUD_NAME || "").trim();
  const apiKey = (process.env.CLOUDINARY_API_KEY || "").trim();
  const apiSecret = (process.env.CLOUDINARY_API_SECRET || "").trim();

  return Boolean(url || (cloudName && apiKey && apiSecret));
}

export function getCloudinaryCloudName(): string {
  const explicit = (process.env.CLOUDINARY_CLOUD_NAME || "").trim();
  if (explicit) return explicit;
  const url = (process.env.CLOUDINARY_URL || "").trim();
  const match = /@([A-Za-z0-9_-]+)/.exec(url);
  return match ? match[1] : "";
}

function configureCloudinary() {
  const cloudName = (process.env.CLOUDINARY_CLOUD_NAME || "").trim();
  const apiKey = (process.env.CLOUDINARY_API_KEY || "").trim();
  const apiSecret = (process.env.CLOUDINARY_API_SECRET || "").trim();

  if (cloudName && apiKey && apiSecret) {
    cloudinary.config({
      cloud_name: cloudName,
      api_key: apiKey,
      api_secret: apiSecret,
      secure: true,
    });
  } else if (process.env.CLOUDINARY_URL) {
    cloudinary.config({ secure: true });
  }
}

export interface CloudinaryUploadResult {
  url: string;
  publicId: string;
  resourceType: string;
  bytes: number;
}

export async function uploadBufferToCloudinary({
  buffer,
  folder,
  fileName,
  resourceType = "auto",
}: {
  buffer: Buffer;
  folder: string;
  fileName: string;
  resourceType?: "image" | "raw" | "video" | "auto";
}): Promise<CloudinaryUploadResult> {
  configureCloudinary();

  const extMatch = /\.([a-zA-Z0-9]+)$/.exec(fileName);
  const ext = extMatch ? extMatch[1].toLowerCase() : "";
  const cleanBaseName = fileName
    .replace(/\.[^.]+$/, "")
    .replace(/[^a-zA-Z0-9_-]/g, "_")
    .slice(0, 60);

  const publicId =
    resourceType === "raw" && ext
      ? `${Date.now()}-${cleanBaseName || "file"}.${ext}`
      : `${Date.now()}-${cleanBaseName || "file"}`;

  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: `school-management/${folder}`,
        resource_type: resourceType,
        public_id: publicId,
        use_filename: false,
        overwrite: false,
      },
      (error, result) => {
        if (error || !result) {
          const message =
            (error as { message?: string } | null)?.message ||
            (typeof error === "string" ? error : "Cloudinary upload failed");
          reject(new Error(message));
          return;
        }
        resolve({
          url: result.secure_url,
          publicId: result.public_id,
          resourceType: result.resource_type,
          bytes: result.bytes,
        });
      }
    );

    stream.end(buffer);
  });
}

function inferResourceTypeAndFormat({
  url,
  publicId,
  fileType,
  fileName,
}: {
  url?: string | null;
  publicId?: string | null;
  fileType?: string | null;
  fileName?: string | null;
}): { resourceType: "image" | "raw" | "video"; format: string; resolvedPublicId: string } {
  const rawUrl = String(url || "");
  let resourceType: "image" | "raw" | "video" = "image";

  if (rawUrl.includes("/raw/upload/")) {
    resourceType = "raw";
  } else if (rawUrl.includes("/video/upload/")) {
    resourceType = "video";
  } else if (rawUrl.includes("/image/upload/")) {
    resourceType = "image";
  } else if (
    fileType &&
    !fileType.startsWith("image/") &&
    fileType !== "application/pdf"
  ) {
    resourceType = "raw";
  }

  let resolvedPublicId = String(publicId || "").trim();
  if (!resolvedPublicId && rawUrl.includes("/upload/")) {
    const afterUpload = rawUrl.split("/upload/")[1] || "";
    const withoutVersion = afterUpload.replace(/^v\d+\//, "");
    resolvedPublicId =
      resourceType === "raw"
        ? withoutVersion
        : withoutVersion.replace(/\.[^/.]+$/, "");
  }

  const extFromUrl = /\.([a-zA-Z0-9]+)(?:\?|$)/.exec(rawUrl)?.[1]?.toLowerCase() || "";
  const extFromName = /\.([a-zA-Z0-9]+)$/.exec(String(fileName || ""))?.[1]?.toLowerCase() || "";
  const formatFromMime =
    fileType === "application/pdf"
      ? "pdf"
      : fileType === "image/png"
      ? "png"
      : fileType === "image/jpeg"
      ? "jpg"
      : fileType === "image/webp"
      ? "webp"
      : "";

  const format = extFromUrl || extFromName || formatFromMime || "";
  return { resourceType, format, resolvedPublicId };
}

/**
 * Generates a short-lived signed Cloudinary download URL that bypasses anonymous
 * PDF/raw ACL restrictions (`401 deny or ACL failure`) on free accounts.
 */
export function getCloudinarySignedDownloadUrl({
  url,
  publicId,
  fileType,
  fileName,
}: {
  url?: string | null;
  publicId?: string | null;
  fileType?: string | null;
  fileName?: string | null;
}): string | null {
  if (!isCloudinaryConfigured()) return null;
  configureCloudinary();

  const { resourceType, format, resolvedPublicId } = inferResourceTypeAndFormat({
    url,
    publicId,
    fileType,
    fileName,
  });

  if (!resolvedPublicId) return null;

  return cloudinary.utils.private_download_url(resolvedPublicId, format, {
    resource_type: resourceType,
    type: "upload",
    expires_at: Math.floor(Date.now() / 1000) + 600,
  });
}

/**
 * Generates ordered candidate Cloudinary URLs (inferred signed URL, alternate resource-type
 * signed URL for legacy PDF uploads, and original URL) so previews recover cleanly.
 */
export function getCloudinaryCandidateUrls({
  url,
  publicId,
  fileType,
  fileName,
}: {
  url?: string | null;
  publicId?: string | null;
  fileType?: string | null;
  fileName?: string | null;
}): string[] {
  const candidates: string[] = [];
  const pushUnique = (val?: string | null) => {
    if (val && !candidates.includes(val)) candidates.push(val);
  };

  if (isCloudinaryConfigured()) {
    configureCloudinary();
    const { resourceType, format, resolvedPublicId } = inferResourceTypeAndFormat({
      url,
      publicId,
      fileType,
      fileName,
    });

    if (resolvedPublicId) {
      if (resourceType === "raw" && format && resolvedPublicId.toLowerCase().endsWith(`.${format}`)) {
        pushUnique(
          cloudinary.utils.private_download_url(resolvedPublicId, "", {
            resource_type: "raw",
            type: "upload",
            expires_at: Math.floor(Date.now() / 1000) + 600,
          })
        );
      }

      pushUnique(
        cloudinary.utils.private_download_url(resolvedPublicId, format, {
          resource_type: resourceType,
          type: "upload",
          expires_at: Math.floor(Date.now() / 1000) + 600,
        })
      );

      // For PDFs or raw files, also try the alternate resource_type / publicId format
      if (fileType === "application/pdf" || format === "pdf") {
        const altType = resourceType === "image" ? "raw" : "image";
        const altId =
          altType === "raw" && !resolvedPublicId.toLowerCase().endsWith(".pdf")
            ? `${resolvedPublicId}.pdf`
            : resolvedPublicId.replace(/\.pdf$/i, "");
        pushUnique(
          cloudinary.utils.private_download_url(altId, altType === "raw" ? "" : "pdf", {
            resource_type: altType,
            type: "upload",
            expires_at: Math.floor(Date.now() / 1000) + 600,
          })
        );
      }
    }
  }

  pushUnique(url);
  return candidates;
}

export async function deleteFromCloudinary(
  publicId?: string | null,
  fileType?: string | null
): Promise<void> {
  if (!publicId || !isCloudinaryConfigured()) return;
  try {
    configureCloudinary();
    const resourceType =
      fileType && (fileType.startsWith("image/") || fileType === "application/pdf")
        ? "image"
        : "raw";
    await cloudinary.uploader.destroy(publicId, { resource_type: resourceType });
  } catch (err) {
    console.warn("Cloudinary delete warning:", err);
  }
}
