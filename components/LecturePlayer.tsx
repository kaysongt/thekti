"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./LecturePlayer.module.css";

type Cue = {
  at: number; title: string; ref: string; body: string; topic: number;
  role: "recording" | "teaching" | "practice" | "example";
  reading?: string; chapter?: number; lesson?: string; prompt?: string;
};
type Mode = "video" | "audio";
type Source = { mode: Mode; media: string; captions: string; cues: Cue[] };
type Recording = string | readonly string[];
type Props = { slug: string; title: string; video: Recording; audio: Recording; duration: number };

const clock = (time: number) => Math.floor(time / 60) + ":" + String(Math.floor(time % 60)).padStart(2, "0");

async function loadRecording(slug: string, file: Recording, mode: Mode, signal: AbortSignal) {
  const access = await fetch("/api/course-audio/" + slug, { cache: "no-store", signal });
  if (access.status === 401 || access.status === 403) throw new Error("access");
  if (!access.ok) throw new Error("unavailable");
  const data: { material: string } = await access.json();
  const key = await crypto.subtle.importKey(
    "raw", Uint8Array.from(atob(data.material), c => c.charCodeAt(0)), "AES-GCM", false, ["decrypt"]
  );
  // Larger lectures are delivered in two parts. The full recording is
  // authenticated as one message before making any media available.
  const names = typeof file === "string" ? [file] : file;
  const parts = await Promise.all(names.map(async name => {
    const response = await fetch("/audio/unlocked-v1/" + name, { signal });
    if (!response.ok) throw new Error("recording");
    return new Uint8Array(await response.arrayBuffer());
  }));
  const bytes = parts.length === 1 ? parts[0] : new Uint8Array(parts.reduce((sum, part) => sum + part.byteLength, 0));
  if (parts.length > 1) {
    let offset = 0;
    for (const part of parts) {
      bytes.set(part, offset);
      offset += part.byteLength;
    }
  }
  const clear = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: bytes.slice(0, 12) }, key, bytes.subarray(12)
  );
  const length = new DataView(clear).getUint32(0);
  const meta: { cues: Cue[]; captions: string } = JSON.parse(
    new TextDecoder().decode(new Uint8Array(clear, 4, length))
  );
  return {
    blob: new Blob([clear.slice(4 + length)], { type: mode === "video" ? "video/mp4" : "audio/mpeg" }),
    vtt: new Blob([meta.captions], { type: "text/vtt" }),
    cues: meta.cues,
  };
}

export default function LecturePlayer({ slug, title, video, audio, duration }: Props) {
  const [mode, setMode] = useState<Mode | null>(null);
  const [source, setSource] = useState<Source | null>(null);
  const [error, setError] = useState("");
  const [active, setActive] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [attempt, setAttempt] = useState(0);
  const seekTo = useRef<number | null>(null);
  const player = useRef<HTMLMediaElement | null>(null);
  const ready = source?.mode === mode ? source : null;
  const current = ready?.cues[active];
  const topic = current?.topic ?? 0;
  const practice = ready?.cues.find(c => c.topic === topic && c.role === "practice");
  const example = ready?.cues.find(c => c.topic === topic && c.role === "example");

  useEffect(() => {
    const target = Number(new URLSearchParams(window.location.search).get("lecture"));
    if (!Number.isInteger(target) || target < 1 || target > 6) return;
    const id = requestAnimationFrame(() => setMode("video"));
    return () => cancelAnimationFrame(id);
  }, []);

  useEffect(() => {
    if (!mode) return;
    const controller = new AbortController();
    let media = "";
    let captions = "";
    loadRecording(slug, mode === "video" ? video : audio, mode, controller.signal)
      .then(result => {
        if (controller.signal.aborted) return;
        media = URL.createObjectURL(result.blob);
        captions = URL.createObjectURL(result.vtt);
        if (seekTo.current === null) {
          const target = Number(new URLSearchParams(window.location.search).get("lecture"));
          seekTo.current = result.cues.find(c => c.topic === target)?.at ?? 0;
        }
        const time = seekTo.current;
        setActive(result.cues.reduce((last, cue, i) => cue.at <= time ? i : last, 0));
        setSource({ mode, media, captions, cues: result.cues });
      })
      .catch(e => {
        if (!controller.signal.aborted) setError(e.message === "access"
          ? "Sign in with an account that has access to this course."
          : "The recording could not load. Check your connection and try again.");
      });
    return () => {
      controller.abort();
      if (media) URL.revokeObjectURL(media);
      if (captions) URL.revokeObjectURL(captions);
    };
  }, [slug, video, audio, mode, attempt]);

  function select(next: Mode) {
    if (player.current?.readyState) seekTo.current = player.current.currentTime;
    setSource(null);
    setError("");
    setMode(next);
    setAttempt(v => v + 1);
  }

  function jump(time: number) {
    if (!player.current) return;
    player.current.currentTime = time;
    player.current.play().catch(() => setError("Press play on the recording to continue."));
  }

  const attributes = {
    controls: true,
    ref: (node: HTMLMediaElement | null) => { player.current = node; },
    "aria-label": title + " lecture",
    onLoadedMetadata: () => {
      if (!player.current) return;
      player.current.playbackRate = speed;
      const start = seekTo.current ?? 0;
      if (start < duration) player.current.currentTime = start;
    },
    onTimeUpdate: () => {
      if (!player.current || !ready) return;
      const current = player.current.currentTime;
      setActive(ready.cues.reduce((last, cue, i) => cue.at <= current ? i : last, 0));
    },
    onError: () => setError("Your browser could not play this recording. Try the other format."),
  };

  return (
    <section className={styles.lecture} id="course-lecture" aria-labelledby="lecture-title">
      <h3 id="lecture-title">In-depth course lecture</h3>
      <p>{clock(duration)} · Six topics with guided practice and worked examples<br />Based on Dr. Kay Ijisesan’s course materials. The same AI voice narrates all six lectures.</p>
      <div className={styles.choices}>
        <button type="button" aria-pressed={mode === "video"} disabled={mode === "video" && !error}
          onClick={() => select("video")}>Watch with slides</button>
        <button type="button" aria-pressed={mode === "audio"} disabled={mode === "audio" && !error}
          onClick={() => select("audio")}>Listen to lecture</button>
        {ready && <a href={ready.media} download={slug + "-lecture." + (mode === "video" ? "mp4" : "mp3")}>
          Download {mode === "video" ? "MP4" : "MP3"}
        </a>}
      </div>
      {error ? <p role="alert">{error}</p> : mode && !ready ? <p role="status">Loading lecture…</p> : null}
      {ready && <>
        {mode === "video" ? (
          <video {...attributes} playsInline src={ready.media}>
            <track kind="captions" srcLang="en" label="English" src={ready.captions} />
          </video>
        ) : <audio {...attributes} src={ready.media} />}
        <div className={styles.tools}>
          <label>Lecture speed
            <select aria-label="Lecture speed" value={speed} onChange={event => {
              const rate = Number(event.target.value);
              if (player.current) player.current.playbackRate = rate;
              setSpeed(rate);
            }}>
              {[0.85, 1, 1.05, 1.15, 1.25, 1.5].map(rate => <option key={rate} value={rate}>{rate}×</option>)}
            </select>
          </label>
          <button type="button" onClick={() => jump(0)}>Replay introduction</button>
        </div>
        <ol className={styles.topics} aria-label="Jump to a topic">
          {ready.cues.map((cue, i) => !cue.topic || cue.topic === ready.cues[i - 1]?.topic ? null : (
            <li key={cue.at}>
              <button type="button" onClick={() => jump(cue.at)}
                aria-current={topic === cue.topic ? "true" : undefined}>
                <span>{clock(cue.at)}</span> {cue.topic}. {cue.lesson}
              </button>
            </li>
          ))}
        </ol>
        {current && practice && <section className={styles.practice} aria-label="Topic practice">
          <strong>Topic {topic} · {practice.ref}</strong>
          <p>{practice.prompt}</p>
          <button type="button" onClick={() => jump(practice.at)}>Play the exercise</button>
          {example && <button type="button" onClick={() => jump(example.at)}>Hear a worked example</button>}
          <a href={`/courses/${slug}?listen=${current.chapter}#audio-library-title`}
             onClick={() => player.current?.pause()}>Listen to the reading · {current.reading}</a>
        </section>}
        <details>
          <summary>Lecture transcript and Scripture references</summary>
          {ready.cues.map(cue => (
            <div key={cue.at}>
              <button type="button" onClick={() => jump(cue.at)}>{clock(cue.at)} · {cue.role === "practice" ? "Practice · " : cue.role === "example" ? "Worked example · " : ""}{cue.title} · {cue.ref}</button>
              <p>{cue.body}</p>
            </div>
          ))}
        </details>
      </>}
    </section>
  );
}
