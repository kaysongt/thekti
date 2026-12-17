import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

import CatalogLessonOutline from "@/components/CatalogLessonOutline";
import lessons from "@/content/ministers-training/catalog-lessons.json";
import { getCurriculum } from "@/lib/curriculum";
import { COMBINED_CATALOG_PDF, getProgram } from "@/lib/programs";
import styles from "../../catalog/catalog.module.css";

const program = getProgram("ministers");

export const metadata: Metadata = { title: program.title, description: program.learn };

export default function MinistersTrainingPage() {
  const { email } = getCurriculum().program.contact;
  return (
    <main id="main-content" tabIndex={-1}>
      <header className="band page-band program-hero">
        <div className="wrap program-hero-grid">
          <div>
            <Link className="crumb" href="/programs">All programs</Link>
            <h1>{program.title}</h1>
            <p className="program-hero-meta">{program.priceLabel} · {program.hoursLabel}</p>
            <p className="deck">{program.learn}</p>
            <div className="action-row program-actions">
              <a className="btn gold" href="#module-outline">Browse the lessons</a>
              <a className="btn ghost" href={COMBINED_CATALOG_PDF + "#page=13"}>Read the official catalog (PDF)</a>
            </div>
          </div>
          <Image className="program-hero-photo" src={program.image} alt={program.imageAlt} width={834} height={469} sizes="460px" />
        </div>
      </header>
      <div className={"wrap " + styles.body}>
        <section id="module-outline" aria-labelledby="outline-title">
          <h2 id="outline-title">Module outline</h2>
          <CatalogLessonOutline modules={lessons} />
          <p>For enrollment details, <a href={`mailto:${email}?subject=Ministers%20Training`}>email KTI</a>.</p>
        </section>
      </div>
    </main>
  );
}
