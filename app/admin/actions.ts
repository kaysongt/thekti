"use server";

import { revalidatePath } from "next/cache";
import { findDiscussionLesson } from "@/lib/discussion-target";
import { redirect } from "next/navigation";
import { z } from "zod";
import { ADMIN_INITIAL_PASSWORD, adminAccountSchema, adminModuleSlugsSchema } from "@/lib/admin-accounts";

import { currentStudent, hashPassword, isStaff } from "@/lib/auth";
import { getCourseMarkingItems } from "@/lib/content";
import { findCourse } from "@/lib/curriculum";
import { qualifiesForWrittenScale } from "@/lib/written-grade-eligibility";
import { awardedWrittenPoints, WRITTEN_SCALE_NOTE } from "@/lib/written-grade";
import { markedBreakdown } from "@/lib/assessment-marking";
import { db } from "@/lib/db";
import { openRegistrationForOneDay } from "@/lib/registration";
import { adminSettingsRedirect } from "@/lib/admin-settings";
import { staffLoginPath, STAFF_ACCESS_REQUIRED_PATH } from "@/lib/login-redirect";

async function staffMember(returnTo = "/admin") {
  const student = await currentStudent();
  if (!student) redirect(staffLoginPath(returnTo));
  if (!isStaff(student)) redirect(STAFF_ACCESS_REQUIRED_PATH);
  return student;
}

/**
 * Stricter than staffMember(): resetting a password is account takeover, so it
 * is limited to ADMIN and not extended to STAFF.
 */
async function administrator() {
  const student = await currentStudent();
  if (!student) redirect(staffLoginPath("/admin"));
  if (student.role !== "admin") redirect(STAFF_ACCESS_REQUIRED_PATH);
  return student;
}

export async function reopenRegistration(): Promise<void> {
  await administrator();
  const opened = await openRegistrationForOneDay();
  if (opened) {
    revalidatePath("/");
    revalidatePath("/enroll");
  }
  redirect("/admin/settings#registration-window");
}

const activationSchema = z.object({
  enrollmentId: z.string().uuid(),
  paymentReference: z.string().trim().min(3).max(120),
});

export async function activateEnrollment(formData: FormData): Promise<void> {
  await staffMember();
  const input = activationSchema.parse({
    enrollmentId: formData.get("enrollmentId"),
    paymentReference: formData.get("paymentReference"),
  });
  await db.activateEnrollment(input.enrollmentId, input.paymentReference, "manual");
  revalidatePath("/admin");
}

const scholarshipReviewSchema = z.object({
  applicationId: z.string().uuid(),
  decision: z.enum(["approved", "declined"]),
  adminNotes: z.string().trim().max(2000),
});

export async function reviewScholarshipApplication(formData: FormData): Promise<void> {
  const reviewer = await staffMember("/admin/scholarships");
  const input = scholarshipReviewSchema.parse({
    applicationId: formData.get("applicationId"),
    decision: formData.get("decision"),
    adminNotes: formData.get("adminNotes") ?? "",
  });
  await db.reviewScholarshipApplication({
    applicationId: input.applicationId,
    reviewerId: reviewer.id,
    decision: input.decision,
    adminNotes: input.adminNotes,
  });
  revalidatePath("/admin");
  revalidatePath("/admin/scholarships");
  revalidatePath("/dashboard");
  revalidatePath("/scholarship");
}

const gradeSchema = z.object({
  submissionId: z.string().uuid(),
  writtenPoints: z.coerce.number().int().min(0).max(60),
  feedback: z.string().trim().min(3).max(3000),
});

export async function gradeAssessment(formData: FormData): Promise<void> {
  const grader = await staffMember("/admin/grading");
  const id = String(formData.get("submissionId") ?? "");
  if (!z.string().uuid().safeParse(id).success) redirect("/admin/grading?error=invalid");
  // Only papers still waiting for review are graded here, so a second click or
  // a stale tab cannot overwrite a grade another instructor already recorded.
  const submission = await db.getAssessmentSubmissionForGrading(id);
  if (!submission) redirect("/admin/grading?error=missing");
  if (submission.status !== "pending-review") redirect(`/admin/grading?graded=${id}&error=already-graded`);
  const found = findCourse(submission.courseSlug);
  const items = found ? getCourseMarkingItems(found.module, found.course) : [];
  const breakdown = items.length ? markedBreakdown(items, formData) : null;
  const manual = formData.get("writtenPoints");
  const parsed = gradeSchema.safeParse({
    submissionId: id,
    writtenPoints: items.length ? breakdown?.total : typeof manual === "string" && manual.trim() ? manual : undefined,
    feedback: formData.get("feedback"),
  });
  if (!parsed.success) redirect(`/admin/grading?id=${id}&error=invalid`);
  const input = parsed.data;
  const eligible = await qualifiesForWrittenScale(submission, db);
  const writtenPoints = awardedWrittenPoints(input.writtenPoints, eligible);
  const review = breakdown ? `${input.feedback}\n\nWritten score breakdown\n${breakdown.description}` : input.feedback;
  const feedback = eligible
    ? `${WRITTEN_SCALE_NOTE} Rubric: ${input.writtenPoints}/60. Awarded: ${writtenPoints}/60.\n\n${review}`
    : review;
  const saved = await db.gradeAssessment({ id, graderId: grader.id, writtenPoints, feedback });
  if (!saved) redirect(`/admin/grading?graded=${id}&error=already-graded`);
  revalidatePath("/admin/progress");
  revalidatePath("/admin/grading/results");
  revalidatePath("/admin");
  revalidatePath("/admin/grading");
  revalidatePath("/dashboard");
  redirect(`/admin/grading?graded=${input.submissionId}`);
}

const moderationSchema = z.object({
  postId: z.string().uuid(),
  engagementCredits: z.coerce.number().int().min(0).max(10),
  hidden: z.enum(["yes", "no"]),
});

export async function moderateCommunityPost(formData: FormData): Promise<void> {
  const moderator = await staffMember();
  const input = moderationSchema.parse({
    postId: formData.get("postId"),
    engagementCredits: formData.get("engagementCredits"),
    hidden: formData.get("hidden") ?? "no",
  });
  const post = await db.moderateCommunityPost({
    postId: input.postId,
    moderatorId: moderator.id,
    engagementCredits: input.engagementCredits,
    hidden: input.hidden === "yes",
  });
  revalidatePath("/admin");
  revalidatePath("/community");
  if (post) {
    revalidatePath(`/community/${post.moduleSlug}`);
    const target = post.lessonId ? findDiscussionLesson(post.moduleSlug, post.lessonId) : null;
    if (target) revalidatePath(`/courses/${target.course.slug}/${target.row.n}`);
  }
}

const roleChangeSchema = z.object({
  studentId: z.string().uuid(),
  role: z.enum(["student", "staff", "admin"]),
});

/**
 * Promotes or demotes an account. Two locks, because this is the one action
 * that can end with nobody able to reach /admin:
 *
 *  - you cannot change your own role, so an admin cannot demote themselves;
 *  - the last remaining admin cannot be demoted by anyone.
 */
export async function setStudentRole(formData: FormData): Promise<void> {
  const actor = await administrator();
  const parsed = roleChangeSchema.safeParse({
    studentId: formData.get("studentId"),
    role: formData.get("role"),
  });
  if (!parsed.success) redirect(adminSettingsRedirect(formData, "role", "invalid"));

  if (parsed.data.studentId === actor.id) redirect(adminSettingsRedirect(formData, "role", "self"));

  const student = await db.getStudentById(parsed.data.studentId);
  if (!student) redirect(adminSettingsRedirect(formData, "role", "missing"));
  if (student.role === parsed.data.role) redirect(adminSettingsRedirect(formData, "role", "nochange"));

  if (student.role === "admin" && parsed.data.role !== "admin") {
    const admins = (await db.listStudents()).filter((person) => person.role === "admin");
    if (admins.length <= 1) redirect(adminSettingsRedirect(formData, "role", "last"));
  }

  await db.updateStudentRole(student.id, parsed.data.role);
  revalidatePath("/admin");
  revalidatePath("/admin/settings");
  redirect(adminSettingsRedirect(formData, "role", "done"));
}

const passwordResetSchema = z.object({
  studentId: z.string().uuid(),
  newPassword: z.string().min(10, "Use at least 10 characters.").max(200),
});

/**
 * Sets a new password for any student. The admin has to hand it to them out of
 * band; nothing is emailed, and the old password is unrecoverable either way.
 */
export async function resetStudentPassword(formData: FormData): Promise<void> {
  await administrator();
  const parsed = passwordResetSchema.safeParse({
    studentId: formData.get("studentId"),
    newPassword: formData.get("newPassword"),
  });
  if (!parsed.success) redirect(adminSettingsRedirect(formData, "reset", "invalid"));

  const student = await db.getStudentById(parsed.data.studentId);
  if (!student) redirect(adminSettingsRedirect(formData, "reset", "missing"));

  await db.updateStudentPassword(student.id, await hashPassword(parsed.data.newPassword));
  revalidatePath("/admin");
  revalidatePath("/admin/settings");
  redirect(adminSettingsRedirect(formData, "reset", "done"));
}

/** Only administrators may create accounts or issue complimentary module access. */
export async function createStudentAccount(formData: FormData): Promise<void> {
  const actor = await administrator();
  const account = adminAccountSchema.safeParse({
    fullName: formData.get("fullName"), email: formData.get("email"), country: formData.get("country"),
  });
  const modules = adminModuleSlugsSchema.safeParse(formData.getAll("modules"));
  if (!account.success || !modules.success) redirect("/admin/settings?account=invalid#create-account");
  if (await db.getStudentByEmail(account.data.email)) redirect("/admin/settings?account=duplicate#create-account");
  try {
    await db.saveAdminModuleAccess({
      account: { student: { ...account.data, passwordHash: await hashPassword(ADMIN_INITIAL_PASSWORD) } },
      moduleSlugs: modules.data, actorId: actor.id,
    });
  } catch {
    // Includes a concurrent duplicate email; no partial account/grants are committed.
    redirect("/admin/settings?account=failed#create-account");
  }
  revalidatePath("/admin");
  revalidatePath("/admin/settings");
  redirect(`/admin/settings?account=created&q=${encodeURIComponent(account.data.email)}`);
}

export async function setStudentModuleAccess(formData: FormData): Promise<void> {
  const actor = await administrator();
  const id = z.string().uuid().safeParse(formData.get("studentId"));
  const modules = adminModuleSlugsSchema.safeParse(formData.getAll("modules"));
  if (!id.success || !modules.success) redirect("/admin/settings?account=invalid");
  if (!await db.getStudentById(id.data)) redirect("/admin/settings?account=missing");
  try {
    await db.saveAdminModuleAccess({ account: { studentId: id.data }, moduleSlugs: modules.data, actorId: actor.id });
  } catch {
    redirect("/admin/settings?account=failed");
  }
  revalidatePath("/admin");
  revalidatePath("/admin/settings");
  revalidatePath("/dashboard");
  redirect("/admin/settings?account=saved");
}
