import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { ensureDb } from "@/lib/db";
import { fetchFixtures } from "@/lib/football";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!(await isAdmin())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  try {
    await ensureDb();
    const payload = await fetchFixtures();
    return NextResponse.json(payload, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    return NextResponse.json(
      { days: [], fetchedAt: new Date().toISOString(), source: "thesportsdb.com", error: (err as Error).message },
      { status: 200 }
    );
  }
}
