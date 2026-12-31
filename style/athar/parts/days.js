// A month of small circles that fill day after day. { "days": 30, "label": "…" }. For habits, steadiness, Ramadan.
export default {
  needs: ["days", "label"],
  sounds: (s) => Array.from({ length: 5 }, (_, i) => ({ t: s.from + .5 + i * (s.to - s.from - 1.6) / 5, name: "tick" })),
  make(card, s, { el, ease }) {
    const g = el("div", "days"), n = Math.min(60, s.days), all = Array.from({ length: n }, () => { const i = el("i"); g.append(i); return i; }); card.append(g, el("p", "label", s.label)); card.insertAdjacentHTML("beforeend", "<style>.days { display: grid; grid-template-columns: repeat(6, 78px); gap: 24px; } .days i { height: 78px; border-radius: 50%; border: 5px solid var(--gold); }</style>");
    return (t) => { const k = Math.min(1, Math.max(0, (t - s.from - .4) / (s.to - s.from - 1.4))) * n; all.forEach((x, i) => { const p = ease(k - i); x.style.background = `rgba(201,163,91,${p})`; x.style.transform = `scale(${.86 + p * .14})`; }); };
  },
};
