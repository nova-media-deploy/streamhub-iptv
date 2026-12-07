"use client";

import { useEffect } from "react";
import { pushRecent } from "@/lib/local";

export default function RecentTracker({
  id,
  title,
  poster,
  section,
}: {
  id: string;
  title: string;
  poster: string | null;
  section: string;
}) {
  useEffect(() => {
    pushRecent({ id, title, poster, section, at: Date.now() });
  }, [id, title, poster, section]);
  return null;
}
