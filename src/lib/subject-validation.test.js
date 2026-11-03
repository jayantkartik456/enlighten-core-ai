import { describe, expect, test } from "bun:test";
import { validateSubjectName } from "./subject-validation.ts";

describe("custom subjects", () => {
  test("rejects case-insensitive duplicate names", () => {
    expect(validateSubjectName("  ROBOTICS  ", ["robotics"])).not.toBeNull();
  });
  test("rejects empty names", () => {
    expect(validateSubjectName("  ", [])).not.toBeNull();
  });
  test("allows a new name in a grade", () => {
    expect(validateSubjectName("Astronomy", ["Mathematics"])).toBeNull();
  });
});