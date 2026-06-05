import { redirect } from "next/navigation";

// Models moved under Settings. Keep the old URL working for bookmarks.
export default function ModelsRedirect() {
  redirect("/admin/settings");
}
