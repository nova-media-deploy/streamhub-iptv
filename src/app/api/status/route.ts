import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { ensureDb } from "@/lib/db";
import { statusSnapshot } from "@/lib/refresh";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!(await isAdmin())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  try {
    await ensureDb();
    const snapshot = await statusSnapshot();
    return NextResponse.json(snapshot, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
