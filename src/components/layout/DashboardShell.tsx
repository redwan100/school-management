"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import {
  TransitionCurtainSlot,
  useTransitionRouter as useRouter,
} from "@/components/providers/PageTransitionProvider";
import { useAppSelector } from "@/redux/hooks";
import AppSidebar from "@/components/layout/AppSidebar";
import AppHeader from "@/components/layout/AppHeader";
import { GlobalCommandPalette } from "@/components/layout/GlobalCommandPalette";
import { MotionPageShell } from "@/components/common/MotionPageShell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Lock, ShieldAlert, ArrowLeft, LogIn } from "lucide-react";
import {
  getRouteForTab,
  getTabFromPathname,
  isRoleAuthorizedForTab,
} from "@/lib/portal-routes";

export default function DashboardShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { activeRole, isAuthenticated, hydrated } = useAppSelector((state) => state.auth);
  const clientMounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);

  const currentTab = getTabFromPathname(pathname);
  const isAuthorized = isRoleAuthorizedForTab(activeRole, currentTab);

  // Private Route Authentication Guard
  useEffect(() => {
    if (clientMounted && hydrated && !isAuthenticated) {
      router.replace("/login");
    }
  }, [clientMounted, hydrated, isAuthenticated, router]);

  if (!clientMounted || !hydrated || !isAuthenticated) {
    return (
      <div className="h-screen w-full flex flex-col items-center justify-center bg-background text-foreground gap-3">
        <div className="h-10 w-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center animate-pulse">
          <Lock className="h-5 w-5" />
        </div>
        <p className="text-xs font-medium text-muted-foreground">
          {!clientMounted || !hydrated ? "Verifying session..." : "Redirecting to login portal..."}
        </p>
      </div>
    );
  }

  const handleNavigate = (tab: string) => {
    router.push(getRouteForTab(tab));
  };

  return (
    <div className="flex h-screen w-full bg-background text-foreground overflow-hidden font-sans">
      <AppSidebar
        currentTab={currentTab}
        mobileOpen={mobileSidebarOpen}
        onMobileClose={() => setMobileSidebarOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <AppHeader
          onNavigate={handleNavigate}
          onOpenMobileMenu={() => setMobileSidebarOpen(true)}
          onOpenCommandPalette={() => setCommandPaletteOpen(true)}
        />

        <div className="relative flex-1 min-h-0 flex flex-col">
          <main
            data-motion-scroller="true"
            className="flex-1 overflow-y-auto p-4 sm:p-6 md:p-8 space-y-6 bg-background"
          >
            {isAuthorized ? (
              <MotionPageShell key={pathname} routeKey={pathname} className="space-y-6">
                {children}
              </MotionPageShell>
            ) : (
              <div className="py-12 flex flex-col items-center justify-center text-center max-w-lg mx-auto space-y-4">
                <div className="h-14 w-14 rounded-2xl bg-destructive/10 text-destructive flex items-center justify-center">
                  <ShieldAlert className="h-8 w-8" />
                </div>
                <div className="space-y-1">
                  <h2 className="text-xl font-bold text-foreground">403 &mdash; Access Restricted</h2>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Your active role{" "}
                    <Badge variant="outline" className="text-xs">
                      {activeRole}
                    </Badge>{" "}
                    does not have sufficient permission to access the{" "}
                    <code className="text-primary font-bold">/{currentTab}</code> route.
                  </p>
                </div>
                <div className="p-3.5 rounded-xl border border-border bg-card text-xs text-muted-foreground w-full space-y-2">
                  <div className="flex justify-between">
                    <span>Required Clearance:</span>
                    <span className="font-semibold text-foreground">
                      SUPER_ADMIN / SCHOOL_ADMIN
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Your Current Role:</span>
                    <span className="text-primary font-semibold">{activeRole}</span>
                  </div>
                </div>
                <div className="flex items-center gap-2 pt-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => router.push("/dashboard")}
                    className="h-9 px-4 text-xs font-medium cursor-pointer"
                  >
                    <ArrowLeft className="h-3.5 w-3.5 mr-1.5" />
                    Return to My Portal
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => router.push("/login")}
                    className="h-9 px-4 text-xs font-medium cursor-pointer"
                  >
                    <LogIn className="h-3.5 w-3.5 mr-1.5" />
                    Switch Account
                  </Button>
                </div>
              </div>
            )}
          </main>
          <TransitionCurtainSlot scope="dashboard" />
        </div>
      </div>

      <GlobalCommandPalette
        open={commandPaletteOpen}
        onOpenChange={setCommandPaletteOpen}
      />
    </div>
  );
}
