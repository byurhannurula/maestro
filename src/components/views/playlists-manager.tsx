"use client";

import { ListVideo, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { PlaylistRename } from "@/components/views/playlist-rename";
import { apiJson, apiPost } from "@/hooks/use-api";
import { useCreatePlaylist } from "@/hooks/use-create-playlist";
import { formatDuration } from "@/lib/format";
import type { Playlist } from "@/lib/types";

export function PlaylistsManager({ playlists }: { playlists: Playlist[] }) {
  const router = useRouter();
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [deleteSongs, setDeleteSongs] = useState(false);
  const [busy, setBusy] = useState(false);
  const create = useCreatePlaylist();

  async function confirmDelete(pl: Playlist) {
    setBusy(true);
    try {
      let trashed = 0;
      if (deleteSongs) {
        const scoped = await apiJson<{ songs?: { id?: string }[] }>(
          `/api/songs?playlist=${encodeURIComponent(pl.id)}&start=0&end=2000`,
        );
        const ids = (scoped.songs ?? []).map((s) => s.id).filter((x): x is string => !!x);
        if (ids.length > 0) {
          const del = await apiPost<{ moved?: number }>("/api/delete", { ids });
          trashed = del?.moved ?? 0;
        }
      }
      await apiJson(`/api/playlists?id=${encodeURIComponent(pl.id)}`, { method: "DELETE" });
      toast.success(
        deleteSongs
          ? `Deleted "${pl.name}" and trashed ${trashed} songs`
          : `Deleted "${pl.name}" (songs kept)`,
      );
      setPendingId(null);
      setDeleteSongs(false);
      router.refresh();
    } catch (e) {
      toast.error(`Delete failed: ${e instanceof Error ? e.message : e}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div>
        <Button onClick={() => void create()}>
          <Plus className="size-4" /> New playlist
        </Button>
      </div>

      <div className="divide-y divide-border overflow-hidden rounded-lg border border-border">
        {playlists.map((pl) => (
          <div key={pl.id} className="flex items-center gap-3 px-4 py-3">
            {renamingId === pl.id ? (
              <PlaylistRename
                playlist={pl}
                editing
                onEditingChange={(on) => setRenamingId(on ? pl.id : null)}
              />
            ) : (
              <Link
                href={`/?playlist=${encodeURIComponent(pl.id)}`}
                className="group flex min-w-0 flex-1 items-center gap-3"
              >
                <div className="flex size-10 shrink-0 items-center justify-center rounded-md bg-muted">
                  <ListVideo className="size-5 text-muted-foreground" />
                </div>
                <div className="min-w-0">
                  <div className="truncate font-medium group-hover:underline">{pl.name}</div>
                  <div className="text-sm text-muted-foreground tabular-nums">
                    {pl.songCount} songs · {formatDuration(pl.durationSecs)}
                    {pl.public && " · public"}
                  </div>
                </div>
              </Link>
            )}

            {renamingId === pl.id ? null : pendingId === pl.id ? (
              <div className="flex items-center gap-3">
                <label className="flex cursor-pointer items-center gap-2 text-sm text-muted-foreground">
                  <Checkbox checked={deleteSongs} onCheckedChange={(v) => setDeleteSongs(!!v)} />
                  also delete songs
                </label>
                <Button
                  size="sm"
                  variant="destructive"
                  disabled={busy}
                  onClick={() => confirmDelete(pl)}
                >
                  Confirm
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setPendingId(null);
                    setDeleteSongs(false);
                  }}
                >
                  Cancel
                </Button>
              </div>
            ) : (
              <span className="flex shrink-0 items-center">
                <PlaylistRename
                  playlist={pl}
                  editing={false}
                  onEditingChange={(on) => {
                    setPendingId(null);
                    setRenamingId(on ? pl.id : null);
                  }}
                />
                <Button
                  size="sm"
                  variant="ghost"
                  className="text-muted-foreground hover:text-destructive"
                  onClick={() => setPendingId(pl.id)}
                  aria-label={`Delete ${pl.name}`}
                >
                  <Trash2 className="size-4" />
                </Button>
              </span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
