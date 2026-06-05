import { redirect } from "next/navigation";

// Branding merged into Appearance. Keep the old URL working for bookmarks.
export default function BrandingRedirect() {
  redirect("/admin/appearance");
}
