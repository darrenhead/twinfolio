import * as React from "react";
import { Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";

import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";

/**
 * A controlled confirm-before-acting dialog, built on the shadcn AlertDialog.
 * Used for destructive admin actions (delete a document, delete a project) so a
 * single click never destroys data — the owner has to confirm first.
 *
 * Controlled by design: the parent owns `open` and toggles it. `onConfirm` may
 * be async; while it runs, pass `busy` to show a spinner and lock the buttons
 * (Escape and the Cancel button are disabled too, so an in-flight delete can't
 * be abandoned half-done). The parent closes the dialog when the work settles.
 */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  cancelLabel,
  destructive = true,
  busy = false,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  /** Style the confirm button as destructive (default). */
  destructive?: boolean;
  /** The action is running — shows a spinner and locks the controls. */
  busy?: boolean;
  onConfirm: () => void;
}) {
  const t = useTranslations("adminKnowledge");
  const confirmText = confirmLabel ?? t("delete");
  const cancelText = cancelLabel ?? t("cancel");
  return (
    <AlertDialog open={open} onOpenChange={busy ? undefined : onOpenChange}>
      <AlertDialogContent
        onEscapeKeyDown={(e) => {
          if (busy) e.preventDefault();
        }}
      >
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          {description ? (
            <AlertDialogDescription asChild>
              <div>{description}</div>
            </AlertDialogDescription>
          ) : null}
        </AlertDialogHeader>
        <AlertDialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={busy}
          >
            {cancelText}
          </Button>
          <Button
            type="button"
            variant={destructive ? "destructive" : "default"}
            onClick={onConfirm}
            disabled={busy}
          >
            {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
            {confirmText}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
