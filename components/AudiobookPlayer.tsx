"use client";

import { useEffect, useRef, useState } from "react";
import { listeningTime, playbackKey, readRecording, type ListeningBook } from "@/lib/audiobook-access";
import BookDownload from "./BookDownload";
import styles from "./AudiobookPlayer.module.css";

function duration(seconds = 0) {
  return Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
}

type Position = { track: number; seconds: number };

export default function AudiobookPlayer({ books }: { books: ListeningBook[] }) {
  const all = books.length > 1;
  const storage = "kti:audio:" + books[0].edition + ":" + (all ? "module-2" : books[0].slug);
  const tracks = books.flatMap((b, bookIndex) => b.tracks.map((track, local) => ({ ...track, bookIndex, local })));
  const section = useRef<HTMLElement>(null);
  const player = useRef<HTMLAudioElement>(null);
  const [position, setPosition] = useState<Position | null>(null);
  const [source, setSource] = useState("");
  const [error, setError] = useState("");
  const [speed, setSpeed] = useState(1);
  const advance = useRef(false);
  const savedSecond = useRef(-1);
  const index = position?.track ?? 0;
  const current = tracks[index];
  const book = books[current.bookIndex];
  const { slug } = book;
  const first = index - current.local;

  useEffect(() => {
    const readings = books.flatMap(b => b.tracks);
    const target = new URLSearchParams(window.location.search).get("listen");
    let resume = { track: 0, seconds: 0 };
    try {
      const last: Position = JSON.parse(localStorage.getItem(storage) || "null");
      if (last && Number.isInteger(last.track) && readings[last.track] &&
          Number.isFinite(last.seconds) && last.seconds >= 0 && last.seconds < (readings[last.track].seconds ?? 0)) {
        resume = last;
      }
    } catch { /* Browser storage is optional. */ }
    if (target && /^\d+$/.test(target) && readings[Number(target)] && Number(target) !== resume.track) {
      resume = { track: Number(target), seconds: 0 };
    }
    const node = section.current;
    const prepare = () => setPosition(value => value ?? resume);
    if (!node || !("IntersectionObserver" in window)) {
      const frame = requestAnimationFrame(prepare);
      return () => cancelAnimationFrame(frame);
    }
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        prepare();
        observer.disconnect();
      }
    }, { rootMargin: "160px" });
    observer.observe(node);
    return () => observer.disconnect();
  }, [storage, books]);

  useEffect(() => {
    if (!position) return;
    const controller = new AbortController();
    const { signal } = controller;
    let link = "";
    playbackKey(slug, signal).then(key => readRecording(key, current.url, signal)).then(audio => {
      if (signal.aborted) return;
      link = URL.createObjectURL(new Blob([audio], { type: "audio/mpeg" }));
      setSource(link);
    }).catch(reason => {
      if (!signal.aborted) setError(reason?.message === "access"
        ? "Sign in with your enrolled account to listen."
        : "This recording could not load. Check your connection and try again.");
    });
    return () => {
      controller.abort();
      if (link) URL.revokeObjectURL(link);
    };
  }, [slug, current.url, position]);

  function choose(track: number, autoplay = false) {
    if (!tracks[track]) return;
    player.current?.pause();
    advance.current = autoplay;
    setSource("");
    setError("");
    savedSecond.current = -1;
    setPosition({ track, seconds: 0 });
  }

  function remember(el: HTMLAudioElement) {
    if (!source || el.currentSrc !== source || !el.readyState) return;
    const seconds = Math.floor(el.currentTime);
    if (!Number.isFinite(seconds) || (!el.ended && seconds === savedSecond.current)) return;
    savedSecond.current = seconds;
    const next = el.ended ? { track: (index + 1) % tracks.length, seconds: 0 } : { track: index, seconds };
    try { localStorage.setItem(storage, JSON.stringify(next)); } catch { /* Private mode. */ }
  }

  const playing = () => !!player.current && !player.current.paused;
  function jump(track: number) {
    choose(track, true);
    section.current?.scrollIntoView({ block: "start" });
  }

  return (
    <section className={styles.panel} ref={section} id="audio-library-title" aria-labelledby="audiobook-name">
      <div className={styles.kicker}>{all ? "Book " + (current.bookIndex + 1) + " of " + books.length : "Full audiobook"} · {book.tracks.length} recordings · {listeningTime(book.tracks.reduce((n, t) => n + (t.seconds ?? 0), 0))}</div>
      <h3 id="audiobook-name" aria-live="polite">{book.title}</h3>
      <p className={styles.credit}>Written by Dr. Kay Ijisesan · Narrated in English with three AI voices</p>
      {all && <>
        <label className={styles.label} htmlFor="kti-audio-book">Choose a book</label>
        <select className={styles.chapters} id="kti-audio-book" value={current.bookIndex}
          onChange={e => choose(tracks.findIndex(t => t.bookIndex === Number(e.target.value)), playing())}>
          {books.map((b, i) => <option key={b.slug} value={i}>{b.slug.toUpperCase()} · {b.title}</option>)}
        </select>
      </>}
      <label className={styles.label} htmlFor="kti-audio-part">Choose a chapter</label>
      <select id="kti-audio-part" className={styles.chapters} value={current.local}
        onChange={e => choose(first + Number(e.target.value), playing())}>
        {book.tracks.map((t, i) => <option value={i} key={t.url}>{t.title} ({duration(t.seconds)})</option>)}
      </select>

      {/* Reuse the same media element so the next recording keeps the user's play gesture. */}
      <audio ref={player} controls preload="metadata" src={source || undefined} hidden={!source || !!error}
        aria-label={current.title} onTimeUpdate={event => remember(event.currentTarget)}
        onPause={event => remember(event.currentTarget)}
        onError={event => { if (source && event.currentTarget.currentSrc === source) setError("The audio could not play on this device."); }}
        onLoadedMetadata={event => {
          const el = event.currentTarget;
          if (el.currentSrc !== source) return;
          if (position?.seconds && position.seconds < el.duration) el.currentTime = position.seconds;
          el.playbackRate = speed;
          if (advance.current) {
            advance.current = false;
            void el.play().catch(() => { /* Play remains available on devices that require a tap. */ });
          }
        }}
        onEnded={event => {
          if (!source || event.currentTarget.currentSrc !== source) return;
          remember(event.currentTarget);
          if (index + 1 < tracks.length) choose(index + 1, true);
        }}
      />
      {error ? (
        <div className={styles.message} role="alert">{error} <button type="button" onClick={() => choose(index)}>Try again</button></div>
      ) : !source && <div className={styles.message} role="status">Loading recording…</div>}

      <div className={styles.controls}>
        <button type="button" disabled={index === 0} onClick={() => choose(index - 1, playing())}>Previous</button>
        <button type="button" disabled={index + 1 === tracks.length} onClick={() => choose(index + 1, playing())}>Next</button>
        <select aria-label="Playback speed" value={speed} onChange={e => {
          const rate = Number(e.target.value);
          if (player.current) player.current.playbackRate = rate;
          setSpeed(rate);
        }}>
          {[0.75, 1, 1.15, 1.25, 1.5, 1.75, 2].map(s => <option key={s} value={s}>{s}×</option>)}
        </select>
        {source && !error && <a href={source} download={slug + "-" + String(current.local).padStart(2, "0") + ".mp3"}>Save chapter MP3</a>}
      </div>
      <p className={styles.hint}>Playback continues {all ? "across all six books" : "through the book"}. Your place is saved in this browser. Listening does not mark a topic complete.</p>
      <details className={styles.directory}>
        <summary>All recordings in this book ({book.tracks.length})</summary>
        <ol aria-label={book.title}>
          {book.tracks.map((t, i) => <li key={t.url}>
            <button type="button" onClick={() => jump(first + i)} aria-current={current.local === i ? "true" : undefined}>
              <span>{t.title}</span><span>{duration(t.seconds)}</span>
            </button>
          </li>)}
        </ol>
      </details>
      <div className={styles.offline}>
        <strong>Listen offline</strong>
        <BookDownload key={slug} books={[book]} />
        {all && <BookDownload books={books} />}
        <p className={styles.hint}>Keep this page open while the MP3 is prepared, then select Save. For a smaller download, save a single chapter.</p>
      </div>
    </section>
  );
}
