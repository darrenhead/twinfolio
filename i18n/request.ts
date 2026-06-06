// next-intl request config (no i18n routing). Resolves the active locale from
// the NEXT_LOCALE cookie, falling back to Accept-Language negotiation, then the
// default. Loads that locale's message catalog; if a catalog is missing it
// degrades to English rather than crashing the request.

import { cookies, headers } from "next/headers";
import { getRequestConfig } from "next-intl/server";

import {
  defaultLocale,
  isLocale,
  LOCALE_COOKIE,
  negotiateLocale,
  type Locale,
} from "@/lib/i18n/config";

async function resolveLocale(): Promise<Locale> {
  const cookieStore = await cookies();
  const fromCookie = cookieStore.get(LOCALE_COOKIE)?.value;
  if (isLocale(fromCookie)) return fromCookie;

  const acceptLanguage = (await headers()).get("accept-language");
  return negotiateLocale(acceptLanguage);
}

async function loadMessages(locale: Locale) {
  try {
    return (await import(`../messages/${locale}.json`)).default;
  } catch {
    // A locale without a catalog yet → fall back to English so we never 500.
    return (await import(`../messages/${defaultLocale}.json`)).default;
  }
}

export default getRequestConfig(async () => {
  const locale = await resolveLocale();
  return {
    locale,
    messages: await loadMessages(locale),
    // A missing key in a partially-translated locale must never crash the app —
    // next-intl falls back to the key path, which we surface quietly.
    onError() {},
    getMessageFallback({ key }) {
      return key;
    },
  };
});
