import { redirect } from "next/navigation";

// Usage moved under Settings. Keep the old URL working for bookmarks.
export default function UsageRedirect() {
  redirect("/admin/settings/usage");
}
