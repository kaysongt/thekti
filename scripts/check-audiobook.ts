/** Run with tsx scripts/check-audiobook.ts. No production data or playback keys required. */
import assert from "node:assert/strict";
import { audiobookFile } from "../lib/audiobook-mp3";
import { getCourseAudio, getCourseStatuses } from "../lib/content";
import { getModule } from "../lib/curriculum";
import { hasStudyAccess } from "../lib/access";
import type { Enrollment } from "../lib/db/types";
import { safeReturnPath } from "../lib/login-redirect";

async function checkAudio() {
  const module = getModule("02-biblical-foundations")!;
  const now = new Date("2026-12-16T14:00:00Z");
  const ready = getCourseStatuses(now).filter(s => s.module.slug === module.slug && s.available);
  assert.equal(ready.length, 6);
  const courses = ready.map(status => status.course.slug);
  assert.deepEqual(courses, ["bf-201", "bf-202", "bf-203", "bf-204", "bf-205", "bf-206"]);
  const books = courses.map(slug => getCourseAudio(slug)!);
  assert.ok(books.every(b => b.edition === "unlocked-v1" && b.tracks[0].title === "Preface"));
  assert.deepEqual(books.map(b => b.tracks.length), [22, 19, 18, 22, 18, 14]);
  assert.equal(new Set(books.flatMap(b => b.tracks.map(t => t.url))).size, 113);
  assert.match(books[1].tracks.at(-1)!.title, /^Appendix/);
  assert.equal(getCourseAudio("st-101")?.edition, undefined);
  assert.ok(getCourseAudio("st-101")?.folderUrl.startsWith("https://drive.google.com/"));
  const path = "/curriculum/" + module.slug + "/audiobook";
  assert.equal(safeReturnPath(path), path);
  const account = { id: "test" };
  const enrollment = { product: "01-systematic-theology", status: "active" } as Enrollment;
  assert.equal(hasStudyAccess(null, [enrollment], module.slug, now), false);
  assert.equal(hasStudyAccess(account, [], module.slug, now), false);
  assert.ok(hasStudyAccess(account, [enrollment], module.slug, now));
  assert.ok(hasStudyAccess({ ...account, role: "admin" }, [], module.slug, now));
  assert.equal(hasStudyAccess(account, [enrollment, {
    ...enrollment, product: module.slug, accessSuspendedAt: now.toISOString(),
  }], module.slug, now), false);

  const file = audiobookFile("Two recordings");
  assert.throws(() => file.finish());
  assert.throws(() => file.append("Damaged", new ArrayBuffer(100)));
  // A synthetic frame with this edition's Info header and a tiny test payload.
  const block = new Uint8Array(10 + 182 + 104);
  const view = new DataView(block.buffer);
  view.setUint32(0, 0x49443304);
  view.setUint32(10, 0xfff370c0);
  view.setUint32(23, 0x496e666f);
  view.setUint32(31, 1);
  view.setUint32(35, 286);
  view.setUint32(192, 0xfff340c4);
  file.append("Preface", block.buffer);
  block[295] = 17;
  file.append("Chapter One", block.buffer);
  const mp3 = Buffer.from(await file.finish().arrayBuffer());
  assert.equal(mp3.toString("ascii", 0, 3), "ID3");
  assert.equal(mp3.toString("latin1").split("CHAP").length - 1, 2);
  assert.equal(mp3.indexOf("Info"), -1);
  assert.equal(mp3.at(-105), 0);
  assert.equal(mp3.at(-1), 17);
  console.log("Module 2 audiobook checks passed.");
}
void checkAudio();
