// Module 2 has two mono MPEG-2 Layer III editions. Keep their original frames.
// Join the actual audio frames (no re-encoding). Never leave a first-track
// duration or seek table in the middle of a long recording.
const utf8 = new TextEncoder();
const bytes = (s: string) => utf8.encode(s);
function integer(n: number) {
  const view = new DataView(new ArrayBuffer(4));
  view.setUint32(0, n);
  return new Uint8Array(view.buffer);
}
function join(...items: Uint8Array[]) {
  const out = new Uint8Array(items.reduce((n, a) => n + a.length, 0));
  let offset = 0;
  for (const item of items) { out.set(item, offset); offset += item.length; }
  return out;
}
// ID3v2.3 uses UTF-16 with BOM for non-ASCII titles.
function frame(id: string, data: Uint8Array) {
  return join(bytes(id), integer(data.length), new Uint8Array(2), data);
}
function label(id: string, text: string) {
  const value = new Uint8Array(3 + 2 * text.length);
  value.set([1, 255, 254]);
  const view = new DataView(value.buffer);
  for (let i = 0; i < text.length; i++) view.setUint16(3 + i * 2, text.charCodeAt(i), true);
  return frame(id, value);
}

export function audiobookFile(title: string) {
  const audio: Blob[] = [];
  const markers: Uint8Array[] = [];
  const names: Uint8Array[] = [];
  let frames = 0;
  let sampleRate = 0;
  const clock = () => integer(Math.round(frames * 576000 / sampleRate));

  function append(chapter: string, mp3: ArrayBuffer) {
    const data = new Uint8Array(mp3);
    const view = new DataView(mp3);
    if (data.length < 200 || view.getUint32(0) !== 0x49443304) throw new Error("Invalid recording");
    const pos = 10 + data.slice(6, 10).reduce((n, v) => n * 128 + v, 0);
    if (pos + 26 > data.length) throw new Error("Truncated recording");
    let count: number;
    let start: number;
    let rate: number;
    if (view.getUint16(pos) === 0xfff3 && (data[pos + 2] & 0xfc) === 0x84) {
      // The mixed narration is 24 kHz, 64 kbps CBR without a seek header.
      // Each frame contains 576 samples and exactly 192 bytes.
      rate = 24000;
      start = pos;
      count = (data.length - start) / 192;
      if (!Number.isInteger(count)) throw new Error("Incomplete audio frame");
      for (let offset = start; offset < data.length; offset += 192) {
        if (view.getUint16(offset) !== 0xfff3 || (data[offset + 2] & 0xfe) !== 0x84 ||
            (data[offset + 3] & 0xc0) !== 0xc0) throw new Error("Invalid audio frame");
      }
    } else {
      // The original 32 kbps edition has a 182-byte Info frame.
      rate = 22050;
      count = view.getUint32(pos + 21);
      start = pos + 182;
      if (view.getUint32(pos) !== 0xfff370c0 || view.getUint32(pos + 13) !== 0x496e666f ||
          view.getUint32(pos + 25) !== data.length - pos || !count ||
          view.getUint16(start) !== 0xfff3 || (data[start + 2] & 0xfc) !== 0x40 ||
          Math.abs(data.length - start - count * 72000 * 32 / rate) > 2) {
        throw new Error("Unexpected recording format");
      }
    }
    if (sampleRate && sampleRate !== rate) throw new Error("Inconsistent audio editions");
    sampleRate = rate;
    const from = clock();
    frames += count;
    const id = bytes("ch" + audio.length + "\0");
    names.push(id);
    markers.push(frame("CHAP", join(id, from, clock(), new Uint8Array(8).fill(255), label("TIT2", chapter))));
    audio.push(new Blob([mp3.slice(start)]));
  }

  function finish() {
    if (!audio.length || audio.length > 255) throw new Error("Invalid chapter count");
    const toc = frame("CTOC", join(bytes("toc\0"), new Uint8Array([3, names.length]), ...names));
    const tag = join(label("TIT2", title), label("TPE1", "KingsWord Training Institute · Computer narration"),
      label("TALB", "Biblical Foundations · Module 2"), label("TCOM", "Dr. Kay Ijisesan"),
      label("TCON", "Audiobook"), toc, ...markers);
    const size = new Uint8Array([21, 14, 7, 0].map(shift => (tag.length >>> shift) & 127));
    return new Blob([bytes("ID3"), new Uint8Array([3, 0, 0]), size, tag, ...audio], { type: "audio/mpeg" });
  }
  return { append, finish };
}
