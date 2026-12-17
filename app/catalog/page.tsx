import type { Metadata } from "next";
import Link from "next/link";

import CatalogLessonOutline from "@/components/CatalogLessonOutline";
import ministersLessons from "@/content/ministers-training/catalog-lessons.json";
import { COMBINED_CATALOG_PDF, getProgram } from "@/lib/programs";
import lessons from "@/content/believers-training/catalog-lessons.json";
import { ACADEMY_DIRECTORY, BASIC_PRICE, BASIC_TRACKS, usd } from "@/lib/catalog";
import { getCurriculum, PRICING } from "@/lib/curriculum";
import PrintCatalog from "./PrintCatalog";
import styles from "./catalog.module.css";

export const metadata: Metadata = {
  title: "KTI Programs Catalog",
  description: "Explore Believers Training, Ministers Training, Academy Programs, Basic Certificate Programs and the Advanced Certificate in Biblical Studies. Browse the course outlines or print the complete KTI catalog.",
};

const sections = [
  ["believers-training", "Believers Training"],
  ["ministers-training", "Ministers Training"],
  ["specialized-academies", "Academy Programs"],
  ["basic-certificates", "Basic Certificate Programs"],
  ["advanced-certificate", "Advanced Certificate Program"],
  ["enrollment", "Enrollment and fees"],
] as const;

export default function CatalogPage() {
  const { program, modules } = getCurriculum();
  return (
    <main id="main-content" tabIndex={-1} className={styles.page}>
      <header className="band page-band">
        <div className="wrap">
          <Link className="crumb" href="/programs">Programs</Link>
          <h1>KTI Programs Catalog</h1>
          <p className="deck">KingsWord Training Institute equips believers to know the Word of God, walk in the Spirit and communicate the Gospel with confidence.</p>
          <div className="action-row program-actions">
            <a className="btn gold" href={COMBINED_CATALOG_PDF} download="KTI PROGRAMS CATALOG BOOK.pdf">Download the official catalog (PDF)</a>
            <PrintCatalog />
          </div>
        </div>
      </header>
      <div className={"wrap " + styles.body} id="program-catalog">
        <nav aria-label="Catalog sections" className={styles.contents}>
          {sections.map(([id, name]) => <a key={id} href={`#${id}`}>{name}</a>)}
        </nav>
        <section id="believers-training">
          <h2>Believers Training</h2>
          <p><strong>{getProgram("believers").priceLabel}</strong></p>
          <p>Believers Training covers essential Christian doctrine in seven modules and 70 lessons. The closing study, <em>The Blessed Hope</em>, explores the believer’s hope in Christ’s return.</p>
          <CatalogLessonOutline modules={lessons} />
          <Link className={styles.more} href="/programs/believers-training">Explore Believers Training →</Link>
        </section>
        <section id="ministers-training">
          <h2>Ministers Training</h2>
          <p><strong>{getProgram("ministers").priceLabel}</strong></p>
          <p>Seven modules and 70 lessons on ministerial calling, character and service. Follow the outline from discerning a call to ministry through preaching, pastoral care and leadership.</p>
          <CatalogLessonOutline modules={ministersLessons} />
          <Link className={styles.more} href="/programs/ministers-training">Explore Ministers Training →</Link>
        </section>
        <section id="specialized-academies">
          <h2>Academy Programs</h2>
          <p><strong>{getProgram("specialized").priceLabel}</strong></p>
          <p>{ACADEMY_DIRECTORY.length} short programs focus on a particular area of Christian life or ministry. Program hours range from 20 to 36.</p>
          <ul className={styles.academies}>{ACADEMY_DIRECTORY.map(academy => <li key={academy.name}>
            <span>{academy.href ? <Link href={academy.href}>{academy.name}</Link> : academy.name}<span className={styles.focus}>{academy.focus}</span></span>
            <span>{academy.hours} hrs</span>
          </li>)}</ul>
          <Link className={styles.more} href="/programs/specialized-academies">Explore Academy Programs →</Link>
        </section>
        <section id="basic-certificates">
          <h2>Basic Certificate Programs</h2>
          <p><strong>{usd(BASIC_PRICE)} per certificate</strong></p>
          <p>Choose the track for your calling or season of life. The five adult tracks each take 50 program hours. The track for teenagers takes 40.</p>
          {[...BASIC_TRACKS].sort((a, b) => Number(a.slug === "teenagers") - Number(b.slug === "teenagers")).map(track => <details key={track.slug}>
            <summary>{track.audience} <small>· {track.hours} hours</small></summary>
            <p>{track.description}</p>
            <ol>{track.modules.map(unit => <li key={unit.number}>{unit.title} · {unit.hours} hours</li>)}</ol>
            <Link href={track.href}>View this certificate →</Link>
          </details>)}
          <Link className={styles.more} href="/programs/basic-certificates">Explore Basic Certificates →</Link>
        </section>
        <section id="advanced-certificate">
          <h2>Advanced Certificate in Biblical Studies</h2>
          <p><strong>US{PRICING.certificate.label} per certificate · US{PRICING.advanced.label} for the entire program</strong></p>
          <p>{program.total_certificates} certificates · {program.total_hours} program hours · {program.total_courses} courses · {program.total_textbooks} textbooks</p>
          <p>Study Scripture, Christian doctrine, biblical interpretation and practical Christian living through five connected certificates.</p>
          <p>{program.graduation_requirements}</p>
          {modules.map(unit => <details key={unit.slug}>
            <summary>{unit.short_title} <small>· {unit.hours} hours</small></summary>
            <p>{unit.catalog_blurb}</p>
            {unit.courses.map(course => <article key={course.slug}>
              <h3>{course.code} · {course.title}</h3>
              <p><em>{course.subtitle}</em></p>
              <p>{course.description}</p>
            </article>)}
          </details>)}
          <Link className={styles.more} href="/programs/advanced-certificate">Explore the Advanced Certificate →</Link>
        </section>
        <section id="enrollment">
          <h2>Enrollment and fees</h2>
          <p>Choose a pathway that fits your goals. Check the program page for current availability and enrollment instructions.</p>
          <dl className={styles.fees}>
            {(["believers", "ministers", "specialized", "basic", "advanced"] as const).map(key => {
              const program = getProgram(key);
              return <div key={key}>
                <dt><Link href={program.href}>{program.title}</Link></dt>
                <dd>{program.priceLabel}</dd>
              </div>;
            })}
          </dl>
          <Link className="btn primary" href="/programs">Choose a program</Link>
        </section>
      </div>
    </main>
  );
}
