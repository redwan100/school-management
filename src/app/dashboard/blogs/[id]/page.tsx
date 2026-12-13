import { BlogDetailView } from "@/components/blogs/BlogDetailView";

export const dynamic = "force-dynamic";

export default async function DashboardBlogDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <BlogDetailView blogId={id} mode="dashboard" />;
}
