import { currentStudent } from "@/lib/auth";
import { hasStudyAccess } from "@/lib/access";
import { isCoursePreview } from "@/lib/learning-mode";
import { findCourse } from "@/lib/curriculum";
import { getCourseAudio, getCourseStatuses } from "@/lib/content";
import { db } from "@/lib/db";
import { prisma } from "@/lib/db/prisma";

export const dynamic = "force-dynamic";

const headers = { "Cache-Control": "private, no-store", "Vary": "Cookie" };
const unavailable = (status: number) => new Response(null, { status, headers });

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const course = findCourse(slug);
  const audio = getCourseAudio(slug);
  if (!course || !audio?.edition) return unavailable(404);
  const student = await currentStudent();
  if (!student) return unavailable(401);

  const preview = await isCoursePreview(student);
  const status = getCourseStatuses().find(item => item.course.slug === slug);
  if (!status?.complete || !(status.available || preview)) return unavailable(403);
  if (!preview) {
    const enrollments = await db.getEnrollmentsForStudent(student.id);
    if (!hasStudyAccess(student, enrollments, course.module.slug)) return unavailable(403);
  }

  // Audio assets are encrypted at rest. Never put the playback keys in static
  // files, the React payload, a URL, or local storage.
  const [key] = await prisma.$queryRaw<Array<{ material: string }>>`
    SELECT encode(key_bytes, 'base64') AS material
    FROM kti_media.audio_keys WHERE course_slug = ${slug} AND edition = ${audio.edition}
  `;
  if (!key) return unavailable(503);
  return Response.json({ material: key.material }, { headers });
}
