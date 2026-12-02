"use client";

import { Loader2, Search, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { usePlayer } from "@/components/player-provider";
import { TrackRow } from "@/components/views/discovery-track-row";
import { useDeezerSearch } from "@/hooks/use-deezer-search";
import { previewTrack } from "@/lib/player-track";
import { errMsg } from "@/lib/utils";
import type { DiscoveryTrack } from "@/lib/types";

/** Type a song name, audition the 30s Deezer preview, queue the exact track in deemix. */
export function DeezerSearch({ onDownload }: { onDownload: (t: DiscoveryTrack) => Promise<void> }) {
  const player = usePlayer();
  const [query, setQuery] = useState("");
  const { debounced, loading, settled, tracks, error } = useDeezerSearch(query);
  const [queued, setQueued] = useState<Set<string>>(() => new Set());

  async function download(t: DiscoveryTrack) {
    setQueued((s) => new Set(s).add(t.id));
    try {
      await onDownload(t);
      toast.success(`Queued "${t.title}"`);
    } catch (e) {
      setQueued((s) => {
        const next = new Set(s);
        next.delete(t.id);
        return next;
      });
      toast.error(`Download failed: ${errMsg(e)}`);
    }
  }

  const previewId = (t: DiscoveryTrack) => `deezer:${t.id}`;

  return (
    <div className="flex flex-col gap-3">
      <div className="relative">
        <Search
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
        />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape") setQuery("");
          }}
          maxLength={200}
          placeholder="Song or artist, e.g. Dua Lipa Houdini"
          aria-label="Search Deezer"
          aria-describedby="deezer-search-status"
          className="h-10 w-full rounded-lg border border-border bg-card pr-10 pl-9 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-search-cancel-button]:hidden"
        />
        <span className="absolute top-1/2 right-2 -translate-y-1/2">
          {loading ? (
            <Loader2
              aria-hidden
              className="size-4 text-muted-foreground motion-safe:animate-spin"
            />
          ) : (
            query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear search"
                className="flex size-6 items-center justify-center rounded text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                <X className="size-4" />
              </button>
            )
          )}
        </span>
      </div>

      <p id="deezer-search-status" role="status" className="text-xs text-muted-foreground">
        {settled && error && <span className="text-destructive">{error}</span>}
        {settled && !error && tracks.length === 0 && `No results for "${debounced}".`}
        {settled && tracks.length > 0 && `${tracks.length} results`}
      </p>

      {tracks.length > 0 && (
        <div className="flex flex-col rounded-lg border border-border bg-card px-3">
          {tracks.map((t, i) => (
            <TrackRow
              key={t.id}
              track={t}
              index={i}
              action="download"
              playing={player.isCurrent(previewId(t)) && player.playing}
              queued={queued.has(t.id)}
              onPlay={() => {
                if (t.preview) {
                  player.toggle(previewTrack(previewId(t), t.title, t.preview, t.artist, t.cover));
                }
              }}
              onQueue={() => void download(t)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
