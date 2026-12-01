import { describe, expect, it } from "vitest";
import {
  extendPlayback,
  reorder,
  shuffledOrder,
  startPlayback,
  stepBack,
  stepForward,
} from "@/lib/player-queue";
import type { PlayerTrack } from "@/components/player-provider";

const t = (id: string): PlayerTrack => ({ id, title: id, src: `/s/${id}`, source: "library" });
const tracks = (n: number) => Array.from({ length: n }, (_, i) => t(`t${i}`));
const currentId = (p: ReturnType<typeof startPlayback>) => p.queue[p.order[p.pos]].id;

/** Deterministic PRNG (mulberry32) so shuffle tests are stable. */
function seeded(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let r = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

const isPermutation = (order: number[], n: number) =>
  order.length === n && new Set(order).size === n && order.every((i) => i >= 0 && i < n);

describe("shuffledOrder", () => {
  it("keeps the first index in front and is a permutation", () => {
    const o = shuffledOrder(50, 7, seeded(1));
    expect(o[0]).toBe(7);
    expect(isPermutation(o, 50)).toBe(true);
  });
});

describe("startPlayback", () => {
  it("starts at the clicked track in linear mode", () => {
    const p = startPlayback(t("t3"), tracks(10), false);
    expect(p.pos).toBe(3);
    expect(currentId(p)).toBe("t3");
  });

  it("falls back to a one-track queue", () => {
    const p = startPlayback(t("x"), undefined, true);
    expect(p.queue).toHaveLength(1);
    expect(currentId(p)).toBe("x");
  });
});

describe("reorder", () => {
  it("keeps the current track when shuffle is switched on and off", () => {
    const p = startPlayback(t("t4"), tracks(20), false);
    const s = reorder(p, true, seeded(2));
    expect(currentId(s)).toBe("t4");
    const l = reorder(s, false);
    expect(currentId(l)).toBe("t4");
    expect(l.pos).toBe(4);
  });
});

describe("extendPlayback", () => {
  it("swaps in the full list and keeps the current track (linear)", () => {
    const page = tracks(25);
    const full = tracks(1000);
    const p = stepForward(startPlayback(t("t2"), page, false), false);
    const e = extendPlayback(p, full, false);
    expect(e.queue).toHaveLength(1000);
    expect(currentId(e)).toBe("t3");
    expect(e.pos).toBe(3);
  });

  it("shuffles across the full list, not only the loaded page", () => {
    const page = tracks(25);
    const full = tracks(1000);
    let p = startPlayback(t("t0"), page, true, seeded(3));
    p = stepForward(stepForward(p, false), false);
    const heardIds = p.order.slice(0, p.pos + 1).map((i) => page[i].id);

    const e = extendPlayback(p, full, true, seeded(4));
    expect(isPermutation(e.order, 1000)).toBe(true);
    expect(e.order.slice(0, e.pos + 1).map((i) => full[i].id)).toEqual(heardIds);
    const upcoming = e.order.slice(e.pos + 1, e.pos + 21);
    expect(upcoming.some((i) => i >= 25)).toBe(true);
  });

  it("is a no-op when the current track is not in the new list", () => {
    const p = startPlayback(t("gone"), [t("gone")], true);
    expect(extendPlayback(p, tracks(5), true)).toBe(p);
  });
});

describe("step", () => {
  it("wraps only when asked", () => {
    const p = startPlayback(t("t2"), tracks(3), false);
    expect(stepForward(p, false)).toBe(p);
    expect(stepForward(p, true).pos).toBe(0);
    const first = startPlayback(t("t0"), tracks(3), false);
    expect(stepBack(first, false)).toBe(first);
    expect(stepBack(first, true).pos).toBe(2);
  });
});
