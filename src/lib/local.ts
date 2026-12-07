"use client";

export type StoredItem = {
  id: string;
  title: string;
  poster: string | null;
  section: string;
  at: number;
};

const FAV_KEY = "streamhub.favorites.v1";
const RECENT_KEY = "streamhub.recent.v1";
export const FAV_EVENT = "streamhub:favorites";

function read(key: string): StoredItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StoredItem[]) : [];
  } catch {
    return [];
  }
}

function write(key: string, value: StoredItem[]) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(key, JSON.stringify(value));
}

export function getFavorites(): StoredItem[] {
  return read(FAV_KEY);
}

export function isFavorite(id: string): boolean {
  return read(FAV_KEY).some((f) => f.id === id);
}

export function toggleFavorite(item: StoredItem): boolean {
  const list = read(FAV_KEY);
  const exists = list.some((f) => f.id === item.id);
  const next = exists ? list.filter((f) => f.id !== item.id) : [item, ...list].slice(0, 200);
  write(FAV_KEY, next);
  window.dispatchEvent(new Event(FAV_EVENT));
  return !exists;
}

export function getRecent(): StoredItem[] {
  return read(RECENT_KEY);
}

export function pushRecent(item: StoredItem): void {
  const list = read(RECENT_KEY).filter((f) => f.id !== item.id);
  write(RECENT_KEY, [item, ...list].slice(0, 40));
}
