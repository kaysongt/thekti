"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

type Item = { name: string; focus: string; subject: string; hours: number; href: string | null };

/** Scan academies by name, subject or study focus. */
export default function AcademyFinder({ academies, subjects }: { academies: Item[]; subjects: readonly string[] }) {
  const [query, setQuery] = useState("");
  const [subject, setSubject] = useState<string>("All");
  const q = query.trim().toLowerCase();
  const visible = useMemo(
    () => academies.filter((a) => (subject === "All" || a.subject === subject) && (!q || a.name.toLowerCase().includes(q) || a.subject.toLowerCase().includes(q) || a.focus.toLowerCase().includes(q))),
    [academies, subject, q],
  );

  return (
    <div className="finder">
      <div className="finder-controls">
        <div className="field">
          <label htmlFor="academy-search">Find an academy</label>
          <input id="academy-search" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Try prayer, marriage or leadership" autoComplete="off" />
        </div>
        <div className="field">
          <label htmlFor="academy-subject">Subject</label>
          <select id="academy-subject" value={subject} onChange={(e) => setSubject(e.target.value)}>
            <option value="All">All subjects</option>
            {subjects.map((name) => <option key={name} value={name}>{name}</option>)}
          </select>
        </div>
      </div>
      <p className="hint" aria-live="polite">{visible.length === academies.length ? `${academies.length} academies` : `${visible.length} of ${academies.length} academies`}</p>
      {visible.length ? (
        <ul className="academy-grid">
          {visible.map((a) => {
            const summary = (
              <>
                <span className="academy-name">{a.name}</span>
                <span className="academy-subject">{a.subject} · {a.hours} program hours</span>
                <span>{a.focus}</span>
              </>
            );
            return (
              <li key={a.name}>
                {a.href ? <Link className="academy-card" href={a.href}>{summary}</Link> : (
                  <div className="academy-card">{summary}<small>Online enrollment unavailable</small></div>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="notice">No academies match your filters. <button type="button" className="text-link" onClick={() => { setQuery(""); setSubject("All"); }}>Show all academies</button></p>
      )}
    </div>
  );
}
