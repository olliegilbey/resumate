/* eslint-disable functional/no-let, functional/immutable-data -- seeded test loops mutate by design */
/** Test helper: a small seeded generator and random page layouts. No `Math.random`. */
import type { Box } from "../field";

/** mulberry32: a tiny seeded generator returning numbers in [0, 1). */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface Layout {
  width: number;
  title: Box;
  cards: Box[];
  yEnd: number;
}

/** A random page: width 320 to 1920, a title, 1 to 12 cards with random left, height and gap. */
export function randomLayout(rand: () => number): Layout {
  const between = (a: number, b: number) => a + (b - a) * rand();
  const width = Math.round(between(320, 1920));
  const title: Box = {
    left: between(0, width * 0.3),
    inkBottom: between(100, 260),
    over: 34,
    rest: rand() < 0.5 ? 22 : undefined,
  };
  const cards: Box[] = [];
  let bottom = title.inkBottom;
  for (let i = 0, n = 1 + Math.floor(rand() * 12); i < n; i++) {
    bottom += between(48, 200) + between(100, 400);
    cards.push({ left: between(0, width * 0.6), inkBottom: bottom, over: rand() < 0.5 ? 5 : 10 });
  }
  return { width, title, cards, yEnd: bottom + 30 };
}
