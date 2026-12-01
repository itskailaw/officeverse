import { parseCip } from "./cip.ts";
export { CIP_ENCODINGS } from "./cip.ts";
import { parseAss, parseSbv, parseSrt, parseVtt } from "./text-formats.ts";
import { SubtitleError, type SubDoc, type SubFormat } from "./types.ts";

export * from "./types.ts";

export const SUB_EXTS: SubFormat[] = ["cip", "srt", "vtt", "sbv", "ass"];

export function formatOf(name: string): SubFormat | null {
  const e = name.toLowerCase().split(".").pop() ?? "";
  if (e === "ssa") return "ass";
  return (SUB_EXTS as string[]).includes(e) ? (e as SubFormat) : null;
}

/** .cip is ANSI rich text (read as latin1 so bytes round-trip); the others are UTF-8 text. */
export function decodeSubtitle(bytes: Uint8Array, format: SubFormat) {
  if (format === "cip") {
    let s = "";
    for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192));
    return s;
  }
  return decodeText(bytes);
}

/**
 * Text subtitles come in many encodings: UTF-8 (with or without BOM), "Unicode" UTF-16 from Windows tools,
 * or older Chinese code pages. Work out which one from the bytes.
 */
export function decodeText(bytes: Uint8Array): string {
  const strip = (t: string) => t.replace(/^\uFEFF/, "");
  if (bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) return strip(new TextDecoder("utf-8").decode(bytes));
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return strip(new TextDecoder("utf-16le").decode(bytes));
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return strip(new TextDecoder("utf-16be").decode(bytes));
  // UTF-16 without a BOM: lots of zero bytes on one side
  const n = Math.min(bytes.length, 4000);
  let evenZero = 0;
  let oddZero = 0;
  for (let i = 0; i < n; i++) if (bytes[i] === 0) (i % 2 ? oddZero++ : evenZero++);
  if (oddZero > n / 6 && oddZero > evenZero * 3) return strip(new TextDecoder("utf-16le").decode(bytes));
  if (evenZero > n / 6 && evenZero > oddZero * 3) return strip(new TextDecoder("utf-16be").decode(bytes));
  for (const label of ["utf-8", "gbk", "big5"]) {
    try {
      return strip(new TextDecoder(label, { fatal: true }).decode(bytes));
    } catch {}
  }
  return strip(new TextDecoder("windows-1252").decode(bytes));
}
export function encodeSubtitle(text: string, format: SubFormat): Uint8Array {
  if (format === "cip") {
    const out = new Uint8Array(text.length);
    for (let i = 0; i < text.length; i++) {
      const c = text.charCodeAt(i);
      if (c > 255) throw new SubtitleError("Internal error: unescaped character in .cip output.");
      out[i] = c;
    }
    return out;
  }
  return new TextEncoder().encode(text);
}

export function parseSubtitle(text: string, format: SubFormat, opts: { encoding?: string } = {}): SubDoc {
  switch (format) {
    case "cip":
      return parseCip(text, opts);
    case "srt":
      return parseSrt(text);
    case "vtt":
      return parseVtt(text);
    case "sbv":
      return parseSbv(text);
    case "ass":
      return parseAss(text);
  }
}
