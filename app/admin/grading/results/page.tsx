import Link from "next/link";
import { redirect } from "next/navigation";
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
  const [rows, selected] = await Promise.all([
    db.listGradedAssessments(),
    paper ? db.getAssessmentSubmissionForGrading(paper) : null,
  ]);
  const passMark = getCurriculum().grading.pass_mark;
  const courses = [...new Set(rows.map((row) => row.courseSlug))].sort();
  const term = q.trim().toLowerCase();
  const filtered = rows.filter((row) => {
    if (course && row.courseSlug !== course) return false;
    if (outcome === "passed" && (row.totalScore === null || row.totalScore < passMark)) return false;
    if (outcome === "retake" && (row.totalScore === null || row.totalScore >= passMark)) return false;
    return (row.student.fullName + " " + row.student.email).toLowerCase().includes(term);
  });
  if (sort === "high" || sort === "low") {
    filtered.sort((a, b) => ((a.totalScore ?? -1) - (b.totalScore ?? -1)) * (sort === "high" ? -1 : 1));
  }
  if (sort === "course") filtered.sort((a, b) => a.courseSlug.localeCompare(b.courseSlug) || a.student.fullName.localeCompare(b.student.fullName));
  const pages = Math.max(1, Math.ceil(filtered.length / 25));
  const current = Math.min(pages, Math.max(1, Math.floor(Number(page)) || 1));
  const href = (number: number, id?: string) => {
    const params = new URLSearchParams({ q, course, outcome, sort, page: String(number) });
    if (id) params.set("paper", id);
    return path + "?" + params + (id ? "#paper" : "");
  };
  return <main className="shell admin-shell" id="main-content">
    <header className="pagehead"><Link href="/admin/grading">Assessment grading</Link><h1>Completed grades</h1></header>
    <form className="action-row" action={path}>
      <label>Student<input name="q" defaultValue={q} placeholder="Name or email" /></label>
      <label>Course<select name="course" defaultValue={course}><option value="">All courses</option>{courses.map((slug) => <option key={slug} value={slug}>{slug.toUpperCase()}</option>)}</select></label>
      <label>Result<select name="outcome" defaultValue={outcome}><option value="">All results</option><option value="passed">Passed</option><option value="retake">Retake required</option></select></label>
      <label>Order<select name="sort" defaultValue={sort}><option value="">Recently graded</option><option value="course">Group by course</option><option value="high">Highest score</option><option value="low">Lowest score</option></select></label>
      <button className="btn primary">Filter results</button><Link href={path}>Clear filters</Link>
    </form>
    <p>{filtered.length} of {rows.length} completed assessments</p>
    {selected?.status === "graded" && <article id="paper" className="grading-paper">
      <h2>{selected.student.fullName} · {selected.courseSlug.toUpperCase()}</h2>
      <p>Section A {selected.sectionAPoints}/40 · Written {selected.writtenPoints}/60 · Total {selected.totalScore}/100</p>
      <h3>Grading feedback</h3><p style={{whiteSpace:"pre-wrap"}}>{selected.feedback || "No feedback recorded."}</p>
      <details><summary>Read written submission</summary><p style={{whiteSpace:"pre-wrap"}}>{selected.writtenResponse}</p></details>
    </article>}
    <div className="learning-table-wrap"><table className="learning-table"><thead><tr><th>Student</th><th>Course</th><th>Score</th><th>Result</th></tr></thead>
      <tbody>{filtered.slice((current-1)*25,current*25).map((row) => <tr key={row.id}>
        <td><Link href={href(current,row.id)}>{row.student.fullName}</Link></td><td>{row.courseSlug.toUpperCase()}</td><td>{row.totalScore ?? "—"}/100</td>
        <td>{row.totalScore === null ? "Unavailable" : row.totalScore >= passMark ? "Passed" : "Retake required"}</td>
      </tr>)}</tbody></table></div>
    {pages > 1 && <nav className="action-row" aria-label="Results pages">{current>1 && <Link href={href(current-1)}>Previous</Link>} Page {current} of {pages} {current<pages && <Link href={href(current+1)}>Next</Link>}</nav>}
  </main>;
}
