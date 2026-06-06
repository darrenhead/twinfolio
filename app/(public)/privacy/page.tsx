import type { Metadata } from "next";
import { useTranslations } from "next-intl";

import { config } from "@/lib/config";
import { LegalShell } from "@/components/legal/legal-shell";

// ─────────────────────────────────────────────────────────────────────────────
// ⚠️ STARTER TEMPLATE — review & customize before you rely on this. It is NOT
// legal advice. The text below truthfully describes Twinfolio's DEFAULT
// architecture (no database, localStorage-only chats, third-party AI providers).
// If your deployment differs — you add analytics, a database, accounts, or a
// different host — edit this to match, and set your governing jurisdiction.
// ─────────────────────────────────────────────────────────────────────────────

export const metadata: Metadata = {
  title: "Privacy",
  description: "How this site handles your data.",
};

/** Owner-editable effective date for this policy. */
const LAST_UPDATED = "June 2026";

export default function PrivacyPage() {
  const t = useTranslations("legal");
  const owner = config.persona.name;
  const email = config.site.social.email;

  return (
    <LegalShell title={t("privacy.title")} updated={LAST_UPDATED}>
      <p>
        {t("privacy.intro", { owner })}
      </p>

      <h2>{t("privacy.shortVersion.heading")}</h2>
      <p>
        {t.rich("privacy.shortVersion.body", {
          strong: (chunks) => <strong>{chunks}</strong>,
        })}
      </p>

      <h2>{t("privacy.onDevice.heading")}</h2>
      <ul>
        <li>
          {t.rich("privacy.onDevice.conversations", {
            strong: (chunks) => <strong>{chunks}</strong>,
          })}
        </li>
        <li>
          {t.rich("privacy.onDevice.preferences", {
            strong: (chunks) => <strong>{chunks}</strong>,
          })}
        </li>
      </ul>

      <h2>{t("privacy.onServer.heading")}</h2>
      <ul>
        <li>
          {t.rich("privacy.onServer.fairUse", {
            strong: (chunks) => <strong>{chunks}</strong>,
            code: (chunks) => <code>{chunks}</code>,
          })}
        </li>
        <li>
          {t.rich("privacy.onServer.aiProviders", {
            strong: (chunks) => <strong>{chunks}</strong>,
            openrouter: (chunks) => (
              <a href="https://openrouter.ai/privacy" target="_blank" rel="noreferrer">
                {chunks}
              </a>
            ),
            gemini: (chunks) => (
              <a
                href="https://ai.google.dev/gemini-api/terms"
                target="_blank"
                rel="noreferrer"
              >
                {chunks}
              </a>
            ),
          })}
        </li>
      </ul>

      <h2>{t("privacy.dontDo.heading")}</h2>
      <ul>
        <li>{t("privacy.dontDo.noAccounts")}</li>
        <li>{t("privacy.dontDo.noAdvertising")}</li>
        <li>{t("privacy.dontDo.noSelling")}</li>
      </ul>

      <h2>{t("privacy.hosting.heading")}</h2>
      <p>
        {t("privacy.hosting.body")}
      </p>

      <h2>{t("privacy.choices.heading")}</h2>
      <ul>
        <li>
          {t("privacy.choices.clearData")}
        </li>
        <li>
          {t("privacy.choices.noPersonalDetails")}
        </li>
        {email ? (
          <li>
            {t("privacy.choices.contactLabel")}{" "}
            <a href={`mailto:${email}`}>{email}</a>.
          </li>
        ) : null}
      </ul>

      <h2>{t("privacy.children.heading")}</h2>
      <p>
        {t("privacy.children.body")}
      </p>

      <h2>{t("privacy.changes.heading")}</h2>
      <p>
        {t("privacy.changes.body")}
      </p>
    </LegalShell>
  );
}
