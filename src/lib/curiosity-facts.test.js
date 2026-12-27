import { expect, test } from "bun:test";
import { CURIOSITY_FACTS, nextCuriosityIndex, nextInBag } from "./curiosity-facts.ts";

test("curiosity facts are sourced and cover several subjects beyond space", () => {
  expect(CURIOSITY_FACTS.length).toBeGreaterThanOrEqual(12);
  expect(new Set(CURIOSITY_FACTS.map((item) => item.category)).size).toBeGreaterThanOrEqual(4);
  for (const item of CURIOSITY_FACTS) {
    expect(item.url.startsWith("https://")).toBe(true);
    expect(item.source.length).toBeGreaterThan(0);
  }
});

test("surprise selection never repeats the current fact when alternatives exist", () => {
  for (const random of [() => 0, () => 0.5, () => 0.999999]) {
    const next = nextCuriosityIndex(4, 8, random);
    expect(next).toBeGreaterThanOrEqual(0);
    expect(next).toBeLessThan(8);
    expect(next).not.toBe(4);
  }
});

test("a one-fact collection always uses its only valid index", () => {
  expect(nextCuriosityIndex(0, 1, () => 0.8)).toBe(0);
});

test("shuffled bag shows every fact once before repeating, even across reloads", () => {
  const total = CURIOSITY_FACTS.length;
  let queue: number[] = [];
  let last = -1;
  const seen = [];
  // Simulate 3 full cycles (with simulated page reloads between draws).
  for (let i = 0; i < total * 3; i++) {
    const draw = nextInBag(queue, last, total);
    queue = JSON.parse(JSON.stringify(draw.queue));
    expect(draw.index).not.toBe(last);
    last = draw.index;
    seen.push(draw.index);
  }
  for (let cycle = 0; cycle < 3; cycle++) {
    const slice = seen.slice(cycle * total, (cycle + 1) * total);
    expect(new Set(slice).size).toBe(total);
  }
});

test("nextInBag refill never leads with the last shown fact", () => {
  for (const r of [0, 0.5, 0.999999]) {
    const draw = nextInBag([], 3, 8, () => r);
    expect(draw.index).not.toBe(3);
    expect(draw.queue.length).toBe(7);
  }
});

test("nextInBag ignores corrupt persisted queue entries", () => {
  const draw = nextInBag([NaN, -1, 99, 2, 2], 0, 8);
  expect(draw.index).toBe(2);
  expect(draw.queue).toEqual([]);
});