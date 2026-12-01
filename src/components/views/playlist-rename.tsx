"use client";

import { Check, Pencil, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiJson } from "@/hooks/use-api";
import { errMsg } from "@/lib/utils";
import type { Playlist } from "@/lib/types";

/** Pencil button that swaps into an inline name field (Enter saves, Escape cancels). */
export function PlaylistRename({
  playlist,
  editing,
  onEditingChange,
}: {
  playlist: Playlist;
  editing: boolean;
  onEditingChange: (editing: boolean) => void;
}) {
  const router = useRouter();
  const [name, setName] = useState(playlist.name);
  const [saving, setSaving] = useState(false);

  function start() {
    setName(playlist.name);
    onEditingChange(true);
  }

  async function save() {
    const next = name.trim();
    if (!next || next === playlist.name) {
      onEditingChange(false);
      return;
    }
    setSaving(true);
    try {
      await apiJson("/api/playlists", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id: playlist.id, name: next }),
      });
      toast.success(`Renamed to "${next}"`);
      onEditingChange(false);
      router.refresh();
    } catch (e) {
      toast.error(`Rename failed: ${errMsg(e)}`);
    } finally {
      setSaving(false);
    }
  }

  if (!editing) {
    return (
      <Button
        size="sm"
        variant="ghost"
        className="text-muted-foreground hover:text-foreground"
        onClick={start}
        aria-label={`Rename ${playlist.name}`}
      >
        <Pencil className="size-4" />
      </Button>
    );
  }

  return (
    <form
      className="flex min-w-0 flex-1 items-center gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <Input
        autoFocus
        onFocus={(e) => e.currentTarget.select()}
        value={name}
        maxLength={200}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape") onEditingChange(false);
        }}
        aria-label="Playlist name"
        disabled={saving}
        className="min-w-0 flex-1"
      />
      <Button type="submit" size="sm" disabled={saving || !name.trim()} aria-label="Save name">
        <Check className="size-4" />
      </Button>
      <Button
        type="button"
        size="sm"
        variant="ghost"
        onClick={() => onEditingChange(false)}
        aria-label="Cancel rename"
      >
        <X className="size-4" />
      </Button>
    </form>
  );
}
