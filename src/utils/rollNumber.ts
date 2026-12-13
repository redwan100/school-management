/**
 * Computes the next sequential 2-digit padded roll number for a specific class.
 * Ensures serial progression (e.g. 10 students -> "11", 15 students -> "16")
 * while avoiding collisions with any higher existing numeric roll in that class.
 */
export function computeNextClassRoll(
  classStudents: Array<{ rollNumber?: string | null }>
): string {
  const countBased = classStudents.length;
  const maxExistingRoll = classStudents.reduce((max, student) => {
    const parsed = Number.parseInt(String(student?.rollNumber || "").trim(), 10);
    return Number.isFinite(parsed) && parsed > 0 && parsed < 10000
      ? Math.max(max, parsed)
      : max;
  }, 0);

  return String(Math.max(countBased, maxExistingRoll) + 1).padStart(2, "0");
}
