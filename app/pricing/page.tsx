import type { Metadata } from "next";
import Link from "next/link";

import { PROGRAMS } from "@/lib/programs";
import { PRICING, getCurriculum } from "@/lib/curriculum";
import { getRegistrationDeadline, isRegistrationOpen } from "@/lib/registration";

export const metadata: Metadata = { title: "Tuition" };
export const dynamic = "force-dynamic";

export default async function PricingPage() {
  const { program, grading } = getCurriculum();
  const registrationOpen = isRegistrationOpen(new Date(), await getRegistrationDeadline());

  return (
    <main className="shell" id="main-content" tabIndex={-1}>
      <header className="pagehead">
        <h1>Program tuition</h1>
      </header>

      <div className="tablewrap">
        <table aria-label="Tuition by program">
          <thead>
            <tr>
              <th scope="col">Program</th>
              <th scope="col">Tuition</th>
            </tr>
          </thead>
          <tbody>
            {PROGRAMS.map((item) => (
              <tr key={item.key}>
                <th scope="row">
                  <Link href={item.key === "advanced" ? "#advanced-tuition" : item.href}>{item.title}</Link>
                </th>
                <td>{item.priceLabel}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <section id="advanced-tuition" className="section" aria-labelledby="advanced-tuition-heading">
        <h2 id="advanced-tuition-heading">Advanced Certificate payment options</h2>
        <p>Both options include course materials, topic quizzes and assessments.</p>
        <div className="pricing">
          <div className="price">
            <h3 className="plan">One certificate</h3>
            <div className="amount">{PRICING.certificate.label}</div>
            <p className="blurb">Study all courses in one certificate. You can continue with another certificate later.</p>
            {registrationOpen && <Link href="/enroll?plan=certificate" className="btn primary">Choose a certificate</Link>}
          </div>
          <div className="price">
            <h3 className="plan">Full program</h3>
            <div className="amount">{PRICING.advanced.label}</div>
            <p className="blurb">Study all {program.total_certificates} certificates, covering {program.total_courses} courses and {program.total_hours} program hours.</p>
            {registrationOpen && <Link href="/enroll?plan=advanced" className="btn primary">Choose the full program</Link>}
          </div>
        </div>
        {!registrationOpen && (
          <p>Advanced Certificate enrollment is closed. <Link href="/programs/advanced-certificate">View the program</Link> or <a href={`mailto:${program.contact.email}`}>ask about the next intake</a>.</p>
        )}
        <details className="prose">
          <summary>Assessment and graduation requirements</summary>
          <p>Pass each topic and course with a score of at least {grading.pass_mark}% to move on.</p>
          <div className="tablewrap">
            <table aria-label="Assessment weights">
              <thead><tr><th scope="col">Component</th><th scope="col">Weight</th></tr></thead>
              <tbody>
                {grading.components.map((component) => (
                  <tr key={component.name}><td>{component.name}</td><td>{component.weight}%</td></tr>
                ))}
              </tbody>
            </table>
          </div>
          <p>{program.graduation_requirements}</p>
        </details>
      </section>
    </main>
  );
}
