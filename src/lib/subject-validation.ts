export function validateSubjectName(name: string, existingNames: string[]): string | null {
  const normalized = name.trim().toLowerCase();
  if (!normalized) return "Enter a subject name.";
  return existingNames.some((existing) => existing.trim().toLowerCase() === normalized)
    ? "A subject with this name already exists in this grade."
    : null;
}