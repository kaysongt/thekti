import { findCourse, getCurriculum, lessonId } from "./curriculum";
import type { AssessmentSubmission, DataStore } from "./db/types";
import { meetsPassMark } from "./learning-progress";

type Paper = Pick<AssessmentSubmission, "courseSlug" | "studentId" | "sectionACorrect" | "sectionATotal" | "writtenResponse">;

export async function qualifiesForWrittenScale(paper: Paper, store: Pick<DataStore, "hasPassingTopicAttempt">): Promise<boolean> {
  if (!paper.writtenResponse?.trim() ||
      !meetsPassMark(paper.sectionACorrect, paper.sectionATotal, getCurriculum().grading.pass_mark)) return false;

  const count = findCourse(paper.courseSlug)?.module.lessons_per_course;
  if (!count || count < 1) return false;
  const passes = await Promise.all(Array.from({ length: count }, (_, i) =>
    store.hasPassingTopicAttempt(paper.studentId, lessonId(paper.courseSlug, i + 1))
  ));
  return passes.every(Boolean);
}
