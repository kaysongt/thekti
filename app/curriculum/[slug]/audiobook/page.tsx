import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import AudiobookPlayer from "@/components/AudiobookPlayer";
import LearningModeBanner from "@/components/LearningModeBanner";
import { hasStudyAccess } from "@/lib/access";
import { listeningTime } from "@/lib/audiobook-access";
import { currentStudent } from "@/lib/auth";
import { getCourseAudio, getCourseStatuses } from "@/lib/content";
import { getModule, isModuleReleased } from "@/lib/curriculum";
import { db } from "@/lib/db";
import { isCoursePreview } from "@/lib/learning-mode";

export const dynamic = "force-dynamic";
export const metadata = { title: "Biblical Foundations · Full audiobook", robots: { index: false, follow: false } };

export default async function FullAudiobook({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const module = getModule(slug);
  if (!module || module.number !== 2) notFound();
  const back = `/curriculum/${module.slug}`;
  const student = await currentStudent();
  if (!student) redirect(`/login?next=${back}/audiobook`);
  const preview = await isCoursePreview(student);
  if (!preview && (!isModuleReleased(module) ||
      !hasStudyAccess(student, await db.getEnrollmentsForStudent(student.id), slug))) redirect(back);

  const statuses = getCourseStatuses().filter(s => s.module.slug === slug);
  const books = module.courses.map(course => {
    const status = statuses.find(s => s.course.slug === course.slug);
    const audio = getCourseAudio(course.slug);
    if (!status?.complete || (!status.available && !preview) || audio?.edition !== "unlocked-v1") redirect(back);
    return { slug: course.slug, title: audio.title, edition: audio.edition, tracks: audio.tracks };
  });
  const tracks = books.flatMap(book => book.tracks);
  const total = tracks.reduce((sum, track) => sum + (track.seconds ?? 0), 0);

  return (
    <main className="shell" id="main-content" tabIndex={-1}>
      <LearningModeBanner student={student} preview={preview} />
      <div className="breadcrumb">
        <Link href={back}>Module {module.number}</Link><span className="sep">/</span>Full audiobook
      </div>
      <header className="pagehead">
        <div className="eyebrow">Unlocked series · Full audiobook</div>
        <h1>{module.short_title}</h1>
        <p className="deck">{books.length} complete books · {tracks.length} recordings · {listeningTime(total)}</p>
      </header>
      <AudiobookPlayer books={books} />
    </main>
  );
}
