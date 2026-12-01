import { expect, test } from "bun:test";
import { bookForSubject } from "./ebooks.ts";

test("Computer Science never falls back to the Science e-book", () => {
  expect(bookForSubject(8, "Computer Science")).toBeUndefined();
  expect(bookForSubject(10, "Computer Science")).toBeUndefined();
  expect(bookForSubject(12, "Computer Science")?.code).toBe("lecs1");
});

test("subject lookup keeps exact Science and common Mathematics aliases", () => {
  expect(bookForSubject(10, "Science")?.code).toBe("jesc1");
  expect(bookForSubject(8, "Maths")?.code).toBe("hemh1");
});