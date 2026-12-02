import type { ReactNode } from "react";
import Link from "next/link";
import AdminNav from "./AdminNav";
import ProgressBars from "./ProgressBars";
import { enrollmentProgram, type ProgramKey } from "@/lib/admin-programs";
import { getProgram, programOffer } from "@/lib/programs";
import { believersModules } from "@/lib/believers-modules";
import { db } from "@/lib/db";
import { loadRegistrationReport } from "@/lib/registration-report";

export default async function OtherProgramProgress({ program, programNav, search, result, page }: {
  program: Exclude<ProgramKey, "advanced">; programNav: ReactNode; search: string; result: string; page?: string;
}) {
  const bt = program === "believers";
  const [report, records] = await Promise.all([loadRegistrationReport(), bt ? db.listBelieversModuleCompletions() : Promise.resolve([])]);
  const validModules = new Set(believersModules.map(m => m.slug));
  const completed = new Map<string, Set<string>>();
  for (const row of records) {
    if (!row.lessonId || !validModules.has(row.lessonId)) continue;
    if (!completed.has(row.studentId)) completed.set(row.studentId, new Set());
    completed.get(row.studentId)!.add(row.lessonId);
  }
  const byStudent = new Map<string, typeof report.enrollments>();
  for (const e of report.enrollments) {
    if (enrollmentProgram(e.product) !== program || !["active", "pending"].includes(e.status)) continue;
    if (!byStudent.has(e.studentId)) byStudent.set(e.studentId, []);
    byStudent.get(e.studentId)!.push(e);
  }
  const students = report.students.filter(s => s.role === "student" && (byStudent.has(s.id) || completed.has(s.id)));
  const finished = students.filter(s => validModules.size > 0 && completed.get(s.id)?.size === validModules.size);
  const selected = result === "finished" && bt ? finished : students;
  const matches = selected.filter(s => (s.fullName + " " + s.email).toLowerCase().includes(search.trim().toLowerCase()));
  const pages = Math.max(1, Math.ceil(matches.length / 25));
  const current = Math.max(1, Math.min(pages, Math.floor(Number(page)) || 1));
  const url = (n: number) => "/admin/progress?" + new URLSearchParams({ program, q: search, result, page: String(n) });
  const tracks = new Map<string, number>();
  for (const s of students) {
    const products = new Set(byStudent.get(s.id)?.map(e => e.product));
    for (const product of products) {
      const title = programOffer(product)?.title ?? product;
      tracks.set(title, (tracks.get(title) ?? 0) + 1);
    }
  }

  return <main className="shell admin-shell" id="main-content" tabIndex={-1}>
    <header className="pagehead"><h1>Student progress</h1></header>
    <AdminNav pendingScholarshipCount={report.pendingScholarships} />{programNav}
    <section className="admin-section"><h2>{getProgram(program).linkLabel}</h2>
      {bt ? <>
        <div className="completion-lead"><strong>{finished.length}</strong><div><b>Students finished online modules</b><p>Submitted all {validModules.size} module assessments. Churches administer the final separately.</p><Link href="/admin/progress?program=believers&result=finished#program-roster">See finished students</Link></div></div>
        <ProgressBars title="Students who submitted each module" max={students.length} rows={believersModules.map(m => ({
          label: m.title, count: students.filter(s => completed.get(s.id)?.has(m.slug)).length,
        }))} />
      </> : <>
        <div className="completion-lead"><strong>{students.length}</strong><div><b>Registered students</b><p>Includes active and pending registrations. These classes have no online completion records yet.</p></div></div>
        {tracks.size > 0 && <ProgressBars title="Registered students by track" max={students.length} rows={[...tracks].sort((a,b) => b[1]-a[1]).map(([label,count]) => ({label,count}))} />}
      </>}
    </section>
    <section className="admin-section" id="program-roster"><h2>{bt && result === "finished" ? "Finished students" : "Students"} ({matches.length})</h2>
      <form className="learning-filters" action="/admin/progress"><input type="hidden" name="program" value={program} />
        <label>Find a student<input name="q" defaultValue={search} placeholder="Name or email" /></label>
        {bt && <label>Outcome<select name="result" defaultValue={result}><option value="">All students</option><option value="finished">Finished modules</option></select></label>}
        <button className="btn primary">Apply filters</button></form>
      {matches.length ? <div className="learning-table-wrap"><table className="learning-table"><thead><tr><th>Student</th><th>{bt ? "Modules submitted" : "Registrations"}</th></tr></thead><tbody>
        {matches.slice((current - 1) * 25, current * 25).map(s => <tr key={s.id}><td>{s.fullName}<small>{s.email}</small></td>
          <td>{bt ? `${completed.get(s.id)?.size ?? 0} / ${validModules.size}` : byStudent.get(s.id)?.map(e => <small key={e.id}>{programOffer(e.product)?.title ?? e.product} · {e.accessSuspendedAt ? "suspended" : e.status}</small>)}</td></tr>)}
      </tbody></table></div> : <p>No students match this selection.</p>}
      {pages > 1 && <nav className="learning-pagination" aria-label="Student pages">{current > 1 && <Link href={url(current-1)}>Previous</Link>} Page {current} of {pages} {current < pages && <Link href={url(current+1)}>Next</Link>}</nav>}
    </section>
  </main>;
}
