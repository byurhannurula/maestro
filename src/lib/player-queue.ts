import type { PlayerTrack } from "@/components/player-provider";

export interface Playback {
  queue: PlayerTrack[];
  /** Play order into `queue`: identity when linear, shuffled when shuffle is on. */
  order: number[];
  /** Position within `order`. */
  pos: number;
}

type Rand = () => number;

function shuffleInPlace(arr: number[], rand: Rand): number[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

const identity = (n: number) => Array.from({ length: n }, (_, i) => i);

/** Fisher-Yates over indices, with `first` kept at the front so it stays current. */
export function shuffledOrder(n: number, first: number, rand: Rand = Math.random): number[] {
  const rest = identity(n).filter((i) => i !== first);
  return [first, ...shuffleInPlace(rest, rand)];
}

export function startPlayback(
  track: PlayerTrack,
  queue: PlayerTrack[] | undefined,
  shuffle: boolean,
  rand: Rand = Math.random,
): Playback {
  const q = queue?.length ? queue : [track];
  const start = Math.max(
    0,
    q.findIndex((t) => t.id === track.id),
  );
  if (shuffle) return { queue: q, order: shuffledOrder(q.length, start, rand), pos: 0 };
  return { queue: q, order: identity(q.length), pos: start };
}

/** Switch between shuffled and linear order, keeping the current track. */
export function reorder(p: Playback, shuffle: boolean, rand: Rand = Math.random): Playback {
  const cur = p.order[p.pos];
  if (shuffle) return { ...p, order: shuffledOrder(p.queue.length, cur, rand), pos: 0 };
  return { ...p, order: identity(p.queue.length), pos: cur };
}

/**
 * Swap the queue for a larger one (the full filtered list, fetched after playback started).
 * Keeps the current track playing. With shuffle on, tracks already heard stay in front of
 * it, and every track not heard yet is shuffled after it.
 */
export function extendPlayback(
  p: Playback,
  full: PlayerTrack[],
  shuffle: boolean,
  rand: Rand = Math.random,
): Playback {
  const indexOf = new Map(full.map((t, i) => [t.id, i]));
  const cur = indexOf.get(p.queue[p.order[p.pos]]?.id);
  if (cur === undefined) return p;

  if (!shuffle) return { queue: full, order: identity(full.length), pos: cur };

  const heard: number[] = [];
  for (const i of p.order.slice(0, p.pos)) {
    const j = indexOf.get(p.queue[i].id);
    if (j !== undefined && j !== cur) heard.push(j);
  }
  heard.push(cur);
  const seen = new Set(heard);
  const rest = identity(full.length).filter((i) => !seen.has(i));
  return { queue: full, order: [...heard, ...shuffleInPlace(rest, rand)], pos: heard.length - 1 };
}

export function stepForward(p: Playback, wrap: boolean): Playback {
  if (p.pos < p.order.length - 1) return { ...p, pos: p.pos + 1 };
  return wrap ? { ...p, pos: 0 } : p;
}

export function stepBack(p: Playback, wrap: boolean): Playback {
  if (p.pos > 0) return { ...p, pos: p.pos - 1 };
  return wrap ? { ...p, pos: p.order.length - 1 } : p;
}
