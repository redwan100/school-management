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
