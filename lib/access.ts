import { currentAdvancedEnrollments } from "./program-membership";
import type { Enrollment, Student } from "./db/types";
import { getCurriculum, isModuleReleased } from "./curriculum";

export type ModuleEnrollmentState = "active" | "pending" | "suspended" | "none";

/** Waivers are access grants, not evidence of a cash payment. */
export function hasMinisterWaiver(enrollments: Enrollment[]): boolean {
  return enrollments.some((e) => e.provider === "minister-waiver" && e.product === "advanced" && e.status === "active" && !e.accessSuspendedAt);
}

function enrollmentCoversModule(enrollment: Enrollment, moduleSlug: string): boolean {
  return enrollment.product === "advanced" || enrollment.product === moduleSlug;
}

/** Enrollment coverage is distinct from access: pending tuition still reserves a student's plan. */
export function getModuleEnrollmentState(
  enrollments: Enrollment[],
  moduleSlug: string
): ModuleEnrollmentState {
  const matching = enrollments.filter((enrollment) =>
    enrollmentCoversModule(enrollment, moduleSlug)
  );

  if (
    matching.some(
      (enrollment) => enrollment.status === "active" && !enrollment.accessSuspendedAt
    )
  ) {
    return "active";
  }
  if (matching.some((enrollment) => enrollment.status === "pending")) return "pending";
  if (matching.some((enrollment) => enrollment.status === "active")) return "suspended";
  return "none";
}

/** Active enrollment coverage is independent of open study access. */
export function hasActiveAccess(enrollments: Enrollment[], moduleSlug: string): boolean {
  return getModuleEnrollmentState(enrollments, moduleSlug) === "active";
}

export type StudyAccount = Pick<Student, "id"> & Partial<Pick<Student, "role">>;

/** Hide duplicate checkout prompts when another active record already covers the product. */
export function pendingAdvancedTuition(enrollments: Enrollment[]): Enrollment[] {
  const plan = currentAdvancedEnrollments(enrollments);
  return plan.filter((e) => e.status === "pending" && !hasActiveAccess(plan, e.product));
}

/** Study eligibility never changes tuition, progress or grades. */
export function hasStudyAccess(
  student: StudyAccount | null,
  enrollments: Enrollment[],
  moduleSlug: string,
  now = new Date(),
): boolean {
  if (!student?.id) return false;
  if (hasActiveAccess(enrollments, moduleSlug)) return true;
  const [first, second] = getCurriculum().modules;
  if (second && moduleSlug === second.slug && isModuleReleased(second, now)) {
    if (student.role === "admin") return true;
    // Preserve explicit holds on this module or the full program.
    if (enrollments.some((e) => e.status === "active" && e.accessSuspendedAt && enrollmentCoversModule(e, moduleSlug))) return false;
    // Everyone admitted to Module 1 may begin Module 2, regardless of completion.
    return Boolean(first && hasStudyAccess(student, enrollments, first.slug, now));
  }
  return Boolean(first && moduleSlug === first.slug && isModuleReleased(first, now) &&
    currentAdvancedEnrollments(enrollments).some((e) => !e.accessSuspendedAt));
}

/** A place reserved at registration, still waiting on tuition. */
export function hasUnpaidEnrollment(enrollments: Enrollment[]): boolean {
  return enrollments.some((enrollment) => enrollment.status === "pending");
}

/**
 * True when nothing at all is unlocked and tuition is outstanding. Students who
 * registered before checkout existed land here and are sent to payment at login.
 */
export function mustPayBeforeStudying(enrollments: Enrollment[]): boolean {
  const advanced = currentAdvancedEnrollments(enrollments);
  return (
    hasUnpaidEnrollment(advanced) &&
    !advanced.some(
      (enrollment) => enrollment.status === "active" && !enrollment.accessSuspendedAt
    )
  );
}

/**
 * Where to send a signed-in student who reached material they have not paid for.
 * An existing student owing tuition needs the payment prompt, not the sign-up form.
 */
export function entitlementRedirectPath(enrollments: Enrollment[]): string {
  return hasUnpaidEnrollment(enrollments) ? "/dashboard?payment=required" : "/enroll";
}
