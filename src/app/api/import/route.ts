import { NextResponse } from "next/server";
import { parseImportList } from "@/lib/import/parse";
import { createBatch, listBatches, clearFinishedBatches, type ImportJob } from "@/lib/import/store";
import { runBatch } from "@/lib/import/worker";
import { withSession, requireNavidrome, readJson, jsonError } from "@/lib/route";

export const dynamic = "force-dynamic";

export const GET = withSession(() => {
  return NextResponse.json({ batches: listBatches() });
});

/** Clear finished batches from history (running ones are kept). */
export const DELETE = withSession(() => {
  const removed = clearFinishedBatches();
  return NextResponse.json({ removed, batches: listBatches() });
});

export const POST = withSession(async (req) => {
  const bad = requireNavidrome();
  if (bad) return bad;

  const body = await readJson<{
    text: unknown;
    tracks: unknown;
    playlistId: unknown;
    playlistName: unknown;
  }>(req);
  const text = typeof body.text === "string" ? body.text : "";
  const playlistId =
    typeof body.playlistId === "string" && body.playlistId ? body.playlistId : undefined;
  const playlistName =
    typeof body.playlistName === "string" && body.playlistName.trim()
      ? body.playlistName.trim()
      : undefined;

  const jobs = Array.isArray(body.tracks)
    ? pickedTracks(body.tracks)
    : parseImportList(text).map((p) => ({
        line: p.raw,
        artist: p.primaryArtist,
        title: p.title,
        searchQuery: p.searchQuery,
      }));
  if (jobs.length === 0) return jsonError("no importable lines");

  const batch = createBatch(jobs, { playlistId, playlistName });

  // Fire-and-forget: the worker runs in this long-lived server process while
  // the client polls GET /api/import/[batchId].
  void runBatch(batch);

  return NextResponse.json({ batchId: batch.id, jobs: batch.jobs });
});

const MAX_PICKED = 50;

/**
 * Tracks picked in the Deezer search box. Only the numeric id is trusted: the
 * link is rebuilt here so a client cannot make deemix fetch an arbitrary URL.
 */
function pickedTracks(raw: unknown[]): Omit<ImportJob, "id" | "status">[] {
  const out: Omit<ImportJob, "id" | "status">[] = [];
  for (const item of raw.slice(0, MAX_PICKED)) {
    if (!item || typeof item !== "object") continue;
    const t = item as Record<string, unknown>;
    const id = Number(t.id);
    if (!Number.isSafeInteger(id) || id <= 0) continue;
    const artist = typeof t.artist === "string" ? t.artist.slice(0, 200) : "";
    const title = typeof t.title === "string" ? t.title.slice(0, 200) : "";
    if (!title) continue;
    const line = artist ? `${artist} - ${title}` : title;
    out.push({
      line,
      artist,
      title,
      searchQuery: line,
      deezer: { id, artist, title, link: `https://www.deezer.com/track/${id}` },
    });
  }
  return out;
}
