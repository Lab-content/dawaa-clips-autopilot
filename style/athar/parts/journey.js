// A road with stops that light up one after the other. { "stops": [{ "text": "…", "at": 8.2 }, …] }, 2 to 5 stops.
export default {
  needs: ["stops"],
  sounds: (s) => s.stops.map((x, i) => ({ t: (typeof x === "object" ? x.at : undefined) ?? s.from + .5 + i * .8, name: "land" })),
  make(card, s, { el, ease }) {
    const box = el("div", "journey"), n = s.stops.length, rows = s.stops.map((x, i) => { const r = el("div", "stop"), d = el("i"); r.append(d, el("span", "label", x.text ?? x)); box.append(r); return { r, d, at: (typeof x === "object" ? x.at : undefined) ?? s.from + .5 + i * .8 }; }), line = el("b"); box.prepend(line); card.append(box);
    box.insertAdjacentHTML("beforeend", `<style>.journey { position: relative; display: grid; gap: 34px; width: 760px; text-align: start; } .journey b { position: absolute; inset-inline-start: 27px; top: 34px; bottom: 34px; width: 6px; border-radius: 3px; background: var(--gold); transform-origin: top; } .stop { display: grid; grid-template-columns: 60px 1fr; gap: 30px; align-items: center; } .stop i { width: 60px; height: 60px; border-radius: 50%; border: 6px solid var(--gold); background: var(--paper); position: relative; } .stop .label { font-size: 54px; }</style>`);
    return (t) => { const lit = rows.reduce((k, x) => k + ease((t - x.at) / .5), 0); line.style.transform = `scaleY(${Math.min(1, Math.max(0, (lit - 1) / Math.max(1, n - 1)))})`; rows.forEach((x) => { const p = ease((t - x.at) / .5); x.r.style.opacity = .28 + p * .72; x.d.style.background = p > .5 ? "var(--gold)" : "var(--paper)"; x.d.style.transform = `scale(${1 + Math.sin(p * Math.PI) * .18})`; }); };
  },
};
