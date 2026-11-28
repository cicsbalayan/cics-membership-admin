/** Philippine academic years start in August: Nov 2026 is AY 2026-2027. */
export function currentAcademicYear(now = new Date()) {
  const y = now.getFullYear()
  const start = now.getMonth() >= 7 ? y : y - 1
  return `${start}-${start + 1}`
}

/** "2026-2027" -> "2627", used inside member numbers. */
export function academicYearCode(academicYear: string) {
  const [a, b] = academicYear.split("-")
  return `${a.slice(2)}${b.slice(2)}`
}
