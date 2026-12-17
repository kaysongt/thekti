import type { CourseAudio } from "@/lib/content";

export type ListeningBook = Pick<CourseAudio, "tracks" | "title" | "edition"> & { slug: string };

export async function playbackKey(slug: string, signal: AbortSignal) {
  const access = await fetch("/api/course-audio/" + slug, { signal, cache: "no-store" });
  if (access.status === 401 || access.status === 403) throw new Error("access");
  if (!access.ok) throw new Error("unavailable");
  const data: { material: string } = await access.json();
  return crypto.subtle.importKey(
    "raw", Uint8Array.from(atob(data.material), c => c.charCodeAt(0)), "AES-GCM", false, ["decrypt"]
  );
}

export async function readRecording(key: CryptoKey, url: string, signal: AbortSignal) {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error("recording");
  const bytes = new Uint8Array(await response.arrayBuffer());
  return crypto.subtle.decrypt(
    { name: "AES-GCM", iv: bytes.slice(0, 12) }, key, bytes.subarray(12)
  );
}

export function listeningTime(seconds: number) {
  const minutes = Math.round(seconds / 60);
  return Math.floor(minutes / 60) + " hr " + (minutes % 60) + " min";
}
