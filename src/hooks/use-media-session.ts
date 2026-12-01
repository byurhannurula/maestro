"use client";

import { useEffect, useRef } from "react";
import type { PlayerTrack } from "@/components/player-provider";

interface MediaSessionHandlers {
  onPlay: () => void;
  onPause: () => void;
  onNext: () => void;
  onPrev: () => void;
  onSeek: (t: number) => void;
}

function artworkFor(t: PlayerTrack): MediaImage[] {
  if (t.coverUrl) return [{ src: t.coverUrl }];
  if (!t.coverArt) return [];
  const id = encodeURIComponent(t.coverArt);
  return [256, 512].map((s) => ({
    src: `/api/cover?id=${id}&size=${s}`,
    sizes: `${s}x${s}`,
  }));
}

/**
 * Lock-screen, Control Center, headphone and keyboard media keys. Without this, a phone
 * PWA shows no track info and the hardware next/previous buttons do nothing.
 */
export function useMediaSession(
  current: PlayerTrack | null,
  playing: boolean,
  hasNext: boolean,
  hasPrev: boolean,
  handlers: MediaSessionHandlers,
) {
  // Handlers change on every render; a ref keeps the registered callbacks current.
  const ref = useRef(handlers);
  useEffect(() => {
    ref.current = handlers;
  });

  useEffect(() => {
    if (!("mediaSession" in navigator)) return;
    const ms = navigator.mediaSession;
    ms.metadata = current
      ? new MediaMetadata({
          title: current.title,
          artist: current.artist ?? "",
          artwork: artworkFor(current),
        })
      : null;
  }, [current]);

  useEffect(() => {
    if (!("mediaSession" in navigator)) return;
    navigator.mediaSession.playbackState = current ? (playing ? "playing" : "paused") : "none";
  }, [current, playing]);

  useEffect(() => {
    if (!("mediaSession" in navigator)) return;
    const ms = navigator.mediaSession;
    const set = (action: MediaSessionAction, fn: MediaSessionActionHandler | null) => {
      try {
        ms.setActionHandler(action, fn);
      } catch {
        // Older browsers throw on actions they do not know.
      }
    };
    set("play", () => ref.current.onPlay());
    set("pause", () => ref.current.onPause());
    set("nexttrack", hasNext ? () => ref.current.onNext() : null);
    set("previoustrack", hasPrev ? () => ref.current.onPrev() : null);
    set("seekto", (d) => {
      if (d.seekTime != null) ref.current.onSeek(d.seekTime);
    });
    return () => {
      for (const a of ["play", "pause", "nexttrack", "previoustrack", "seekto"] as const) {
        set(a, null);
      }
    };
  }, [hasNext, hasPrev]);
}
