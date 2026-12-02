import { qualifiesForWrittenScale } from "../lib/written-grade-eligibility";
import { awardedWrittenPoints } from "../lib/written-grade";
import assert from "node:assert/strict";
import { getCurriculum } from "../lib/curriculum";
import { getCourseMarkingItems } from "../lib/content";
import { markedBreakdown } from "../lib/assessment-marking";
import { summarizeLearning } from "../lib/progress-report";
import type { LearningActivity } from "../lib/db/types";

const first = getCurriculum().modules[0];
for (const course of first.courses) {
  const items = getCourseMarkingItems(first, course);
  assert.equal(items.length, 9, `${course.code} has five short answers and four essay criteria`);
  const form = new FormData();
  for (const item of items) form.set(`mark-${item.key}`, String(item.max));
  assert.equal(markedBreakdown(items, form)?.total, 60);
  const key = `mark-${items[0].key}`;
  for (const invalid of ["", "-1", "1.5", "7"]) {
    form.set(key, invalid);
    assert.equal(markedBreakdown(items, form), null);
  }
  form.set(key, "3");
  assert.equal(markedBreakdown(items, form)?.total, 57);
  form.delete(key);
  assert.equal(markedBreakdown(items, form), null);
}
const activity: LearningActivity = { progress: [], posts: [], quizzes: [], assessments: [
  { studentId: "a", courseSlug: "c", status: "graded", totalScore: 74, createdAt: "2026-11-01" },
  { studentId: "a", courseSlug: "c", status: "graded", totalScore: 80, createdAt: "2026-11-02" },
  { studentId: "a", courseSlug: "d", status: "graded", totalScore: 70, createdAt: "2026-11-02" },
  { studentId: "a", courseSlug: "d", status: "pending-review", totalScore: null, createdAt: "2026-11-03" },
] };
const summary = summarizeLearning(activity, ["c","d"].map(slug => ({ slug, title: slug, moduleSlug: "m", lessonIds: [] })));
assert.equal(summary.passedCourses, 1);
assert.equal(summary.retakes.length, 0);
assert.equal(summary.pending.length, 1);
async function checkWrittenScale() {
  for (let raw = 0; raw <= 60; raw++) {
    assert.equal(awardedWrittenPoints(raw, false), raw);
    assert.ok(awardedWrittenPoints(raw, true) >= Math.max(48, raw));
    assert.ok(awardedWrittenPoints(raw, true) <= 60);
  }
  assert.deepEqual([0, 30, 45, 60].map(n => awardedWrittenPoints(n, true)), [48, 54, 57, 60]);
  const slug = first.courses[0].slug;
  const paper = { studentId: "a", courseSlug: slug, writtenResponse: "My answers", sectionACorrect: 8, sectionATotal: 10 };
  const passed = new Set(Array.from({ length: first.lessons_per_course }, (_, i) => slug + "-" + (i + 1)));
  const store = { hasPassingTopicAttempt: async (student: string, id: string) => student === "a" && passed.has(id) };
  assert.equal(await qualifiesForWrittenScale(paper, store), true);
  for (const change of [{ sectionACorrect: 7 }, { sectionATotal: 0 }, { writtenResponse: "  " }, { courseSlug: "unknown" }, { studentId: "b" }]) {
    assert.equal(await qualifiesForWrittenScale({ ...paper, ...change }, store), false);
  }
  passed.delete(slug + "-1");
  passed.add("another-course-1");
  assert.equal(await qualifiesForWrittenScale(paper, store), false);
}
checkWrittenScale().then(() => console.log("Assessment marking and completion checks passed.")).catch(error => {
  console.error(error);
  process.exitCode = 1;
});
