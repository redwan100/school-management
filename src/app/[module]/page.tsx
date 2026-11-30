import { Suspense } from "react";
import SchoolDashboard from "@/components/dashboard/SchoolDashboard";

export const dynamic = "force-dynamic";

interface ModulePageProps {
  params: Promise<{
    module: string;
  }>;
}

export default async function ModulePage({ params }: ModulePageProps) {
  const resolvedParams = await params;
  const moduleName = resolvedParams.module;

  return (
    <Suspense
      fallback={
        <div className="h-screen w-full flex items-center justify-center bg-background text-foreground text-sm font-medium">
          Loading {moduleName}...
        </div>
      }
    >
      <SchoolDashboard initialTab={moduleName} />
    </Suspense>
  );
}
