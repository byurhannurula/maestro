import { NextResponse } from "next/server";
import { searchTrack } from "@/lib/deemix";
import { trackKey } from "@/lib/navidrome/dedupe";
import { getLibraryKeys } from "@/lib/navidrome/library";
import { jsonError, withSession } from "@/lib/route";
import type { DiscoveryTrack } from "@/lib/types";

export const dynamic = "force-dynamic";

const MAX_QUERY = 200;
const RESULTS = 10;

/** Deezer track search through deemix, marked against the library so you skip what you have. */
export const GET = withSession(async (req) => {
  const q = req.nextUrl.searchParams.get("q")?.trim() ?? "";
  if (q.length < 2) return NextResponse.json({ tracks: [] });
  if (q.length > MAX_QUERY) return jsonError("query too long");

  const [found, libKeys] = await Promise.all([
    searchTrack(q, RESULTS),
    // A library outage must not break search; results just lose the "In library" mark.
    getLibraryKeys().catch(() => new Set<string>()),
  ]);

  const tracks: DiscoveryTrack[] = found.map((t) => ({
    id: String(t.id),
    title: t.title,
    artist: t.artist,
    album: t.album,
    durationSecs: t.durationSecs,
    preview: t.preview,
    cover: t.cover,
    deezerUrl: t.link,
    available: true,
    inLibrary: libKeys.has(trackKey(t.artist, t.title)),
  }));
  return NextResponse.json({ tracks });
});
