"use client";

import { useEffect, useRef, useState } from "react";
import { playbackKey, readRecording, type ListeningBook } from "@/lib/audiobook-access";
import { audiobookFile } from "@/lib/audiobook-mp3";
import styles from "./AudiobookPlayer.module.css";

// Only collect chapters on request. Keep one decrypted track at a time in JS.
// No public copy or persistent playback key is created.
export default function BookDownload({ books }: { books: ListeningBook[] }) {
  const [done, setDone] = useState<number | null>(null);
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  const pending = useRef<AbortController | null>(null);
  const all = books.length > 1;
  const count = books.reduce((n, book) => n + book.tracks.length, 0);
  const seconds = books.reduce((n, book) => n + book.tracks.reduce((s, t) => s + (t.seconds ?? 0), 0), 0);
  const size = Math.ceil(seconds * 8000 / 1e6);
  const name = all ? "KTI-Module-2-Biblical-Foundations" : books[0].slug.toUpperCase() + "-" + books[0].title.replace(/\s+/g, "-");

  useEffect(() => () => { pending.current?.abort(); }, []);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);

  function cancel() {
    pending.current?.abort();
    pending.current = null;
    setDone(null);
  }

  async function build() {
    if (pending.current) return;
    const job = new AbortController();
    pending.current = job;
    const { signal } = job;
    setError("");
    setDone(0);
    try {
      const file = audiobookFile(all ? "Module 2 · Biblical Foundations" : books[0].title);
      let number = 0;
      for (const book of books) {
        const key = await playbackKey(book.slug, signal);
        const prefix = book.slug.toUpperCase().replace("-", " ") + " · ";
        for (const [i, track] of book.tracks.entries()) {
          const audio = await readRecording(key, track.url, signal);
          if (signal.aborted) return;
          const label = all ? prefix + (i === 0 ? book.title + " · " : "") + track.title : track.title;
          file.append(label, audio);
          setDone(++number);
        }
      }
      setUrl(URL.createObjectURL(file.finish()));
    } catch (reason) {
      if (!signal.aborted) setError(reason instanceof Error && reason.message === "access"
        ? "Sign in again with your enrolled account to download."
        : "The MP3 could not be prepared. Check your connection and try again, or download individual chapters.");
    } finally {
      if (!signal.aborted) { pending.current = null; setDone(null); }
    }
  }

  return (
    <div className={styles.download}>
      {url ? <>
        <a className="btn primary" href={url} download={name + ".mp3"}>Save {all ? "full module" : "full book"} MP3 · {size} MB</a>
        <button type="button" onClick={() => setUrl("")}>Clear</button>
      </> : done === null ? (
        <button type="button" onClick={build}>Prepare {all ? "full module" : "full book"} MP3 · {size} MB</button>
      ) : <>
        <span role="status">Preparing MP3 · {done} of {count} recordings</span>
        <progress aria-label="MP3 preparation" value={done} max={count} />
        <button type="button" onClick={cancel}>Cancel</button>
      </>}
      {error && <div role="alert">{error}</div>}
    </div>
  );
}
