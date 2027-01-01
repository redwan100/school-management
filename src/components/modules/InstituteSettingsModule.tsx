"use client";

import { useMemo, useRef, useState } from "react";
import toast from "react-hot-toast";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";
import { SettingsPageSkeleton } from "@/components/common/PageSkeletons";
import {
  useGetInstitutionSettingsQuery,
  useUpdateInstitutionSettingsMutation,
} from "@/redux/api/baseApi";
import { syncTenantName } from "@/redux/features/authSlice";
import { setSchoolName } from "@/redux/features/schoolSlice";
import {
  BRAND_COLOR_PRESETS,
  buildEmailBrandPalette,
  DEFAULT_CAMPUS_BANNER,
  DEFAULT_INSTITUTION_BRANDING,
  normalizeBrandingRecord,
  normalizeHexColor,
} from "@/lib/branding";
import { useInstitutionBranding } from "@/components/providers/BrandingProvider";
import { BrandLogo } from "@/components/common/BrandLogo";
import { DashboardBanner } from "@/components/common/DashboardBanner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { BackupExportPanel } from "@/components/modules/BackupExportPanel";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ShadcnSelect } from "@/components/ui/form-field";
import {
  Archive,
  Building2,
  Check,
  Globe,
  ImageIcon,
  Loader2,
  Mail,
  MapPin,
  Palette,
  Phone,
  RefreshCw,
  Save,
  Sparkles,
  Trash2,
} from "lucide-react";
import { KubaiDuotoneUpload } from "@/components/icons/KubaiDuotoneUploadIcon";

interface SettingsFormState {
  name: string;
  siteTitle: string;
  tagline: string;
  description: string;
  brandColor: string;
  logoUrl: string;
  bannerUrl: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  country: string;
  website: string;
  establishedYear: string;
  officeHours: string;
  currency: string;
  timezone: string;
}

const CURRENCY_OPTIONS = [
  { value: "BDT", label: "BDT — Bangladeshi Taka (৳)" },
  { value: "USD", label: "USD — US Dollar ($)" },
  { value: "EUR", label: "EUR — Euro (€)" },
  { value: "GBP", label: "GBP — British Pound (£)" },
  { value: "INR", label: "INR — Indian Rupee (₹)" },
];

const TIMEZONE_OPTIONS = [
  { value: "Asia/Dhaka", label: "Asia/Dhaka (UTC+06:00)" },
  { value: "Asia/Kolkata", label: "Asia/Kolkata (UTC+05:30)" },
  { value: "Asia/Dubai", label: "Asia/Dubai (UTC+04:00)" },
  { value: "Europe/London", label: "Europe/London (UTC+00:00)" },
  { value: "America/New_York", label: "America/New_York (UTC-05:00)" },
  { value: "UTC", label: "UTC (Coordinated Universal Time)" },
];

function mapBrandingToForm(source = DEFAULT_INSTITUTION_BRANDING): SettingsFormState {
  return {
    name: source.name || "",
    siteTitle: source.siteTitle || "",
    tagline: source.tagline || "",
    description: source.description || "",
    brandColor: normalizeHexColor(source.brandColor),
    logoUrl: source.logoUrl || "",
    bannerUrl: source.bannerUrl || DEFAULT_CAMPUS_BANNER,
    email: source.email || "",
    phone: source.phone || "",
    address: source.address || "",
    city: source.city || "",
    country: source.country || "Bangladesh",
    website: source.website || "",
    establishedYear: source.establishedYear || "",
    officeHours: source.officeHours || "",
    currency: source.currency || "BDT",
    timezone: source.timezone || "Asia/Dhaka",
  };
}

export default function InstituteSettingsModule() {
  const dispatch = useAppDispatch();
  const { activeTenantId } = useAppSelector((state) => state.auth);
  const { refetchBranding } = useInstitutionBranding();

  const { data: settingsRes, isLoading, isFetching } = useGetInstitutionSettingsQuery(
    activeTenantId || undefined
  );
  const [updateSettings, { isLoading: isSaving }] = useUpdateInstitutionSettingsMutation();

  const loadedBranding = useMemo(
    () => (settingsRes?.data ? normalizeBrandingRecord(settingsRes.data) : DEFAULT_INSTITUTION_BRANDING),
    [settingsRes]
  );

  const baselineForm = useMemo(() => mapBrandingToForm(loadedBranding), [loadedBranding]);
  const [draftOverrides, setDraftOverrides] = useState<Partial<SettingsFormState>>({});
  const form = useMemo(
    () => ({ ...baselineForm, ...draftOverrides }),
    [baselineForm, draftOverrides]
  );
  const [previewTab, setPreviewTab] = useState<"website" | "email">("website");
  const [activeSettingsTab, setActiveSettingsTab] = useState<"branding" | "backups">("branding");
  const [uploadingTarget, setUploadingTarget] = useState<"logo" | "banner" | null>(null);

  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const bannerInputRef = useRef<HTMLInputElement | null>(null);

  const isDirty = useMemo(
    () =>
      (Object.keys(draftOverrides) as Array<keyof SettingsFormState>).some(
        (key) => draftOverrides[key] !== undefined && draftOverrides[key] !== baselineForm[key]
      ),
    [draftOverrides, baselineForm]
  );

  const normalizedPreviewColor = useMemo(
    () => normalizeHexColor(form.brandColor),
    [form.brandColor]
  );

  const emailPalette = useMemo(
    () => buildEmailBrandPalette(normalizedPreviewColor),
    [normalizedPreviewColor]
  );

  const updateField = <K extends keyof SettingsFormState>(key: K, value: SettingsFormState[K]) => {
    setDraftOverrides((prev) => ({ ...prev, [key]: value }));
  };

  const handleUploadAsset = async (
    file: File | undefined,
    target: "logo" | "banner"
  ) => {
    if (!file) return;
    setUploadingTarget(target);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("folder", "branding");

      const res = await fetch("/api/upload", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok || !data?.success || !data?.url) {
        throw new Error(data?.message || "Failed to upload image.");
      }

      if (target === "logo") {
        updateField("logoUrl", data.url);
        toast.success("Institute logo uploaded! Click Save Changes to publish.");
      } else {
        updateField("bannerUrl", data.url);
        toast.success("Campus banner uploaded! Click Save Changes to publish.");
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Image upload failed.");
    } finally {
      setUploadingTarget(null);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!form.name.trim()) {
      toast.error("Institute name is required.");
      return;
    }
    if (!form.email.trim()) {
      toast.error("Official email is required.");
      return;
    }
    if (!/^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6})$/.test(form.brandColor.trim())) {
      toast.error("Please enter a valid Hex Brand Color (e.g. #174BD7).");
      return;
    }

    try {
      const res = await updateSettings({
        tenantId: loadedBranding.id || activeTenantId || undefined,
        ...form,
        brandColor: normalizeHexColor(form.brandColor),
      }).unwrap();

      if (res?.data?.name) {
        dispatch(syncTenantName(res.data.name));
        dispatch(setSchoolName(res.data.name));
      }
      setDraftOverrides({});
      refetchBranding();
    } catch {
      // Handled automatically by rtkQueryToastMiddleware
    }
  };

  const handleReset = () => {
    setDraftOverrides({});
    toast.success("Reverted unsaved changes.");
  };

  if (isLoading && !settingsRes) {
    return <SettingsPageSkeleton />;
  }

  return (
    <div className="space-y-6">
      <DashboardBanner
        badgeText="Global Branding & Configuration"
        badgeSubtext={loadedBranding.name}
        title="Institute Settings & Theme Studio"
        description="Configure your institution's name, logo, title, brand color, address, and contact details. Saved updates apply live across the dashboard, public website, login portal, print sheets, and all Resend email templates."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {activeSettingsTab === "branding" && isDirty && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleReset}
                className="h-9 rounded-lg px-3.5 text-xs font-medium gap-1.5 cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Reset
              </Button>
            )}
            {activeSettingsTab === "branding" && (
              <Button
                type="submit"
                form="institute-settings-form"
                size="sm"
                disabled={isSaving || isFetching}
                className="h-9 rounded-lg px-4 text-xs font-semibold gap-1.5 cursor-pointer shadow-xs"
              >
                {isSaving ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Save className="h-3.5 w-3.5" />
                )}
                {isSaving ? "Publishing..." : "Save & Apply Sitewide"}
              </Button>
            )}
          </div>
        }
      />

      <Tabs
        value={activeSettingsTab}
        onValueChange={(val) => setActiveSettingsTab(val as "branding" | "backups")}
        className="space-y-5"
      >
        <TabsList className="h-11 rounded-xl bg-muted/60 p-1 border border-border/70 shadow-xs">
          <TabsTrigger
            value="branding"
            className="rounded-lg px-4 text-xs font-semibold gap-2 cursor-pointer"
          >
            <Palette className="h-3.5 w-3.5 text-primary" />
            Branding &amp; Theme Studio
          </TabsTrigger>
          <TabsTrigger
            value="backups"
            className="rounded-lg px-4 text-xs font-semibold gap-2 cursor-pointer"
          >
            <Archive className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
            Backup &amp; Data Export
          </TabsTrigger>
        </TabsList>

        <TabsContent value="branding" className="mt-0">
          <form
            id="institute-settings-form"
            onSubmit={handleSave}
            className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start"
          >
        {/* LEFT COLUMN: Configuration Cards */}
        <div className="xl:col-span-7 space-y-5">
          {/* Card 1: Identity & Portal Title */}
          <Card className="rounded-2xl border border-border/80 bg-card shadow-xs">
            <CardHeader className="pb-4 border-b border-border/60">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="h-8 w-8 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                    <Building2 className="h-4 w-4" />
                  </div>
                  <div>
                    <CardTitle className="text-sm font-bold">Institute Identity &amp; Titles</CardTitle>
                    <CardDescription className="text-xs">
                      Displayed across navigation bars, browser tab title, and official headers.
                    </CardDescription>
                  </div>
                </div>
                {isDirty && (
                  <Badge variant="outline" className="text-[10px] border-amber-500/40 text-amber-600 dark:text-amber-400">
                    Unsaved Edits
                  </Badge>
                )}
              </div>
            </CardHeader>
            <CardContent className="p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="inst-name" className="text-xs font-semibold">
                    Institute Name <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="inst-name"
                    value={form.name}
                    onChange={(e) => updateField("name", e.target.value)}
                    placeholder="e.g. Ideal International School"
                    className="h-9 text-xs"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="inst-est" className="text-xs font-semibold">
                    Established Year
                  </Label>
                  <Input
                    id="inst-est"
                    value={form.establishedYear}
                    onChange={(e) => updateField("establishedYear", e.target.value)}
                    placeholder="e.g. 1998"
                    className="h-9 text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="inst-title" className="text-xs font-semibold">
                    Website / Portal Title (Browser Tab)
                  </Label>
                  <Input
                    id="inst-title"
                    value={form.siteTitle}
                    onChange={(e) => updateField("siteTitle", e.target.value)}
                    placeholder="e.g. Ideal International School — Management Portal"
                    className="h-9 text-xs"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="inst-tagline" className="text-xs font-semibold">
                    Tagline / Subtitle
                  </Label>
                  <Input
                    id="inst-tagline"
                    value={form.tagline}
                    onChange={(e) => updateField("tagline", e.target.value)}
                    placeholder="e.g. Est. 1998 • Excellence in Education"
                    className="h-9 text-xs"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="inst-desc" className="text-xs font-semibold">
                  Institutional Description (Public Site &amp; SEO)
                </Label>
                <Textarea
                  id="inst-desc"
                  rows={3}
                  value={form.description}
                  onChange={(e) => updateField("description", e.target.value)}
                  placeholder="Briefly describe your campus vision, academic levels, and mission..."
                  className="text-xs resize-none"
                />
              </div>
            </CardContent>
          </Card>

          {/* Card 2: Logo & Campus Banner Images */}
          <Card className="rounded-2xl border border-border/80 bg-card shadow-xs">
            <CardHeader className="pb-4 border-b border-border/60">
              <div className="flex items-center gap-2.5">
                <div className="h-8 w-8 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                  <ImageIcon className="h-4 w-4" />
                </div>
                <div>
                  <CardTitle className="text-sm font-bold">Logo &amp; Campus Media</CardTitle>
                  <CardDescription className="text-xs">
                    Upload your school crest/logo and hero banner image (used on site, login &amp; emails).
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-5 space-y-5">
              {/* Institute Logo Uploader */}
              <div className="p-4 rounded-xl border border-border/70 bg-muted/20 flex flex-col sm:flex-row sm:items-center gap-4">
                <BrandLogo
                  logoUrl={form.logoUrl}
                  schoolName={form.name}
                  className="h-16 w-16 rounded-2xl"
                  iconClassName="h-7 w-7"
                />
                <div className="flex-1 min-w-0 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold text-foreground">Institute Logo</p>
                      <p className="text-[11px] text-muted-foreground">
                        Recommended: Square PNG, SVG or WebP (e.g. 256×256px)
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <input
                        ref={logoInputRef}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          e.target.value = "";
                          handleUploadAsset(file, "logo");
                        }}
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={uploadingTarget === "logo"}
                        onClick={() => logoInputRef.current?.click()}
                        className="h-8 px-3 text-xs gap-1.5 cursor-pointer"
                      >
                        {uploadingTarget === "logo" ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <KubaiDuotoneUpload className="h-3.5 w-3.5" />
                        )}
                        Upload Logo
                      </Button>
                      {form.logoUrl && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => updateField("logoUrl", "")}
                          title="Remove logo"
                          className="h-8 w-8 text-destructive hover:bg-destructive/10 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      )}
                    </div>
                  </div>
                  <Input
                    value={form.logoUrl}
                    onChange={(e) => updateField("logoUrl", e.target.value)}
                    placeholder="Or paste public logo URL (https://...)"
                    className="h-8 text-[11px] bg-card"
                  />
                </div>
              </div>

              {/* Campus Hero Banner Uploader */}
              <div className="p-4 rounded-xl border border-border/70 bg-muted/20 flex flex-col sm:flex-row sm:items-center gap-4">
                <div className="w-28 aspect-[16/10] rounded-xl overflow-hidden border border-border bg-muted shrink-0">
                  <img
                    src={form.bannerUrl || DEFAULT_CAMPUS_BANNER}
                    alt="Campus Banner Preview"
                    className="h-full w-full object-cover"
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).src = DEFAULT_CAMPUS_BANNER;
                    }}
                  />
                </div>
                <div className="flex-1 min-w-0 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold text-foreground">Campus Hero Banner</p>
                      <p className="text-[11px] text-muted-foreground">
                        Shown on the public landing page &amp; portal login showcase
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <input
                        ref={bannerInputRef}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          e.target.value = "";
                          handleUploadAsset(file, "banner");
                        }}
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={uploadingTarget === "banner"}
                        onClick={() => bannerInputRef.current?.click()}
                        className="h-8 px-3 text-xs gap-1.5 cursor-pointer"
                      >
                        {uploadingTarget === "banner" ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <KubaiDuotoneUpload className="h-3.5 w-3.5" />
                        )}
                        Upload Banner
                      </Button>
                      {form.bannerUrl !== DEFAULT_CAMPUS_BANNER && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => updateField("bannerUrl", DEFAULT_CAMPUS_BANNER)}
                          className="h-8 px-2.5 text-[11px] text-muted-foreground cursor-pointer"
                        >
                          Default
                        </Button>
                      )}
                    </div>
                  </div>
                  <Input
                    value={form.bannerUrl}
                    onChange={(e) => updateField("bannerUrl", e.target.value)}
                    placeholder="/images/campus-hero.jpg or https://..."
                    className="h-8 text-[11px] bg-card"
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Card 3: Website & Email Brand Color */}
          <Card className="rounded-2xl border border-border/80 bg-card shadow-xs">
            <CardHeader className="pb-4 border-b border-border/60">
              <div className="flex items-center gap-2.5">
                <div className="h-8 w-8 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                  <Palette className="h-4 w-4" />
                </div>
                <div>
                  <CardTitle className="text-sm font-bold">Website &amp; Email Brand Color</CardTitle>
                  <CardDescription className="text-xs">
                    Applies dynamically to buttons, active navigation, badges, highlights, and HTML emails.
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-5 space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <label className="flex items-center gap-2.5 p-2 pr-3 rounded-xl border border-border bg-muted/20 cursor-pointer hover:border-primary/40 transition-colors">
                  <input
                    type="color"
                    value={normalizedPreviewColor}
                    onChange={(e) => updateField("brandColor", e.target.value.toUpperCase())}
                    aria-label="Choose custom brand color"
                    className="h-8 w-10 rounded-lg border-0 bg-transparent cursor-pointer p-0"
                  />
                  <div className="text-left">
                    <span className="text-[10px] uppercase tracking-wider font-bold text-muted-foreground block">
                      Custom Picker
                    </span>
                    <span className="text-xs font-mono font-bold text-foreground">
                      {normalizedPreviewColor}
                    </span>
                  </div>
                </label>

                <div className="w-40 space-y-1">
                  <Label htmlFor="inst-hex" className="text-[11px] font-semibold text-muted-foreground">
                    Hex Code
                  </Label>
                  <Input
                    id="inst-hex"
                    value={form.brandColor}
                    onChange={(e) => updateField("brandColor", e.target.value.toUpperCase())}
                    placeholder="#174BD7"
                    className="h-9 text-xs font-mono"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-[11px] font-semibold text-muted-foreground">Curated Institutional Presets</p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {BRAND_COLOR_PRESETS.map((preset) => {
                    const isSelected = normalizedPreviewColor === preset.hex;
                    return (
                      <button
                        key={preset.hex}
                        type="button"
                        onClick={() => updateField("brandColor", preset.hex)}
                        className={`flex items-center gap-2 px-2.5 py-2 rounded-xl border text-left transition-all cursor-pointer ${
                          isSelected
                            ? "border-primary bg-primary/8 shadow-2xs"
                            : "border-border/70 bg-card hover:border-border hover:bg-muted/30"
                        }`}
                      >
                        <span
                          className="h-5 w-5 rounded-md shrink-0 flex items-center justify-center border border-black/10"
                          style={{ backgroundColor: preset.hex }}
                        >
                          {isSelected && <Check className="h-3 w-3 text-white" />}
                        </span>
                        <span className="text-[11px] font-semibold text-foreground truncate">
                          {preset.name}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Card 4: Contact & Regional Information */}
          <Card className="rounded-2xl border border-border/80 bg-card shadow-xs">
            <CardHeader className="pb-4 border-b border-border/60">
              <div className="flex items-center gap-2.5">
                <div className="h-8 w-8 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                  <MapPin className="h-4 w-4" />
                </div>
                <div>
                  <CardTitle className="text-sm font-bold">Contact, Address &amp; Regional Preferences</CardTitle>
                  <CardDescription className="text-xs">
                    Used on public footer, admissions helpdesk, and email support blocks.
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="inst-email" className="text-xs font-semibold">
                    Official Email <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="inst-email"
                    type="email"
                    value={form.email}
                    onChange={(e) => updateField("email", e.target.value)}
                    placeholder="admin@school.edu"
                    className="h-9 text-xs"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="inst-phone" className="text-xs font-semibold">
                    Phone Number
                  </Label>
                  <Input
                    id="inst-phone"
                    value={form.phone}
                    onChange={(e) => updateField("phone", e.target.value)}
                    placeholder="+880 2-9550112"
                    className="h-9 text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="inst-website" className="text-xs font-semibold">
                    Official Website URL
                  </Label>
                  <Input
                    id="inst-website"
                    value={form.website}
                    onChange={(e) => updateField("website", e.target.value)}
                    placeholder="https://yourschool.edu"
                    className="h-9 text-xs"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="inst-hours" className="text-xs font-semibold">
                    Campus Office Hours
                  </Label>
                  <Input
                    id="inst-hours"
                    value={form.officeHours}
                    onChange={(e) => updateField("officeHours", e.target.value)}
                    placeholder="Sunday – Thursday: 8:00 AM – 4:00 PM"
                    className="h-9 text-xs"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="inst-address" className="text-xs font-semibold">
                  Campus Address
                </Label>
                <Input
                  id="inst-address"
                  value={form.address}
                  onChange={(e) => updateField("address", e.target.value)}
                  placeholder="Motijheel Academic Campus, Dhaka-1000, Bangladesh"
                  className="h-9 text-xs"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="inst-city" className="text-xs font-semibold">
                    City
                  </Label>
                  <Input
                    id="inst-city"
                    value={form.city}
                    onChange={(e) => updateField("city", e.target.value)}
                    placeholder="Dhaka"
                    className="h-9 text-xs"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="inst-country" className="text-xs font-semibold">
                    Country
                  </Label>
                  <Input
                    id="inst-country"
                    value={form.country}
                    onChange={(e) => updateField("country", e.target.value)}
                    placeholder="Bangladesh"
                    className="h-9 text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Currency</Label>
                  <ShadcnSelect
                    value={form.currency}
                    onValueChange={(val) => updateField("currency", val)}
                    options={CURRENCY_OPTIONS}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Timezone</Label>
                  <ShadcnSelect
                    value={form.timezone}
                    onValueChange={(val) => updateField("timezone", val)}
                    options={TIMEZONE_OPTIONS}
                  />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* RIGHT COLUMN: Sticky Real-Time Multi-Surface Preview */}
        <div className="xl:col-span-5 space-y-4 xl:sticky xl:top-20">
          <Card className="rounded-2xl border border-border/80 bg-card shadow-xs overflow-hidden">
            <CardHeader className="p-4 border-b border-border/70 bg-muted/25 flex flex-row items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-primary" />
                <div>
                  <CardTitle className="text-xs font-bold uppercase tracking-wider">
                    Live Multi-Channel Preview
                  </CardTitle>
                  <CardDescription className="text-[11px]">
                    Instant preview before publishing sitewide
                  </CardDescription>
                </div>
              </div>

              <div className="inline-flex rounded-lg bg-background p-0.5 border border-border">
                <button
                  type="button"
                  onClick={() => setPreviewTab("website")}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer transition-colors flex items-center gap-1 ${
                    previewTab === "website"
                      ? "bg-primary text-primary-foreground shadow-2xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <Globe className="h-3 w-3" />
                  Website
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewTab("email")}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer transition-colors flex items-center gap-1 ${
                    previewTab === "email"
                      ? "bg-primary text-primary-foreground shadow-2xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <Mail className="h-3 w-3" />
                  Email
                </button>
              </div>
            </CardHeader>

            <CardContent className="p-4">
              {previewTab === "website" ? (
                <div className="rounded-xl border border-border overflow-hidden bg-background shadow-sm">
                  {/* Mock Browser Bar */}
                  <div className="px-3 py-2 bg-muted/50 border-b border-border flex items-center gap-2">
                    <div className="flex items-center gap-1">
                      <span className="h-2 w-2 rounded-full bg-rose-400" />
                      <span className="h-2 w-2 rounded-full bg-amber-400" />
                      <span className="h-2 w-2 rounded-full bg-emerald-400" />
                    </div>
                    <div className="flex-1 bg-background border border-border/80 rounded-md px-2.5 py-1 text-[10px] text-muted-foreground truncate">
                      {form.siteTitle || `${form.name || "Your Institute"} — Portal`}
                    </div>
                  </div>

                  {/* Mock Website Navbar */}
                  <div className="px-3.5 py-2.5 border-b border-border/80 flex items-center justify-between gap-2 bg-card">
                    <div className="flex items-center gap-2 min-w-0">
                      {form.logoUrl ? (
                        <img
                          src={form.logoUrl}
                          alt="Logo Preview"
                          className="h-7 w-7 rounded-lg object-cover border border-border shrink-0"
                        />
                      ) : (
                        <div
                          className="h-7 w-7 rounded-lg flex items-center justify-center text-[10px] font-bold shrink-0"
                          style={{
                            backgroundColor: emailPalette.primary,
                            color: emailPalette.primaryFg,
                          }}
                        >
                          {(form.name || "SC").slice(0, 2).toUpperCase()}
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="text-[11px] font-bold text-foreground truncate">
                          {form.name || "Institute Name"}
                        </p>
                        <p className="text-[9px] text-muted-foreground truncate">
                          {form.tagline || "Tagline"}
                        </p>
                      </div>
                    </div>
                    <span
                      className="px-2.5 py-1 rounded-md text-[10px] font-semibold shrink-0"
                      style={{
                        backgroundColor: emailPalette.primary,
                        color: emailPalette.primaryFg,
                      }}
                    >
                      Portal Login
                    </span>
                  </div>

                  {/* Mock Hero */}
                  <div className="p-3.5 space-y-3">
                    <div className="relative h-28 rounded-lg overflow-hidden border border-border/60 bg-muted">
                      <img
                        src={form.bannerUrl || DEFAULT_CAMPUS_BANNER}
                        alt="Campus Hero"
                        className="h-full w-full object-cover"
                        onError={(e) => {
                          (e.currentTarget as HTMLImageElement).src = DEFAULT_CAMPUS_BANNER;
                        }}
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/25 to-transparent" />
                      <div className="absolute bottom-2.5 left-3 right-3 text-white">
                        <p className="text-[9px] uppercase tracking-wider opacity-85">
                          Est. {form.establishedYear || "1998"}
                        </p>
                        <p className="text-xs font-bold truncate">{form.name || "Institute Name"}</p>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <p className="text-xs font-bold text-foreground">
                        Welcome to{" "}
                        <span style={{ color: emailPalette.linkColor }}>
                          {form.name || "Your Institute"}
                        </span>
                      </p>
                      <p className="text-[10px] text-muted-foreground line-clamp-2 leading-relaxed">
                        {form.description || "Institution description will appear here."}
                      </p>
                    </div>

                    <div className="pt-2 border-t border-border/70 grid grid-cols-1 gap-1 text-[10px] text-muted-foreground">
                      <div className="flex items-center gap-1.5 truncate">
                        <MapPin className="h-3 w-3 shrink-0" style={{ color: emailPalette.linkColor }} />
                        <span className="truncate">{form.address || "Campus Address"}</span>
                      </div>
                      <div className="flex items-center gap-1.5 truncate">
                        <Phone className="h-3 w-3 shrink-0" style={{ color: emailPalette.linkColor }} />
                        <span>{form.phone || "+880 1XXX-XXXXXX"}</span>
                      </div>
                      <div className="flex items-center gap-1.5 truncate">
                        <Mail className="h-3 w-3 shrink-0" style={{ color: emailPalette.linkColor }} />
                        <span className="truncate">{form.email || "info@school.edu"}</span>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                /* Email Template Live Preview */
                <div className="rounded-xl border border-border overflow-hidden bg-slate-100 p-3">
                  <div className="rounded-xl border border-slate-200 bg-white overflow-hidden shadow-xs">
                    {/* Email Gradient Header */}
                    <div
                      className="px-4 py-5 text-center"
                      style={{
                        backgroundColor: emailPalette.primary,
                        backgroundImage: `linear-gradient(135deg, ${emailPalette.headerStart} 0%, ${emailPalette.primary} 60%, ${emailPalette.headerEnd} 100%)`,
                      }}
                    >
                      {form.logoUrl && (
                        <img
                          src={form.logoUrl}
                          alt="Email Logo"
                          className="h-10 w-10 rounded-xl object-cover mx-auto mb-2 bg-white p-0.5 border border-white/40"
                        />
                      )}
                      <span
                        className="inline-block px-2.5 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider mb-1.5"
                        style={{
                          backgroundColor: "rgba(255,255,255,0.18)",
                          border: "1px solid rgba(255,255,255,0.3)",
                          color: emailPalette.primaryFg,
                        }}
                      >
                        Attendance / Admission Notice
                      </span>
                      <p
                        className="text-sm font-bold leading-snug"
                        style={{ color: emailPalette.primaryFg }}
                      >
                        {form.name || "Your Institute"}
                      </p>
                      {form.tagline && (
                        <p
                          className="text-[10px] mt-0.5 opacity-90"
                          style={{ color: emailPalette.primaryFg }}
                        >
                          {form.tagline}
                        </p>
                      )}
                    </div>

                    {/* Email Body */}
                    <div className="p-4 space-y-3 text-slate-700">
                      <p className="text-[11px] leading-relaxed">
                        Dear <strong className="text-slate-900">Student Name</strong>,
                      </p>
                      <div
                        className="p-3 rounded-lg space-y-1.5"
                        style={{
                          backgroundColor: emailPalette.tintBg,
                          border: `1px solid ${emailPalette.tintBorder}`,
                        }}
                      >
                        <p
                          className="text-[9px] font-bold uppercase tracking-wider"
                          style={{ color: emailPalette.linkColor }}
                        >
                          Account &amp; Campus Details
                        </p>
                        <div className="flex justify-between text-[10px]">
                          <span className="text-slate-500">Institution</span>
                          <span className="font-semibold text-slate-900 truncate max-w-[160px]">
                            {form.name || "Your Institute"}
                          </span>
                        </div>
                        <div className="flex justify-between text-[10px]">
                          <span className="text-slate-500">Default Code</span>
                          <span
                            className="px-1.5 py-0.5 rounded font-bold"
                            style={{
                              backgroundColor: emailPalette.badgeBg,
                              border: `1px solid ${emailPalette.badgeBorder}`,
                              color: emailPalette.linkColor,
                            }}
                          >
                            ACTIVE
                          </span>
                        </div>
                      </div>

                      <div className="text-center pt-1">
                        <span
                          className="inline-block px-4 py-1.5 rounded-lg text-[10px] font-semibold"
                          style={{
                            backgroundColor: emailPalette.primary,
                            backgroundImage: `linear-gradient(135deg, ${emailPalette.headerStart} 0%, ${emailPalette.primary} 100%)`,
                            color: emailPalette.primaryFg,
                          }}
                        >
                          Reply to School Office
                        </span>
                      </div>

                      <p className="text-[10px] pt-2 border-t border-slate-200 text-slate-600">
                        Warm regards,
                        <br />
                        <strong style={{ color: emailPalette.linkColor }}>
                          {form.name || "Your Institute"} Administration
                        </strong>
                      </p>
                    </div>

                    {/* Email Footer */}
                    <div className="bg-slate-50 border-t border-slate-200 px-3 py-2.5 text-center space-y-0.5">
                      {form.address && (
                        <p className="text-[9px] font-medium text-slate-600 truncate">
                          {form.address}
                        </p>
                      )}
                      <p className="text-[9px] text-slate-500 truncate">
                        Call <strong>{form.phone || "+880 1XXX-XXXXXX"}</strong> &bull;{" "}
                        <span style={{ color: emailPalette.linkColor }}>
                          {form.email || "info@school.edu"}
                        </span>
                      </p>
                    </div>
                  </div>
                </div>
              )}

              <div className="mt-4 pt-3 border-t border-border/70 flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
                <span>Role Access: Super Admin &amp; School Admin</span>
                <Button
                  type="submit"
                  size="sm"
                  disabled={isSaving || isFetching}
                  className="h-8 px-3 text-xs font-semibold cursor-pointer gap-1.5"
                >
                  {isSaving ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Save className="h-3.5 w-3.5" />
                  )}
                  Save Changes
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
          </form>
        </TabsContent>

        <TabsContent value="backups" className="mt-0">
          <BackupExportPanel />
        </TabsContent>
      </Tabs>
    </div>
  );
}
