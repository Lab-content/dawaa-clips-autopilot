"use client";
import { useState } from "react";
import { dir, nb, when, type P } from "./types";
import { Card, Chips, Icon, Ring, Thumb } from "./ui";

const OF: [string, string][] = [["Views", "Views"], ["Likes", "Likes"], ["Shares", "Shares"], ["Saves", "Saves"], ["Kept %", "Watched"]];
/** Slide a finger along the chart to read each post. */
export function Stats({ d, show, go }: P) {
  const pub = d.clips.filter((c) => c.Status === "Published").sort((a, b) => String(a["Published at"]).localeCompare(b["Published at"])), [k, setK] = useState("Views"), all = pub.map((c) => Number(c[k]) || 0), top = Math.max(...all, 1), best = all.indexOf(Math.max(...all)), [i, setI] = useState<number | null>(null);
  if (!pub.length) return <div className="page"><div className="empty"><Ring v={0} size={96}><Icon n="stats" /></Ring><h2>No numbers yet</h2><p className="soft">They appear the day after the first post.</p><button className="btn main" onClick={() => go("Add")}>Add a link</button></div></div>;
  const mid = (x: string) => { const v = pub.map((c) => c[x]).filter((y) => typeof y === "number").sort((a, b) => a - b); return v.length ? v[Math.floor(v.length / 2)] : null; }, say = (x: string, v: unknown) => nb(typeof v === "number" ? v : null) + (x === "Kept %" && typeof v === "number" ? "%" : ""), kept = mid("Kept %");
  const n = Math.min(i ?? best, pub.length - 1), c = pub[n], word = OF.find((x) => x[0] === k)![1], X = (j: number) => (pub.length > 1 ? 4 + j / (pub.length - 1) * 92 : 50), Y = (v: number) => 94 - 80 * v / top, pts = all.map((v, j) => [X(j), Y(v)]);
  const path = pts.length > 1 ? `M${pts[0][0]} ${pts[0][1]}` + pts.slice(1).map(([x, y], j) => { const [a, b] = pts[j], m = (x - a) / 2; return `C${a + m} ${b} ${x - m} ${y} ${x} ${y}`; }).join("") : `M4 ${pts[0][1]}H96`;
  return <><Chips label="Which number" of={OF} value={k} set={setK} />
    <div className="page">
      <Card><div className="head"><div><small>{word}{i === null && pub.length > 1 ? ", best clip" : ""}</small><p className="huge">{say(k, c[k])}</p></div><small>{when(c["Published at"])}</small></div>
        <div className="chart"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" key={k}><defs><linearGradient id="fill" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#f0785f" stopOpacity=".38" /><stop offset="1" stopColor="#f0785f" stopOpacity="0" /></linearGradient></defs><path className="area" d={`${path}V100H${pts.length > 1 ? X(0) : 4}Z`} /><path className="curve" d={path} pathLength={1} /></svg>
          <i className="stem" style={{ left: `${X(n)}%`, top: `${Y(all[n])}%` }} /><b className="tip" style={{ left: `${Math.max(12, Math.min(88, X(n)))}%`, top: `${Y(all[n])}%` }}>{say(k, c[k])}</b>
          {pub.length > 1 && <input type="range" min={0} max={pub.length - 1} value={n} aria-label="Which post" aria-valuetext={`${c.Name}: ${say(k, c[k])} ${word}`} onChange={(e) => { setI(Number(e.target.value)); navigator.vibrate?.(4); }} />}</div>
        <button className="item" onClick={() => show(c.id)}><Thumb c={c} /><span className="grow"><span className="cut" dir="auto">{c.Name}</span><small>{pub.length > 1 ? "Slide on the chart to change" : "Your first post"}</small></span><Icon n="next" /></button></Card>
      <Card title="A usual clip"><div className="progress"><Ring v={(kept ?? 0) / 100} tone="coral"><b>{say("Kept %", kept)}</b><small>watched</small></Ring><div className="facts">{OF.slice(0, 4).map(([x, w], j) => <button key={x} onClick={() => setK(x)}><i className={"abcd"[j]} /><span>{w}</span><b>{say(x, mid(x))}</b></button>)}</div></div></Card>
      <Card title="Every post"><div className="list">{[...pub].reverse().map((x) => <button key={x.id} className="item post" onClick={() => show(x.id)}><Thumb c={x} /><span className="grow"><span className="cut" dir={dir(x.Name)}>{x.Name}</span><small>{when(x["Published at"])}</small><span className="five">{OF.map(([m, w]) => <span key={m}><b>{say(m, x[m])}</b><small>{w}</small></span>)}</span></span></button>)}</div></Card>
    </div></>;
}
