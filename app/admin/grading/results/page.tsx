import Link from "next/link";
import { redirect } from "next/navigation";
import AdminNav from "@/components/AdminNav";
import { findCourse } from "@/lib/curriculum";
import { getAssessmentWrittenHtml } from "@/lib/content";
import { currentStudent, isStaff } from "@/lib/auth";
import { getCurriculum } from "@/lib/curriculum";
import { db } from "@/lib/db";
import { staffLoginPath, STAFF_ACCESS_REQUIRED_PATH } from "@/lib/login-redirect";

export const metadata = { title: "Completed grades", robots: { index: false, follow: false } };
const path = "/admin/grading/results";
type Filters = { q?: string; course?: string; outcome?: string; sort?: string; page?: string; paper?: string };

export default async function CompletedGrades({ searchParams }: { searchParams: Promise<Filters> }) {
  const staff = await currentStudent();
  if (!staff) redirect(staffLoginPath(path));
  if (!isStaff(staff)) redirect(STAFF_ACCESS_REQUIRED_PATH);
  const { q = "", course = "", outcome = "", sort = "", page, paper } = await searchParams;

  const passMark = getCurriculum().grading.pass_mark;
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (course) params.set("course", course);
  if (outcome) params.set("outcome", outcome);
  if (sort) params.set("sort", sort);
  const href = (number: number, id?: string) => {
    const link = new URLSearchParams(params);
    if (number > 1) link.set("page", String(number));
    if (id) link.set("paper", id);
    const query = link.toString();
    return query ? path + "?" + query : path;
  };
  const requestedPage = Math.max(1, Math.floor(Number(page)) || 1);
  if (paper) {
    const selected = await db.getAssessmentSubmissionForGrading(paper);
    if (selected?.status !== "graded") redirect(href(requestedPage));
    const score = selected.totalScore;
    const courseInfo = findCourse(selected.courseSlug);
    return (
      <main id="main-content" tabIndex={-1} className="shell admin-shell">
        <header className="pagehead">
          <Link href={href(requestedPage)}>Back to completed grades</Link>
          <h1>{selected.student.fullName}</h1>
          <p className="deck">{selected.courseSlug.toUpperCase()} · {selected.student.email}</p>
        </header>
        <article className="grading-paper" aria-label="Completed assessment">
          <header className="grading-paper-head">
            <div>
              <h2>{score === null ? "Score unavailable" : score >= passMark ? "Passed" : "Retake required"}</h2>
              <p>Section A {selected.sectionAPoints}/40 · Written {selected.writtenPoints ?? "—"}/60</p>
            </div>
            <dl className="grading-section-a"><dt>Final score</dt><dd><strong>{score ?? "—"}</strong> / 100</dd></dl>
          </header>
          {courseInfo && <details className="learning-course"><summary>Review course questions and marking guide</summary>
            <div className="prose" dangerouslySetInnerHTML={{ __html: getAssessmentWrittenHtml(courseInfo.module, courseInfo.course) }} /></details>}
          <section aria-labelledby="feedback-title">
            <h3 id="feedback-title">Grading feedback</h3>
            <p style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{selected.feedback || "No feedback recorded."}</p>
          </section>
          <details className="learning-course">
            <summary>Read written submission</summary>
            <p style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{selected.writtenResponse || "No written response was submitted."}</p>
          </details>
        </article>
      </main>
    );
  }

  const rows = await db.listGradedAssessments();
  const courses = [...new Set(rows.map((row) => row.courseSlug))].sort();
  const term = q.trim().toLowerCase();
  const filtered = rows.filter((row) => {
    if (course && row.courseSlug !== course) return false;
    if (outcome === "passed" && (row.totalScore === null || row.totalScore < passMark)) return false;
    if (outcome === "near" && (row.totalScore === null || row.totalScore < passMark - 10 || row.totalScore >= passMark)) return false;
    if (outcome === "retake" && (row.totalScore === null || row.totalScore >= passMark)) return false;
    return (row.student.fullName + " " + row.student.email).toLowerCase().includes(term);
  });
  if (sort === "high" || sort === "low") {
    filtered.sort((a, b) => ((a.totalScore ?? -1) - (b.totalScore ?? -1)) * (sort === "high" ? -1 : 1));
  }
  if (sort === "course") filtered.sort((a, b) => a.courseSlug.localeCompare(b.courseSlug) || a.student.fullName.localeCompare(b.student.fullName));
  const pages = Math.max(1, Math.ceil(filtered.length / 25));
  const current = Math.min(pages, requestedPage);
  const hasFilters = Boolean(term || course || outcome || sort);
  const first = (current - 1) * 25;
  const visible = filtered.slice(first, first + 25);

  return (
    <main className="shell admin-shell" id="main-content" tabIndex={-1}>
      <header className="pagehead">
        <Link href="/admin/grading">Assessment grading</Link>
        <h1>Completed grades</h1>
        <p className="deck">{hasFilters ? `${filtered.length} of ${rows.length} completed assessments` : `${rows.length} completed assessments`}</p>
      </header>

      <AdminNav pendingScholarshipCount={0} />
      <p><Link href="/admin/progress">View student completion and course pass rates</Link> · <Link href={path + "?outcome=near"}>Review papers scored {passMark - 10}–{passMark - 1}</Link></p>
      <details className="learning-course" open={hasFilters}>
        <summary>Search and filter grades</summary>
        <form className="learning-filters" action={path} role="search" aria-label="Completed grades">
          <label>Student<input type="search" name="q" defaultValue={q} placeholder="Name or email" /></label>
          <label>Course
            <select name="course" defaultValue={course}>
              <option value="">All courses</option>
              {courses.map((slug) => <option key={slug} value={slug}>{slug.toUpperCase()}</option>)}
            </select>
          </label>
          <label>Result
            <select name="outcome" defaultValue={outcome}>
              <option value="">All results</option><option value="passed">Passed</option><option value="retake">Retake required</option><option value="near">{passMark - 10}–{passMark - 1} points</option>
            </select>
          </label>
          <label>Order
            <select name="sort" defaultValue={sort}>
              <option value="">Recently graded</option><option value="course">Group by course</option>
              <option value="high">Highest score</option><option value="low">Lowest score</option>
            </select>
          </label>
          <button className="btn primary" type="submit">Apply filters</button>
          {hasFilters && <Link href={path}>Clear filters</Link>}
        </form>
      </details>

      {visible.length > 0 ? (
        <div className="learning-table-wrap" role="region" aria-label="Completed assessments" tabIndex={0}>
          <table className="learning-table">
            <thead><tr><th scope="col">Student and course</th><th scope="col">Grade</th></tr></thead>
            <tbody>{visible.map((row) => (
              <tr key={row.id}>
                <td><Link href={href(current, row.id)} aria-label={`View ${row.student.fullName}’s ${row.courseSlug.toUpperCase()} assessment`}>{row.student.fullName}</Link><small>{row.courseSlug.toUpperCase()}</small></td>
                <td><strong>{row.totalScore ?? "—"}/100</strong><small>{row.totalScore === null ? "Unavailable" : row.totalScore >= passMark ? "Passed" : "Retake required"}</small></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      ) : <p className="grading-empty">{hasFilters ? "No completed grades match these filters." : "Completed grades will appear here."}</p>}

      {pages > 1 && (
        <nav className="learning-pagination" aria-label="Results pages">
          {current > 1 && <Link className="btn quiet" href={href(current - 1)}>Previous</Link>}
          <span>Page {current} of {pages}</span>
          {current < pages && <Link className="btn quiet" href={href(current + 1)}>Next</Link>}
        </nav>
      )}
    </main>
  );
}
