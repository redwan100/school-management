"use client";

import { MapPin } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface AddressFieldsCardProps {
  village: string;
  city: string;
  district: string;
  postalCode: string;
  onVillageChange: (val: string) => void;
  onCityChange: (val: string) => void;
  onDistrictChange: (val: string) => void;
  onPostalCodeChange: (val: string) => void;
}

export function parseAddressString(raw?: string | null) {
  let village = "";
  let city = "";
  let district = "";
  let postalCode = "";

  if (!raw) return { village, city, district, postalCode };

  const parts = raw
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean);

  const postPart = parts.find((p) => p.startsWith("Post:"));
  const nonPost = parts.filter((p) => !p.startsWith("Post:"));

  if (postPart) {
    postalCode = postPart.replace("Post:", "").trim();
  }

  if (nonPost.length >= 3) {
    district = nonPost[nonPost.length - 1];
    city = nonPost[nonPost.length - 2];
    village = nonPost.slice(0, nonPost.length - 2).join(", ");
  } else if (nonPost.length === 2) {
    village = nonPost[0];
    city = nonPost[1];
  } else if (nonPost.length === 1) {
    village = nonPost[0];
  }

  return { village, city, district, postalCode };
}

export function AddressFieldsCard({
  village,
  city,
  district,
  postalCode,
  onVillageChange,
  onCityChange,
  onDistrictChange,
  onPostalCodeChange,
}: AddressFieldsCardProps) {
  return (
    <div className="p-4 rounded-xl border border-chart-4/25 bg-chart-4/[0.05] space-y-3">
      <div className="flex items-center gap-2">
        <div className="h-6 w-6 rounded-md bg-chart-4/15 text-chart-4 flex items-center justify-center shrink-0">
          <MapPin className="h-3.5 w-3.5" />
        </div>
        <p className="text-[11px] font-bold uppercase tracking-wider text-chart-4">
          Present &amp; Permanent Address
        </p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label className="text-[11px] font-semibold text-foreground/85">
            Village / House / Road
          </Label>
          <Input
            placeholder="e.g. House 12, Mirpur"
            value={village}
            onChange={(e) => onVillageChange(e.target.value)}
            className="bg-card border-border/80 focus-visible:border-chart-4 focus-visible:ring-chart-4/25"
          />
        </div>
        <div className="space-y-1.5">
          <Label className="text-[11px] font-semibold text-foreground/85">
            City / Upazila
          </Label>
          <Input
            placeholder="e.g. Dhaka North"
            value={city}
            onChange={(e) => onCityChange(e.target.value)}
            className="bg-card border-border/80 focus-visible:border-chart-4 focus-visible:ring-chart-4/25"
          />
        </div>
        <div className="space-y-1.5">
          <Label className="text-[11px] font-semibold text-foreground/85">District</Label>
          <Input
            placeholder="e.g. Dhaka"
            value={district}
            onChange={(e) => onDistrictChange(e.target.value)}
            className="bg-card border-border/80 focus-visible:border-chart-4 focus-visible:ring-chart-4/25"
          />
        </div>
        <div className="space-y-1.5">
          <Label className="text-[11px] font-semibold text-foreground/85">Postal Code</Label>
          <Input
            placeholder="e.g. 1216"
            value={postalCode}
            onChange={(e) => onPostalCodeChange(e.target.value)}
            className="bg-card border-border/80 focus-visible:border-chart-4 focus-visible:ring-chart-4/25"
          />
        </div>
      </div>
    </div>
  );
}
