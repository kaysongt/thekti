import Link from "next/link";

import Icon from "@/components/Icon";
import { currentStudent } from "@/lib/auth";
import { believersModules, believersPath } from "@/lib/believers-modules";
import { db } from "@/lib/db";
import { belongsToBelievers } from "@/lib/program-membership";
import { catalogSection, getProgram } from "@/lib/programs";
import { buildBelievers } from "@/lib/student-hub";

const introAsset = "/assets/programs/believers-training-intro-v1";
const introDescription = "Watch the introduction to Believers Training and explore seven free online modules on the foundations of Christian faith.";

export const metadata = {
  title: "Believers Training",
  description: introDescription,
  openGraph: {
    title: "Believers Training | KingsWord Training Institute",
    description: introDescription,
    url: believersPath,
    images: [{ url: `${introAsset}.jpg`, width: 1080, height: 720, alt: "Believers Training introduction" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Believers Training | KingsWord Training Institute",
    description: introDescription,
    images: [`${introAsset}.jpg`],
  },
};

export default async function BelieversTrainingPage() {
  const program = getProgram("believers");
  const student = await currentStudent();
  const enrolled = Boolean(student && belongsToBelievers(await db.getEnrollmentsForStudent(student.id)));
  const hub = enrolled && student ? buildBelievers(await db.getBelieversResults(student.id)) : null;

  return (
    <main id="main-content" tabIndex={-1}>
      <header className="band page-band program-hero">
        <div className="wrap program-hero-grid">
          <div>
            <Link className="crumb" href="/programs">All programs</Link> <span aria-hidden="true">·</span> <Link className="crumb" href="/catalog#believers-training">Catalog outline</Link>
            <h1>Believers Training</h1>
            <p className="program-hero-meta"><span className="badge open">Open now</span><span>Free · 7 modules · 70 lessons · {program.hoursLabel}</span></p>
            {hub ? (
              <div className="next-step on-band">
                <div className="next-step-copy">
                  <h2>{hub.next.context}</h2>
                  <p>{hub.next.detail}</p>
                </div>
                <Link className="btn gold lg" href={hub.next.href}>{hub.next.label} <Icon name="arrow-right" className="arrow" /></Link>
              </div>
            ) : (
              <>
                <p className="deck">Study the foundations of Christian faith, from your identity in Christ to prayer and serving in your church.</p>
                <div className="action-row program-actions">
                  {student ? (
                    <Link className="btn gold lg" href="/enroll?program=believers-training">Join Believers Training</Link>
                  ) : (
                    <>
                      <Link className="btn gold lg" href="/enroll?program=believers-training">Start Believers Training</Link>
                      <Link className="bt-sign-in" href={`/login?next=${encodeURIComponent("/enroll?program=believers-training")}`}>Already have an account? Sign in</Link>
                    </>
                  )}
                </div>
              </>
            )}
          </div>
          <figure className="bt-intro" id="introduction">
            <video
              controls
              playsInline
              preload="none"
              width={1080}
              height={720}
              poster={`${introAsset}.jpg`}
              aria-labelledby="intro-caption"
            >
              <source src={`${introAsset}.mp4`} type="video/mp4" />
              <track kind="captions" src={`${introAsset}.vtt`} srcLang="en" label="English" />
              <a href={`${introAsset}.mp4`}>Open the introduction video</a>
            </video>
            <figcaption id="intro-caption">Believers Training introduction <span>1 min 46 sec</span></figcaption>
          </figure>
        </div>
      </header>

      <div className="wrap section">
        <section id="classes" aria-labelledby="modules-title">
          <h2 id="modules-title" className="section-title">The seven modules</h2>
          <p>Each module includes ten lessons and a review. Submit the 15-question assessment to unlock the next module.</p>
          <ol className="bt-modules">
            {(hub?.modules ?? believersModules.map((m) => ({ number: m.number, slug: m.slug, title: m.title, state: "locked" as const, score: null, href: `${believersPath}/${m.slug}` }))).map((m) => (
              <li key={m.slug} className={`is-${hub ? m.state : "preview"}`}>
                <span className="num">{m.number}</span>
                <div className="bt-module-main">
                  {hub && m.state !== "locked" ? <Link className="bt-module-title" href={m.href}>{m.title}</Link> : <span className="bt-module-title">{m.title}</span>}
                  {!hub && (
                    <details>
                      <summary>Lesson titles</summary>
                      <ol>{believersModules.find((module) => module.slug === m.slug)?.lessons.slice(0, -1).map((lesson) => <li key={lesson.slug}>{lesson.title}</li>)}</ol>
                    </details>
                  )}
                  {hub && <span className="bt-module-state">
                    {m.state === "completed" ? <>Assessment submitted · {m.score}/15 · <Link href={`${m.href}/assessment`}>Review answers</Link></>
                      : m.state === "next" ? "Ready to study"
                      : `Unlocks after the Module ${m.number - 1} assessment`}
                  </span>}
                </div>
              </li>
            ))}
          </ol>
          <p>The handbook closes with <em>The Blessed Hope</em>, a study of Christ’s return. <a href={catalogSection("believers")}>Read the official catalog (PDF)</a></p>
        </section>
        {hub ? (
          <p className="hint">Studying with your church? <Link href={`${believersPath}/assessment`}>Download the printable 50-question final assessment</Link>.</p>
        ) : null}
      </div>
    </main>
  );
}
