"use client";

import { useEffect, useState } from "react";
import { apiJson } from "@/hooks/use-api";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { errMsg } from "@/lib/utils";
import type { DiscoveryTrack } from "@/lib/types";

// Long enough to skip mid-word keystrokes, short enough to feel live.
const DEBOUNCE_MS = 400;
const MIN_QUERY = 2;

/** Last answer from the server, tagged with the query it answers. */
interface SearchResult {
  query: string;
  tracks: DiscoveryTrack[];
  error?: string;
}

/** Debounced Deezer search through `/api/search`; one request per pause in typing. */
export function useDeezerSearch(query: string) {
  const trimmed = query.trim();
  const debounced = useDebouncedValue(trimmed, DEBOUNCE_MS);
  const [result, setResult] = useState<SearchResult>({ query: "", tracks: [] });

  const active = debounced.length >= MIN_QUERY;
  // Typing past the debounce or waiting on the server: keep the old rows until new ones land.
  const loading = active && (result.query !== debounced || debounced !== trimmed);

  useEffect(() => {
    if (debounced.length < MIN_QUERY) return;
    // Abort the previous request so a slow, older answer cannot replace a newer one.
    const ctrl = new AbortController();
    apiJson<{ tracks: DiscoveryTrack[] }>(`/api/search?q=${encodeURIComponent(debounced)}`, {
      signal: ctrl.signal,
    })
      .then((d) => setResult({ query: debounced, tracks: d.tracks }))
      .catch((e: unknown) => {
        if (!ctrl.signal.aborted) setResult({ query: debounced, tracks: [], error: errMsg(e) });
      });
    return () => ctrl.abort();
  }, [debounced]);

  return {
    debounced,
    loading,
    settled: active && !loading,
    tracks: active ? result.tracks : [],
    error: result.error,
  };
}
