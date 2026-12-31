"use client";
import { useState } from "react";
import { dir, nb, when, type P } from "./types";

const OF: [string, string][] = [["Views", "views"], ["Likes", "likes"], ["Shares", "shares"], ["Saves", "saves"], ["Kept %", "watched"]];
/** The line is the chart: slide a finger along it to read each post. */
export function Stats({ d, show, go }: P) {
  const pub = d.clips.filter((c) => c.Status === "Published").sort((a, b) => String(a["Published at"]).localeCompare(b["Published at"])), [k, setK] = useState("Views"), all = pub.map((c) => Number(c[k]) || 0), top = Math.max(...all, 1), best = all.indexOf(Math.max(...all)), [i, setI] = useState<number | null>(null);
  if (!pub.length) return <div className="stage tall"><h1>No numbers yet</h1><p data-l="top">They appear the day after the first post</p><button className="dot" data-l="dot" onClick={() => go("Add")}>Add a link</button></div>;
  const mid = (x: string) => { const v = pub.map((c) => c[x]).filter((y) => typeof y === "number").sort((a, b) => a - b); return v.length ? v[Math.floor(v.length / 2)] : null; }, show1 = (x: string, v: number | null) => nb(v) + (x === "Kept %" && v !== null ? "%" : "");
  const n = Math.min(i ?? best, pub.length - 1), c = pub[n], ys = all.map((v) => .04 + .92 * v / top), word = OF.find((x) => x[0] === k)![1];
  return <>
    <div className="stage"><h1 className="huge">{show1(k, typeof c[k] === "number" ? c[k] : null)}</h1><p>{word}{i === null && pub.length > 1 ? ", best clip" : `, ${when(c["Published at"])}`}</p>
      <div className="chart" data-l="chart" data-v={ys.map((y) => y.toFixed(3)).join(",")}><i style={{ left: pub.length > 1 ? `calc(14px + (100% - 28px) * ${n / (pub.length - 1)})` : "50%", top: `${(1 - ys[n]) * 100}%` }} />
        {pub.length > 1 && <input type="range" min={0} max={pub.length - 1} value={n} aria-label="Which post" aria-valuetext={`${c.Name}: ${show1(k, c[k] ?? null)} ${word}`} onChange={(e) => { setI(Number(e.target.value)); navigator.vibrate?.(4); }} />}</div>
      <button className="link name" dir={dir(c.Name)} onClick={() => show(c.id)}>{c.Name}</button>
      <div className="metrics" role="group" aria-label="Which number">{OF.map(([x, w]) => <button key={x} aria-pressed={x === k} onClick={() => setK(x)}><b>{show1(x, typeof c[x] === "number" ? c[x] : null)}</b>{w}</button>)}</div></div>
    <div className="rest">
      <section><h2>A usual clip</h2><p className="small">Half of your clips do better, half do less.</p><div className="stats">{OF.map(([x, w]) => <div key={x}><b>{show1(x, mid(x))}</b><span>{w}</span></div>)}</div></section>
      <section><h2>Every post</h2><div className="scroll"><table><thead><tr><th>Clip</th><th>Views</th><th>Likes</th><th>Shares</th><th>Saves</th><th>Watched</th></tr></thead><tbody>{[...pub].reverse().map((x) => <tr key={x.id}><td><button className="link" onClick={() => show(x.id)} dir="auto">{x.Name}</button><div className="small">{when(x["Published at"])}</div></td>{OF.map(([m]) => <td key={m}>{show1(m, typeof x[m] === "number" ? x[m] : null)}</td>)}</tr>)}</tbody></table></div></section>
    </div></>;
}
