import type { Metadata } from "next";
import {
  Amiri,
  Amiri_Quran,
  Geist,
  Hind_Siliguri,
  Noto_Naskh_Arabic,
  Noto_Sans_Bengali,
  Scheherazade_New,
} from "next/font/google";
import "./globals.css";
import ReduxProvider from "@/redux/provider";
import { ThemeProvider } from "@/components/theme-provider";
import { AppToaster } from "@/components/AppToaster";
import { PageTransitionProvider } from "@/components/providers/PageTransitionProvider";
import { getResolvedTenantBranding } from "@/lib/tenant-branding";
import { buildBrandStyleSheetText } from "@/lib/branding";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const notoSansBengali = Noto_Sans_Bengali({
  variable: "--font-noto-bengali",
  subsets: ["bengali", "latin"],
  weight: ["400", "500", "600", "700"],
});

const hindSiliguri = Hind_Siliguri({
  variable: "--font-hind-siliguri",
  subsets: ["bengali", "latin"],
  weight: ["400", "500", "600", "700"],
});

const amiri = Amiri({
  variable: "--font-amiri",
  subsets: ["arabic", "latin"],
  weight: ["400", "700"],
});

const notoNaskhArabic = Noto_Naskh_Arabic({
  variable: "--font-noto-arabic",
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600", "700"],
});

const scheherazadeNew = Scheherazade_New({
  variable: "--font-scheherazade",
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600", "700"],
});

const amiriQuran = Amiri_Quran({
  variable: "--font-amiri-quran",
  subsets: ["arabic", "latin"],
  weight: ["400"],
});

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const branding = await getResolvedTenantBranding();
  return {
    title: branding.siteTitle || `${branding.name} — Institutional Management Portal`,
    description:
      branding.description ||
      `${branding.name} — Institutional School Management Portal`,
    icons: branding.logoUrl ? { icon: branding.logoUrl } : undefined,
  };
}

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const branding = await getResolvedTenantBranding();
  const initialBrandCss = buildBrandStyleSheetText(branding.brandColor);

  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${notoSansBengali.variable} ${hindSiliguri.variable} ${amiri.variable} ${notoNaskhArabic.variable} ${scheherazadeNew.variable} ${amiriQuran.variable} h-full antialiased`}
    >
      <head>
        <style
          id="tenant-brand-vars"
          dangerouslySetInnerHTML={{ __html: initialBrandCss }}
        />
      </head>
      <body className="min-h-full flex flex-col bg-background text-foreground selection:bg-primary/20 selection:text-primary">
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          <ReduxProvider>
            <PageTransitionProvider>
              {children}
              <AppToaster />
            </PageTransitionProvider>
          </ReduxProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
