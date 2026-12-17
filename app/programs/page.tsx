import Image from "next/image";
import Link from "next/link";

import { AVAILABILITY_LABELS, PROGRAMS, getProgram, type ProgramSummary } from "@/lib/programs";
import { getRegistrationDeadline, isRegistrationOpen } from "@/lib/registration";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Programs",
  description: "Compare Believers Training, Ministers Training, 32 Academy Programs, six Basic Certificate tracks and the Advanced Certificate in Biblical Studies.",
};

// Old links pointed at #basic-certificates and #specialized-academies on this page.
const ANCHOR: Record<ProgramSummary["key"], string> = {
  believers: "program-believers",
  advanced: "program-advanced",
  basic: "basic-certificates",
  specialized: "specialized-academies",
  ministers: "ministers-training",
};

function ProgramGrid({ programs }: { programs: readonly ProgramSummary[] }) {
  return (
    <ul className="family-grid">
      {programs.map((program) => (
        <li key={program.key} id={ANCHOR[program.key]} className="family-card">
          <Link href={program.href} className="family-link">
            <Image src={program.image} alt="" width={834} height={469} sizes="(max-width: 760px) calc(100vw - 32px), 560px" />
            <span className="family-body">
              <span className="family-name">{program.key === "advanced" ? program.title : program.linkLabel}</span>
              <span className="family-fit">{program.fit}</span>
              <span className="family-facts">
                <strong>{program.priceLabel}</strong>
                <span>{program.hoursLabel}</span>
              </span>
              <span className={`badge ${program.availability}`}>{program.key === "advanced" && program.availability !== "open" ? "Registration closed" : AVAILABILITY_LABELS[program.availability]}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default async function ProgramsPage() {
  const open = isRegistrationOpen(new Date(), await getRegistrationDeadline());
  const featured: ProgramSummary[] = [
    { ...getProgram("advanced"), availability: open ? "open" : "intake" },
    getProgram("believers"),
  ];
  const others = PROGRAMS.filter(p => p.key !== "advanced" && p.key !== "believers");
  return (
    <main id="main-content" tabIndex={-1}>
      <header className="band page-band">
        <div className="wrap">
          <h1>Choose a program</h1>
          <Link href="/catalog" className="btn ghost">Browse the KTI Programs Catalog</Link>
        </div>
      </header>

      <div className="wrap section">
        <section aria-labelledby="featured-programs">
          <h2 id="featured-programs">Featured programs</h2>
          <ProgramGrid programs={featured} />
        </section>
        <section aria-labelledby="other-programs" style={{ marginTop: "2.5rem" }}>
          <h2 id="other-programs">More programs</h2>
          <ProgramGrid programs={others} />
        </section>
        <details className="catalog-languages">
          <summary>Planned languages</summary>
          <p>Planned languages include English, Spanish, French and Portuguese.</p>
        </details>
      </div>
    </main>
  );
}
