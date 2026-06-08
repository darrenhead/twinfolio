"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Popover } from "radix-ui";
import { toast } from "sonner";
import {
  ChevronDown,
  FolderPlus,
  Link2,
  Loader2,
  Mic,
  Pencil,
  Plus,
  Upload,
  type LucideIcon,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useSidebar } from "@/components/ui/sidebar";
import { useIsMobile } from "@/hooks/use-mobile";
import { type UploadAccept } from "@/lib/rag/corpus-formats";
import { uploadCorpusFiles, importCorpusUrl } from "@/lib/corpus/client";
import { projectSlugFromName } from "@/lib/projects/slug";
import type { TwinfolioConfig } from "@/lib/config/schema";
import { cn } from "@/lib/utils";

/**
 * Primary "New" launcher pinned at the top of the admin sidebar — the create
 * action that sits above navigation (Gmail Compose / Linear "New"). It's a
 * launcher, not a form: each item either navigates or hands off to an existing
 * flow (corpus upload/import, the note editor, the interview, project create).
 *
 * Surfaces, matching the rest of the Studio's idiom:
 * - Desktop → a Popover anchored to the button (side="bottom" expanded,
 *   side="right" off the collapsed rail).
 * - Mobile → a vaul bottom sheet (same as ModelPicker, StepSwitcher).
 *
 * Collapsed rail: the trigger becomes a circular primary FAB (icon only, with a
 * right-side tooltip) — so it works identically in icon mode.
 *
 * Degrade: the corpus actions (upload / import URL / write a note) require a
 * writable corpus and are hidden when `canWrite` is false, exactly like the
 * Knowledge header's CorpusAddMenu. Interview + Add a project always show.
 */
export function NewActionLauncher({
  canWrite,
  upload,
}: {
  /** Corpus is writable — gates the upload / import / note items. */
  canWrite: boolean;
  /** What the upload picker accepts (per backend) + its hint label. */
  upload: UploadAccept;
}) {
  const router = useRouter();
  const t = useTranslations("adminNav");
  const isMobile = useIsMobile();
  const { state } = useSidebar();
  const collapsed = state === "collapsed" && !isMobile;

  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const [open, setOpen] = React.useState(false);
  const [view, setView] = React.useState<"menu" | "url" | "project">("menu");
  const [url, setUrl] = React.useState("");
  const [projectName, setProjectName] = React.useState("");
  const [busy, setBusy] = React.useState(false);

  const onOpenChange = React.useCallback((next: boolean) => {
    setOpen(next);
    if (!next) {
      // Reset the sub-view so the next open always starts on the menu.
      setView("menu");
      setUrl("");
      setProjectName("");
    }
  }, []);

  const close = React.useCallback(() => onOpenChange(false), [onOpenChange]);

  // --- Actions -------------------------------------------------------------

  const pickFiles = React.useCallback(() => {
    close();
    // Defer the click so the menu's close animation doesn't swallow the native
    // file dialog (same trick as CorpusAddMenu).
    setTimeout(() => fileInputRef.current?.click(), 0);
  }, [close]);

  const doUpload = React.useCallback(
    async (list: FileList | null) => {
      setBusy(true);
      const ok = await uploadCorpusFiles(list);
      setBusy(false);
      if (ok) router.refresh();
    },
    [router],
  );

  const doImport = React.useCallback(async () => {
    setBusy(true);
    const ok = await importCorpusUrl(url);
    setBusy(false);
    if (ok) {
      close();
      router.refresh();
    }
  }, [url, close, router]);

  const goInterview = React.useCallback(() => {
    close();
    router.push("/interview");
  }, [close, router]);

  const goNote = React.useCallback(() => {
    close();
    router.push("/admin/knowledge/new");
  }, [close, router]);

  const createProject = React.useCallback(async () => {
    const name = projectName.trim();
    if (!name) return;
    setBusy(true);
    try {
      // Lazy GET→PUT so the always-mounted launcher doesn't fetch config on
      // every admin page — only on demand. The owner names the project FIRST, so
      // it lands titled (not "Untitled") with a slug derived from that name —
      // unique against existing slugs, falling back to project-N if it's blank
      // after slugifying. Saved before navigating (the detail page reads config).
      const res = await fetch("/api/config", { cache: "no-store" });
      if (!res.ok) throw new Error("load");
      const { config: cfg } = (await res.json()) as { config: TwinfolioConfig };
      const slug = projectSlugFromName(name, cfg.projects.map((p) => p.slug));
      const next: TwinfolioConfig = {
        ...cfg,
        projects: [...cfg.projects, { slug, name, description: "", tags: [] }],
      };
      const put = await fetch("/api/config", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(next),
      });
      if (!put.ok) throw new Error("save");
      close();
      router.push(`/admin/knowledge/projects/${slug}`);
    } catch {
      toast.error(t("createProjectError"));
    } finally {
      setBusy(false);
    }
  }, [projectName, close, router, t]);

  // --- Trigger -------------------------------------------------------------

  const trigger = (
    <button
      type="button"
      aria-label={t("new")}
      className={cn(
        "group/new-fab bg-primary text-primary-foreground ring-offset-background focus-visible:ring-ring relative flex h-11 w-full items-center gap-2 rounded-lg px-3 text-sm font-medium shadow-sm outline-none transition-colors hover:bg-primary/90 focus-visible:ring-2 focus-visible:ring-offset-2",
        // Collapsed rail → circular 40px FAB, icon only.
        "group-data-[collapsible=icon]:size-10! group-data-[collapsible=icon]:w-10 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:gap-0 group-data-[collapsible=icon]:rounded-full group-data-[collapsible=icon]:p-0!",
      )}
    >
      <Plus className="size-[18px] shrink-0" strokeWidth={2.25} aria-hidden />
      <span className="group-data-[collapsible=icon]:hidden">{t("new")}</span>
      <ChevronDown
        className="ms-auto size-4 shrink-0 opacity-70 group-data-[collapsible=icon]:hidden"
        aria-hidden
      />
    </button>
  );

  // --- Panel views (shared by Popover + Drawer) ----------------------------

  const menu = (
    <div className="flex flex-col gap-0.5 p-1.5">
      <ActionRow icon={Mic} label={t("startInterview")} emphasized disabled={busy} onClick={goInterview} />
      {canWrite ? (
        <>
          <Divider />
          <ActionRow
            icon={Upload}
            label={t("uploadFiles")}
            hint={upload.hint}
            disabled={busy}
            onClick={pickFiles}
          />
          <ActionRow icon={Link2} label={t("importFromUrl")} disabled={busy} onClick={() => setView("url")} />
          <ActionRow icon={Pencil} label={t("writeNote")} disabled={busy} onClick={goNote} />
        </>
      ) : null}
      <Divider />
      <ActionRow icon={FolderPlus} label={t("addProject")} disabled={busy} onClick={() => setView("project")} />
    </div>
  );

  const projectView = (
    <div className="flex flex-col gap-2 p-3">
      <p className="text-muted-foreground px-1 text-xs">{t("nameProjectHint")}</p>
      <Input
        value={projectName}
        onChange={(e) => setProjectName(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") void createProject();
        }}
        placeholder={t("projectNamePlaceholder")}
        autoFocus
        className="h-9"
      />
      <div className="flex items-center justify-end gap-2">
        <Button type="button" size="sm" variant="ghost" onClick={() => setView("menu")} disabled={busy}>
          {t("back")}
        </Button>
        <Button type="button" size="sm" onClick={() => void createProject()} disabled={busy || !projectName.trim()}>
          {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
          {t("createProject")}
        </Button>
      </div>
    </div>
  );

  const urlView = (
    <div className="flex flex-col gap-2 p-3">
      <p className="text-muted-foreground px-1 text-xs">{t("importWebPageHint")}</p>
      <Input
        value={url}
        onChange={(e) => setUrl(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") void doImport();
        }}
        placeholder={t("urlPlaceholder")}
        inputMode="url"
        autoFocus
        className="h-9"
      />
      <div className="flex items-center justify-end gap-2">
        <Button type="button" size="sm" variant="ghost" onClick={() => setView("menu")} disabled={busy}>
          {t("back")}
        </Button>
        <Button type="button" size="sm" onClick={() => void doImport()} disabled={busy || !url.trim()}>
          {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
          {t("fetchAndSave")}
        </Button>
      </div>
    </div>
  );

  const fileInput = (
    <input
      ref={fileInputRef}
      type="file"
      accept={upload.accept}
      multiple
      className="hidden"
      onChange={(e) => {
        void doUpload(e.target.files);
        e.target.value = "";
      }}
    />
  );

  // --- Mobile: vaul bottom sheet -------------------------------------------

  if (isMobile) {
    return (
      <>
        <Drawer open={open} onOpenChange={onOpenChange}>
          <DrawerTrigger asChild>{trigger}</DrawerTrigger>
          <DrawerContent>
            <DrawerHeader className="pb-0">
              <DrawerTitle>
                {view === "url" ? t("importFromUrl") : view === "project" ? t("addProject") : t("new")}
              </DrawerTitle>
              <DrawerDescription className="sr-only">
                {t("drawerDescription")}
              </DrawerDescription>
            </DrawerHeader>
            <div className="px-2 pb-[max(env(safe-area-inset-bottom),12px)]">
              {view === "url" ? urlView : view === "project" ? projectView : menu}
            </div>
          </DrawerContent>
        </Drawer>
        {fileInput}
      </>
    );
  }

  // --- Desktop: anchored Popover -------------------------------------------

  return (
    <>
      <Popover.Root open={open} onOpenChange={onOpenChange}>
        {collapsed ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <Popover.Trigger asChild>{trigger}</Popover.Trigger>
            </TooltipTrigger>
            <TooltipContent side="right">{t("new")}</TooltipContent>
          </Tooltip>
        ) : (
          <Popover.Trigger asChild>{trigger}</Popover.Trigger>
        )}
        <Popover.Portal>
          <Popover.Content
            side={collapsed ? "right" : "bottom"}
            align="start"
            sideOffset={collapsed ? 10 : 8}
            className="z-50 w-72 overflow-hidden rounded-3xl bg-popover text-popover-foreground shadow-xl ring-1 ring-border/60 outline-none data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95"
          >
            {view === "url" ? urlView : view === "project" ? projectView : menu}
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
      {fileInput}
    </>
  );
}

/** A single launcher row, styled like a menu item. */
function ActionRow({
  icon: Icon,
  label,
  hint,
  emphasized,
  disabled,
  onClick,
}: {
  icon: LucideIcon;
  label: string;
  hint?: string;
  emphasized?: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-start text-sm transition-colors hover:bg-foreground/5 focus-visible:bg-foreground/5 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50",
        emphasized && "bg-primary/5 font-medium",
      )}
    >
      <Icon
        className={cn("size-[18px] shrink-0", emphasized ? "text-primary" : "text-muted-foreground")}
        strokeWidth={1.75}
        aria-hidden
      />
      <span className="flex-1 whitespace-nowrap">{label}</span>
      {hint ? (
        <span className="text-muted-foreground/70 shrink-0 whitespace-nowrap text-[11px]">{hint}</span>
      ) : null}
    </button>
  );
}

function Divider() {
  return <div className="bg-foreground/5 mx-2 my-1 h-px" aria-hidden />;
}
