import type { Metadata } from "next";
import Link from "next/link";
import { courseLectures } from "@/lib/course-lectures";
import { notFound } from "next/navigation";

import { getCourseAudio, getCourseStatuses, getModuleDoc } from "@/lib/content";
import { getModule, isModuleReleased, moduleReleaseLabel } from "@/lib/curriculum";
import { currentStudent } from "@/lib/auth";
import { isCoursePreview } from "@/lib/learning-mode";
import LearningModeBanner from "@/components/LearningModeBanner";
import { hasStudyAccess } from "@/lib/access";
import { db } from "@/lib/db";
import { CourseBook } from "@/components/CourseBook";
import StudentModuleProgress from "@/components/StudentModuleProgress";
import { currentAdvancedEnrollments } from "@/lib/program-membership";
import { buildStudentHub, MODULE_STATE_LABELS, moduleStateExplanation } from "@/lib/student-hub";
import ModuleOneUpdate, { ModuleOneDeadline } from "@/components/ModuleOneUpdate";

type Props = { params: Promise<{ slug: string }> };

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const module = getModule(slug);
  if (!module) return {};
  return { title: module.title, description: module.catalog_blurb };
}

export default async function ModulePage({ params }: Props) {
  const { slug } = await params;
  const module = getModule(slug);
  if (!module) notFound();

  const doc = getModuleDoc(module);
  const actor = await currentStudent();
  const staffPreview = actor ? await isCoursePreview(actor) : false;
  const enrollments = actor && !staffPreview ? await db.getEnrollmentsForStudent(actor.id) : [];
  const canReadMaterials = staffPreview || (isModuleReleased(module) && hasStudyAccess(actor, enrollments, module.slug));
  const statuses = getCourseStatuses().filter((s) => s.module.slug === module.slug);
  const moduleAvailable = statuses.length > 0 && statuses.every((status) => status.available);
  const released = isModuleReleased(module);
  const signIn = `/login?next=/curriculum/${module.slug}`;
  const lectures = statuses.filter(({ course, available, complete }) =>
    (available || (staffPreview && complete)) && courseLectures[course.slug]
  ).length;
  const lessons = module.courses.length * module.lessons_per_course;
  const narrated = module.courses.filter(course => getCourseAudio(course.slug)?.edition).length;
  const fullAudio = module.number === 2 && narrated === module.courses.length &&
    (moduleAvailable || (staffPreview && statuses.every(s => s.complete)));
  const audioPath = `/curriculum/${module.slug}/audiobook`;
  const [progress, assessments] = actor && canReadMaterials ? await Promise.all([
    db.getProgress(actor.id),
    Promise.all(module.courses.map((course) => db.getLatestAssessmentSubmission(actor.id, course.slug))),
  ]) : [[], []];
  // Signed-in students see where they stand on this module and what they can do.
  const myState = actor && !staffPreview && currentAdvancedEnrollments(enrollments).length
    ? buildStudentHub({
      student: actor,
      enrollments,
      progress,
      assessments,
      courseReady: new Set(statuses.filter((status) => status.complete).map((status) => status.course.slug)),
    }).flatMap((item) => item.kind === "advanced" ? item.modules : []).find((item) => item.module.slug === module.slug)?.state ?? null
    : null;
  const videoBriefings = [
    {
      label: "Opening video",
      title: module.opening_video?.title ?? `Welcome to ${module.short_title}`,
      description: "An orientation from the Institute to frame your study before the first course.",
      video: module.opening_video,
    },
    {
      label: "Closing video",
      title: module.closing_video?.title ?? module.video?.title ?? `Completing ${module.short_title}`,
      description: "A closing reflection and next-step charge after you have completed the module.",
      video: module.closing_video ?? module.video,
    },
  ].filter(briefing => briefing.video?.url);

  return (
    <main className="shell" id="main-content" tabIndex={-1}>
      <LearningModeBanner student={actor} preview={staffPreview} />
      <div className="breadcrumb">
        <Link href="/curriculum?program=advanced">Curriculum</Link>
        <span className="sep">/</span>
        {module.short_title}
      </div>

      <div className="pagehead">
        <div className="eyebrow">
          Module {module.numeral} &middot; {module.series}
        </div>
        <h1>{module.title}</h1>
        <p className="deck">{module.catalog_blurb}</p>
        <div className="facts">
          <span className="tag">{module.hours} Hours</span>
          <span className="tag">{module.courses.length} Courses</span>
          {lectures > 0 ? <a className="tag" href="#module-materials-title">{lectures} video lectures</a> : null}
          {narrated > 0 ? <a className="tag" href="#module-materials-title">{narrated} audiobooks</a> : null}
          <span className="tag">
            {module.lessons_per_course} Topics per course &middot; {lessons} total
          </span>
        </div>
        {fullAudio && (canReadMaterials || !actor) ? (
          <div className="action-row" style={{ marginTop: 18 }}>
            <Link className="btn primary" prefetch={false} href={audioPath}>
              {actor ? "Listen to the full Module 2 audiobook" : "Sign in to hear the full Module 2 audiobook"}
            </Link>
          </div>
        ) : null}
      </div>

      {staffPreview ? (
        <div className="notice">
          <strong>Course preview</strong> · Select any completed course below to review all its
          topics and assessment. Student release dates still apply to student accounts.
          Courses in preparation will become previewable once their content is complete.
        </div>
      ) : null}

      {myState ? (
        <section className={`module-state is-${myState}`} aria-label="Your access to this module">
          <span className={`badge ${myState === "available" ? "open" : myState === "completed" ? "done" : myState === "awaiting-payment" ? "payment" : myState === "on-hold" ? "hold" : "scheduled"}`}>{MODULE_STATE_LABELS[myState]}</span>
          <p>{module.number === 2 && myState === "available"
            ? "You can start Biblical Foundations now, even if you still have Module 1 lessons or assessments to finish."
            : moduleStateExplanation(myState, module)}</p>
          {myState === "awaiting-payment" ? <Link className="btn primary sm" href="/dashboard#complete-payment">See payment options</Link> : null}
        </section>
      ) : !staffPreview && !canReadMaterials ? (
        <section className={moduleAvailable ? "notice good" : "notice"} aria-label="Module access">
          <strong>{moduleAvailable ? `Module ${module.number} is open.` : moduleReleaseLabel(module, false)}</strong>
          {moduleAvailable && !actor ? (
            <>
              <p>{module.number === 1
                ? "Sign in with your registered account to start studying."
                : module.number === 2
                  ? "Sign in with your Module 1 or Module 2 account. You can begin even if you haven’t finished Module 1."
                  : "Sign in with the account enrolled in this module to open your lessons, recordings and assessments."}</p>
              <Link className="btn primary sm" href={signIn}>Sign in to open Module {module.number}</Link>
            </>
          ) : moduleAvailable && actor ? (
            <p>Your current account does not have access to this module. <Link href="/dashboard">Check your enrollment</Link> or contact <a href="mailto:kti@kingsword.org">kti@kingsword.org</a> if you already have approval.</p>
          ) : null}
        </section>
      ) : null}
      {actor && canReadMaterials ? <StudentModuleProgress module={module} progress={progress} assessments={assessments} preview={staffPreview} /> : null}
      {module.number === 1 && canReadMaterials ? <><ModuleOneDeadline /><ModuleOneUpdate /></> : null}
      <h2>Courses</h2>
      {actor && canReadMaterials ? <p><Link className="btn" href={`/curriculum/${module.slug}/thesis`}>Module thesis status and instructions</Link></p> : null}
      <div className="stack">
        {statuses.map(({ course, available, complete }) => {
          const lecture = (available || (staffPreview && complete)) ? courseLectures[course.slug] : undefined;
          const contents = (
            <>
              <span className="code">{course.code}</span>
              <span className="body">
                <span className="t">{course.title}</span>
                <span className="s">{course.subtitle}</span>
                {lecture && <span className="s">Video lecture · {Math.floor(lecture.duration / 60)}:{String(Math.floor(lecture.duration % 60)).padStart(2, "0")}</span>}
              </span>
              <span className="meta">
                <span className={`avail ${available ? "now" : "soon"}`}>
                  {staffPreview ? complete ? "Course preview" : "Content in preparation" : available ? "Ready" : moduleReleaseLabel(module, complete)}
                </span>
              </span>
            </>
          );

          return available || (staffPreview && complete) ? (
            <Link className="row" href={`/courses/${course.slug}`} key={course.slug}>
              {contents}
            </Link>
          ) : (
            <div className="row is-locked" key={course.slug}>
              {contents}
            </div>
          );
        })}
      </div>

      <section aria-labelledby="module-materials-title" style={{ marginTop: 36 }}>
        <div className="eyebrow">Your study library</div>
        <h2 id="module-materials-title">{lectures ? "Lectures, books and audiobooks" : "Books and audiobooks"}</h2>
        {lectures ? (
          <p>Watch the in-depth lecture for each course or listen to the audio version. Each topic includes a practice exercise and a worked example. Follow along with captions, open the transcript or jump to the assigned audiobook chapter.</p>
        ) : narrated ? (
          <p>Each Unlocked textbook includes computer narration. Open a course below to listen by chapter, change speed or download an MP3.</p>
        ) : (
          <p>Each book is matched to its course. Downloads open in Google Drive. If your browser previews a PDF, use its download button to save a copy.</p>
        )}
        {fullAudio && canReadMaterials ? (
          <p><Link className="btn primary" href={audioPath}>Play or download all six audiobooks</Link></p>
        ) : null}
        {canReadMaterials ? module.courses.map((course) => {
          const audio = getCourseAudio(course.slug);
          return <details className="notice" key={course.slug}>
            <summary><strong>{course.code} · {course.title}</strong></summary>
            {lectures > 0 && courseLectures[course.slug] ? (
              <p><Link className="btn quiet" href={`/courses/${course.slug}#course-lecture`}>Watch or listen to the lecture</Link></p>
            ) : null}
            <CourseBook slug={course.slug} />
            {audio?.edition ? <p><Link className="btn quiet" href={audio.folderUrl}>Listen to audiobook ({audio.tracks.length} tracks)</Link></p>
              : audio ? <p><a className="btn quiet" href={audio.folderUrl} target="_blank" rel="noopener noreferrer">Listen to audiobook ({audio.tracks.length} recordings)</a></p>
              : <p>Audiobook not yet supplied for this course.</p>}
          </details>;
        }) : <div className="notice">
          {released ? (actor
            ? "These materials require an active enrollment covering this module."
            : "Use your enrolled account to access these materials.") : moduleReleaseLabel(module, false) + "."}
          {!actor && released ? <p><Link href={signIn}>Sign in to access your materials</Link></p> : null}
        </div>}
        <p>Having trouble opening a file? Contact <a href="mailto:kti@kingsword.org">kti@kingsword.org</a> with the course code.</p>
      </section>

      <section className="module-community">
        <div>
          <div className="eyebrow">Enrolled student space</div>
          <h2>Continue the conversation in the module community.</h2>
          <p>
            Share questions, feedback, and reflections with fellow students and the KingsWord team.
            Participation is asynchronous, attached to this module, and available after enrollment.
          </p>
        </div>
        <Link href={`/community/${module.slug}`} className="btn quiet lg">
          Open the community group
        </Link>
      </section>

      {videoBriefings.length > 0 ? <section className="module-briefings">
        <div className="module-briefings-head">
          <div>
            <div className="eyebrow">Video briefings</div>
            <h2>Start and finish with a clear word.</h2>
          </div>
          <p>
            These short videos replace live chat sessions and are posted by the Institute for
            enrolled students at the beginning and conclusion of each module.
          </p>
        </div>
        <div className="video-briefing-grid">
          {videoBriefings.map((briefing) => (
            <article className="video-briefing" key={briefing.label}>
              <span>{briefing.label}</span>
              <h3>{briefing.title}</h3>
              <p>{briefing.description}</p>
              {briefing.video?.url ? (
                <div className="frame">
                  <iframe
                    src={briefing.video.url}
                    title={briefing.video.title ?? briefing.title}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; picture-in-picture"
                    allowFullScreen
                  />
                </div>
              ) : null}
            </article>
          ))}
        </div>
      </section> : null}

      <h2>Module guide</h2>
      <p className="deck" style={{ maxWidth: "62ch" }}>
        Learning outcomes, reading requirements, and assessment guidance for this certificate.
      </p>

      {doc.ready ? <div className="prose" dangerouslySetInnerHTML={{ __html: doc.html }} /> : (
        <div className="notice">The Institute is preparing the detailed study guide. {released ? null : moduleReleaseLabel(module, false) + "."}</div>
      )}

      {!staffPreview && !canReadMaterials && !myState ? <div style={{ marginTop: 36 }}>
        <Link
          href={moduleAvailable ? "/enroll?plan=certificate" : "/enroll?plan=advanced"}
          className="btn primary lg"
        >
          {moduleAvailable ? "Enroll in this certificate" : "Reserve the full program"}
        </Link>
      </div> : null}
    </main>
  );
}
