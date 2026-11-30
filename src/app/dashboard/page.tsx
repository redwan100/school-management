import { Suspense } from "react";
import SchoolDashboard from "@/components/dashboard/SchoolDashboard";

export const dynamic = "force-dynamic";

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="h-screen w-full flex items-center justify-center bg-background text-foreground text-sm font-medium">
          Loading Institutional Dashboard...
        </div>
      }
    >
      <SchoolDashboard />
    </Suspense>
  );
}
