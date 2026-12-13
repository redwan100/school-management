export interface GradeResult {
  letterGrade: string;
  gradePoint: number;
}

/**
 * Standard institutional grading scale based on percentage score (0-100).
 */
export function calculateGradeFromPercentage(percentage: number): GradeResult {
  const score = Number.isFinite(percentage) ? percentage : 0;
  if (score >= 80) return { letterGrade: "A+", gradePoint: 5.0 };
  if (score >= 70) return { letterGrade: "A", gradePoint: 4.0 };
  if (score >= 60) return { letterGrade: "A-", gradePoint: 3.5 };
  if (score >= 50) return { letterGrade: "B", gradePoint: 3.0 };
  if (score >= 40) return { letterGrade: "C", gradePoint: 2.0 };
  if (score >= 33) return { letterGrade: "D", gradePoint: 1.0 };
  return { letterGrade: "F", gradePoint: 0.0 };
}

export function letterGradeFromGpa(gpa: number): string {
  if (gpa >= 5.0) return "A+";
  if (gpa >= 4.0) return "A";
  if (gpa >= 3.5) return "A-";
  if (gpa >= 3.0) return "B";
  if (gpa >= 2.0) return "C";
  if (gpa >= 1.0) return "D";
  return "F";
}

export function calculateOverallGradeFromSubjects(
  subjects: Array<{ obtained: number; max?: number }>
): { totalMarks: number; gpa: number; letterGrade: string } {
  if (subjects.length === 0) {
    return { totalMarks: 0, gpa: 0, letterGrade: "F" };
  }

  let totalMarks = 0;
  let totalGp = 0;
  let hasFailed = false;

  for (const s of subjects) {
    const max = s.max && s.max > 0 ? s.max : 100;
    const obtained = Number.isFinite(s.obtained) ? s.obtained : 0;
    const pct = (obtained / max) * 100;
    const g = calculateGradeFromPercentage(pct);
    totalMarks += obtained;
    totalGp += g.gradePoint;
    if (g.gradePoint === 0) hasFailed = true;
  }

  if (hasFailed) {
    return { totalMarks, gpa: 0, letterGrade: "F" };
  }

  const avgGpa = Math.round((totalGp / subjects.length) * 100) / 100;
  return {
    totalMarks,
    gpa: avgGpa,
    letterGrade: letterGradeFromGpa(avgGpa),
  };
}
