"use client";

import { useEffect, useRef, useState } from "react";
import type { CourseAudio } from "@/lib/content";
import styles from "./AudiobookPlayer.module.css";

function duration(seconds = 0) {
  return Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
}

async function openTrack(slug: string, url: string, signal: AbortSignal) {
  const access = await fetch("/api/course-audio/" + slug, { signal, cache: "no-store" });
  if (access.status === 401 || access.status === 403) throw new Error("access");
  if (!access.ok) throw new Error("unavailable");
  const data: { material: string } = await access.json();
  const key = await crypto.subtle.importKey(
    "raw", Uint8Array.from(atob(data.material), c => c.charCodeAt(0)), "AES-GCM", false, ["decrypt"]
  );
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error("recording");
  const bytes = new Uint8Array(await response.arrayBuffer());
  const clear = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: bytes.slice(0, 12) }, key, bytes.subarray(12)
  );
  return new Blob([clear], { type: "audio/mpeg" });
}

type Position = { track: number; seconds: number };

export default function AudiobookPlayer({ slug, book }: { slug: string; book: CourseAudio }) {
  const { tracks } = book;
  const storage = "kti:audio:" + book.edition + ":" + slug;
  const section = useRef<HTMLElement>(null);
  const player = useRef<HTMLAudioElement>(null);
  const [position, setPosition] = useState<Position | null>(null);
  const [visible, setVisible] = useState(false);
  const [source, setSource] = useState("");
  const [error, setError] = useState("");
  const [speed, setSpeed] = useState(1);
  const advance = useRef(false);
  const savedSecond = useRef(-1);
  const index = position?.track ?? 0;
  const current = tracks[index];

  useEffect(() => {
    // Keep playback local to this browser. A topic link targets its first assigned chapter.
    const target = new URLSearchParams(window.location.search).get("listen");
    let resume = { track: 0, seconds: 0 };
    try {
      const last: Position = JSON.parse(localStorage.getItem(storage) || "null");
      if (last && Number.isInteger(last.track) && tracks[last.track] &&
          Number.isFinite(last.seconds) && last.seconds >= 0 && last.seconds < (tracks[last.track].seconds ?? 0)) {
        resume = last;
      }
    } catch { /* Browser storage is optional. */ }
    if (target && /^\d+$/.test(target) && tracks[Number(target)] && Number(target) !== resume.track) {
      resume = { track: Number(target), seconds: 0 };
    }
    const node = section.current;
    const prepare = () => {
      setPosition(value => value ?? resume);
      setVisible(true);
    };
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
  }, [storage, tracks]);

  useEffect(() => {
    if (!position || !visible) return;
    const controller = new AbortController();
    let link = "";
    openTrack(slug, current.url, controller.signal).then(blob => {
      if (controller.signal.aborted) return;
      link = URL.createObjectURL(blob);
      setSource(link);
    }).catch(reason => {
      if (!controller.signal.aborted) setError(reason?.message === "access"
        ? "Sign in with your enrolled account to listen."
        : "This recording could not load. Check your connection and try again.");
    });
    return () => {
      controller.abort();
      if (link) URL.revokeObjectURL(link);
    };
  }, [slug, current.url, position, visible]);

  function choose(track: number, autoplay = false) {
    if (!tracks[track]) return;
    player.current?.pause();
    advance.current = autoplay;
    setSource("");
    setError("");
    setVisible(true);
    savedSecond.current = -1;
    setPosition({ track, seconds: 0 });
  }

  function remember(el: HTMLAudioElement) {
    const seconds = Math.floor(el.currentTime);
    if (!Number.isFinite(seconds) || seconds === savedSecond.current || !el.readyState) return;
    savedSecond.current = seconds;
    const next = el.ended ? { track: (index + 1) % tracks.length, seconds: 0 } : { track: index, seconds };
    try { localStorage.setItem(storage, JSON.stringify(next)); } catch { /* Private mode. */ }
  }

  return (
    <section className={styles.panel} ref={section} id="audio-library-title" aria-labelledby="audiobook-name">
      <div className={styles.kicker}>Audiobook · {tracks.length} tracks</div>
      <h3 id="audiobook-name">{book.title}</h3>
      <p className={styles.credit}>Dr. Kay Ijisesan · Computer narration in English</p>
      <label className={styles.label} htmlFor="kti-audio-part">Choose a chapter</label>
      <select id="kti-audio-part" className={styles.chapters} value={index}
        onChange={e => choose(Number(e.target.value), !!player.current && !player.current.paused)}>
        {tracks.map((t, i) => <option value={i} key={t.url}>{t.title} ({duration(t.seconds)})</option>)}
      </select>
      {error ? (
        <div className={styles.message} role="alert">{error} <button type="button" onClick={() => choose(index)}>Try again</button></div>
      ) : source ? (
        <audio key={source} ref={player} controls preload="metadata" src={source}
          aria-label={current.title} onTimeUpdate={event => remember(event.currentTarget)}
          onPause={event => remember(event.currentTarget)}
          onError={() => setError("The audio could not play on this device.")}
          onLoadedMetadata={event => {
            const el = event.currentTarget;
            if (position?.seconds && position.seconds < el.duration) el.currentTime = position.seconds;
            el.playbackRate = speed;
            if (advance.current) {
              advance.current = false;
              void el.play().catch(() => { /* Native Play remains available on mobile. */ });
            }
          }}
          onEnded={event => { remember(event.currentTarget); if (index + 1 < tracks.length) choose(index + 1, true); }}
        />
      ) : <div className={styles.message} role="status">Loading recording…</div>}
      <div className={styles.controls}>
        <button type="button" disabled={index === 0} onClick={() => choose(index - 1, !!player.current && !player.current.paused)}>Previous</button>
        <button type="button" disabled={index + 1 === tracks.length} onClick={() => choose(index + 1, !!player.current && !player.current.paused)}>Next</button>
        <select aria-label="Playback speed" value={speed} onChange={e => {
          const rate = Number(e.target.value);
          if (player.current) player.current.playbackRate = rate;
          setSpeed(rate);
        }}>
          {[0.75, 1, 1.25, 1.5, 1.75, 2].map(s => <option key={s} value={s}>{s}×</option>)}
        </select>
        {source && <a href={source} download={slug + "-" + String(index).padStart(2, "0") + ".mp3"}>Download MP3</a>}
      </div>
      <p className={styles.hint}>Your place is saved in this browser. Listening does not mark a topic complete.</p>
    </section>
  );
}
