"use server";

import { cookies } from "next/headers";

import { isLocale, LOCALE_COOKIE } from "@/lib/i18n/config";

/**
 * Persist the visitor's chosen UI language in a cookie. The client calls this
 * from the language picker, then `router.refresh()` so Server Components
 * re-render with the new locale's messages. No URL changes — the locale lives
 * only in the cookie.
 */
export async function setLocale(locale: string): Promise<void> {
  if (!isLocale(locale)) return;
  const store = await cookies();
  store.set(LOCALE_COOKIE, locale, {
    path: "/",
    maxAge: 60 * 60 * 24 * 365, // one year
    sameSite: "lax",
  });
}
