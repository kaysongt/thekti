import Link from "next/link";
import Image from "next/image";
import { formatRegistrationDeadline, getRegistrationDeadline, isRegistrationOpen } from "@/lib/registration";

import { catalogSection } from "@/lib/programs";
import { getModuleStatuses } from "@/lib/content";
import Icon from "@/components/Icon";
import { currentStudent } from "@/lib/auth";
import { db } from "@/lib/db";
import { currentAdvancedEnrollments } from "@/lib/program-membership";
import {
  PRICING,
  getCurriculum,
  moduleReleaseLabel,
} from "@/lib/curriculum";

export const metadata = { title: "Advanced Certificate in Biblical Studies" };

export const dynamic = "force-dynamic";

type FacultyRosterMember = {
  name: string;
  initials: string;
  portrait?: {
    src: string;
    alt: string;
    className?: string;
  };
};

const FACULTY_ROSTER: readonly FacultyRosterMember[] = [
  {
    name: "Rev. Victor Adeyemi",
    initials: "VA",
    portrait: {
      src: "/assets/faculty/rev-victor-adeyemi.jpg",
      alt: "Rev. Victor Adeyemi",
    },
  },
  { name: "Rev. Tokunbo Adejuwon", initials: "TA" },
  {
    name: "Pastor Bukky Manufor",
    initials: "BM",
    portrait: {
      src: "/assets/faculty/pastor-bukky-manufor.jpg",
      alt: "Pastor Bukky Manufor",
      className: "faculty-roster-portrait-bukky",
    },
  },
  {
    name: "Pastor Achese Opuda",
    initials: "AO",
    portrait: {
      src: "/assets/faculty/pastor-achase-opuda.jpg",
      alt: "Pastor Achese Opuda",
      className: "faculty-roster-portrait-achase",
    },
  },
  {
    name: "Dr. Sam Ekundayo",
    initials: "SE",
    portrait: {
      src: "/assets/faculty/dr-sam-ekundayo.jpg",
      alt: "Dr. Sam Ekundayo",
      className: "faculty-roster-portrait-sam",
    },
  },
];

export default async function AdvancedCertificatePage() {
  const registrationDeadline = await getRegistrationDeadline();
  const registrationOpen = isRegistrationOpen(new Date(), registrationDeadline);
  const student = await currentStudent();
  const enrolled = Boolean(student && currentAdvancedEnrollments(await db.getEnrollmentsForStudent(student.id)).length);
  const { program, grading } = getCurriculum();
  const moduleStatuses = getModuleStatuses();
  const fullProgramSavings =
    PRICING.certificate.amount * program.total_certificates - PRICING.advanced.amount;
  const fullProgramSavingsLabel = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: PRICING.advanced.currency,
    maximumFractionDigits: 0,
  }).format(fullProgramSavings);

  return (
    <main className="marketing-home" id="main-content" tabIndex={-1}>
      <header className="band page-band program-hero">
        <div className="wrap program-hero-grid">
          <div>
            <Link className="crumb" href="/programs">All programs</Link> <span aria-hidden="true">·</span> <Link className="crumb" href="/catalog#advanced-certificate">Catalog outline</Link>
            <h1>Advanced Certificate in Biblical Studies</h1>
            <div className="program-hero-meta">
              <span className={`badge ${registrationOpen ? "open" : "intake"}`}>{registrationOpen ? "Registration open" : "Registration closed"}</span>
              <span>{program.total_hours} program hours · {program.total_certificates} certificates · {program.total_courses} courses</span>
            </div>
            <p className="deck">Learn to interpret a passage in context, trace the story of redemption across both Testaments, and explain Christian doctrine to others. Study one certificate at a time or complete all five for the Advanced Certificate.</p>
            <div className="action-row program-actions">
              {enrolled ? (
                <Link className="btn gold lg" href="/dashboard?program=advanced">Continue studying <Icon name="arrow-right" className="arrow" /></Link>
              ) : registrationOpen ? (
                student ? (
                  <Link className="btn gold lg" href="/enroll?program=advanced">Join this program <Icon name="arrow-right" className="arrow" /></Link>
                ) : (
                  <>
                    <Link className="btn gold lg" href="/enroll?program=advanced">Create an account to enroll</Link>
                    <Link className="btn ghost lg" href={`/login?next=${encodeURIComponent("/enroll?program=advanced")}`}>Sign in to enroll</Link>
                  </>
                )
              ) : (
                <>
                  <Link className="btn gold lg" href="/curriculum?program=advanced">Explore the curriculum</Link>
                  {student ? null : <Link className="btn ghost lg" href={`/login?next=${encodeURIComponent("/dashboard?program=advanced")}`}>Student sign-in</Link>}
                </>
              )}
            </div>
            {!enrolled && (
              <p className="program-hero-note">
                {registrationOpen ? `Registration closes ${formatRegistrationDeadline(registrationDeadline)}.` : (
                  <>For the next intake, <a href={`mailto:${program.contact.email}`}>contact KTI</a>.</>
                )}
              </p>
            )}
          </div>
          <Image
            className="program-hero-photo program-hero-seal"
            src="/assets/kti-brand-2026.png"
            alt="KingsWord Training Institute seal: Advanced Certificate in Biblical Studies"
            width={1536}
            height={1024}
            sizes="460px"
          />
        </div>
      </header>

      {program.intro_video?.url ? (
        <section className="section home-section intro-video-section" aria-labelledby="intro-video-heading">
          <div className="wide intro-video-layout">
            <div className="intro-video-copy">
              <h2 id="intro-video-heading">
                {program.intro_video.title ?? `Welcome to ${program.institute}`}
              </h2>
              {program.intro_video.speaker ? (
                <p className="intro-video-meta">
                  <strong>{program.intro_video.speaker}</strong>
                  {program.intro_video.duration ? (
                    <>
                      <span aria-hidden="true">&middot;</span>
                      {program.intro_video.duration}
                    </>
                  ) : null}
                </p>
              ) : null}
            </div>
            {/*
              * Self-hosted rather than embedded: the file is small enough to
              * ship with the site, which keeps a third party's branding and
              * traffic limits off the page. preload="none" with a poster loads
              * nothing but the still until the visitor presses play.
              */}
            <div className="intro-video-frame">
              <video
                src={program.intro_video.url}
                poster={program.intro_video.poster ?? undefined}
                controls
                playsInline
                preload="none"
                aria-label={program.intro_video.title ?? `Welcome to ${program.institute}`}
              />
            </div>
          </div>
        </section>
      ) : null}

      <section className="section home-section path-section">
        <div className="wide">
          <div className="section-lead split-lead">
            <div>
              <h2>Certificate modules</h2>
            </div>
            <p>Choose a module to see its courses and release schedule.</p>
          </div>
          <div className="module-path-grid">
            {moduleStatuses.map(({ module, available }) => (
              <Link className="path-card" href={`/curriculum/${module.slug}`} key={module.slug}>
                <div className="path-card-top">
                  <span>0{module.number}</span>
                  <span className={available ? "path-status is-ready" : "path-status"}>
                    {available ? "Available" : moduleReleaseLabel(module, available)}
                  </span>
                </div>
                <h3>{module.short_title}</h3>
                <p>{module.catalog_blurb}</p>
                <span className="path-card-meta">
                  {module.hours} program hours <span aria-hidden="true">&middot;</span> {module.courses.length} courses
                </span>
              </Link>
            ))}
          </div>
          <Link href="/curriculum?program=advanced" className="text-action path-link">
            See the full curriculum <span aria-hidden="true">&rarr;</span>
          </Link>
        </div>
      </section>

      <section className="section home-section tuition-section" id="pricing">
        <div className="wide">
          <div className="section-lead centered-lead">
            <h2>Tuition options</h2>
          </div>
          <div className="pricing">
            <div className="price">
              <div className="plan">Pay per certificate</div>
              <div className="amount">
                {PRICING.certificate.label} <span>/ certificate</span>
              </div>
              <p className="blurb">
                Includes the courses, textbooks, and assessments for one certificate.
              </p>
              {registrationOpen && !enrolled && (
                <Link href="/enroll?plan=certificate" className="btn quiet lg">Choose a certificate</Link>
              )}
            </div>

            <div className="price feature">
              {fullProgramSavings > 0 ? (
                <span className="price-ribbon">Save {fullProgramSavingsLabel}</span>
              ) : null}
              <div className="plan">Advanced Certificate</div>
              <div className="amount">
                {PRICING.advanced.label} <span>/ full program</span>
              </div>
              <p className="blurb">
                Includes all {program.total_certificates} certificates, {program.total_courses} courses, and {program.total_textbooks} textbooks.
              </p>
              {registrationOpen && !enrolled && (
                <Link href="/enroll?plan=advanced" className="btn primary lg">Choose the full program</Link>
              )}
            </div>
          </div>
        </div>
      </section>

      <section className="section home-section faculty-section" id="faculty">
        <div className="wide">
          <div className="section-lead split-lead faculty-lead">
            <div>
              <h2>Faculty</h2>
            </div>
          </div>

          <div className="faculty-feature-grid">
            <article className="faculty-profile faculty-profile-kay">
              <div className="faculty-profile-photo">
                <Image
                  src="/assets/faculty/dr-kay-ijisesan-green.jpg"
                  unoptimized
                  alt="Dr. Kay Ijisesan, Founder and President of KingsWord Training Institute"
                  fill
                  sizes="(max-width: 700px) calc(100vw - 36px), (max-width: 1040px) 300px, 19vw"
                />
              </div>
              <div className="faculty-profile-body">
                <span className="faculty-role">{program.founder.role}</span>
                <h3>{program.founder.name}</h3>
                <p>{program.founder.bio}</p>
                <blockquote className="faculty-motto">
                  <span aria-hidden="true">&ldquo;</span>
                  <p>
                    {program.motto}<span aria-hidden="true">&rdquo;</span>
                  </p>
                </blockquote>
              </div>
            </article>

            <article className="faculty-profile faculty-profile-john">
              <div className="faculty-profile-photo">
                <Image
                  src="/assets/faculty/dr-john-oyeniran.jpg"
                  unoptimized
                  alt="Pastor John Oyeniran"
                  fill
                  sizes="(max-width: 700px) calc(100vw - 36px), (max-width: 1040px) 300px, 19vw"
                />
              </div>
              <div className="faculty-profile-body">
                <span className="faculty-role">Bible Scholar, Pastor, Teacher &amp; Lecturer</span>
                <h3>Pastor John Oyeniran</h3>
                <p>
                  Pastor John Oyeniran is a Bible scholar, pastor, teacher, and lecturer with a
                  PhD in Biblical Studies. He is passionate about biblical interpretation, sound
                  doctrine, and theological education.
                </p>
                <p>
                  He teaches Scripture with a strong emphasis on context, exegesis, and
                  responsible interpretation, equipping students to understand the Bible
                  accurately and communicate it faithfully. He is the founder of the Global
                  School of Biblical Interpretation and serves in pastoral ministry in Lagos,
                  Nigeria.
                </p>
              </div>
            </article>
          </div>

          <div className="faculty-roster">
            <div className="faculty-roster-heading">
              <span>Also serving on faculty</span>
            </div>
            <div className="faculty-roster-grid">
              {FACULTY_ROSTER.map((faculty) => (
                <article className="faculty-roster-card" key={faculty.name}>
                  <div className="faculty-roster-top">
                    {faculty.portrait ? (
                      <div
                        className={`faculty-roster-portrait${
                          faculty.portrait.className ? ` ${faculty.portrait.className}` : ""
                        }`}
                      >
                        <Image
                          src={faculty.portrait.src}
                          // Preserve source detail when CSS zooms into these portraits.
                          unoptimized
                          alt={faculty.portrait.alt}
                          fill
                          sizes="64px"
                        />
                      </div>
                    ) : (
                      <span className="faculty-initials" aria-hidden="true">
                        {faculty.initials}
                      </span>
                    )}
                  </div>
                  <h3>{faculty.name}</h3>
                </article>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="section home-section faq-section">
        <div className="wide faq-layout">
          <div className="faq-heading">
            <h2>Program details</h2>
            <p><a href={catalogSection("advanced")}>Official program catalog (PDF)</a> · <a href="https://drive.google.com/file/d/1-cq9MM3iocHAR7mn3EoOm46kSLnmzDtZ/view">Brochure</a></p>
          </div>
          <div className="faq">
            <details>
              <summary>What will I learn?</summary>
              <ul className="ans">{program.outcomes.map((outcome) => <li key={outcome}>{outcome}</li>)}</ul>
            </details>
            <details>
              <summary>What comes with a certificate?</summary>
              <ul className="ans">{program.features.map((feature) => <li key={feature}>{feature}</li>)}</ul>
            </details>
            <details>
              <summary>Who is this program for?</summary>
              <div className="ans">{program.audience.join(", ")}.</div>
            </details>
            <details>
              <summary>How long does it take?</summary>
              <div className="ans">
                The full program is {program.total_hours} program hours across {program.total_courses}
                {" "}courses. {program.format}
              </div>
            </details>
            <details>
              <summary>How am I assessed?</summary>
              <div className="ans">
                {grading.components.map((component) => `${component.name} ${component.weight}%`).join(", ")}. The
                {" "}pass mark is {grading.pass_mark}%. Every course ends with an assessment covering
                its lessons.
              </div>
            </details>
            <details>
              <summary>What do I receive at the end?</summary>
              <div className="ans">{program.graduation_requirements}</div>
            </details>
            <details>
              <summary>Are textbooks included?</summary>
              <div className="ans">
                Yes. The program includes {program.total_textbooks} customized textbooks, one per
                course, written to accompany the lessons.
              </div>
            </details>
          </div>
        </div>
      </section>

    </main>
  );
}
