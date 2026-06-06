"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Dialog } from "radix-ui";
import { HugeiconsIcon } from "@hugeicons/react";
import { Search01Icon, BubbleChatIcon } from "@hugeicons/core-free-icons";

import { SidebarMenuButton } from "@/components/ui/sidebar";
import { useConversations } from "@/lib/conversations/store";

const MENU_BUTTON_BASE =
  "h-11 text-sm group-data-[collapsible=icon]:size-10! group-data-[collapsible=icon]:p-2! group-data-[collapsible=icon]:justify-center";
const COLLAPSED_HIDE = "group-data-[collapsible=icon]:hidden";

/**
 * Search chats — opens a command-palette-style dialog that filters the saved
 * conversations (localStorage) by title and navigates to the picked one.
 * Replaces darrenhead's Supabase-backed search with a client-only equivalent.
 */
export function SearchChatsButton() {
  const router = useRouter();
  const t = useTranslations("nav");
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const conversations = useConversations();

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter((c) => c.title.toLowerCase().includes(q));
  }, [conversations, query]);

  function go(id: string) {
    setOpen(false);
    setQuery("");
    router.push(`/c/${id}`);
  }

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <SidebarMenuButton tooltip={t("searchChats")} className={MENU_BUTTON_BASE}>
          <HugeiconsIcon icon={Search01Icon} className="size-[22px]" strokeWidth={1.5} />
          <span className={COLLAPSED_HIDE}>{t("searchChats")}</span>
        </SidebarMenuButton>
      </Dialog.Trigger>

      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm" />
        <Dialog.Content
          className="bg-popover text-popover-foreground fixed top-[18%] left-1/2 z-50 w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 overflow-hidden rounded-2xl border shadow-xl"
          aria-describedby={undefined}
        >
          <Dialog.Title className="sr-only">{t("searchConversations")}</Dialog.Title>

          <div className="flex items-center gap-2 border-b px-4">
            <HugeiconsIcon
              icon={Search01Icon}
              className="text-muted-foreground size-5 shrink-0"
              strokeWidth={1.5}
            />
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("searchPlaceholder")}
              className="placeholder:text-muted-foreground h-12 w-full bg-transparent text-base outline-none"
            />
          </div>

          <div className="max-h-[50vh] overflow-y-auto p-2">
            {results.length === 0 ? (
              <p className="text-muted-foreground px-3 py-6 text-center text-sm">
                {conversations.length === 0
                  ? t("searchEmptyNoChats")
                  : t("searchEmptyNoMatches")}
              </p>
            ) : (
              <ul className="flex flex-col">
                {results.map((c) => (
                  <li key={c.id}>
                    <button
                      type="button"
                      onClick={() => go(c.id)}
                      className="hover:bg-accent hover:text-accent-foreground flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-start text-sm transition-colors"
                    >
                      <HugeiconsIcon
                        icon={BubbleChatIcon}
                        className="text-muted-foreground size-4 shrink-0"
                        strokeWidth={1.5}
                      />
                      <span className="truncate">{c.title}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
