import { redirect } from "next/navigation";

// Corpus was renamed to Knowledge. Keep the old URL working for bookmarks.
export default function CorpusRedirect() {
  redirect("/admin/knowledge");
}
