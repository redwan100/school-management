"use client";

import React, { createContext, useContext, useEffect } from "react";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";
import { useGetInstitutionSettingsQuery } from "@/redux/api/baseApi";
import { syncTenantName } from "@/redux/features/authSlice";
import { setSchoolName } from "@/redux/features/schoolSlice";
import {
  buildBrandStyleSheetText,
  DEFAULT_INSTITUTION_BRANDING,
  InstitutionBranding,
  normalizeBrandingRecord,
} from "@/lib/branding";

interface BrandingContextValue {
  branding: InstitutionBranding;
  isLoading: boolean;
  refetchBranding: () => void;
}

const BrandingContext = createContext<BrandingContextValue>({
  branding: DEFAULT_INSTITUTION_BRANDING,
  isLoading: false,
  refetchBranding: () => {},
});

export function BrandingProvider({ children }: { children: React.ReactNode }) {
  const dispatch = useAppDispatch();
  const activeTenantId = useAppSelector((state) => state.auth.activeTenantId);

  const {
    data: settingsRes,
    isLoading,
    refetch,
  } = useGetInstitutionSettingsQuery(activeTenantId || undefined);

  const branding: InstitutionBranding = settingsRes?.data
    ? normalizeBrandingRecord(settingsRes.data)
    : DEFAULT_INSTITUTION_BRANDING;

  // Keep Redux tenant & school slices synchronized globally across dashboards and print sheets
  useEffect(() => {
    if (!settingsRes?.data?.name) return;
    dispatch(syncTenantName(branding.name));
    dispatch(setSchoolName(branding.name));
  }, [settingsRes?.data?.name, branding.name, dispatch]);

  // Dynamically apply brand colors to CSS custom properties (:root & .dark) across the whole site
  useEffect(() => {
    if (typeof document === "undefined") return;
    const styleId = "tenant-brand-vars";
    let styleEl = document.getElementById(styleId) as HTMLStyleElement | null;
    if (!styleEl) {
      styleEl = document.createElement("style");
      styleEl.id = styleId;
      document.head.appendChild(styleEl);
    }
    styleEl.textContent = buildBrandStyleSheetText(branding.brandColor);
  }, [branding.brandColor]);

  // Update browser tab title & dynamic favicon when institute settings change
  useEffect(() => {
    if (typeof document === "undefined") return;
    if (settingsRes?.data) {
      document.title = branding.siteTitle || branding.name;
    }

    if (branding.logoUrl) {
      let iconLink = document.querySelector<HTMLLinkElement>("link[rel='icon']");
      if (!iconLink) {
        iconLink = document.createElement("link");
        iconLink.rel = "icon";
        document.head.appendChild(iconLink);
      }
      iconLink.href = branding.logoUrl;
    }
  }, [settingsRes?.data, branding.siteTitle, branding.name, branding.logoUrl]);

  return (
    <BrandingContext.Provider
      value={{
        branding,
        isLoading,
        refetchBranding: refetch,
      }}
    >
      {children}
    </BrandingContext.Provider>
  );
}

export function useInstitutionBranding() {
  return useContext(BrandingContext);
}
