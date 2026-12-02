type ResetResponse = {
  data: number | null;
  error: { message: string } | null;
};

type ResetRpc = (args: { _course_id: string }) => PromiseLike<ResetResponse>;

/** Invokes the authenticated database action that resets only lesson progress. */
export async function resetEnrolledCourse(courseId: string, invoke: ResetRpc): Promise<number> {
  if (!courseId.trim()) throw new Error("A course is required to reset progress.");
  const { data, error } = await invoke({ _course_id: courseId });
  if (error) throw new Error(error.message);
  return data ?? 0;
}