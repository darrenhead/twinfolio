import { redirect } from "next/navigation";

// The corpus doc editor moved to /admin/knowledge/[id]. Preserve the segment so
// old bookmarks (and any cached graph links) still resolve.
export default async function CorpusDocRedirect({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  redirect(`/admin/knowledge/${id}`);
}
