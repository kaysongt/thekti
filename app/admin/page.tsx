import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import AdminNav from "@/components/AdminNav";
import { currentStudent, isStaff } from "@/lib/auth";
import { getCurriculum } from "@/lib/curriculum";
import { BELIEVERS } from "@/lib/program-membership";
import { enrollmentProgram } from "@/lib/admin-programs";
import { getProgram, programOffer, PROGRAMS } from "@/lib/programs";
import { db } from "@/lib/db";
import { paymentEvidenceLabel } from "@/lib/registration-groups";
import { staffLoginPath, STAFF_ACCESS_REQUIRED_PATH } from "@/lib/login-redirect";
import {
  listLatestStripePaymentAttempts,
} from "@/lib/payments/stripe-store";
import { listLatestPaymentReminders } from "@/lib/reminders/payment-reminder-store";

import {
  activateEnrollment,
  moderateCommunityPost,
  resetStudentPassword,
  setStudentRole,
} from "./actions";

export const metadata: Metadata = {
  title: "Staff operations",
  robots: { index: false, follow: false },
};

// The summary chips double as the filter control, so the list and the counts
// are driven by one definition rather than drifting apart.
const REGISTRATION_FILTERS = [
  { key: "all", label: "Total" },
  { key: "pending", label: "Awaiting payment" },
  { key: "active", label: "Active" },
  { key: "review", label: "Payment review" },
  { key: "suspended", label: "Access suspended" },
] as const;

function matchesQuery(haystack: string[], needle: string): boolean {
  if (!needle) return true;
  const term = needle.toLowerCase();
  return haystack.some((value) => value.toLowerCase().includes(term));
}

const roleMessages: Record<string, { tone: "good" | "warn" | "bad"; text: string }> = {
  done: { tone: "good", text: "Access level updated. It applies the next time they load a page." },
  self: {
    tone: "warn",
    text: "You cannot change your own access level. Ask the other administrator to do it.",
  },
  last: {
    tone: "bad",
    text: "That is the last administrator. Promote someone else first, or nobody can reach this page.",
  },
  nochange: { tone: "warn", text: "That account already has this access level." },
  missing: { tone: "bad", text: "That account no longer exists." },
  invalid: { tone: "bad", text: "Choose one of student, staff, or administrator." },
};

const resetMessages: Record<string, { tone: "good" | "warn" | "bad"; text: string }> = {
  done: {
    tone: "good",
    text: "Password updated. Pass it to the student directly — nothing was emailed.",
  },
  invalid: { tone: "bad", text: "A new password needs at least 10 characters." },
  missing: { tone: "bad", text: "That account no longer exists." },
};

const registrationDate = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "America/Chicago",
  timeZoneName: "short",
});

function tuition(amount: number, currency: string): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(amount);
}

const reminderStatusLabels = {
  sending: "Reminder queued",
  sent: "Reminder sent",
  failed: "Reminder delivery failed",
} as const;

const reminderMilestoneLabels: Record<string, string> = {
  "21-days": "21-day reminder",
  "7-days": "7-day reminder",
  "1-day": "1-day reminder",
  started: "Opening-day reminder",
};

const rowsPerPage = 12;

function listingPage(value: string | undefined, count: number) {
  const total = Math.max(1, Math.ceil(count / rowsPerPage));
  const requested = Number(value);
  const current = Number.isSafeInteger(requested) ? Math.min(total, Math.max(1, requested)) : 1;
  const start = (current - 1) * rowsPerPage;
  return { current, total, start, end: start + rowsPerPage };
}

function PageLinks({ label, page, href }: {
  label: string;
  page: ReturnType<typeof listingPage>;
  href: (page: number) => string;
}) {
  if (page.total === 1) return null;
  return (
    <nav className="admin-pagination" aria-label={label}>
      {page.current > 1 && <Link className="btn quiet sm" href={href(page.current - 1)}>Previous</Link>}
      <span>Page {page.current} of {page.total}</span>
      {page.current < page.total && <Link className="btn quiet sm" href={href(page.current + 1)}>Next</Link>}
    </nav>
  );
}

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ reset?: string; role?: string; q?: string; status?: string; program?: string; page?: string; account?: string; accountPage?: string }>;
}) {
  const staff = await currentStudent();
  if (!staff) redirect(staffLoginPath("/admin"));
  if (!isStaff(staff)) redirect(STAFF_ACCESS_REQUIRED_PATH);

  const isAdministrator = staff.role === "admin";
  const { reset, role, q, status, program, page, account, accountPage } = await searchParams;
  const query = (q ?? "").trim();
  const activeStatus = REGISTRATION_FILTERS.some((f) => f.key === status) ? status! : "all";
  const resetMessage = reset ? resetMessages[reset] : null;
  const roleMessage = role ? roleMessages[role] : null;

  const [registrations, pendingScholarships, assessments, posts, team, students] =
    await Promise.all([
    db.listEnrollments(),
    db.countPendingScholarshipApplications(),
    db.listPendingAssessments(),
    db.listRecentCommunityPosts(),
    db.listStaff(),
    db.listStudents(),
  ]);
  const moduleNames = new Map(
    getCurriculum().modules.map((module) => [module.slug, module.short_title])
  );
  function programTitle(product: string) {
    if (product === "advanced") return getProgram("advanced").title;
    if (product === BELIEVERS) return getProgram("believers").title;
    return programOffer(product)?.title ?? moduleNames.get(product) ?? product;
  }
  const enrollmentIds = registrations.map((enrollment) => enrollment.id);
  const [paymentAttempts, paymentReminders] = await Promise.all([
    listLatestStripePaymentAttempts(enrollmentIds),
    listLatestPaymentReminders(enrollmentIds),
  ]);
  const registrationCounts = {
    pending: registrations.filter((item) => item.status === "pending").length,
    active: registrations.filter(
      (item) => item.status === "active" && !item.accessSuspendedAt
    ).length,
    suspended: registrations.filter((item) => Boolean(item.accessSuspendedAt)).length,
    stripeReview: [...paymentAttempts.values()].filter((attempt) => attempt.needsReview).length,
  };

  const selectedProgram = PROGRAMS.find(p => p.key === program);
  const visibleRegistrations = registrations.filter((enrollment) => {
    const attempt = paymentAttempts.get(enrollment.id);
    const statusOk =
      activeStatus === "all" ||
      (activeStatus === "pending" && enrollment.status === "pending") ||
      (activeStatus === "active" && enrollment.status === "active" && !enrollment.accessSuspendedAt) ||
      (activeStatus === "suspended" && Boolean(enrollment.accessSuspendedAt)) ||
      (activeStatus === "review" && Boolean(attempt?.needsReview));
    return (
      (!selectedProgram || enrollmentProgram(enrollment.product) === selectedProgram.key) && statusOk &&
      matchesQuery([enrollment.student.fullName, enrollment.student.email, enrollment.student.country], query)
    );
  });
  const accountQuery = (account ?? "").trim();
  const visibleAccounts = students.filter((student) =>
    matchesQuery([student.fullName, student.email, student.role], accountQuery)
  );
  const registrationPage = listingPage(page, visibleRegistrations.length);
  const peoplePage = listingPage(accountPage, visibleAccounts.length);

  function listingUrl(section: "registrations" | "students", pageNumber: number, status = activeStatus) {
    const params = new URLSearchParams();
    if (query) params.set("q", query);
    if (selectedProgram) params.set("program", selectedProgram.key);
    if (status !== "all") params.set("status", status);
    if (accountQuery) params.set("account", accountQuery);
    const registrationNumber = section === "registrations" ? pageNumber : registrationPage.current;
    const peopleNumber = section === "students" ? pageNumber : peoplePage.current;
    if (section === "registrations" || registrationNumber > 1) params.set("page", String(registrationNumber));
    if (section === "students" || peopleNumber > 1) params.set("accountPage", String(peopleNumber));
    return `/admin${params.size ? `?${params}` : ""}#${section}`;
  }

  const filtered = activeStatus !== "all" || query !== "" || Boolean(selectedProgram);

  // Money, which the card list alone never added up. It matters more now that a
  // promotion code can clear a whole tuition: "active" no longer implies "paid",
  // so collected, discounted, and outstanding are tracked apart.
  const money = registrations.reduce(
    (totals, enrollment) => {
      const attempt = paymentAttempts.get(enrollment.id);
      const listMinor = enrollment.amount * 100;
      const discountMinor = enrollment.provider === "scholarship" ? listMinor : Math.min(listMinor, attempt?.discountAmountMinor ?? 0);
      if (enrollment.status === "active") {
        totals.collectedMinor += Math.max(0, listMinor - discountMinor);
        totals.discountedMinor += discountMinor;
        if (discountMinor >= listMinor) totals.freeSeats += 1;
      } else if (enrollment.status === "pending") {
        totals.outstandingMinor += listMinor;
      }
      return totals;
    },
    { collectedMinor: 0, discountedMinor: 0, outstandingMinor: 0, freeSeats: 0 }
  );

  // Which codes are actually being used, and how many times.
  const promotionUse = new Map<string, number>();
  for (const enrollment of registrations) {
    const code = paymentAttempts.get(enrollment.id)?.promotionCode;
    if (code && enrollment.status === "active") promotionUse.set(code, (promotionUse.get(code) ?? 0) + 1);
  }
  const promotionRows = [...promotionUse.entries()].sort((a, b) => b[1] - a[1]);


  return (
    <main className="shell admin-shell" id="main-content" tabIndex={-1}>
      <header className="pagehead">
        <h1>Staff operations</h1>
      </header>

      <AdminNav pendingScholarshipCount={pendingScholarships} pendingGradingCount={assessments.length} />

      <section className="admin-section"><h2>Programs</h2>
        <div className="program-desk">{PROGRAMS.map(p => <article key={p.key}><h3>{p.linkLabel}</h3>
          <Link href={`/admin/progress?program=${p.key}`}>Student progress</Link>
          <Link href={`/admin?program=${p.key}#registrations`}>Registrations</Link>
          <Link href={p.href}>View program</Link>
          {isAdministrator && p.key === "advanced" ? <Link href="/curriculum/02-biblical-foundations">Open Module 2 · Biblical Foundations</Link> : null}
        </article>)}</div></section>
      <nav className="admin-overview-grid" id="assessments" aria-label="Grading and scholarships" style={{ scrollMarginTop: 90 }}>
        <Link className="admin-overview-card" href="/admin/grading">
          <strong>Grading queue</strong>
          <small>{assessments.length} awaiting review</small>
        </Link>
        <Link className="admin-overview-card" href="/admin/grading/results">
          <strong>Completed grades</strong>
          <small>Find scores and instructor feedback</small>
        </Link>
        <Link className="admin-overview-card" href="/admin/scholarships?status=pending">
          <strong>Scholarships</strong>
          <small>{pendingScholarships} awaiting review</small>
        </Link>
      </nav>

      <section className="admin-section" id="registrations" style={{ scrollMarginTop: 90 }}>
        <div className="admin-section-head admin-export-head">
          <div>
            <h2>Student registrations</h2>
            <p>Enrollments, newest first. <Link href="/admin/registrations">View registration groups</Link></p>
          </div>
          <a className="btn" href="/admin/registrations/export">
            Export all accounts (CSV)
          </a>
        </div>
        <details className="learning-course" open={Boolean(selectedProgram) || page !== undefined || q !== undefined || status !== undefined}>
          <summary>Find a registration or manage payments ({registrations.length})</summary>
          <details className="learning-course">
            <summary>Tuition totals and promotion codes</summary>
            <dl className="admin-money-summary" aria-label="Tuition totals">
              <div>
                <dt>Activated tuition value</dt>
                <dd>{tuition(money.collectedMinor / 100, "USD")}</dd>
                <small>After scholarships and discounts. Confirm receipts against bank records.</small>
              </div>
              <div>
                <dt>Scholarships & discounts</dt>
                <dd>{tuition(money.discountedMinor / 100, "USD")}</dd>
                <small>
                  {money.freeSeats} {money.freeSeats === 1 ? "seat" : "seats"} fully free
                </small>
              </div>
              <div>
                <dt>Outstanding</dt>
                <dd>{tuition(money.outstandingMinor / 100, "USD")}</dd>
                <small>Reserved but not yet paid</small>
              </div>
            </dl>
            {promotionRows.length ? (
              <div className="admin-promo-usage" aria-label="Promotion code use">
                <span className="admin-promo-label">Codes redeemed</span>
                {promotionRows.map(([code, count]) => (
                  <span className="admin-promo-chip" key={code}>
                    <strong>{code}</strong> &times;{count}
                  </span>
                ))}
              </div>
            ) : null}
          </details>
          <div className="admin-registration-summary" aria-label="Filter registrations">
            {REGISTRATION_FILTERS.map((filter) => {
              const count =
                filter.key === "all"
                  ? registrations.length
                  : filter.key === "pending"
                    ? registrationCounts.pending
                    : filter.key === "active"
                      ? registrationCounts.active
                      : filter.key === "review"
                        ? registrationCounts.stripeReview
                        : registrationCounts.suspended;
              return (
                <Link
                  key={filter.key}
                  href={listingUrl("registrations", 1, filter.key)}
                  className={filter.key === activeStatus ? "is-active" : undefined}
                  aria-current={filter.key === activeStatus ? "true" : undefined}
                >
                  <strong>{count}</strong> {filter.label}
                </Link>
              );
            })}
          </div>

          <form className="admin-search" method="get" action="/admin#registrations" role="search" aria-label="Registrations">
            <label>Program<select name="program" defaultValue={selectedProgram?.key ?? ""}><option value="">All programs</option>{PROGRAMS.map(p => <option key={p.key} value={p.key}>{p.linkLabel}</option>)}</select></label>
            {accountQuery && <input type="hidden" name="account" value={accountQuery} />}
            {peoplePage.current > 1 && <input type="hidden" name="accountPage" value={peoplePage.current} />}
            {activeStatus !== "all" ? <input type="hidden" name="status" value={activeStatus} /> : null}
            <label className="sr-only" htmlFor="registrant-search">
              Search registrants by name, email, or country
            </label>
            <input
              id="registrant-search"
              name="q"
              type="search"
              defaultValue={query}
              placeholder="Search name, email, or country"
            />
            <button type="submit" className="btn quiet sm">
              Search
            </button>
            {filtered ? (
              <Link href="/admin?page=1#registrations" className="admin-search-clear">
                Clear
              </Link>
            ) : null}
          </form>

          {filtered ? (
            <p className="admin-filter-note">
              {visibleRegistrations.length} of {registrations.length} registrations
              {query ? ` matching "${query}"` : ""}
              {activeStatus !== "all"
                ? ` in ${REGISTRATION_FILTERS.find((f) => f.key === activeStatus)?.label.toLowerCase()}`
                : ""}
              .
            </p>
          ) : null}
          {visibleRegistrations.length ? (
            <div className="admin-list">
              {visibleRegistrations.slice(registrationPage.start, registrationPage.end).map((enrollment) => {
                const paymentAttempt = paymentAttempts.get(enrollment.id);
                const paymentReminder = paymentReminders.get(enrollment.id);
                return (
                  <details className="learning-course" key={enrollment.id}>
                    <summary>
                      {enrollment.student.fullName} · {programTitle(enrollment.product)}
                      <span>
                        {enrollment.accessSuspendedAt ? "Access suspended" : enrollment.status === "pending" ? "Awaiting payment" : enrollment.status}
                        {paymentAttempt?.needsReview && " · Payment review required"}
                      </span>
                    </summary>
                    <div className="admin-card admin-registration-card">
                      <div className="admin-registration-person">
                        <p>
                          <a href={`mailto:${enrollment.student.email}`}>{enrollment.student.email}</a>
                          <span aria-hidden="true"> &middot; </span>
                          {enrollment.student.country}
                        </p>
                        <dl className="admin-registration-meta">
                          <div>
                            <dt>Registration</dt>
                            <dd>
                              <time dateTime={enrollment.createdAt}>
                                {registrationDate.format(new Date(enrollment.createdAt))}
                              </time>
                            </dd>
                          </div>
                          {enrollment.plan === "advanced" && (
                            <div>
                              <dt>Plan</dt>
                              <dd>Full program · all five certificates</dd>
                            </div>
                          )}
                          <div>
                            <dt>Tuition</dt>
                            <dd>{tuition(enrollment.amount, enrollment.currency)}</dd>
                          </div>
                          {paymentAttempt?.discountAmountMinor ? (
                            <div>
                              <dt>Promotion</dt>
                              <dd>
                                &minus;{tuition(paymentAttempt.discountAmountMinor / 100, enrollment.currency)}
                                {paymentAttempt.promotionCode ? ` · ${paymentAttempt.promotionCode}` : ""}
                              </dd>
                            </div>
                          ) : null}
                          <div>
                            <dt>Online payment</dt>
                            <dd>
                              {paymentAttempt
                                ? paymentEvidenceLabel({ ...paymentAttempt, currency: enrollment.currency })
                                : "No Stripe attempt"}
                            </dd>
                          </div>
                        </dl>
                      </div>
                      {enrollment.status === "pending" ? (
                        <div className="admin-payment-column">
                          {paymentAttempt ? (
                            <div className={`admin-stripe-state${paymentAttempt.needsReview ? " review" : ""}`}>
                              <span>{paymentEvidenceLabel({ ...paymentAttempt, currency: enrollment.currency })}</span>
                              {paymentAttempt.needsReview ? (
                                <small>{paymentAttempt.reviewReason ?? "Staff review required."}</small>
                              ) : null}
                            </div>
                          ) : null}
                          {paymentReminder ? (
                            <div className={`admin-reminder-state ${paymentReminder.status}`}>
                              <span>{reminderStatusLabels[paymentReminder.status]}</span>
                              <small>
                                {reminderMilestoneLabels[paymentReminder.milestone] ?? paymentReminder.milestone}
                                {paymentReminder.sentAt
                                  ? ` · ${registrationDate.format(new Date(paymentReminder.sentAt))}`
                                  : paymentReminder.status === "failed"
                                    ? ` · ${paymentReminder.attempts} attempts`
                                    : ""}
                              </small>
                            </div>
                          ) : null}
                          <form action={activateEnrollment} className="admin-inline-form">
                            <input type="hidden" name="enrollmentId" value={enrollment.id} />
                            <label>
                              Bank payment or invoice reference
                              <input name="paymentReference" required minLength={3} maxLength={120} />
                            </label>
                            <button className="btn primary" type="submit">Activate manual payment</button>
                          </form>
                        </div>
                      ) : (
                        <div className="admin-registration-payment">
                          <span>
                            {enrollment.status === "active" ? "Access activated" : "Enrollment closed"}
                          </span>
                          <strong>{enrollment.providerRef ?? "No payment reference recorded"}</strong>
                          {enrollment.provider ? <small>Recorded via {enrollment.provider}</small> : null}
                          {paymentAttempt ? (
                            <small>
                              Stripe: {paymentEvidenceLabel({ ...paymentAttempt, currency: enrollment.currency })}
                              {paymentAttempt.needsReview
                                ? ` · ${paymentAttempt.reviewReason ?? "Staff review required."}`
                                : ""}
                            </small>
                          ) : null}
                        </div>
                      )}
                    </div>
                  </details>
                );
              })}
            </div>
          ) : (
            <p className="admin-empty">
              {filtered ? "No registrant matches this filter." : "No student has registered yet."}
            </p>
          )}
          <PageLinks label="Registration pages" page={registrationPage} href={(n) => listingUrl("registrations", n)} />
        </details>
      </section>

      <details className="learning-course">
        <summary>Community moderation ({posts.length} recent posts)</summary>
        {!posts.length && <p className="admin-empty">No recent posts to review.</p>}
        <div className="admin-list">
          {posts.map((post) => (
            <article className="admin-card" key={post.id}>
              <div>
                <strong>{post.student.fullName}</strong>
                <p>{post.moduleSlug}{post.lessonId ? ` · Lesson ${post.lessonId}` : " · General discussion"} · {post.body}</p>
              </div>
              <form action={moderateCommunityPost} className="admin-inline-form">
                <input type="hidden" name="postId" value={post.id} />
                <label>
                  Extra credits
                  <input name="engagementCredits" type="number" min="0" max="10" defaultValue={post.engagementCredits} />
                </label>
                <label className="admin-check">
                  <input name="hidden" type="checkbox" value="yes" /> Hide post
                </label>
                <button className="btn" type="submit">Save review</button>
              </form>
            </article>
          ))}
        </div>
      </details>

      <details className="learning-course" id="students" style={{ scrollMarginTop: 90 }} open={Boolean(resetMessage || roleMessage) || account !== undefined || accountPage !== undefined}>
        <summary>Account directory ({students.length})</summary>
        <form method="get" action="/admin#students" className="admin-search" role="search" aria-label="Accounts">
          {selectedProgram && <input type="hidden" name="program" value={selectedProgram.key} />}
          {query && <input type="hidden" name="q" value={query} />}
          {activeStatus !== "all" && <input type="hidden" name="status" value={activeStatus} />}
          {registrationPage.current > 1 && <input type="hidden" name="page" value={registrationPage.current} />}
          <label className="sr-only" htmlFor="account-search">Find an account by name, email or role</label>
          <input id="account-search" type="search" name="account" defaultValue={accountQuery} placeholder="Search name, email or role" />
          <button type="submit" className="btn quiet sm">Search accounts</button>
        </form>
        <p className="admin-form-note">
          <Link href="/admin/settings">Account settings</Link>
          {isAdministrator && " · A password reset takes effect immediately. Share the new password directly with the student."}
        </p>
        {resetMessage ? (
          <div className={`notice ${resetMessage.tone}`} role="status">
            {resetMessage.text}
          </div>
        ) : null}

        {roleMessage ? (
          <div className={`notice ${roleMessage.tone}`} role="status">
            {roleMessage.text}
          </div>
        ) : null}

        {visibleAccounts.length ? (
          <div className="admin-student-list">
            {visibleAccounts.slice(peoplePage.start, peoplePage.end).map((person) => (
              <article className="admin-student-row" key={person.id}>
                <div className="admin-student-identity">
                  <strong>{person.fullName}</strong>
                  <a href={`mailto:${person.email}`}>{person.email}</a>
                  <span className="admin-student-meta">
                    Joined {registrationDate.format(new Date(person.createdAt))}
                  </span>
                </div>
                {isAdministrator && person.id !== staff.id ? (
                  <form action={setStudentRole} className="admin-role-form">
                    <input type="hidden" name="studentId" value={person.id} />
                    <label className="sr-only" htmlFor={`role-${person.id}`}>
                      Access level for {person.fullName}
                    </label>
                    <select id={`role-${person.id}`} name="role" defaultValue={person.role}>
                      <option value="student">Student</option>
                      <option value="staff">Staff</option>
                      <option value="admin">Administrator</option>
                    </select>
                    <button type="submit" className="btn quiet sm">
                      Save
                    </button>
                  </form>
                ) : (
                  <span className={`admin-role-badge ${person.role}`}>
                    {person.id === staff.id ? "you" : person.role}
                  </span>
                )}
                {isAdministrator ? (
                  <form action={resetStudentPassword} className="admin-reset-form">
                    <input type="hidden" name="studentId" value={person.id} />
                    <label className="sr-only" htmlFor={`pw-${person.id}`}>
                      New password for {person.fullName}
                    </label>
                    <input
                      id={`pw-${person.id}`}
                      name="newPassword"
                      type="password"
                      placeholder="New password (10+ characters)"
                      minLength={10}
                      maxLength={200}
                      autoComplete="new-password"
                      required
                    />
                    <button type="submit" className="btn quiet sm">
                      Reset
                    </button>
                  </form>
                ) : null}
              </article>
            ))}
          </div>
        ) : (
          <p className="admin-empty">{accountQuery ? "No accounts match your search." : "No accounts yet."}</p>
        )}
        <PageLinks label="Account pages" page={peoplePage} href={(n) => listingUrl("students", n)} />
      </details>

      <details className="learning-course">
        <summary>Team access ({team.length})</summary>
        {team.length ? (
          <div className="admin-team-list">
            {team.map((member) => (
              <article className="admin-team-member" key={member.id}>
                <div>
                  <strong>{member.fullName}</strong>
                  <a href={`mailto:${member.email}`}>{member.email}</a>
                </div>
                <span className={`admin-role-badge ${member.role}`}>{member.role}</span>
              </article>
            ))}
          </div>
        ) : (
          <p className="admin-empty">No staff or administrator account exists yet.</p>
        )}
      </details>
    </main>
  );
}
