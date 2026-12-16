"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./LecturePlayer.module.css";

type Cue = { at: number; title: string; ref: string; body: string };
type Mode = "video" | "audio";
type Source = { mode: Mode; media: string; captions: string; cues: Cue[] };
type Props = { slug: string; title: string; video: string; audio: string; duration: number };

const clock = (time: number) => Math.floor(time / 60) + ":" + String(Math.floor(time % 60)).padStart(2, "0");

async function loadRecording(slug: string, file: string, mode: Mode, signal: AbortSignal) {
  const access = await fetch("/api/course-audio/" + slug, { cache: "no-store", signal });
  if (access.status === 401 || access.status === 403) throw new Error("access");
  if (!access.ok) throw new Error("unavailable");
  const data: { material: string } = await access.json();
  const key = await crypto.subtle.importKey(
    "raw", Uint8Array.from(atob(data.material), c => c.charCodeAt(0)), "AES-GCM", false, ["decrypt"]
  );
  const response = await fetch("/audio/unlocked-v1/" + file, { signal });
  if (!response.ok) throw new Error("recording");
  const bytes = new Uint8Array(await response.arrayBuffer());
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
  const [attempt, setAttempt] = useState(0);
  const seekTo = useRef(0);
  const player = useRef<HTMLMediaElement | null>(null);
  const ready = source?.mode === mode && source;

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
    if (player.current) seekTo.current = player.current.currentTime;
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
      if (player.current && seekTo.current < duration) player.current.currentTime = seekTo.current;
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
      <h3 id="lecture-title">Course lecture</h3>
      <p>{clock(duration)} · Six topics · AI narration based on Dr. Kay’s KTI welcome recording</p>
      <div className={styles.choices}>
        <button type="button" aria-pressed={mode === "video"} disabled={mode === "video" && !error}
          onClick={() => select("video")}>Watch with slides</button>
        <button type="button" aria-pressed={mode === "audio"} disabled={mode === "audio" && !error}
          onClick={() => select("audio")}>Listen to lecture</button>
        {ready && mode === "audio" && <a href={ready.media} download={slug + "-lecture.mp3"}>Download MP3</a>}
      </div>
      {error ? <p role="alert">{error}</p> : mode && !ready ? <p role="status">Loading lecture…</p> : null}
      {ready && <>
        {mode === "video" ? (
          <video {...attributes} playsInline src={ready.media}>
            <track kind="captions" srcLang="en" label="English" src={ready.captions} />
          </video>
        ) : <audio {...attributes} src={ready.media} />}
        <ol className={styles.topics} aria-label="Jump to a topic">
          {ready.cues.map((cue, i) => i % 2 ? null : (
            <li key={cue.at}>
              <button type="button" onClick={() => jump(cue.at)}
                aria-current={Math.floor(active / 2) === i / 2 ? "true" : undefined}>
                <span>{clock(cue.at)}</span> {cue.title}
              </button>
            </li>
          ))}
        </ol>
        <details>
          <summary>Lecture transcript and Scripture references</summary>
          {ready.cues.map(cue => (
            <div key={cue.at}>
              <button type="button" onClick={() => jump(cue.at)}>{clock(cue.at)} · {cue.ref}</button>
              <p>{cue.body}</p>
            </div>
          ))}
        </details>
      </>}
    </section>
  );
}
