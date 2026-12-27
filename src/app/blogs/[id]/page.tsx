import Link from "next/link";
import { LogIn } from "lucide-react";
import { BlogDetailView } from "@/components/blogs/BlogDetailView";
import { BrandLogo } from "@/components/common/BrandLogo";
import { ThemeSwitcher } from "@/components/common/ThemeSwitcher";
import { Button } from "@/components/ui/button";
import { getResolvedTenantBranding } from "@/lib/tenant-branding";

export const dynamic = "force-dynamic";

export default async function PublicBlogDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [{ id }, branding] = await Promise.all([
    params,
    getResolvedTenantBranding(),
  ]);

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground font-sans">
      <header className="sticky top-0 z-40 border-b border-border/80 bg-background/85 backdrop-blur-lg">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-3 group">
            <BrandLogo
              logoUrl={branding.logoUrl}
              schoolName={branding.name}
              className="h-9 w-9 group-hover:scale-105 transition-transform"
              iconClassName="h-5 w-5"
            />
            <div>
              <span className="font-bold text-sm tracking-tight text-foreground block leading-tight">
                {branding.name}
              </span>
              <span className="text-[10px] text-muted-foreground font-medium">
                Campus Blog &amp; Editorial Stories
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-2.5">
            <ThemeSwitcher />
            <Link href="/login">
              <Button size="sm" className="h-9 rounded-lg px-4 text-xs font-semibold gap-1.5 cursor-pointer shadow-xs">
                <LogIn className="h-3.5 w-3.5" />
                Portal Login
              </Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-8">
        <BlogDetailView blogId={id} mode="public" />
      </main>
    </div>
  );
}
