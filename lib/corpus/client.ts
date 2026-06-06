import { toast } from "sonner";

// Client-side corpus mutations, shared by the header Add menu (corpus-add-menu)
// and the table's drag-to-upload (corpus-table) so there's one upload path. Each
// caller handles its own busy state + router.refresh(); these just POST + toast
// and report success.

/**
 * Upload files to the corpus. Returns true on success. Pass `slug` to scope the
 * upload to a project — files are then saved as `project-<slug>-<name>` so the
 * project page can list them; omit it for a normal global corpus upload.
 */
export async function uploadCorpusFiles(
  list: FileList | File[] | null,
  slug?: string,
): Promise<boolean> {
  const files = list ? Array.from(list as FileList) : [];
  if (files.length === 0) return false;
  const form = new FormData();
  files.forEach((f) => form.append("files", f));
  const url = slug ? `/api/corpus/upload?slug=${encodeURIComponent(slug)}` : "/api/corpus/upload";
  try {
    const res = await fetch(url, { method: "POST", body: form });
    const data = (await res.json().catch(() => null)) as
      | {
          count?: number;
          skipped?: string[];
          indexed?: boolean;
          unindexable?: string[];
          unindexableNote?: string;
          message?: string;
          error?: string;
        }
      | null;
    if (!res.ok) {
      toast.error(data?.message ?? data?.error ?? "Couldn't add those files.");
      return false;
    }
    const count = data?.count ?? 0;
    const added = `Added ${count} file${count === 1 ? "" : "s"}.`;
    const unindexable = data?.unindexable ?? [];
    if (unindexable.length > 0) {
      // Saved, but some files won't ground on the current backend — say so honestly
      // and offer a one-click trip to switch backends (never a forced key dialog).
      toast.warning(`${added} ${unindexable.length} not indexed here.`, {
        description: data?.unindexableNote,
        action: {
          label: "Open Settings",
          onClick: () => window.location.assign("/admin/settings/keys"),
        },
      });
      return true;
    }
    const skippedNote = data?.skipped?.length ? `Skipped ${data.skipped.length} unsupported.` : undefined;
    toast.success(added, {
      description: data?.indexed
        ? ["Re-indexed into your twin's memory.", skippedNote].filter(Boolean).join(" ")
        : skippedNote,
    });
    return true;
  } catch {
    toast.error("Network error — couldn't upload.");
    return false;
  }
}

/** Rename a corpus document. Returns true on success. */
export async function renameCorpusFile(oldName: string, newName: string): Promise<boolean> {
  try {
    const res = await fetch("/api/corpus/files", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ from: oldName, to: newName }),
    });
    const data = (await res.json().catch(() => null)) as
      | { name?: string; message?: string; error?: string }
      | null;
    if (!res.ok) {
      toast.error(data?.message ?? data?.error ?? "Couldn't rename that file.");
      return false;
    }
    toast.success(`Renamed to “${data?.name ?? newName}”`);
    return true;
  } catch {
    toast.error("Network error — couldn't rename.");
    return false;
  }
}

/** Import a web page into the corpus as a note. Returns true on success. */
export async function importCorpusUrl(url: string): Promise<boolean> {
  const value = url.trim();
  if (!value) return false;
  try {
    const res = await fetch("/api/corpus/url", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url: value }),
    });
    const data = (await res.json().catch(() => null)) as
      | { name?: string; title?: string; message?: string; error?: string }
      | null;
    if (!res.ok) {
      toast.error(data?.message ?? data?.error ?? "Couldn't import that URL.");
      return false;
    }
    toast.success(`Imported “${data?.title ?? data?.name}”`, {
      description: "Saved as a note in your corpus.",
    });
    return true;
  } catch {
    toast.error("Network error — couldn't import.");
    return false;
  }
}
