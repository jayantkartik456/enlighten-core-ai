import { expect, test } from "bun:test";
import { resetEnrolledCourse } from "./course-redo.ts";

test("redo targets the selected course through the progress-only database action", async () => {
  const requests = [];
  const cleared = await resetEnrolledCourse("course-123", async (args) => {
    requests.push(args);
    return { data: 4, error: null };
  });

  expect(requests).toEqual([{ _course_id: "course-123" }]);
  expect(cleared).toBe(4);
});

test("redo surfaces database errors instead of claiming progress was reset", async () => {
  await expect(
    resetEnrolledCourse("course-123", async () => ({ data: null, error: { message: "Not enrolled" } })),
  ).rejects.toThrow("Not enrolled");
});