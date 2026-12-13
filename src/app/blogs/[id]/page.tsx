import Link from "next/link";
import { GraduationCap, LogIn } from "lucide-react";
import { BlogDetailView } from "@/components/blogs/BlogDetailView";
import { ThemeSwitcher } from "@/components/common/ThemeSwitcher";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function PublicBlogDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground font-sans">
      <header className="sticky top-0 z-40 border-b border-border/80 bg-background/85 backdrop-blur-lg">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-3 group">
            <div className="h-9 w-9 rounded-xl bg-primary text-primary-foreground flex items-center justify-center font-bold shadow-xs group-hover:scale-105 transition-transform">
              <GraduationCap className="h-5 w-5" />
            </div>
            <div>
              <span className="font-bold text-sm tracking-tight text-foreground block leading-tight">
                Ideal International School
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
