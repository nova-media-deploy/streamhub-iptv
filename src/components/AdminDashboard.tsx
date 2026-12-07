"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { t, type Lang } from "@/lib/i18n";
import type { Item, Source } from "@/lib/types";

type Overview = {
  sections: Record<string, number>;
  statuses: { ok: number; broken: number; unknown: number };
  duplicates: Array<{ url_hash: string; c: number; names: string[]; ids: string[] }>;
  broken: Array<{ id: string; title: string; stream_url: string; check_error: string | null; last_checked_at: string | null }>;
  logs: Array<{ id: string; source_name: string | null; started_at: string; imported: number; updated: number; duplicates: number; status: string; message: string | null }>;
  snapshot: {
    lastRefreshAt: string | null;
    totals: { items: number; ok: number; broken: number; unknown: number };
    sources: Array<{ id: string; name: string; items: number; ok: number; broken: number; lastRefreshedAt: string | null; lastRefreshStatus: string | null; lastRefreshMessage: string | null }>;
  };
};

type Tab = "sources" | "channels" | "health" | "library" | "security";

export default function AdminDashboard({ lang }: { lang: Lang }) {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("sources");
  const [overview, setOverview] = useState<Overview | null>(null);
  const [sources, setSources] = useState<Source[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [itemQuery, setItemQuery] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [newLink, setNewLink] = useState<string | null>(null);
  const [inviteLabel, setInviteLabel] = useState("");
  const [inviteDays, setInviteDays] = useState("");
  const [newInvite, setNewInvite] = useState<{ code: string; url: string } | null>(null);
  const [invites, setInvites] = useState<Array<{ id: string; label: string | null; createdAt: string; redeemedAt: string | null; revokedAt: string | null; sessionId: string | null }>>([]);
  const [tokens, setTokens] = useState<Array<{ id: string; createdAt: string; lastUsedAt: string | null; revokedAt: string | null }>>([]);
  const [epgUrl, setEpgUrl] = useState("");
  const [epg, setEpg] = useState<{ url: string | null; lastRefresh: string | null; programmes: number; channels: number; error: string | null } | null>(null);
  const [seeds, setSeeds] = useState<Array<{ key: string; name: string; note: string; enabled: boolean; itemCount: number; status: string | null; message: string | null }>>([]);
  const [seedTotal, setSeedTotal] = useState(0);
  const [review, setReview] = useState<Array<{ id: string; title: string; group: string | null }>>([]);
  const [guestLabel, setGuestLabel] = useState("");
  const [guestDays, setGuestDays] = useState("");
  const [newGuest, setNewGuest] = useState<{ url: string } | null>(null);
  const [guests, setGuests] = useState<Array<{ id: string; label: string | null; path: string; createdAt: string; boundAt: string | null; lastSeenAt: string | null; openCount: number; revokedAt: string | null; expiresAt: string | null; distinctIps: number; distinctUas: number; flagged: boolean }>>([]);

  const [form, setForm] = useState({
    name: "",
    kind: "m3u",
    url: "",
    username: "",
    password: "",
  });

  const loadAll = useCallback(async () => {
    try {
      const [ovRes, srcRes] = await Promise.all([
        fetch("/api/admin/overview", { cache: "no-store" }),
        fetch("/api/admin/sources", { cache: "no-store" }),
      ]);
      if (ovRes.status === 401 || srcRes.status === 401) {
        router.replace("/admin/login");
        return;
      }
      setOverview((await ovRes.json()) as Overview);
      const srcJson = (await srcRes.json()) as { sources: Source[] };
      setSources(srcJson.sources ?? []);
    } catch {
      setError(t(lang, "error_generic"));
    }
  }, [lang, router]);

  const loadItems = useCallback(
    async (query: string) => {
      const res = await fetch(
        `/api/items?section=all&limit=100&sort=working${query ? `&q=${encodeURIComponent(query)}` : ""}`,
        { cache: "no-store" }
      );
      const json = (await res.json()) as { items: Item[] };
      setItems(json.items ?? []);
    },
    []
  );

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (tab === "security") {
      loadTokens();
      loadInvites();
      loadGuests();
      loadSeeds();
      loadEpg();
      loadReview();
    }
  }, [tab]);

  useEffect(() => {
    if (tab === "channels") loadItems(itemQuery);
  }, [tab, itemQuery, loadItems]);

  async function run(label: string, fn: () => Promise<void>) {
    setBusy(label);
    setError(null);
    setMessage(null);
    try {
      await fn();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(null);
    }
  }

  async function addSource(e: React.FormEvent) {
    e.preventDefault();
    await run("add", async () => {
      const res = await fetch("/api/admin/sources", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const json = (await res.json()) as { error?: string; outcome?: { message: string } };
      if (!res.ok) throw new Error(json.error || t(lang, "error_generic"));
      setForm({ name: "", kind: "m3u", url: "", username: "", password: "" });
      setMessage(`${t(lang, "admin_done")}: ${json.outcome?.message ?? ""}`);
      await loadAll();
    });
  }

  async function refreshSource(id: string) {
    await run(`refresh-${id}`, async () => {
      const res = await fetch(`/api/admin/sources/${id}/refresh`, { method: "POST" });
      const json = (await res.json()) as { outcome?: { message: string } };
      setMessage(json.outcome?.message ?? t(lang, "admin_done"));
      await loadAll();
    });
  }

  async function deleteSource(id: string) {
    if (!window.confirm(t(lang, "admin_delete_confirm"))) return;
    await run(`delete-${id}`, async () => {
      await fetch(`/api/admin/sources/${id}`, { method: "DELETE" });
      await loadAll();
    });
  }

  async function toggleSource(id: string, isActive: boolean) {
    await run(`toggle-${id}`, async () => {
      await fetch(`/api/admin/sources/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !isActive }),
      });
      await loadAll();
    });
  }

  async function validateAll() {
    await run("validate", async () => {
      let total = { checked: 0, ok: 0, broken: 0, remaining: 1 };
      for (let i = 0; i < 10 && total.remaining > 0; i++) {
        const res = await fetch("/api/admin/validate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ limit: 40, staleMinutes: 1 }),
        });
        const json = (await res.json()) as {
          summary: { checked: number; ok: number; broken: number; remaining: number };
        };
        if (!json.summary) break;
        total = {
          checked: total.checked + json.summary.checked,
          ok: total.ok + json.summary.ok,
          broken: total.broken + json.summary.broken,
          remaining: json.summary.remaining,
        };
        if (json.summary.checked === 0) break;
      }
      setMessage(`${t(lang, "admin_done")}: ${total.ok} OK / ${total.broken} broken / ${total.checked} checked`);
      await loadAll();
    });
  }

  async function refreshLibrary() {
    await run("library", async () => {
      const res = await fetch("/api/admin/library", { method: "POST" });
      const json = (await res.json()) as { results?: Array<{ section: string; imported: number; updated: number }> };
      const summary = (json.results ?? [])
        .map((r) => `${r.section}: +${r.imported}/~${r.updated}`)
        .join(" · ");
      setMessage(`${t(lang, "admin_done")}: ${summary}`);
      await loadAll();
    });
  }

  async function toggleItem(id: string, isActive: boolean) {
    await run(`item-${id}`, async () => {
      await fetch(`/api/admin/items/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !isActive }),
      });
      await loadItems(itemQuery);
    });
  }

  async function createLink() {
    await run("link", async () => {
      const res = await fetch("/api/admin/tokens", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ label: "login link" }) });
      const json = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !json.url) throw new Error(json.error || t(lang, "error_generic"));
      setNewLink(json.url);
      await loadTokens();
    });
  }

  async function loadInvites() {
    const res = await fetch("/api/admin/invites", { cache: "no-store" });
    if (!res.ok) return;
    const json = (await res.json()) as { invites: Array<{ id: string; label: string | null; createdAt: string; redeemedAt: string | null; revokedAt: string | null; sessionId: string | null }> };
    setInvites(json.invites ?? []);
  }

  async function createInvite() {
    await run("invite", async () => {
      const days = Number(inviteDays);
      const res = await fetch("/api/admin/invites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          label: inviteLabel,
          expiresInHours: Number.isFinite(days) && days > 0 ? days * 24 : null,
        }),
      });
      const json = (await res.json()) as { code?: string; url?: string; error?: string };
      if (!res.ok || !json.code) throw new Error(json.error || t(lang, "error_generic"));
      setNewInvite({ code: json.code, url: json.url ?? "" });
      setInviteLabel("");
      setInviteDays("");
      await loadInvites();
    });
  }

  async function revokeInvite(id: string) {
    await run(`invite-revoke-${id}`, async () => {
      await fetch(`/api/admin/invites?id=${id}`, { method: "DELETE" });
      await loadInvites();
    });
  }

  async function loadEpg() {
    const res = await fetch("/api/admin/epg", { cache: "no-store" });
    if (!res.ok) return;
    const json = (await res.json()) as { url: string | null; lastRefresh: string | null; programmes: number; channels: number; error: string | null };
    setEpg(json);
    if (json.url) setEpgUrl(json.url);
  }

  async function saveEpg() {
    await run("epg", async () => {
      const res = await fetch("/api/admin/epg", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: epgUrl }),
      });
      const json = (await res.json()) as { ok?: boolean; result?: { message?: string } };
      if (json.result?.message) setMessage(json.result.message);
      await loadEpg();
    });
  }

  async function loadSeeds() {
    const res = await fetch("/api/admin/library/sources", { cache: "no-store" });
    if (!res.ok) return;
    const json = (await res.json()) as { seeds: Array<{ key: string; name: string; note: string; enabled: boolean; itemCount: number; status: string | null; message: string | null }>; total?: number };
    setSeeds(json.seeds ?? []);
    setSeedTotal(Number(json.total ?? (json.seeds ?? []).reduce((n, s3) => n + (Number(s3.itemCount) || 0), 0)));
  }

  async function toggleSeed(key: string, enable: boolean) {
    await run(`seed-${key}`, async () => {
      const res = await fetch("/api/admin/library/sources", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key, action: enable ? "enable" : "disable" }),
      });
      const json = (await res.json()) as { ok?: boolean; outcome?: { message?: string }; error?: string };
      if (!res.ok) throw new Error(json.error || t(lang, "error_generic"));
      if (json.outcome?.message) setMessage(json.outcome.message);
      await loadSeeds();
      await loadItems(itemQuery);
    });
  }

  async function loadReview() {
    const res = await fetch("/api/admin/library/review", { cache: "no-store" });
    if (!res.ok) return;
    const json = (await res.json()) as { items: Array<{ id: string; title: string; group: string | null }> };
    setReview(json.items ?? []);
  }

  async function reviewAction(id: string, action: "approve" | "remove") {
    await run(`review-${id}`, async () => {
      await fetch("/api/admin/library/review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, action }),
      });
      await loadReview();
      await loadItems(itemQuery);
    });
  }

  async function loadGuests() {
    const res = await fetch("/api/admin/guests", { cache: "no-store" });
    if (!res.ok) return;
    const json = (await res.json()) as { links: Array<{ id: string; label: string | null; path: string; createdAt: string; boundAt: string | null; lastSeenAt: string | null; openCount: number; revokedAt: string | null; expiresAt: string | null; distinctIps: number; distinctUas: number; flagged: boolean }> };
    setGuests(json.links ?? []);
  }

  async function createGuest() {
    await run("guest", async () => {
      const days = Number(guestDays);
      const res = await fetch("/api/admin/guests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          label: guestLabel,
          expiresInHours: Number.isFinite(days) && days > 0 ? days * 24 : null,
        }),
      });
      const json = (await res.json()) as { link?: { url: string }; error?: string };
      if (!res.ok || !json.link) throw new Error(json.error || t(lang, "error_generic"));
      setNewGuest({ url: json.link.url });
      setGuestLabel("");
      setGuestDays("");
      await loadGuests();
    });
  }

  async function guestAction(id: string, action: "revoke" | "reset") {
    await run(`guest-${action}-${id}`, async () => {
      await fetch(`/api/admin/guests/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      await loadGuests();
    });
  }

  async function loadTokens() {
    const res = await fetch("/api/admin/tokens", { cache: "no-store" });
    if (!res.ok) return;
    const json = (await res.json()) as { tokens: Array<{ id: string; createdAt: string; lastUsedAt: string | null; revokedAt: string | null }> };
    setTokens(json.tokens ?? []);
  }

  async function revokeLinks() {
    if (!window.confirm(t(lang, "admin_delete_confirm"))) return;
    await run("revoke", async () => {
      const res = await fetch("/api/admin/tokens", { method: "DELETE" });
      const json = (await res.json()) as { revoked: number };
      setNewLink(null);
      setMessage(`${t(lang, "admin_done")}: ${json.revoked}`);
      await loadTokens();
    });
  }

  async function logout() {
    await fetch("/api/admin/logout", { method: "POST" });
    router.replace("/admin/login");
    router.refresh();
  }

  const tabs: Array<{ key: Tab; label: string }> = [
    { key: "sources", label: t(lang, "admin_tab_sources") },
    { key: "channels", label: t(lang, "admin_tab_channels") },
    { key: "health", label: t(lang, "admin_tab_health") },
    { key: "library", label: t(lang, "admin_tab_library") },
    { key: "security", label: t(lang, "admin_tab_security") },
  ];

  const card = "rounded-2xl border border-[color:var(--color-line)] bg-[color:var(--color-ink-850)] p-4";
  const btn = "rounded-lg px-3 py-1.5 text-xs font-bold transition disabled:opacity-50";
  const input =
    "w-full rounded-xl border border-[color:var(--color-line)] bg-[color:var(--color-ink-900)] px-3 py-2 text-sm text-white outline-none";

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {tabs.map((item) => (
          <button
            key={item.key}
            onClick={() => setTab(item.key)}
            className={`${btn} ${
              tab === item.key
                ? "bg-violet-600 text-white"
                : "border border-[color:var(--color-line)] text-slate-300 hover:bg-white/5"
            }`}
          >
            {item.label}
          </button>
        ))}
        <button onClick={logout} className={`${btn} ms-auto border border-[color:var(--color-line)] text-slate-300`}>
          {t(lang, "admin_logout")}
        </button>
      </div>

      {overview && (
        <div className="mb-4 grid grid-cols-2 gap-2 md:grid-cols-5">
          {[
            { label: t(lang, "channels_total"), value: overview.snapshot.totals.items, color: "text-white" },
            { label: t(lang, "channels_up"), value: overview.statuses.ok, color: "text-emerald-300" },
            { label: t(lang, "channels_down"), value: overview.statuses.broken, color: "text-rose-300" },
            { label: t(lang, "status_unknown"), value: overview.statuses.unknown, color: "text-slate-300" },
            { label: t(lang, "admin_duplicates"), value: overview.duplicates.length, color: "text-amber-300" },
          ].map((stat) => (
            <div key={stat.label} className={card}>
              <div className={`text-xl font-extrabold ${stat.color}`}>{stat.value}</div>
              <div className="text-[11px] text-slate-400">{stat.label}</div>
            </div>
          ))}
        </div>
      )}

      {message && (
        <div className="mb-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">
          {message}
        </div>
      )}
      {error && (
        <div className="mb-3 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
          {error}
        </div>
      )}

      {tab === "sources" && (
        <div className="space-y-4">
          <form onSubmit={addSource} className={card}>
            <h2 className="mb-3 text-sm font-extrabold text-white">{t(lang, "admin_add_source")}</h2>
            <div className="grid gap-2 md:grid-cols-2">
              <input
                className={input}
                placeholder={t(lang, "admin_source_name")}
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                required
              />
              <select
                className={input}
                value={form.kind}
                onChange={(e) => setForm({ ...form, kind: e.target.value })}
              >
                <option value="m3u">M3U / M3U8 playlist</option>
                <option value="xtream">Xtream Codes</option>
              </select>
              <input
                className={`${input} md:col-span-2`}
                placeholder={t(lang, "admin_source_url")}
                value={form.url}
                onChange={(e) => setForm({ ...form, url: e.target.value })}
                required
              />
              {form.kind === "xtream" && (
                <>
                  <input
                    className={input}
                    placeholder={t(lang, "admin_source_user")}
                    value={form.username}
                    onChange={(e) => setForm({ ...form, username: e.target.value })}
                  />
                  <input
                    className={input}
                    type="password"
                    placeholder={t(lang, "admin_source_pass")}
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                  />
                </>
              )}
            </div>
            <button
              type="submit"
              disabled={busy === "add"}
              className="mt-3 rounded-xl bg-violet-600 px-4 py-2 text-xs font-extrabold text-white disabled:opacity-60"
            >
              {busy === "add" ? t(lang, "admin_working") : t(lang, "admin_save")}
            </button>
          </form>

          <div className={card}>
          <h2 className="mb-2 text-sm font-extrabold text-white">{t(lang, "admin_seed_title")}</h2>
          <p className="mb-3 max-w-2xl text-xs leading-relaxed text-slate-400">{t(lang, "admin_seed_hint")}</p>
          <p className="mb-3 text-xs font-bold text-slate-200">
            {t(lang, "admin_seed_total")}: {seedTotal}
          </p>
          <div className="space-y-1 text-[11px] text-slate-300">
            {seeds.map((s2) => (
              <div key={s2.key} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white/5 px-2 py-1.5">
                <span className="text-slate-200">{s2.name}</span>
                <span className="text-slate-500">{s2.note}</span>
                <span className={s2.enabled ? "text-emerald-300" : "text-slate-500"}>
                  {s2.enabled ? `${t(lang, "admin_seed_on")} · ${s2.itemCount}` : t(lang, "admin_seed_off")}
                </span>
                <button
                  onClick={() => toggleSeed(s2.key, !s2.enabled)}
                  disabled={busy === `seed-${s2.key}`}
                  className={`rounded-lg border px-2 py-1 text-[11px] font-bold ${s2.enabled ? "border-rose-500/40 text-rose-300" : "border-emerald-500/40 text-emerald-300"}`}
                >
                  {busy === `seed-${s2.key}` ? t(lang, "admin_working") : s2.enabled ? t(lang, "admin_seed_disable") : t(lang, "admin_seed_enable")}
                </button>
              </div>
            ))}
          </div>

          <div className="mt-6 border-t border-[color:var(--color-line)] pt-4">
            <h3 className="mb-1 text-sm font-extrabold text-white">{t(lang, "admin_review_title")}</h3>
            <p className="mb-3 max-w-2xl text-xs leading-relaxed text-slate-400">{t(lang, "admin_review_hint")}</p>
            <div className="space-y-1 text-[11px] text-slate-300">
              {review.length === 0 && <p className="text-slate-500">{t(lang, "admin_review_empty")}</p>}
              {review.map((r) => (
                <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white/5 px-2 py-1.5">
                  <span className="text-slate-200">{r.title}</span>
                  <span className="text-slate-500">{r.group || "—"}</span>
                  <span className="flex gap-1">
                    <button onClick={() => reviewAction(r.id, "approve")} className="rounded-lg border border-emerald-500/40 px-2 py-1 text-[11px] font-bold text-emerald-300">
                      {t(lang, "admin_review_keep")}
                    </button>
                    <button onClick={() => reviewAction(r.id, "remove")} className="rounded-lg border border-rose-500/40 px-2 py-1 text-[11px] font-bold text-rose-300">
                      {t(lang, "admin_review_remove")}
                    </button>
                  </span>
                </div>
              ))}
            </div>
          </div>


            <h2 className="mb-3 text-sm font-extrabold text-white">{t(lang, "admin_tab_sources")}</h2>
            {sources.length === 0 ? (
              <p className="text-xs text-slate-400">{t(lang, "admin_channels_empty")}</p>
            ) : (
              <div className="space-y-2">
                {sources.map((source) => (
                  <div
                    key={source.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[color:var(--color-line)] bg-[color:var(--color-ink-900)] px-3 py-2"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-sm font-bold text-white">
                        <span
                          className={`h-2 w-2 rounded-full ${
                            source.last_refresh_status === "ok" ? "bg-emerald-400" : source.last_refresh_status === "error" ? "bg-rose-500" : "bg-slate-500"
                          }`}
                        />
                        {source.name}
                        <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] text-slate-300">
                          {source.kind}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {t(lang, "admin_items")}: {source.item_count} · {t(lang, "channels_up")}: {source.ok_count ?? 0} ·{" "}
                        {t(lang, "admin_last_refresh")}:{" "}
                        {source.last_refreshed_at ? new Date(source.last_refreshed_at).toLocaleString("ar-EG") : "-"}
                      </div>
                      {source.last_refresh_message && (
                        <div className="text-[11px] text-slate-500">{source.last_refresh_message}</div>
                      )}
                    </div>
                    <div className="flex gap-1">
                      <button
                        onClick={() => refreshSource(source.id)}
                        disabled={busy === `refresh-${source.id}`}
                        className={`${btn} bg-violet-600 text-white`}
                      >
                        {t(lang, "admin_refresh")}
                      </button>
                      <button
                        onClick={() => toggleSource(source.id, source.is_active)}
                        className={`${btn} border border-[color:var(--color-line)] text-slate-300`}
                      >
                        {source.is_active ? "⏸" : "▶"}
                      </button>
                      <button
                        onClick={() => deleteSource(source.id)}
                        className={`${btn} border border-rose-500/40 text-rose-300`}
                      >
                        {t(lang, "admin_delete")}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === "channels" && (
        <div className={card}>
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <input
              className={`${input} max-w-xs`}
              placeholder={t(lang, "search_placeholder")}
              value={itemQuery}
              onChange={(e) => setItemQuery(e.target.value)}
            />
            <button onClick={() => loadItems(itemQuery)} className={`${btn} bg-violet-600 text-white`}>
              {t(lang, "search")}
            </button>
            <span className="text-xs text-slate-400">{items.length}</span>
          </div>
          <div className="max-h-[60vh] overflow-auto">
            <table className="w-full text-start text-xs">
              <thead className="sticky top-0 bg-[color:var(--color-ink-850)] text-slate-400">
                <tr>
                  <th className="p-2 text-start">{t(lang, "admin_tab_channels")}</th>
                  <th className="p-2 text-start">{t(lang, "source")}</th>
                  <th className="p-2 text-start">{t(lang, "admin_status")}</th>
                  <th className="p-2 text-start">{t(lang, "admin_actions")}</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id} className="border-t border-[color:var(--color-line)]">
                    <td className="max-w-[280px] truncate p-2 text-white">{item.title}</td>
                    <td className="p-2 text-slate-400">{item.provider}</td>
                    <td className="p-2">
                      <span
                        className={
                          item.status === "ok"
                            ? "text-emerald-300"
                            : item.status === "broken"
                              ? "text-rose-300"
                              : "text-slate-400"
                        }
                      >
                        {item.status}
                      </span>
                    </td>
                    <td className="p-2">
                      <button
                        onClick={() => toggleItem(item.id, item.is_active)}
                        className={`${btn} border border-[color:var(--color-line)] text-slate-300`}
                      >
                        {item.is_active ? "⏸" : "▶"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "health" && (
        <div className="grid gap-4 md:grid-cols-2">
          <div className={card}>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-extrabold text-white">{t(lang, "admin_validate_now")}</h2>
              <button
                onClick={validateAll}
                disabled={busy === "validate"}
                className={`${btn} bg-emerald-600 text-white`}
              >
                {busy === "validate" ? t(lang, "admin_validating") : t(lang, "admin_check_all")}
              </button>
            </div>
            <div className="space-y-1 text-xs text-slate-300">
              {(overview?.snapshot.sources ?? []).map((source) => (
                <div key={source.id} className="flex items-center justify-between rounded-lg bg-white/5 px-2 py-1.5">
                  <span className="font-bold text-white">{source.name}</span>
                  <span>
                    <span className="text-emerald-300">{source.ok}</span> /{" "}
                    <span className="text-rose-300">{source.broken}</span> / {source.items}
                  </span>
                </div>
              ))}
              <p className="pt-2 text-[11px] text-slate-500">
                {t(lang, "admin_last_validation")}:{" "}
                {overview?.snapshot.lastRefreshAt
                  ? new Date(overview.snapshot.lastRefreshAt).toLocaleString("ar-EG")
                  : "-"}
              </p>
            </div>
          </div>

          <div className={card}>
            <h2 className="mb-2 text-sm font-extrabold text-white">{t(lang, "admin_broken")}</h2>
            <div className="max-h-56 space-y-1 overflow-auto text-[11px]">
              {(overview?.broken ?? []).length === 0 ? (
                <p className="text-slate-400">{t(lang, "admin_no_duplicates")}</p>
              ) : (
                overview?.broken.map((row) => (
                  <div key={row.id} className="rounded-lg bg-rose-500/10 px-2 py-1.5">
                    <div className="truncate text-white">{row.title}</div>
                    <div className="truncate text-rose-300">{row.check_error}</div>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className={`${card} md:col-span-2`}>
            <h2 className="mb-2 text-sm font-extrabold text-white">{t(lang, "admin_duplicates")}</h2>
            {(overview?.duplicates ?? []).length === 0 ? (
              <p className="text-xs text-slate-400">{t(lang, "admin_no_duplicates")}</p>
            ) : (
              <div className="space-y-1 text-[11px]">
                {overview?.duplicates.map((row) => (
                  <div key={row.url_hash} className="rounded-lg bg-amber-500/10 px-2 py-1.5">
                    <span className="font-bold text-amber-200">{row.c}×</span>{" "}
                    <span className="text-slate-200">{row.names.join(" · ")}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className={`${card} md:col-span-2`}>
            <h2 className="mb-2 text-sm font-extrabold text-white">{t(lang, "admin_last_refresh")}</h2>
            <div className="space-y-1 text-[11px] text-slate-300">
              {(overview?.logs ?? []).map((log) => (
                <div key={log.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white/5 px-2 py-1.5">
                  <span className="font-bold text-white">{log.source_name ?? "-"}</span>
                  <span>
                    +{log.imported} / ~{log.updated} / dup {log.duplicates} · {log.status}
                  </span>
                  <span className="text-slate-500">
                    {new Date(log.started_at).toLocaleString("ar-EG")}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === "security" && (
        <div className={card}>
          <h2 className="mb-2 text-sm font-extrabold text-white">{t(lang, "admin_tokens")}</h2>
          <p className="mb-3 max-w-2xl text-xs leading-relaxed text-slate-400">{t(lang, "admin_link_hint")}</p>
          <div className="flex flex-wrap gap-2">
            <button onClick={createLink} disabled={busy === "link"} className="rounded-xl bg-violet-600 px-4 py-2 text-xs font-extrabold text-white disabled:opacity-60">
              {busy === "link" ? t(lang, "admin_working") : t(lang, "admin_new_link")}
            </button>
            <button onClick={revokeLinks} disabled={busy === "revoke"} className="rounded-xl border border-rose-500/40 px-4 py-2 text-xs font-extrabold text-rose-300">
              {t(lang, "admin_revoke_links")}
            </button>
          </div>
          {newLink && (
            <div className="mt-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3">
              <p className="mb-1 text-[11px] font-bold text-emerald-200">{t(lang, "admin_link_once")}</p>
              <code className="block break-all text-[11px] text-white">{newLink}</code>
            </div>
          )}
          <div className="mt-6 border-t border-[color:var(--color-line)] pt-4">
            <h3 className="mb-1 text-sm font-extrabold text-white">{t(lang, "admin_guests")}</h3>
            <p className="mb-3 max-w-2xl text-xs leading-relaxed text-slate-400">{t(lang, "admin_guests_hint")}</p>
            <div className="flex flex-wrap items-end gap-2">
              <input className={`${input} max-w-[200px]`} placeholder={t(lang, "admin_invite_label")} value={guestLabel} onChange={(e) => setGuestLabel(e.target.value)} />
              <input className={`${input} max-w-[140px]`} placeholder={t(lang, "admin_invite_hours")} value={guestDays} onChange={(e) => setGuestDays(e.target.value)} inputMode="numeric" />
              <button onClick={createGuest} disabled={busy === "guest"} className="rounded-xl bg-violet-600 px-4 py-2 text-xs font-extrabold text-white disabled:opacity-60">
                {busy === "guest" ? t(lang, "admin_working") : t(lang, "admin_create_guest")}
              </button>
            </div>
            {newGuest && (
              <div className="mt-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3">
                <p className="mb-1 text-[11px] font-bold text-emerald-200">{t(lang, "admin_guest_once")}</p>
                <code className="block break-all text-[11px] text-white">{newGuest.url}</code>
              </div>
            )}
            <div className="mt-3 space-y-1 text-[11px] text-slate-300">
              {guests.map((g) => (
                <div key={g.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white/5 px-2 py-1.5">
                  <span className="text-slate-200">{g.label || "—"}</span>
                  <span className={g.revokedAt ? "text-rose-300" : g.boundAt ? "text-emerald-300" : "text-amber-300"}>
                    {g.revokedAt
                      ? t(lang, "admin_invite_revoked")
                      : g.boundAt
                        ? `${t(lang, "admin_guest_bound")} ${new Date(g.boundAt).toLocaleString("ar-EG")}`
                        : t(lang, "admin_guest_unbound")}
                  </span>
                  <span className="text-slate-500">
                    {g.lastSeenAt ? `${t(lang, "admin_guest_seen")} ${new Date(g.lastSeenAt).toLocaleString("ar-EG")}` : "—"}
                    {g.openCount ? ` · ${g.openCount}` : ""}
                    {g.flagged ? ` · ⚠ ${t(lang, "admin_guest_flagged")} (${g.distinctIps} IP / ${g.distinctUas} UA)` : ""}
                  </span>
                  <span className="flex gap-1">
                    {!g.revokedAt && (
                      <>
                        <button onClick={() => guestAction(g.id, "reset")} disabled={busy === `guest-reset-${g.id}`} className="rounded-lg border border-amber-500/40 px-2 py-1 text-[11px] font-bold text-amber-300">
                          {t(lang, "admin_guest_reset")}
                        </button>
                        <button onClick={() => guestAction(g.id, "revoke")} disabled={busy === `guest-revoke-${g.id}`} className="rounded-lg border border-rose-500/40 px-2 py-1 text-[11px] font-bold text-rose-300">
                          {t(lang, "admin_revoke_invite")}
                        </button>
                      </>
                    )}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-6 border-t border-[color:var(--color-line)] pt-4">
            <h3 className="mb-1 text-sm font-extrabold text-white">{t(lang, "admin_invites")}</h3>
            <p className="mb-3 max-w-2xl text-xs leading-relaxed text-slate-400">{t(lang, "admin_invites_hint")}</p>
            <div className="flex flex-wrap items-end gap-2">
              <input className={`${input} max-w-[200px]`} placeholder={t(lang, "admin_invite_label")} value={inviteLabel} onChange={(e) => setInviteLabel(e.target.value)} />
              <input className={`${input} max-w-[140px]`} placeholder={t(lang, "admin_invite_hours")} value={inviteDays} onChange={(e) => setInviteDays(e.target.value)} inputMode="numeric" />
              <button onClick={createInvite} disabled={busy === "invite"} className="rounded-xl bg-violet-600 px-4 py-2 text-xs font-extrabold text-white disabled:opacity-60">
                {busy === "invite" ? t(lang, "admin_working") : t(lang, "admin_create_invite")}
              </button>
            </div>
            {newInvite && (
              <div className="mt-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3">
                <p className="mb-1 text-[11px] font-bold text-emerald-200">{t(lang, "admin_invite_once")}</p>
                <code className="block break-all text-sm font-bold text-white">{newInvite.code}</code>
                <code className="mt-1 block break-all text-[11px] text-slate-300">{newInvite.url}</code>
              </div>
            )}
            <div className="mt-3 space-y-1 text-[11px] text-slate-300">
              {invites.map((inv) => (
                <div key={inv.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white/5 px-2 py-1.5">
                  <span className="text-slate-200">{inv.label || "—"}</span>
                  <span className="text-slate-500">{new Date(inv.createdAt).toLocaleString("ar-EG")}</span>
                  <span className={inv.revokedAt ? "text-rose-300" : inv.redeemedAt ? "text-amber-300" : "text-emerald-300"}>
                    {inv.revokedAt
                      ? t(lang, "admin_invite_revoked")
                      : inv.redeemedAt
                        ? `${t(lang, "admin_invite_redeemed")} ${new Date(inv.redeemedAt).toLocaleString("ar-EG")}${inv.sessionId ? ` · ${inv.sessionId}` : ""}`
                        : t(lang, "admin_invite_unused")}
                  </span>
                  {!inv.redeemedAt && !inv.revokedAt && (
                    <button onClick={() => revokeInvite(inv.id)} className="rounded-lg border border-rose-500/40 px-2 py-1 text-[11px] font-bold text-rose-300">
                      {t(lang, "admin_revoke_invite")}
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="mt-4 space-y-1 text-[11px] text-slate-300">
            {tokens.map((tk) => (
              <div key={tk.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white/5 px-2 py-1.5">
                <span>{new Date(tk.createdAt).toLocaleString("ar-EG")}</span>
                <span className={tk.revokedAt ? "text-rose-300" : "text-emerald-300"}>
                  {tk.revokedAt ? "revoked" : tk.lastUsedAt ? `used ${new Date(tk.lastUsedAt).toLocaleString("ar-EG")}` : "unused"}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "library" && (
        <div className={card}>
          <div className="mt-6 border-t border-[color:var(--color-line)] pt-4">
          <h2 className="mb-2 text-sm font-extrabold text-white">{t(lang, "admin_refresh_library")}</h2>
          <p className="mb-3 max-w-2xl text-xs leading-relaxed text-slate-400">
            {t(lang, "admin_library_hint")}
          </p>
          <button
            onClick={refreshLibrary}
            disabled={busy === "library"}
            className="rounded-xl bg-violet-600 px-4 py-2 text-xs font-extrabold text-white disabled:opacity-60"
          >
            {busy === "library" ? t(lang, "admin_working") : t(lang, "admin_refresh_library")}
          </button>

          <div className="mt-6 border-t border-[color:var(--color-line)] pt-4">
            <h3 className="mb-1 text-sm font-extrabold text-white">{t(lang, "admin_epg_title")}</h3>
            <p className="mb-3 max-w-2xl text-xs leading-relaxed text-slate-400">{t(lang, "admin_epg_hint")}</p>
            <div className="flex flex-wrap items-end gap-2">
              <input className={`${input} max-w-[520px]`} placeholder="https://example.com/guide.xml" value={epgUrl} onChange={(e) => setEpgUrl(e.target.value)} />
              <button onClick={saveEpg} disabled={busy === "epg"} className="rounded-xl bg-violet-600 px-4 py-2 text-xs font-extrabold text-white disabled:opacity-60">
                {busy === "epg" ? t(lang, "admin_working") : t(lang, "admin_epg_save")}
              </button>
            </div>
            {epg && (
              <p className="mt-2 text-[11px] text-slate-400">
                {epg.programmes} · {epg.channels} {epg.error ? `· ${epg.error}` : ""}
                {epg.lastRefresh ? ` · ${new Date(epg.lastRefresh).toLocaleString("ar-EG")}` : ""}
              </p>
            )}
          </div>
          </div>
        </div>
      )}
    </div>
  );
}
