import { notFound, redirect } from "next/navigation";
import { getRouteForTab, isKnownPortalTab } from "@/lib/portal-routes";

export const dynamic = "force-dynamic";

interface ModulePageProps {
  params: Promise<{
    module: string;
  }>;
}

export default async function ModulePage({ params }: ModulePageProps) {
  const resolvedParams = await params;
  const moduleName = resolvedParams.module;

  if (!isKnownPortalTab(moduleName)) {
    notFound();
  }

  redirect(getRouteForTab(moduleName));
}
