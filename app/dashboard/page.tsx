import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { signOut } from "@/app/login/actions";
import DeferredDetails from "@/components/DeferredDetails";
import Icon from "@/components/Icon";
import LearningModeBanner from "@/components/LearningModeBanner";
import ModuleOneUpdate, { ModuleOneDeadline } from "@/components/ModuleOneUpdate";
import PaymentPanel from "@/components/PaymentPanel";
import StudentWalkthrough from "@/components/StudentWalkthrough";
import { hasMinisterWaiver, pendingAdvancedTuition } from "@/lib/access";
import { currentStudent, isStaff } from "@/lib/auth";
import { getCourseStatuses, getLessonRows, getModuleStatuses } from "@/lib/content";
import { getCurriculum } from "@/lib/curriculum";
import { db } from "@/lib/db";
import { isCoursePreview } from "@/lib/learning-mode";
import { paidProgramCheckoutReady } from "@/lib/payments/stripe-client";

import { belongsToBelievers, currentAdvancedEnrollments } from "@/lib/program-membership";
import {
  buildStudentHub,
  CHOOSE_PROGRAM_ACTION,
  MODULE_STATE_LABELS,
  moduleStateExplanation,
  type AdvancedHub,
  type HubAction,
  type HubModule,
  type ModuleState,
} from "@/lib/student-hub";

import { beginStripeCheckout, changeOwnPassword } from "./actions";

export const metadata: Metadata = {
  title: "My studies",
  robots: { index: false, follow: false },
};

const passwordMessages: Record<string, { tone: "good" | "warn" | "bad"; text: string }> = {
  changed: { tone: "good", text: "Your password has been updated." },
  wrong: { tone: "bad", text: "That current password is not right. Nothing was changed." },
  same: { tone: "warn", text: "The new password matches your current one. Choose a different one." },
  invalid: {
    tone: "bad",
    text: "Check the form: the new password needs at least 10 characters and both new fields must match.",
  },
};

const paymentMessages: Record<string, { tone: "good" | "warn" | "bad"; text: string }> = {
  required: {
    tone: "warn",
    text: "Module 1 access includes Module 2, even if you have unfinished work. Modules 3–5 require payment, an approved scholarship or a waiver.",
  },
  success: {
    tone: "good",
    text: "Your enrollment was submitted securely. Stripe is confirming it now; access updates automatically after the signed confirmation arrives.",
  },
  processing: {
    tone: "warn",
    text: "Your Checkout Session is complete and payment confirmation is still processing. You do not need to pay again.",
  },
  cancelled: {
    tone: "warn",
    text: "Checkout was cancelled and no new access was granted. You can resume secure payment below.",
  },
  invalid: { tone: "bad", text: "That enrollment could not be opened for payment." },
  "promo-invalid": {
    tone: "bad",
    text: "That full-tuition promo code could not be applied. Check the spelling or ask KTI staff whether it is still active.",
  },
  unavailable: {
    tone: "bad",
    text: "Secure card payment is temporarily unavailable. Please try again or use the bank-transfer option below.",
  },
  "scholarship-submitted": {
    tone: "good",
    text: "Your scholarship application was submitted. The KingsWord team can now review it in the staff dashboard.",
  },
};

const accessMessages: Record<string, { tone: "good" | "warn" | "bad"; text: string }> = {
  "staff-required": {
    tone: "bad",
    text: "This account does not have Staff Operations access. Ask an administrator to assign it the Staff or Administrator role.",
  },
};

const ACTION_BUTTON: Record<HubAction["kind"], string> = {
  "start-lesson": "Start lesson",
  "resume-lesson": "Open lesson",
  assessment: "Open assessment",
  payment: "See payment options",
  release: "Preview the module",
  "awaiting-grading": "See submitted work",
  contact: "Email KTI",
  review: "Open the curriculum",
  "open-classes": "Open classes",
  "choose-program": "Browse programs",
  "bt-module": "Open the module",
  "bt-final": "Get the printable final assessment",
  pay: "Pay tuition",
  "wait-classes": "Read what you will study",
};

const BADGE_FOR_STATE: Record<ModuleState, string> = {
  completed: "done",
  available: "open",
  "awaiting-payment": "payment",
  scheduled: "scheduled",
  "in-preparation": "soon",
  "on-hold": "hold",
  "not-included": "soon",
};

function NextStep({ action, tour }: { action: HubAction; tour?: boolean }) {
  const external = action.href.startsWith("mailto:");
  const button = (
    <>
      {action.context ? action.label : ACTION_BUTTON[action.kind]} <Icon name="arrow-right" className="arrow" />
    </>
  );
  return (
    <div className="next-step" data-tour={tour ? "next-step" : undefined}>
      <div className="next-step-copy">
        <h3>{action.context ?? action.label}</h3>
        <p>{action.detail}</p>
      </div>
      {external || action.href.startsWith("#") ? (
        <a className="btn gold lg" href={action.href}>{button}</a>
      ) : (
        <Link className="btn gold lg" href={action.href}>{button}</Link>
      )}
    </div>
  );
}

function ModuleRow({ hub }: { hub: HubModule }) {
  const { module, state } = hub;
  const percent = hub.topics ? Math.round((hub.topicsDone / hub.topics) * 100) : 0;
  const open = state === "available" || state === "completed";
  return (
    <li className={`hub-module is-${state}`}>
      <div className="hub-module-head">
        <div>
          <p className="hub-module-number">Module {module.numeral} · {module.hours} program hours</p>
          <h4>{open ? <Link href={`/curriculum/${module.slug}`}>{module.short_title}</Link> : module.short_title}</h4>
        </div>
        <span className={`badge ${BADGE_FOR_STATE[state]}`}>{MODULE_STATE_LABELS[state]}</span>
      </div>
      {!open && <p className="hub-module-explain">{moduleStateExplanation(state, module)}</p>}
      {open || hub.topicsDone > 0 ? (
        <>
          <div className="hub-progress">
            <progress value={hub.topicsDone} max={hub.topics || 1} aria-label={`${module.short_title}: ${hub.topicsDone} of ${hub.topics} topics complete`} />
            <span className="num">{hub.topicsDone} of {hub.topics} topics · {percent}%</span>
          </div>
          <details className="hub-courses">
            <summary>Courses and assessment results <Icon name="chevron-right" className="disclosure-icon" /></summary>
            <ul>
              {hub.courses.map((course) => (
                <li key={course.courseSlug}>
                  <Link href={`/courses/${course.courseSlug}`}>{course.code} · {course.title}</Link>
                  <span className="num">{course.topicsDone}/{course.topics} topics</span>
                  <span className={`hub-result is-${course.assessment}`}>
                    {course.assessment === "passed" ? `Passed · ${course.score}%`
                      : course.assessment === "retry" ? `${course.score}% · retake needed`
                      : course.assessment === "pending-review" ? "Awaiting grading"
                      : course.assessment === "in-progress" ? "Assessment started"
                      : "Assessment not taken"}
                  </span>
                </li>
              ))}
            </ul>
          </details>
        </>
      ) : null}
    </li>
  );
}

function ResultsPanel({ hub }: { hub: AdvancedHub }) {
  const [latest, ...earlier] = hub.recentFeedback;
  if (!latest && !hub.pendingGrading.length) return null;
  return (
    <section className="hub-results" id="results" data-tour="results" aria-labelledby="results-title">
      <h3 id="results-title">Grading and feedback</h3>
      {latest && (
        <div className="hub-result-row">
          <Icon name={latest.assessment === "passed" ? "check-circle" : "alert"} />
          <div>
            <strong>{latest.code} · {latest.score}% · {latest.assessment === "passed" ? "Passed" : "Retake needed"}</strong>
            <p>{latest.title}</p>
            {latest.feedback && (
              <details className="hub-courses">
                <summary>Read feedback <Icon name="chevron-right" className="disclosure-icon" /></summary>
                <blockquote className="hub-feedback" style={{ whiteSpace: "pre-line" }}>{latest.feedback}</blockquote>
              </details>
            )}
            <Link href={`/courses/${latest.courseSlug}/assessment`}>{latest.assessment === "passed" ? "View assessment" : "Review and retake"}</Link>
          </div>
        </div>
      )}
      {earlier.length > 0 && (
        <details className="hub-courses">
          <summary>Earlier results ({earlier.length}) <Icon name="chevron-right" className="disclosure-icon" /></summary>
          <ul>
            {earlier.map((course) => (
              <li key={course.courseSlug}>
                <Link href={`/courses/${course.courseSlug}/assessment`}>{course.code} · {course.title}</Link>
                <span className="num">{course.score}% · {course.assessment === "passed" ? "Passed" : "Retake needed"}</span>
              </li>
            ))}
          </ul>
        </details>
      )}
      {hub.pendingGrading.length > 0 && (
        <details className="hub-courses" open={!latest}>
          <summary>Awaiting grading ({hub.pendingGrading.length}) <Icon name="chevron-right" className="disclosure-icon" /></summary>
          <ul>
            {hub.pendingGrading.map((course) => (
              <li key={course.courseSlug}><Link href={`/courses/${course.courseSlug}/assessment`}>{course.code} · {course.title}</Link></li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}

function ModuleList({ modules }: { modules: HubModule[] }) {
  const current = modules.filter((module) => module.state === "available" || module.topicsDone > 0);
  const remaining = modules.filter((module) => !current.includes(module));
  return (
    <>
      {current.length > 0 && (
        <ol className="hub-modules">{current.map((module) => <ModuleRow key={module.module.slug} hub={module} />)}</ol>
      )}
      {remaining.length > 0 && (
        <div className="hub-more">
          <details open={!current.length}>
            <summary>Module access and release dates <Icon name="chevron-right" className="disclosure-icon" /></summary>
            <ol className="hub-modules">{remaining.map((module) => <ModuleRow key={module.module.slug} hub={module} />)}</ol>
          </details>
        </div>
      )}
    </>
  );
}

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ access?: string; payment?: string; password?: string; program?: string }>;
}) {
  const params = await searchParams;
  const student = await currentStudent();
  if (!student) {
    const next = params.program ? `/dashboard?program=${encodeURIComponent(params.program)}` : "/dashboard";
    redirect(`/login?next=${encodeURIComponent(next)}`);
  }
  const staffPreview = await isCoursePreview(student);
  const nameParts = student.fullName.trim().split(/\s+/);
  const greetingName = /^(?:pastor )?godfrey ekhomu$/i.test(nameParts.join(" "))
    ? "Pastor Godfrey"
    : nameParts[0];

  const { access, payment, password, program: requestedProgram } = params;
  const { program, grading } = getCurriculum();
  const allEnrollments = await db.getEnrollmentsForStudent(student.id);
  const advancedEnrollments = currentAdvancedEnrollments(allEnrollments);
  const inAdvanced = advancedEnrollments.length > 0;

  // Only students in the Advanced Certificate need its progress, grades, and payment records.
  const [progress, assessments, scholarshipApplications, engagement] = inAdvanced
    ? await Promise.all([
      db.getProgress(student.id),
      db.getLatestAssessmentSubmissions(student.id),
      db.getScholarshipApplicationsForStudent(student.id),
      db.getCommunityEngagement(student.id),
    ])
    : [[], [], [], { posts: 0, credits: 0 }];
  const believersResults = belongsToBelievers(allEnrollments) ? await db.getBelieversResults(student.id) : [];

  const courseStatuses = inAdvanced ? getCourseStatuses() : [];
  const courseReady = new Set(courseStatuses.filter((status) => status.complete).map((status) => status.course.slug));
  const lessonTitles = new Map<string, string>();
  for (const status of courseStatuses.filter((s) => s.available)) {
    for (const row of getLessonRows(status.module, status.course)) lessonTitles.set(row.id, row.title);
  }

  const programs = buildStudentHub({
    student,
    enrollments: allEnrollments,
    progress,
    assessments,
    scholarships: scholarshipApplications,
    courseReady,
    lessonTitles,
    passMark: grading.pass_mark,
    contactEmail: program.contact.email,
    believersResults,
  });
  const keyOf = (item: (typeof programs)[number]) => (item.kind === "paid" ? item.key : item.kind);
  const selected = programs.find((item) => keyOf(item) === requestedProgram);
  const shown = selected ? [selected] : programs;

  const ministerWaiver = hasMinisterWaiver(advancedEnrollments);
  const pending = ministerWaiver ? [] : pendingAdvancedTuition(advancedEnrollments);
  const paymentMessage = ministerWaiver
    ? { tone: "good", text: "Your ordained-minister tuition waiver is active for the full program. No tuition payment is required. Please do not use any older checkout links; contact kti@kingsword.org if you have already paid." }
    : payment ? paymentMessages[payment] ?? null : null;
  const passwordMessage = password ? passwordMessages[password] : null;
  const accessMessage = access ? accessMessages[access] : null;
  const multiple = programs.length > 1;
  const canStartFoundations = (item: AdvancedHub) => item.modules.some((m) => m.module.number === 2 && m.state === "available");
  const statusOf = (item: (typeof programs)[number]) =>
    item.kind === "believers" ? (item.completed === 7 ? "All 7 modules complete" : `${item.completed} of 7 modules complete`)
      : item.kind === "paid" ? item.statusLabel
        : item.enrollmentStatus === "active" ? `Enrolled · ${item.planLabel}` : item.enrollmentStatus === "pending" ? "Study access" : "Access on hold";
  const nameOf = (item: (typeof programs)[number]) => (item.kind === "advanced" ? "Advanced Certificate in Biblical Studies" : item.title);

  return (
    <main id="main-content" tabIndex={-1} className="hub">
      <header className="band hub-head">
        <div className="wrap">
          <h1>Welcome, {greetingName}</h1>
          {multiple ? (
            <nav className="hub-programs" aria-label="Switch program" data-tour="programs">
              <Link href="/dashboard" className="hub-program-chip" aria-current={!selected ? "page" : undefined}>All my programs</Link>
              {programs.map((item) => {
                const current = item === selected;
                return (
                  <Link key={keyOf(item)} href={`/dashboard?program=${keyOf(item)}`} className="hub-program-chip" aria-current={current ? "page" : undefined} scroll={false}>
                    <span>{nameOf(item)}</span>
                    <small>{statusOf(item)}</small>
                  </Link>
                );
              })}
            </nav>
          ) : null}
        </div>
      </header>

      <div className="wrap hub-body">
        <LearningModeBanner student={student} preview={staffPreview} />
        {accessMessage ? <div className={`notice ${accessMessage.tone}`} role="alert">{accessMessage.text}</div> : null}
        {passwordMessage ? <div className={`notice ${passwordMessage.tone}`} role="status">{passwordMessage.text}</div> : null}
        {isStaff(student) ? (
          <Link href="/admin" className="staff-entry">
            <span className="staff-entry-label">{student.role === "admin" ? "Administrator" : "Staff"} access</span>
            <strong>Open staff operations</strong>
          </Link>
        ) : null}

        {student.role === "admin" && (staffPreview || !inAdvanced) ? (
          <Link className="btn primary" href="/curriculum/02-biblical-foundations">Open Module 2 · Biblical Foundations</Link>
        ) : null}
        {staffPreview ? (
          <section className="hub-program" aria-labelledby="preview-title">
            <details className="hub-courses">
              <summary id="preview-title">Preview Advanced Certificate courses <Icon name="chevron-right" className="disclosure-icon" /></summary>
              <p className="hint">Previewing a course keeps your student progress and grades separate.</p>
              <ul className="hub-preview-list">
                {getModuleStatuses().map(({ module, coursesComplete }) => (
                  <li key={module.slug}>
                    <span>Module {module.numeral} · {module.short_title}</span>
                    <Link href={`/curriculum/${module.slug}`}>{coursesComplete > 0 ? "Preview courses →" : "View module overview →"}</Link>
                  </li>
                ))}
              </ul>
            </details>
          </section>
        ) : null}

        {!programs.length && !staffPreview && student.role !== "admin" ? (
          <section className="hub-program hub-empty" aria-labelledby="empty-title">
            <h2 id="empty-title">You have not joined a program yet</h2>
            <NextStep action={CHOOSE_PROGRAM_ACTION} tour />
          </section>
        ) : null}

        {shown.map((item, index) => item.kind === "paid" ? (
          <section key={item.key} id={`program-${item.key}`} className="hub-program" aria-labelledby={`title-${item.key}`}>
            <div className="hub-program-head">
              <h2 id={`title-${item.key}`}>{item.title}</h2>
              <span className={`badge ${item.status === "payment-due" ? "payment" : item.status === "on-hold" ? "hold" : "open"}`}>{item.statusLabel}</span>
            </div>
            {payment === "unavailable" ? (
              <div className="notice bad" role="status">Card payment is temporarily unavailable. Nothing was charged. Please try again shortly, or email kti@kingsword.org.</div>
            ) : payment && paymentMessages[payment] ? <div className={`notice ${paymentMessages[payment].tone}`} role="status">{paymentMessages[payment].text}</div> : null}
            {item.status === "payment-due" ? (
              <div className="next-step" id={`pay-${item.key}`} data-tour={index === 0 ? "next-step" : undefined}>
                <div className="next-step-copy">
                  <h3>Tuition due · US${item.price} one-time</h3>
                  <p>{item.next.detail}</p>
                </div>
                {paidProgramCheckoutReady(item.key) ? (
                  <form action={beginStripeCheckout}>
                    <input type="hidden" name="enrollmentId" value={item.enrollmentId} />
                    <button type="submit" className="btn gold lg">Pay US${item.price} <Icon name="arrow-right" className="arrow" /></button>
                  </form>
                ) : item.key === "basic-certificates" ? (
                  <Link className="btn gold lg" href="/programs/basic-certificates">Choose one track instead</Link>
                ) : (
                  <p className="next-step-note">Online payment for this program opens soon. Email kti@kingsword.org to pay another way.</p>
                )}
              </div>
            ) : (
              <NextStep action={{ ...item.next, context: item.status === "enrolled" ? "Classes coming soon" : undefined }} tour={index === 0} />
            )}
            {item.covers ? (
              <section aria-labelledby={`covers-${item.key}`} data-tour="modules">
                <h3 id={`covers-${item.key}`}>Your pass covers all six tracks</h3>
                <ul className="covered-list">
                  {item.covers.map((track) => <li key={track.href}><Icon name="check-circle" /><Link href={track.href}>{track.name}</Link></li>)}
                </ul>
                <p className="hint">You won’t be asked to pay for any of these tracks again.</p>
              </section>
            ) : null}
          </section>
        ) : item.kind === "believers" ? (
          <section key="believers" id="program-believers" className="hub-program" aria-labelledby="believers-title">
            <div className="hub-program-head">
              <h2 id="believers-title">Believers Training</h2>
              <span className="badge open">{item.completed} of 7 modules</span>
            </div>
            <NextStep action={item.next} tour={index === 0} />
            <details className="hub-courses" data-tour="believers-path">
              <summary>View all seven modules <Icon name="chevron-right" className="disclosure-icon" /></summary>
              <ol className="bt-modules">
                {item.modules.map((m) => (
                  <li key={m.slug} className={`is-${m.state}`}>
                    <span className="num">{m.number}</span>
                    <span className="bt-module-main">
                      {m.state === "locked" ? <span className="bt-module-title">{m.title}</span> : <Link className="bt-module-title" href={m.href}>{m.title}</Link>}
                      <span className="bt-module-state">
                        {m.state === "completed" ? <>Assessment submitted · {m.score}/15 · <Link href={`${m.href}/assessment`}>Review answers</Link></>
                          : m.state === "next" ? "Up next: 10 lessons, then a 15-question assessment"
                          : `Unlocks after the Module ${m.number - 1} assessment`}
                      </span>
                    </span>
                  </li>
                ))}
              </ol>
            </details>
            <p className="hint">Studying with your church? <Link href="/programs/believers-training/assessment" data-tour="believers-assessment">Download the printable 50-question final assessment</Link>.</p>
          </section>
        ) : (
          <section key="advanced" id="program-advanced" className="hub-program" aria-labelledby="advanced-title">
            <div className="hub-program-head">
              <div>
                <h2 id="advanced-title">{item.title}</h2>
                <p className="hub-plan">{item.planLabel}{item.fundingLabel ? ` · ${item.fundingLabel}` : ""}</p>
              </div>
              <span className={`badge ${item.enrollmentStatus === "suspended" ? "hold" : "open"}`}>
                {item.enrollmentStatus === "active" ? "Enrolled" : item.enrollmentStatus === "pending" ? "Study access" : "Access on hold"}
              </span>
            </div>
            <NextStep action={item.next} tour={index === 0 || !multiple} />
            {!staffPreview && canStartFoundations(item) ? (
              <div className="notice good">
                <Link className="btn primary sm" href="/curriculum/02-biblical-foundations">Open Module 2 · Biblical Foundations</Link>
                <p>You can start now and return to any unfinished Module 1 work later.</p>
              </div>
            ) : null}
            {item.modules.some((m) => m.module.number === 1 && m.state === "available") ? <ModuleOneDeadline /> : null}
            <ResultsPanel hub={item} />

            <div className="hub-grid">
              <section aria-labelledby="modules-title" data-tour="modules">
                <h3 id="modules-title">Your modules</h3>
                <ModuleList modules={item.modules} />
                {item.modules.length < getCurriculum().modules.length ? (
                  <p className="hint"><a href={`mailto:${program.contact.email}?subject=${encodeURIComponent("Add a KTI certificate")}`}>Ask KTI about adding another</a>.</p>
                ) : null}
              </section>
              <aside className="hub-aside">
                <section className="hub-side-card hub-video" aria-labelledby="weekly-video-title" data-tour="weekly-video">
                  <h3 id="weekly-video-title">Student video update</h3>
                  <p className="hint"><time dateTime="2026-11-18">November 18, 2026</time> · Dr. Kay Ijisesan</p>
                  <video controls playsInline preload="none" poster="/assets/kti-student-update-2026-11-18-poster.jpg" width={816} height={540} aria-labelledby="weekly-video-title">
                    <source src="/assets/kti-student-update-2026-11-18.mp4" type="video/mp4" />
                  </video>
                  <p><a href="/assets/kti-student-update-2026-11-18.mp4">Open the video in a new page</a></p>
                </section>
                <section className="hub-side-card" aria-labelledby="community-title" data-tour="community">
                  <h3 id="community-title">Community groups</h3>
                  <p>{engagement.posts} {engagement.posts === 1 ? "contribution" : "contributions"} · {engagement.credits} engagement {engagement.credits === 1 ? "credit" : "credits"}</p>
                  <Link className="btn quiet" href="/community"><Icon name="message" /> Open community groups</Link>
                </section>
              </aside>
            </div>

            {pending.length && !staffPreview ? (
              <PaymentPanel student={student} pending={pending} scholarshipApplications={scholarshipApplications} paymentMessage={paymentMessage} />
            ) : paymentMessage ? (
              <div className={`notice ${paymentMessage.tone}`} role="status">{paymentMessage.text}</div>
            ) : null}

            <div className="hub-more">
              <details>
                <summary>How you are graded <Icon name="chevron-right" className="disclosure-icon" /></summary>
                <p>You need <strong>{grading.pass_mark}%</strong> to pass. Each course assessment has Section A (40 points, marked instantly) and written work (60 points, graded by your instructor).</p>
                <div className="tablewrap">
                  <table>
                    <thead><tr><th>Component</th><th>Weight</th></tr></thead>
                    <tbody>
                      {grading.components.map((c) => <tr key={c.name}><td>{c.name}</td><td>{c.weight}%</td></tr>)}
                      <tr><td><strong>Pass mark</strong></td><td><strong>{grading.pass_mark}%</strong></td></tr>
                    </tbody>
                  </table>
                </div>
                <p className="hint">Grade scale: {grading.scale.map((s) => `${s.grade} ${s.range}`).join(" · ")}</p>
              </details>
              <DeferredDetails summary={<>Messages from Dr. Kay <Icon name="chevron-right" className="disclosure-icon" /></>}>
                {program.welcome_video?.url ? (
                  <section className="module-update" aria-labelledby="welcome-video-title">
                    <h2 id="welcome-video-title">{program.welcome_video.title}</h2>
                    <video src={program.welcome_video.url} poster={program.welcome_video.poster ?? undefined} controls playsInline preload="none" aria-label={program.welcome_video.title ?? "Welcome video"} />
                  </section>
                ) : null}
                {item.modules.some((m) => m.module.number === 1 && (m.state === "available" || m.state === "completed")) ? <ModuleOneUpdate /> : null}
              </DeferredDetails>
              <p className="hint">New to KTI? <a href="/student-guide.pdf" target="_blank" rel="noopener noreferrer">Read the student quick-start guide (PDF)</a>.</p>
            </div>
          </section>
        ))}

        {programs.length ? <StudentWalkthrough /> : null}

        <section className="hub-account" id="password" aria-labelledby="account-title">
          <h2 id="account-title">Your account</h2>
          <p>{student.email}</p>
          {(programs.length > 0 || staffPreview) && <Link href="/programs">Browse all KTI programs</Link>}
          <details open={Boolean(passwordMessage)}>
            <summary>Change your password <Icon name="chevron-right" className="disclosure-icon" /></summary>
            <p>Choose something only you know, at least 10 characters. You will be asked to sign in again after the change, and previous sessions will be signed out.</p>
            <form action={changeOwnPassword} className="password-form">
              <div className="field">
                <label htmlFor="currentPassword">Current password</label>
                <input id="currentPassword" name="currentPassword" type="password" autoComplete="current-password" required />
              </div>
              <div className="field">
                <label htmlFor="newPassword">New password</label>
                <input id="newPassword" name="newPassword" type="password" autoComplete="new-password" minLength={10} required />
              </div>
              <div className="field">
                <label htmlFor="confirmPassword">Confirm new password</label>
                <input id="confirmPassword" name="confirmPassword" type="password" autoComplete="new-password" minLength={10} required />
              </div>
              <button type="submit" className="btn quiet">Update password</button>
            </form>
          </details>
          <form action={signOut}>
            <button type="submit" className="btn">Sign out</button>
          </form>
        </section>
      </div>
    </main>
  );
}
