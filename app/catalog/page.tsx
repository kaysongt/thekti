import type { Metadata } from "next";
import Link from "next/link";

import lessons from "@/content/believers-training/catalog-lessons.json";
import { ACADEMY_DIRECTORY, BASIC_TRACKS } from "@/lib/catalog";
import { getCurriculum } from "@/lib/curriculum";
import PrintCatalog from "./PrintCatalog";
import styles from "./catalog.module.css";

export const metadata: Metadata = {
  title: "KTI Combined Catalog",
  description: "Explore Believers Training, Specialized Academies, Basic Certificates and the Advanced Certificate in Biblical Studies. Browse the course outlines or print the complete KTI catalog.",
};

const sections = [
  ["believers-training", "Believers Training"],
  ["specialized-academies", "Specialized Academies"],
  ["basic-certificates", "Basic Certificates"],
  ["advanced-certificate", "Advanced Certificate"],
] as const;

export default function CatalogPage() {
  const { program, modules } = getCurriculum();
  return (
    <main id="main-content" tabIndex={-1} className={styles.page}>
      <header className="band page-band">
        <div className="wrap">
          <Link className="crumb" href="/programs">Programs</Link>
          <h1>KTI Combined Catalog</h1>
          <p className="deck">Find a program, see what you’ll study, and compare the hours involved.</p>
          <PrintCatalog />
        </div>
      </header>
      <div className={"wrap " + styles.body} id="program-catalog">
        <nav aria-label="Catalog sections" className={styles.contents}>
          {sections.map(([id, name]) => <a key={id} href={`#${id}`}>{name}</a>)}
        </nav>
        <section id="believers-training">
          <h2>Believers Training</h2>
          <p>The Basic Training handbook covers seven modules in essential Christian doctrine. Each includes ten lessons. The closing study, <em>The Blessed Hope</em>, explores the believer’s hope in Christ’s return.</p>
          {Object.entries(lessons).map(([title, topics]) => <details key={title}>
            <summary>{title}</summary>
            <ol>{topics.map(topic => <li key={topic}>{topic}</li>)}</ol>
          </details>)}
          <Link className={styles.more} href="/programs/believers-training">Explore Believers Training →</Link>
        </section>
        <section id="specialized-academies">
          <h2>Specialized Academies</h2>
          <p>{ACADEMY_DIRECTORY.length} short programs focus on a particular area of Christian life or ministry. Program hours range from 20 to 36.</p>
          <ul className={styles.academies}>{ACADEMY_DIRECTORY.map(academy => <li key={academy.name}>
            <span>{academy.href ? <Link href={academy.href}>{academy.name}</Link> : academy.name}</span>
            <span>{academy.hours} hrs</span>
          </li>)}</ul>
          <Link className={styles.more} href="/programs/specialized-academies">Explore Specialized Academies →</Link>
        </section>
        <section id="basic-certificates">
          <h2>Basic Certificates in Biblical Studies</h2>
          <p>Choose the track for your calling or season of life. The five adult tracks each take 50 program hours. The track for teenagers takes 40.</p>
          {BASIC_TRACKS.map(track => <details key={track.slug}>
            <summary>{track.audience} <small>· {track.hours} hours</small></summary>
            <p>{track.description}</p>
            <ol>{track.modules.map(unit => <li key={unit.number}>{unit.title} · {unit.hours} hours</li>)}</ol>
            <Link href={track.href}>View this certificate →</Link>
          </details>)}
          <Link className={styles.more} href="/programs/basic-certificates">Explore Basic Certificates →</Link>
        </section>
        <section id="advanced-certificate">
          <h2>Advanced Certificate in Biblical Studies</h2>
          <p>{program.total_certificates} certificates · {program.total_hours} program hours · {program.total_courses} courses · {program.total_textbooks} textbooks</p>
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
      </div>
    </main>
  );
}
