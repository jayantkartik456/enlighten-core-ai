import { expect, test } from "bun:test";
import { verifiedSchoolBook, verifiedChapterUrl } from "./verified-school-books.ts";

test("chapter links follow verified textbook order, not school order", () => {
  const book = verifiedSchoolBook("CBSE", 8, "Mathematics");
  expect(verifiedChapterUrl(book, "Rational Numbers")).toBe("https://ncert.nic.in/textbook/pdf/hemh101.pdf");
  expect(verifiedChapterUrl(book, "Linear Equations in One Variable")).toBe("https://ncert.nic.in/textbook/pdf/hemh102.pdf");
  expect(verifiedChapterUrl(book, "Data Handling")).toBe("https://ncert.nic.in/textbook/pdf/hemh104.pdf");
});
test("unverified titles and other boards do not get invented chapter links", () => {
  const book = verifiedSchoolBook("CBSE", 8, "Mathematics");
  expect(verifiedChapterUrl(book, "Invented chapter")).toBeUndefined();
  expect(verifiedSchoolBook("ICSE", 8, "Mathematics")).toBeUndefined();
  expect(verifiedSchoolBook("CBSE", 8, "Science", true)).toBeUndefined();
});