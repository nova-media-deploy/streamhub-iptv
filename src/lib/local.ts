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

export type ProgressEntry = StoredItem & { position: number; duration: number; updatedAt: number };

const PROGRESS_KEY = "streamhub.progress.v1";
const RATE_KEY = "streamhub.rate.v1";

export function getProgress(): ProgressEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(PROGRESS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    return (parsed as ProgressEntry[])
      .filter((p) => p && typeof p.id === "string" && p.duration > 0)
      .sort((a, b) => b.updatedAt - a.updatedAt);
  } catch {
    return [];
  }
}

export function saveProgress(entry: ProgressEntry): void {
  if (typeof window === "undefined") return;
  const done = entry.duration > 0 && entry.position / entry.duration > 0.95;
  const list = getProgress().filter((p) => p.id !== entry.id);
  const next = done ? list : [entry, ...list].slice(0, 24);
  try {
    window.localStorage.setItem(PROGRESS_KEY, JSON.stringify(next));
  } catch {
    /* storage full or blocked */
  }
}

export function clearProgress(id: string): void {
  if (typeof window === "undefined") return;
  const next = getProgress().filter((p) => p.id !== id);
  window.localStorage.setItem(PROGRESS_KEY, JSON.stringify(next));
}

export function getRate(): number {
  if (typeof window === "undefined") return 1;
  const raw = Number(window.localStorage.getItem(RATE_KEY));
  return Number.isFinite(raw) && raw >= 0.5 && raw <= 2 ? raw : 1;
}

export function setRate(rate: number): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(RATE_KEY, String(rate));
}
