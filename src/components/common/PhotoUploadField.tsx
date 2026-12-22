"use client";

import { useState, useRef } from "react";
import toast from "react-hot-toast";
import { Camera, X, Loader2 } from "lucide-react";
import { KubaiDuotoneUpload } from "@/components/icons/KubaiDuotoneUploadIcon";
import { Button } from "@/components/ui/button";

interface PhotoUploadFieldProps {
  value: string;
  onChange: (url: string) => void;
  fallbackInitials?: string;
  label?: string;
  description?: string;
}

export function PhotoUploadField({
  value,
  onChange,
  fallbackInitials = "U",
  label = "Profile Photo (Optional)",
  description = "PNG, JPG, WebP up to 5MB",
}: PhotoUploadFieldProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast.error("Please select an image file (JPG, PNG, WebP).");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Photo must be 5MB or smaller.");
      return;
    }

    setIsUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("folder", "avatars");

      const res = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!data?.success || !data?.url) {
        toast.error(data?.message || "Photo upload failed.");
        return;
      }
      onChange(data.url);
      toast.success("Photo uploaded successfully!");
    } catch (err: any) {
      toast.error(err?.message || "Failed to upload photo.");
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="p-3.5 rounded-xl border border-border/80 bg-card/70">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="h-14 w-14 rounded-2xl border border-primary/25 bg-gradient-to-br from-primary/15 to-chart-5/15 text-primary font-bold text-sm flex items-center justify-center overflow-hidden shrink-0">
            {value ? (
              <img src={value} alt="Profile photo preview" className="h-full w-full object-cover" />
            ) : (
              <span>{fallbackInitials}</span>
            )}
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-foreground">{label}</p>
            <p className="text-[11px] text-muted-foreground">{description}</p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <input
            ref={inputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            className="hidden"
            onChange={handleFileSelected}
            disabled={isUploading}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isUploading}
            onClick={() => inputRef.current?.click()}
            className="h-8 px-3 text-xs font-semibold rounded-lg gap-1.5 bg-background border-primary/25 text-primary hover:bg-primary/10 cursor-pointer"
          >
            {isUploading ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Uploading...
              </>
            ) : (
              <>
                {value ? <Camera className="h-3.5 w-3.5" /> : <KubaiDuotoneUpload className="h-3.5 w-3.5" />}
                {value ? "Change Photo" : "Upload Photo"}
              </>
            )}
          </Button>
          {value && !isUploading && (
            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              onClick={() => {
                onChange("");
                toast.success("Photo removed.");
              }}
              title="Remove photo"
              className="h-8 w-8 rounded-lg border-destructive/25 text-destructive hover:bg-destructive/10 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
