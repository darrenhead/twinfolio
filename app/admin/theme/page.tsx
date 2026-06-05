import { redirect } from "next/navigation";

// The Theme Studio moved under Appearance. Keep the old URL working for bookmarks.
export default function ThemeRedirect() {
  redirect("/admin/appearance/theme");
}
