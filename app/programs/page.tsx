import Image from "next/image";
import Link from "next/link";

import { AVAILABILITY_LABELS, PROGRAMS, type ProgramSummary } from "@/lib/programs";

export const metadata = {
  title: "Programs",
  description: "Choose a KTI program: free Believers Training, the Advanced Certificate in Biblical Studies, six Basic Certificate tracks at US$250 each, or explore 32 Specialized Academies.",
};

// Old links pointed at #basic-certificates and #specialized-academies on this page.
const ANCHOR: Record<ProgramSummary["key"], string> = {
  believers: "program-believers",
  advanced: "program-advanced",
  basic: "basic-certificates",
  specialized: "specialized-academies",
};

export default function ProgramsPage() {
  return (
    <main id="main-content" tabIndex={-1}>
      <header className="band page-band">
        <div className="wrap">
          <h1>Choose a program</h1>
          <Link href="/catalog" className="btn ghost">Browse the combined catalog</Link>
        </div>
      </header>

      <div className="wrap section">
        <ul className="family-grid">
          {PROGRAMS.map((program) => (
            <li key={program.key} id={ANCHOR[program.key]} className="family-card">
              <Link href={program.href} className="family-link">
                <Image src={program.image} alt="" width={834} height={469} sizes="(max-width: 760px) calc(100vw - 32px), 560px" />
                <span className="family-body">
                  <span className="family-name">{program.linkLabel}</span>
                  <span className="family-fit">{program.fit}</span>
                  <span className="family-facts">
                    <strong>{program.priceLabel}</strong>
                    <span>{program.hoursLabel}</span>
                  </span>
                  <span className={`badge ${program.availability}`}>{AVAILABILITY_LABELS[program.availability]}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
        <details className="catalog-languages">
          <summary>Languages and upcoming materials</summary>
          <p>Planned languages include English, Spanish, French and Portuguese. A Ministers Training Handbook is in development.</p>
        </details>
      </div>
    </main>
  );
}
