"use client";

import { useSyncExternalStore } from "react";
import type { UIMessage } from "ai";

/**
 * Client-side conversation store (localStorage). This is the no-database
 * replacement for darrenhead.com's Supabase chat persistence: it powers the
 * sidebar "Recent" list and the /c/[id] routes. Conversations live only in the
 * visitor's browser — perfect for a single-tenant portfolio template.
 *
 * A hosted SaaS would swap this module for a server-backed store behind the
 * same API; nothing else changes.
 */

const KEY = "twinfolio:conversations:v1";

export type StoredConversation = {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  messages: UIMessage[];
  /** When set, this is a project-scoped chat — routes to /projects/<slug>/c/<id>. */
  projectSlug?: string;
};

/** Canonical URL for a conversation: project-scoped chats nest under the project. */
export function conversationHref(conv: { id: string; projectSlug?: string }): string {
  return conv.projectSlug ? `/projects/${conv.projectSlug}/c/${conv.id}` : `/c/${conv.id}`;
}

const listeners = new Set<() => void>();

/** Stable empty reference for the server snapshot (avoids infinite re-render). */
const EMPTY: StoredConversation[] = [];

let cache: StoredConversation[] | null = null;
/** Memoized, newest-first snapshot — a STABLE reference between writes so
 * useSyncExternalStore doesn't loop. Rebuilt only when the data changes. */
let snapshot: StoredConversation[] = EMPTY;

function rebuildSnapshot(): void {
  snapshot = [...(cache ?? [])].sort((a, b) => b.updatedAt - a.updatedAt);
}

function ensureLoaded(): StoredConversation[] {
  if (typeof window === "undefined") return EMPTY;
  if (cache) return cache;
  try {
    const raw = window.localStorage.getItem(KEY);
    cache = raw ? (JSON.parse(raw) as StoredConversation[]) : [];
  } catch {
    cache = [];
  }
  rebuildSnapshot();
  return cache;
}

function write(next: StoredConversation[]): void {
  cache = next;
  rebuildSnapshot();
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* quota / private mode — keep the in-memory cache so the session still works */
  }
  listeners.forEach((l) => l());
}

/** Conversations newest-first (stable reference between mutations). */
export function listConversations(): StoredConversation[] {
  ensureLoaded();
  return snapshot;
}

export function getConversation(id: string): StoredConversation | null {
  return ensureLoaded().find((c) => c.id === id) ?? null;
}

/** Derive a short title from the first user message. */
export function deriveTitle(messages: UIMessage[]): string {
  const firstUser = messages.find((m) => m.role === "user");
  const text = firstUser?.parts
    ?.map((p) => (p.type === "text" ? p.text : ""))
    .join(" ")
    .trim();
  if (!text) return "New chat";
  return text.length > 48 ? text.slice(0, 48).trimEnd() + "…" : text;
}

/** Insert or update a conversation from its messages (called after each turn). */
export function upsertConversation(
  id: string,
  messages: UIMessage[],
  now: number,
  projectSlug?: string,
): void {
  if (messages.length === 0) return;
  const all = ensureLoaded();
  const existing = all.find((c) => c.id === id);
  const title =
    existing?.title && existing.title !== "New chat" ? existing.title : deriveTitle(messages);
  const next: StoredConversation = {
    id,
    title,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
    messages,
    projectSlug: projectSlug ?? existing?.projectSlug,
  };
  write([next, ...all.filter((c) => c.id !== id)]);
}

export function renameConversation(id: string, title: string): void {
  write(ensureLoaded().map((c) => (c.id === id ? { ...c, title } : c)));
}

export function deleteConversation(id: string): void {
  write(ensureLoaded().filter((c) => c.id !== id));
}

export function clearConversations(): void {
  write([]);
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      cache = null;
      ensureLoaded();
      listener();
    }
  };
  if (typeof window !== "undefined") window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    if (typeof window !== "undefined") window.removeEventListener("storage", onStorage);
  };
}

function getServerSnapshot(): StoredConversation[] {
  return EMPTY;
}

/** Live list of conversations that re-renders on any change (incl. other tabs). */
export function useConversations(): StoredConversation[] {
  return useSyncExternalStore(subscribe, listConversations, getServerSnapshot);
}
