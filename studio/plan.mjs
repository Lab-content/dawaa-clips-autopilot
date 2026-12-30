// Pure calculations of an edit: where the cuts really fall and when each word is said in the finished clip.
const PAD = 0.12;

/** Moves each cut into the silence around the words, so no word is ever cut in half. */
export function snap(parts, words, total) {
  return parts.map(({ from, to }) => {
    if (!(to > from)) throw new Error(`a part goes from ${from} to ${to}`);
    const inside = words.filter((w) => (w[0] + w[1]) / 2 >= from && (w[0] + w[1]) / 2 <= to);
    if (!inside.length) return { from: Math.max(0, from), to: Math.min(total, to) };
    const first = inside[0], last = inside.at(-1), before = words[words.indexOf(first) - 1], after = words[words.indexOf(last) + 1];
    // half of the silence at most, so the neighbour word is not heard
    return { from: Math.max(0, first[0] - Math.min(PAD, before ? Math.max(0, first[0] - before[1]) / 2 : PAD)), to: Math.min(total, last[1] + Math.min(PAD * 2, after ? Math.max(0, after[0] - last[1]) / 2 : PAD * 2)) };
  });
}

/** Words with their time in the finished clip. `fix` corrects words the transcription heard wrong: { "wrong": "right" }. */
export function timeline(parts, words, fix = {}) {
  const out = []; let at = 0;
  for (const p of parts) {
    for (const [a, b, w] of words) if ((a + b) / 2 >= p.from && (a + b) / 2 <= p.to) out.push({ from: +(at + Math.max(0, a - p.from)).toFixed(3), to: +(at + Math.min(p.to, b) - p.from).toFixed(3), text: fix[w] ?? w });
    at += p.to - p.from;
  }
  return { words: out, seconds: +at.toFixed(3) };
}

/** Short groups of words for the screen: cut at a pause, at the end of a sentence, or when the line is full. */
export function lines(words, max = 5, chars = 26) {
  const out = []; let cur = [];
  words.forEach((w, i) => {
    cur.push(w); const next = words[i + 1], size = cur.map((x) => x.text).join(" ").length;
    if (!next || cur.length >= max || size + 1 + next.text.length > chars || next.from - w.to > 0.45 || /[.!?؟،,;:…]$/.test(w.text)) { out.push({ from: cur[0].from, to: next ? Math.min(next.from, w.to + 0.6) : w.to + 0.4, words: cur }); cur = []; }
  });
  return out;
}
