import { NextResponse } from "next/server";
import { ensureDb, q } from "@/lib/db";
import { isAdmin } from "@/lib/auth";
import { duplicates, sectionCounts, statusCounts } from "@/lib/items";
import { statusSnapshot } from "@/lib/refresh";

export const dynamic = "force-dynamic";

export async function GET() {
  await ensureDb();
  if (!(await isAdmin())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const [sections, statuses, dupes, snapshot] = await Promise.all([
    sectionCounts(),
    statusCounts(),
    duplicates(),
    statusSnapshot(),
  ]);

  const broken = await q(
    `select id, title, stream_url, check_error, last_checked_at, provider
       from items where is_active = true and status = 'broken'
      order by last_checked_at desc nulls last limit 50`
  );

  const logs = await q(
    `select id, source_name, started_at, finished_at, imported, updated, skipped, duplicates, status, message
       from import_logs order by started_at desc limit 15`
  );

  return NextResponse.json({ sections, statuses, duplicates: dupes, broken, logs, snapshot });
}
