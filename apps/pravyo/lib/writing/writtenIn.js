/** Not in WritingCard: that file is for the browser, and server pages need this too. */
/** "Grade 4": the grade it was written in, else the writer's grade now. */
export function writtenIn(article) {
  const grade = String(article.authorGrade || article.authorStudent?.grade || "").trim();
  return /^\d+$/.test(grade) ? `Grade ${grade}` : grade;
}
