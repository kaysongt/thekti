import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import AdminNav from "@/components/AdminNav";
import { qualifiesForWrittenScale } from "@/lib/written-grade-eligibility";
import GradeForm from "@/components/GradeForm";
import Icon from "@/components/Icon";
import { currentStudent, isStaff } from "@/lib/auth";
import { getAssessmentWrittenHtml, getCourseMarkingItems } from "@/lib/content";
import { findCourse, getCurriculum } from "@/lib/curriculum";
import { db } from "@/lib/db";
import { staffLoginPath, STAFF_ACCESS_REQUIRED_PATH } from "@/lib/login-redirect";

export const metadata: Metadata = { title: "Assessment grading", robots: { index: false, follow: false } };

const errors: Record<string, string> = {
  invalid: "Enter a score within each displayed range and add feedback of at least three characters.",
  missing: "That submission no longer exists. Choose another paper from the queue.",
  "already-graded": "This paper was already graded, so the earlier grade was kept. Nothing was changed.",
};

const when = (value: string) =>
  new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Lagos" }).format(new Date(value)) + " WAT";

export default async function GradingPage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string; graded?: string; error?: string }>;
}) {
  const staff = await currentStudent();
  if (!staff) redirect(staffLoginPath("/admin/grading"));
  if (!isStaff(staff)) redirect(STAFF_ACCESS_REQUIRED_PATH);

  const { id, graded, error } = await searchParams;
  const { grading } = getCurriculum();
  const [queue, pendingScholarships, justGraded] = await Promise.all([
    db.listPendingAssessments(),
    db.countPendingScholarshipApplications(),
    graded ? db.getAssessmentSubmissionForGrading(graded) : null,
  ]);
  const selected = queue.find((item) => item.id === id) ?? (graded ? null : queue[0] ?? null);
  const next = queue.find((item) => item.id !== selected?.id) ?? null;
  const course = selected ? findCourse(selected.courseSlug) : undefined;
  const eligibleForScale = selected ? await qualifiesForWrittenScale(selected, db) : false;
  const gradedCourse = justGraded ? findCourse(justGraded.courseSlug) : undefined;

  return (
    <main className="shell admin-shell grading-shell" id="main-content" tabIndex={-1}>
      <header className="pagehead">
        <h1>Assessment grading</h1>
        <p className="deck">{queue.length === 0 ? "All submitted papers have been marked." : `Written work awaiting review: ${queue.length}.`}</p>
        <Link className="btn quiet" href="/admin/grading/results">View completed grades <Icon name="arrow-right" /></Link>
      </header>
      <AdminNav pendingScholarshipCount={pendingScholarships} pendingGradingCount={queue.length} />

      {error && errors[error] ? <div className="notice bad" role="alert">{errors[error]}</div> : null}
      {justGraded && justGraded.status === "graded" && !error ? (
        <div className="notice good grade-confirmation" role="status">
          <Icon name="check-circle" />
          <div>
            <strong>Grade recorded for {justGraded.student.fullName} · {gradedCourse?.course.code ?? justGraded.courseSlug.toUpperCase()}</strong>
            <p>
              Section A {justGraded.sectionAPoints}/40 + written {justGraded.writtenPoints}/60 = <strong>{justGraded.totalScore}/100</strong>,{" "}
              {(justGraded.totalScore ?? 0) >= grading.pass_mark ? "a pass" : `below the ${grading.pass_mark}% pass mark`}. The student can now see this grade and feedback in My studies.
            </p>
            {next ? <Link className="btn primary sm" href={`/admin/grading?id=${next.id}#paper`}>Grade the next paper <Icon name="arrow-right" className="arrow" /></Link> : null}
          </div>
        </div>
      ) : null}

      {queue.length > 0 && <div className="grading-layout">
        <nav className="grading-queue" aria-labelledby="queue-title">
          <h2 id="queue-title">Waiting for grading</h2>
          <ol>
              {queue.map((item) => {
                const found = findCourse(item.courseSlug);
                const current = item.id === selected?.id;
                return (
                  <li key={item.id}>
                    <Link href={`/admin/grading?id=${item.id}#paper`} aria-current={current ? "true" : undefined} className={current ? "is-current" : undefined}>
                      <strong>{item.student.fullName}</strong>
                      <span>{found?.course.code ?? item.courseSlug.toUpperCase()} · {found?.course.title ?? ""}</span>
                      <small>{when(item.updatedAt)}</small>
                    </Link>
                  </li>
                );
              })}
          </ol>
        </nav>

        {selected ? (
          <article id="paper" className="grading-paper" aria-labelledby="paper-title">
            <header className="grading-paper-head">
              <div>
                <p className="grading-course">{course ? `${course.course.code} · ${course.course.title} · Module ${course.module.numeral}, ${course.module.short_title}` : selected.courseSlug.toUpperCase()}</p>
                <h2 id="paper-title">{selected.student.fullName}</h2>
                <p className="hint">{selected.student.email} · submitted {when(selected.updatedAt)}</p>
              </div>
              <dl className="grading-section-a">
                <dt>Section A</dt>
                <dd className="num"><strong>{selected.sectionAPoints}</strong> / 40</dd>
                <dd className="hint">{selected.sectionACorrect} of {selected.sectionATotal} correct</dd>
              </dl>
            </header>
            <section aria-labelledby="response-title">
              <h3 id="response-title">Written response</h3>
              <div className="grading-response" tabIndex={0} aria-label={`Written response from ${selected.student.fullName}`}>
                {selected.writtenResponse?.trim() ? selected.writtenResponse : "No written response was submitted."}
              </div>
            </section>
            {course && <details className="learning-course" open>
              <summary>Course questions and marking guide</summary>
              <div className="prose" dangerouslySetInnerHTML={{ __html: getAssessmentWrittenHtml(course.module, course.course) }} />
            </details>}
            <GradeForm eligibleForScale={eligibleForScale} items={course ? getCourseMarkingItems(course.module, course.course) : []} key={selected.id} submissionId={selected.id} sectionAPoints={selected.sectionAPoints} passMark={grading.pass_mark} studentName={selected.student.fullName.split(/\s+/)[0]} />
          </article>
        ) : !justGraded ? (
          <p className="grading-empty">Choose a paper from the queue.</p>
        ) : null}
      </div>}
    </main>
  );
}
