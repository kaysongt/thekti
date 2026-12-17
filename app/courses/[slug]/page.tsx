import type { Metadata } from "next";
import Image from "next/image";
import styles from "@/components/ProgramImages.module.css";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { currentStudent } from "@/lib/auth";
import { isCoursePreview } from "@/lib/learning-mode";
import LearningModeBanner from "@/components/LearningModeBanner";
import { entitlementRedirectPath, hasStudyAccess } from "@/lib/access";
import { getCourseAudio, getCourseDoc, getCourseStatuses, getLessonRows } from "@/lib/content";
import { findCourse, getCurriculum } from "@/lib/curriculum";
import { db } from "@/lib/db";
import { earlierLessonsComplete } from "@/lib/learning-progress";
import { CourseBook } from "@/components/CourseBook";
import LecturePlayer from "@/components/LecturePlayer";
import { courseLectures } from "@/lib/course-lectures";
import AudiobookPlayer from "@/components/AudiobookPlayer";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const found = findCourse(slug);
  return found ? { title: `${found.course.code} ${found.course.title}` } : {};
}

export default async function CoursePage({ params }: Props) {
  const { slug } = await params;
  const found = findCourse(slug);
  if (!found) notFound();
  const { module, course } = found;

  const student = await currentStudent();
  const staffPreview = student ? await isCoursePreview(student) : false;
  const available = getCourseStatuses().some(
    (status) => status.course.slug === course.slug && status.complete && (status.available || staffPreview)
  );
  if (!available) redirect(`/curriculum/${module.slug}`);

  if (!student) redirect(`/login?next=/courses/${slug}`);

  const enrollments = await db.getEnrollmentsForStudent(student.id);
  const entitled = hasStudyAccess(student, enrollments, module.slug);
  if (!entitled && !staffPreview) redirect(entitlementRedirectPath(enrollments));

  const { grading } = getCurriculum();
  const rows = getLessonRows(module, course);
  const doc = getCourseDoc(module, course);
  const audio = getCourseAudio(course.slug);
  const lecture = audio?.edition === "unlocked-v1" ? courseLectures[course.slug] : undefined;
  const progress = await db.getProgress(student.id);
  const done = new Set(progress.map((p) => p.lessonId));
  const completed = rows.filter((r) => done.has(r.id)).length;
  const allDone = completed === rows.length;
  const nextTopic = rows.find((topic) => !done.has(topic.id));

  return (
    <main className="shell" id="main-content" tabIndex={-1}>
      <LearningModeBanner student={student} preview={staffPreview} />
      <div className="breadcrumb">
        <Link href={`/curriculum/${module.slug}`}>{module.short_title}</Link>
        <span className="sep">/</span>
        {course.code}
      </div>

      <header className={styles.feature}>
        <div>
          <h1>{course.title}</h1>
          <p className="deck">{course.subtitle}</p>
          <p className="lesson-meta">
            <span>{module.hours_per_course} hours</span>
            <span>{completed} of {rows.length} topics complete</span>
          </p>
          <div className="action-row">
            {nextTopic ? (
              <Link className="btn primary" href={`/courses/${course.slug}/${nextTopic.n}`}>
                {completed === 0 ? "Start" : "Continue with"} Topic {nextTopic.n}
              </Link>
            ) : (
              <Link className="btn primary" href={`/courses/${course.slug}/assessment`}>Open assessment</Link>
            )}
            {lecture && <a className="btn quiet" href="#course-lecture">Watch or listen to lecture</a>}
            {audio?.edition ? <a className="btn quiet" href="#audio-library-title">Listen to audiobook</a> : null}
            <a href="#course-materials">Course materials</a>
          </div>
        </div>
        <Image
          src={course.intro_video?.poster ?? "/assets/programs/academies-2026.webp"}
          alt=""
          width={834}
          height={469}
          sizes="(max-width: 700px) 100vw, 540px"
        />
      </header>

      {/*
        * These clips arrive in portrait, square, and landscape, so the frame
        * sizes itself from each file's own dimensions rather than forcing one
        * shape. width/height on the element reserve the right box up front,
        * which keeps the page from jumping once the video loads.
        */}
      {course.intro_video?.url ? (
        <section className="course-intro" aria-labelledby="course-intro-title">
          <h2 id="course-intro-title">
            {course.intro_video.title ?? `Introducing ${course.title}`}
          </h2>
          <div className="course-intro-frame">
            <video
              src={course.intro_video.url}
              poster={course.intro_video.poster ?? undefined}
              width={course.intro_video.width ?? undefined}
              height={course.intro_video.height ?? undefined}
              controls
              playsInline
              preload="none"
              aria-label={course.intro_video.title ?? `Introducing ${course.title}`}
            />
          </div>
          {course.intro_video.duration ? (
            <p className="course-intro-meta">{course.intro_video.duration}</p>
          ) : null}
        </section>
      ) : null}

      <h2>Topics</h2>
      <details>
        <summary id="course-start-title">How topics and assessments work</summary>
        <p>Read each topic, pass its quiz at {grading.pass_mark}% or higher, then select “Mark complete” to unlock the next topic. Each lesson has a discussion for questions and reflections.</p>
        <p>After the final topic, submit the course assessment and written responses for grading. A result below {grading.pass_mark}% requires a fresh assessment attempt.</p>
      </details>
      <div className="stack">
        {rows.map((r) => {
          const isDone = done.has(r.id);
          const locked = !staffPreview && !earlierLessonsComplete(rows, r.n, done);
          const body = (
            <>
              <span className="code">{String(r.n).padStart(2, "0")}</span>
              <span className="body">
                <span className="t">{r.title}</span>
                {r.reading ? <span className="pill chapter sm">{r.reading}</span> : null}
              </span>
              <span className="meta">
                {isDone ? <span className="pill ok">Done</span> : locked ? "Locked" : r.duration}
              </span>
            </>
          );
          return locked ? (
            <div className="row is-locked" key={r.id}>
              {body}
            </div>
          ) : (
            <Link className="row" href={`/courses/${course.slug}/${r.n}`} key={r.id}>
              {body}
            </Link>
          );
        })}

        {allDone || staffPreview ? <Link className="row" href={`/courses/${course.slug}/assessment`}>
          <span className="code">&mdash;</span>
          <span className="body">
            <span className="t">Course Assessment</span>
            <span className="s">
              Taken after all {rows.length} topics. Pass mark {grading.pass_mark}%.
            </span>
          </span>
          <span className="meta">Ready</span>
        </Link> : <div className="row is-locked">
          <span className="code">&mdash;</span>
          <span className="body">
            <span className="t">Course Assessment</span>
            <span className="s">
              Taken after all {rows.length} topics. Pass mark {grading.pass_mark}%.
            </span>
          </span>
          <span className="meta">Locked</span>
        </div>}
      </div>

      <section id="course-materials" aria-labelledby="materials-title">
        <h2 id="materials-title">Course materials</h2>
        {lecture && <LecturePlayer key={course.slug + "-lecture"} slug={course.slug} title={course.title} {...lecture} />}
        <CourseBook slug={course.slug} />
        {audio?.edition ? (
          <>
            <AudiobookPlayer key={course.slug} books={[{ slug: course.slug, ...audio }]} />
            {module.number === 2 && (
              <p><Link href={`/curriculum/${module.slug}/audiobook`}>Open the full Module 2 audiobook · All six books</Link></p>
            )}
          </>
        ) : audio ? (
          <section className="audio-library" aria-labelledby="audio-library-title">
            <div>
              <h3 id="audio-library-title">Audiobook</h3>
            </div>
            <details>
              <summary>
                {audio.title} <span>{audio.tracks.length} recordings</span>
              </summary>
              <ol>
                {audio.tracks.map((track) => (
                  <li key={track.url}>
                    <a href={track.url} target="_blank" rel="noreferrer">
                      {track.title}
                    </a>
                  </li>
                ))}
              </ol>
              <a className="folder-link" href={audio.folderUrl} target="_blank" rel="noreferrer">
                Open the complete audio folder
              </a>
            </details>
          </section>
        ) : null}
      </section>

      {doc.html ? <div className="prose" dangerouslySetInnerHTML={{ __html: doc.html }} /> : null}
    </main>
  );
}
