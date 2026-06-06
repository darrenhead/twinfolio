"use client";

import { useTranslations } from "next-intl";

import { ColorPicker } from "@/components/theme-studio/panels/color-picker";
import { useThemeStudio } from "@/components/theme-studio/theme-context";
import { COLOR_TOKEN_GROUPS } from "@/lib/theme/schema";

/**
 * Colors editor. Renders every color token in the active mode grouped by the
 * canonical shadcn surface (Base / Card / Primary / …). Edits only affect the
 * currently-selected mode — toggle Light/Dark in the topbar to edit the other.
 */
export function ColorsPanel() {
  const t = useTranslations("themeStudio");
  const { payload, mode, setColor } = useThemeStudio();
  const tokens = payload[mode];

  return (
    <div className="flex flex-col gap-6 p-4">
      <p className="text-xs text-muted-foreground">
        {t("colorsEditingPrefix")}{" "}
        <span className="font-medium text-foreground">
          {mode === "light" ? t("modeLight") : t("modeDark")}
        </span>{" "}
        {t("colorsEditingSuffix")}
      </p>

      {COLOR_TOKEN_GROUPS.map((group) => (
        <section key={group.label} className="flex flex-col gap-3">
          <h3 className="text-[11px] font-semibold uppercase tracking-wide text-foreground/80">
            {group.label}
          </h3>
          <div className="flex flex-col gap-3">
            {group.tokens.map((token) => (
              <ColorPicker
                key={token}
                token={token}
                value={tokens[token]}
                onChange={(next) => setColor(mode, token, next)}
              />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
