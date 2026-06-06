"use client"

import { useState } from "react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { useTranslations } from "next-intl"
import { toast } from "sonner"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  Delete02Icon,
  Edit02Icon,
  MoreHorizontalIcon,
} from "@hugeicons/core-free-icons"

import { useRipple } from "@/hooks/use-ripple"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import {
  conversationHref,
  deleteConversation,
  renameConversation,
  useConversations,
  type StoredConversation,
} from "@/lib/conversations/store"
import { cn } from "@/lib/utils"

/**
 * Recent-chats list in the sidebar, backed by the localStorage conversation
 * store (the no-database replacement for darrenhead's Supabase persistence).
 *
 * Each row links to `/c/<id>`, highlights when active, and exposes a hover
 * kebab → Rename / Delete. Rename swaps the row for an inline input (no dialog
 * primitive in the template); Delete removes from the store immediately and
 * routes home if the active chat was the one removed.
 */
export function RecentChats() {
  const conversations = useConversations()
  const pathname = usePathname()
  const t = useTranslations("nav")
  // Matches both /c/<id> and /projects/<slug>/c/<id>.
  const activeId = pathname.match(/(?:^\/c\/|\/c\/)([^/?#]+)/)?.[1] ?? null

  if (conversations.length === 0) {
    return (
      <p className="text-muted-foreground/70 px-2 py-1 text-xs italic">
        {t("noConversations")}
      </p>
    )
  }

  return (
    <div>
      <div className="text-muted-foreground/70 mb-1 px-2 text-[10px] font-semibold uppercase tracking-wide">
        {t("recent")}
      </div>
      <ul className="flex flex-col gap-0.5 px-1">
        {conversations.map((conv) => (
          <ConversationItem
            key={conv.id}
            item={conv}
            isActive={activeId === conv.id}
          />
        ))}
      </ul>
    </div>
  )
}

function ConversationItem({
  item,
  isActive,
}: {
  item: StoredConversation
  isActive: boolean
}) {
  const router = useRouter()
  const t = useTranslations("nav")
  const triggerRipple = useRipple()
  const [menuOpen, setMenuOpen] = useState(false)
  const [renaming, setRenaming] = useState(false)
  const [draft, setDraft] = useState(item.title)

  const commitRename = () => {
    const next = draft.trim()
    if (next && next !== item.title) {
      renameConversation(item.id, next)
    }
    setRenaming(false)
  }

  const onDelete = () => {
    const wasActive = isActive
    deleteConversation(item.id)
    toast.success(t("conversationDeleted"))
    if (wasActive) router.push("/")
  }

  if (renaming) {
    return (
      <li>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            commitRename()
          }}
          className="px-1"
        >
          <Input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commitRename}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                setDraft(item.title)
                setRenaming(false)
              }
            }}
            maxLength={200}
            autoFocus
            aria-label={t("conversationTitle")}
            className="h-9"
          />
        </form>
      </li>
    )
  }

  const kebab = (
    <button
      type="button"
      aria-label={t("chatActions")}
      onPointerDown={(e) => {
        e.stopPropagation()
        triggerRipple(e)
      }}
      className={cn(
        "text-muted-foreground hover:bg-foreground/10 hover:text-foreground relative me-1 flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full transition",
        "opacity-70 group-hover:opacity-100 focus-visible:opacity-100",
        menuOpen && "bg-foreground/10 text-foreground opacity-100",
      )}
    >
      <HugeiconsIcon
        icon={MoreHorizontalIcon}
        className="size-4"
        strokeWidth={1.5}
      />
    </button>
  )

  return (
    <li>
      <div
        className={cn(
          "group relative flex h-11 items-center overflow-hidden rounded-xl text-sm transition",
          isActive
            ? "bg-sidebar-accent text-sidebar-accent-foreground"
            : "text-sidebar-foreground hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground",
        )}
        onPointerDown={triggerRipple}
      >
        <Link
          href={conversationHref(item)}
          className="flex min-w-0 flex-1 items-center gap-2 truncate px-3"
          title={item.title}
        >
          {item.projectSlug ? (
            <span className="bg-primary/10 text-primary shrink-0 rounded px-1 text-[10px] font-medium uppercase">
              {item.projectSlug.slice(0, 2)}
            </span>
          ) : null}
          <span className="truncate">{item.title}</span>
        </Link>

        <DropdownMenu open={menuOpen} onOpenChange={setMenuOpen}>
          <DropdownMenuTrigger asChild>{kebab}</DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48">
            <DropdownMenuItem
              onSelect={() => {
                setDraft(item.title)
                setRenaming(true)
              }}
              className="cursor-pointer gap-2"
            >
              <HugeiconsIcon
                icon={Edit02Icon}
                className="size-3.5"
                strokeWidth={1.5}
              />
              {t("rename")}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              variant="destructive"
              onSelect={onDelete}
              className="cursor-pointer gap-2"
            >
              <HugeiconsIcon
                icon={Delete02Icon}
                className="size-3.5"
                strokeWidth={1.5}
              />
              {t("delete")}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </li>
  )
}
