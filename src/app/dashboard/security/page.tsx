import SecurityModule from "@/components/modules/SecurityModule";

export default async function SecurityPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const params = await searchParams;
  const rawTab = (params?.tab || "").trim();
  const initialTab =
    rawTab === "backups" || rawTab === "security-policy" || rawTab === "audit-logs"
      ? rawTab
      : "audit-logs";

  return <SecurityModule initialTab={initialTab} />;
}

