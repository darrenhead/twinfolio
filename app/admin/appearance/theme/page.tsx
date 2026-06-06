import { redirect } from "next/navigation";

/**
 * Legacy route. The Theme Studio is now the Appearance page itself, so this
 * old deep-link just forwards there (mirrors app/admin/branding/page.tsx).
 */
export default function AppearanceThemeRedirect() {
  redirect("/admin/appearance");
}
