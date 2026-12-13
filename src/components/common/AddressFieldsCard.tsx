"use client";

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
    <div className="p-3.5 rounded-xl border border-border bg-muted/25 space-y-3">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
        Present &amp; Permanent Address
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label>Village / House / Road</Label>
          <Input
            placeholder="e.g. House 12, Mirpur"
            value={village}
            onChange={(e) => onVillageChange(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label>City / Upazila</Label>
          <Input
            placeholder="e.g. Dhaka North"
            value={city}
            onChange={(e) => onCityChange(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label>District</Label>
          <Input
            placeholder="e.g. Dhaka"
            value={district}
            onChange={(e) => onDistrictChange(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label>Postal Code</Label>
          <Input
            placeholder="e.g. 1216"
            value={postalCode}
            onChange={(e) => onPostalCodeChange(e.target.value)}
          />
        </div>
      </div>
    </div>
  );
}
