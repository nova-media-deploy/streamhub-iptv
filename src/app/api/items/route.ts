import { NextRequest, NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { ensureDb } from "@/lib/db";
import { listItems } from "@/lib/items";
import { isSection } from "@/lib/sections";
import type { Section } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  if (!(await isAdmin())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  try {
    await ensureDb();
    const sp = req.nextUrl.searchParams;
    const sectionParam = sp.get("section") ?? "all";
    const section = isSection(sectionParam) ? (sectionParam as Section) : "all";
    const ids = (sp.get("ids") ?? "")
      .split(",")
      .map((v) => v.trim())
      .filter((v) => /^[0-9a-f-]{36}$/i.test(v));
    const status = sp.get("status");
    const sortParam = sp.get("sort");

    const { items, total } = await listItems({
      section,
      q: sp.get("q") ?? undefined,
      country: sp.get("country") ?? undefined,
      language: sp.get("language") ?? undefined,
      status: status === "ok" || status === "broken" || status === "unknown" ? status : undefined,
      sort: sortParam === "title" || sortParam === "working" ? sortParam : "newest",
      limit: Number(sp.get("limit") ?? 60),
      offset: Number(sp.get("offset") ?? 0),
      ids: ids.length ? ids : undefined,
    });

    return NextResponse.json({ items, total });
  } catch (err) {
    return NextResponse.json({ items: [], total: 0, error: (err as Error).message }, { status: 500 });
  }
}
