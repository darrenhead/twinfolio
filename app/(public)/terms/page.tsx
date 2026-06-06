import type { Metadata } from "next";
import { useTranslations } from "next-intl";

import { config } from "@/lib/config";
import { LegalShell } from "@/components/legal/legal-shell";
import { TWINFOLIO_NAME, TWINFOLIO_URL } from "@/lib/brand";

// ─────────────────────────────────────────────────────────────────────────────
// ⚠️ STARTER TEMPLATE — review & customize before you rely on this. It is NOT
// legal advice. The text describes the common case for a Twinfolio deployment;
// edit it for your situation and set your governing law / jurisdiction.
// ─────────────────────────────────────────────────────────────────────────────

export const metadata: Metadata = {
  title: "Terms",
  description: "Terms of use for this site.",
};

/** Owner-editable effective date for these terms. */
const LAST_UPDATED = "June 2026";

export default function TermsPage() {
  const t = useTranslations("legal");
  const owner = config.persona.name;
  const email = config.site.social.email;

  return (
    <LegalShell title={t("terms.title")} updated={LAST_UPDATED}>
      <p>
        {t("terms.intro")}
      </p>

      <h2>{t("terms.whatThisIs.heading")}</h2>
      <p>
        {t.rich("terms.whatThisIs.body", {
          owner,
          strong: (chunks) => <strong>{chunks}</strong>,
        })}
      </p>

      <h2>{t("terms.notAdvice.heading")}</h2>
      <p>
        {t.rich("terms.notAdvice.body", {
          owner,
          strong: (chunks) => <strong>{chunks}</strong>,
        })}
      </p>

      <h2>{t("terms.acceptableUse.heading")}</h2>
      <ul>
        <li>
          {t("terms.acceptableUse.noDisrupt")}
        </li>
        <li>{t("terms.acceptableUse.noHarmful")}</li>
        <li>{t("terms.acceptableUse.noExtract")}</li>
        <li>{t("terms.acceptableUse.fairUse")}</li>
      </ul>

      <h2>{t("terms.ip.heading")}</h2>
      <p>
        {t.rich("terms.ip.body", {
          owner,
          template: () => (
            <a href={TWINFOLIO_URL} target="_blank" rel="noreferrer">
              {TWINFOLIO_NAME}
            </a>
          ),
        })}
      </p>

      <h2>{t("terms.noWarranty.heading")}</h2>
      <p>
        {t("terms.noWarranty.body", { owner })}
      </p>

      <h2>{t("terms.changes.heading")}</h2>
      <p>
        {t("terms.changes.body")}
      </p>

      {email ? (
        <p>
          {t("terms.contactLabel")} <a href={`mailto:${email}`}>{email}</a>.
        </p>
      ) : null}
    </LegalShell>
  );
}
