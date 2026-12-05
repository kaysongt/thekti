import Link from "next/link";

import AcademyFinder from "@/components/AcademyFinder";
import { ACADEMY_DIRECTORY, ACADEMY_PRICE, ACADEMY_SUBJECTS, PAID_AVAILABILITY, usd } from "@/lib/catalog";

export const metadata = {
  title: "Academy Programs",
  description: "Explore 32 academies in biblical studies, ministry and Christian life. Compare subjects, program hours and online enrollment options.",
};

export default function SpecializedAcademiesPage() {
  return (
    <main id="main-content" tabIndex={-1}>
      <header className="band page-band">
        <div className="wrap">
          <Link className="crumb" href="/programs">All programs</Link> <span aria-hidden="true">·</span> <Link className="crumb" href="/catalog#specialized-academies">Catalog outline</Link>
          <h1>Academy Programs</h1>
          <p className="deck">Study one subject in depth. Choose from {ACADEMY_DIRECTORY.length} academies in biblical studies, ministry, and Christian life.</p>
          <p className="detail-facts">{usd(ACADEMY_PRICE)} per program · 20–36 program hours · {PAID_AVAILABILITY}</p>
        </div>
      </header>
      <div className="wrap section">
        <AcademyFinder
          subjects={ACADEMY_SUBJECTS}
          academies={ACADEMY_DIRECTORY}
        />
      </div>
    </main>
  );
}
