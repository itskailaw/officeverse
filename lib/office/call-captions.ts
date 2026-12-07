// Video-call subtitles: split a reply into short caption lines and pick the one being spoken.
// Pure, unit-tested.

/** Plain text for captions: no markdown, links or extra spaces. */
export function captionText(md: string): string {
  return md
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[*_#>`|]/g, "")
    .replace(/^\s*[-•]\s+/gm, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Caption lines of at most `max` characters, broken at sentence ends, then at spaces. */
export function captionLines(text: string, max = 90): { text: string; start: number }[] {
  const out: { text: string; start: number }[] = [];
  const re = /[^.!?]+[.!?]*\s*/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    let piece = m[0];
    let start = m.index;
    while (piece.trim().length > max) {
      const cut = piece.lastIndexOf(" ", max);
      const at = cut > 20 ? cut : max;
      out.push({ text: piece.slice(0, at).trim(), start });
      start += at;
      piece = piece.slice(at);
    }
    if (piece.trim()) out.push({ text: piece.trim(), start: start + (piece.length - piece.trimStart().length) });
  }
  return out;
}

/** Which caption line holds this character (from the speech engine's word events). */
export function lineAt(lines: { start: number }[], charIndex: number): number {
  let i = 0;
  for (let k = 0; k < lines.length; k++) if (lines[k].start <= charIndex) i = k;
  return i;
}
