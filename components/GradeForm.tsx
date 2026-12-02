"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";

import { awardedWrittenPoints } from "@/lib/written-grade";
import type { MarkingItem } from "@/lib/assessment-marking";
import { gradeAssessment } from "@/app/admin/actions";

function Submit() {
  const { pending } = useFormStatus();
  return (
    <button className="btn primary lg" type="submit" disabled={pending}>
      {pending ? "Recording grade…" : "Record grade"}
    </button>
  );
}

/** Written points out of 60 plus feedback; shows the total the student will see before saving. */
export default function GradeForm({
  submissionId,
  sectionAPoints,
  eligibleForScale,
  passMark,
  studentName,
  items,
}: {
  submissionId: string;
  sectionAPoints: number;
  eligibleForScale: boolean;
  passMark: number;
  studentName: string;
  items: MarkingItem[];
}) {
  const [written, setWritten] = useState("");
  const [marks, setMarks] = useState<Record<string, string>>({});
  const complete = items.every(({ key, max }) => marks[key]?.trim() && Number.isInteger(Number(marks[key])) && Number(marks[key]) >= 0 && Number(marks[key]) <= max);
  const value = items.length
    ? complete ? items.reduce((sum, item) => sum + Number(marks[item.key]), 0) : null
    : written === "" ? null : Number(written);
  const valid = value !== null && Number.isInteger(value) && value >= 0 && value <= 60;
  const awarded = valid ? awardedWrittenPoints(value, eligibleForScale) : null;
  const total = awarded === null ? null : sectionAPoints + awarded;

  return (
    <form action={gradeAssessment} className="grade-form">
      <input type="hidden" name="submissionId" value={submissionId} />
      {items.length > 0 && <fieldset className="mark-grid">
        <legend>Written assessment · 60 points</legend>
        <p>Score each answer against the course guide. Give partial credit for the parts the student explains correctly. Accept equivalent wording. In the feedback, name the missed criterion and give one specific way to improve.</p>
        <details className="learning-course"><summary>How to award partial credit</summary>
          <p>For a six-point short answer, award 6 when the student explains the concept accurately, supports it with the required Scripture, and answers why it matters. Award 4–5 for a sound answer with a specific gap, 1–3 for relevant but incomplete understanding, and 0 for a missing or unrelated response. Apply the course guide’s limits where specified.</p>
          <p>For the essay, score each criterion independently. Identify the passage, connection, or example that earned credit. A writing-style impression alone is insufficient evidence of AI use.</p>
        </details>
        {items.map(item => <label key={item.key}>
          <span>{item.key.startsWith("B") ? `Short answer ${item.label}` : item.label}</span>
          <span><input aria-label={`${item.label}, up to ${item.max} points`} name={`mark-${item.key}`} type="number" min={0} max={item.max} step={1} required
            value={marks[item.key] ?? ""} onChange={e => setMarks({ ...marks, [item.key]: e.target.value })} /> / {item.max}</span>
        </label>)}
      </fieldset>}
      {eligibleForScale && <p className="notice good" aria-live="polite">
        All required multiple-choice work passed. {awarded === null
          ? "Enter the rubric marks to see the written score on the 80–100% scale."
          : `Rubric ${value}/60 · Awarded written score ${awarded}/60.`}
      </p>}
      <div className="grade-score-row">
        {items.length === 0 && <div className="field">
          <label htmlFor="writtenPoints">Written points <span className="hint">out of 60</span></label>
          <input
            id="writtenPoints"
            name="writtenPoints"
            type="number"
            inputMode="numeric"
            min={0}
            max={60}
            step={1}
            required
            value={written}
            onChange={(event) => setWritten(event.target.value)}
            aria-describedby="grade-total"
          />
        </div>}
        <output id="grade-total" className={`grade-total${total === null ? "" : total >= passMark ? " is-pass" : " is-fail"}`} aria-live="polite">
          <span>Final score</span>
          <strong className="num">{total === null ? "—" : `${total} / 100`}</strong>
          <small>{total === null ? `Section A ${sectionAPoints} + written` : total >= passMark ? `Passes the ${passMark}% mark` : `Below the ${passMark}% pass mark`}</small>
        </output>
      </div>
      {total !== null && total < passMark && <p className="notice">Before recording a retake, check the original response for partial credit and explain which criteria need more work.</p>}
      <div className="field">
        <label htmlFor="feedback">Feedback for {studentName}</label>
        <textarea id="feedback" name="feedback" rows={6} required minLength={3} maxLength={3000} />
        <p className="hint">The student sees this with their score on My studies and on the course assessment page.</p>
      </div>
      <Submit />
    </form>
  );
}
