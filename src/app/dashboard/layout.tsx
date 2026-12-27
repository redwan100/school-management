import { Suspense } from "react";
import DashboardShell from "@/components/layout/DashboardShell";
import { DashboardRouteSkeleton } from "@/components/common/PageSkeletons";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <div className="p-4 sm:p-6 md:p-8 max-w-7xl mx-auto w-full">
          <DashboardRouteSkeleton />
        </div>
      }
    >
      <DashboardShell>{children}</DashboardShell>
    </Suspense>
  );
}
