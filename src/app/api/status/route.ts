import { NextResponse } from "next/server";
import { ensureDb } from "@/lib/db";
import { statusSnapshot } from "@/lib/refresh";

export const dynamic = "force-dynamic";

export async function GET() {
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
