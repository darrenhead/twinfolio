"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";

/** Copies the given text to the clipboard with brief "copied" feedback. */
export function CopyButton({ text, label }: { text: string; label?: string }) {
  const t = useTranslations("adminDeploy");
  const [copied, setCopied] = useState(false);
  const buttonLabel = label ?? t("copyButton.copy");

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          setTimeout(() => setCopied(false), 1800);
        } catch {
          /* clipboard blocked — no-op */
        }
      }}
    >
      {copied ? <Check className="h-4 w-4 text-green-600" /> : <Copy className="h-4 w-4" />}
      {copied ? t("copyButton.copied") : buttonLabel}
    </Button>
  );
}
