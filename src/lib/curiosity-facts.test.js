import { expect, test } from "bun:test";
import { CURIOSITY_FACTS, nextCuriosityIndex } from "./curiosity-facts.ts";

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