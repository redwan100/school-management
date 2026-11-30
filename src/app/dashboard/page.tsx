import { redirect } from "next/navigation";
import DashboardOverview from "@/components/dashboard/DashboardOverview";
import { getRouteForTab, isKnownPortalTab } from "@/lib/portal-routes";

export const dynamic = "force-dynamic";

interface DashboardPageProps {
  searchParams: Promise<{ tab?: string }>;
}

export default async function DashboardPage({ searchParams }: DashboardPageProps) {
  const resolved = await searchParams;
  const tab = resolved?.tab;

  if (tab && tab !== "overview" && isKnownPortalTab(tab)) {
    redirect(getRouteForTab(tab));
  }

  return <DashboardOverview />;
}
