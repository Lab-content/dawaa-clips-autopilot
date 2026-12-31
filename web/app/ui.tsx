"use client";
// The small pieces every screen is made of.
import type { ReactNode } from "react";
import type { Row } from "./types";

const P: Record<string, string> = {
  home: "M4 11.2 12 4l8 7.200V19a1.500 1.500 0 0 1-1.500 1.500H15v-6H9v6H5.500A1.500 1.500 0 0 1 4 19z", link: "M10 14a4 4 0 0 0 5.700 0l3-3A4 4 0 0 0 13 5.300l-1 1M14 10a4 4 0 0 0-5.700 0l-3 3a4 4 0 0 0 5.700 5.700l1-1", clip: "M5 4.500h14A1.500 1.500 0 0 1 20.500 6v12a1.500 1.500 0 0 1-1.500 1.500H5A1.500 1.500 0 0 1 3.500 18V6A1.500 1.500 0 0 1 5 4.500zM10 9v6l5-3z", stats: "M5 20v-7M12 20V4M19 20v-10",
  plus: "M12 5v14M5 12h14", minus: "M5 12h14", bell: "M6 16.500V11a6 6 0 0 1 12 0v5.500l1.500 2h-15zM10 21h4", gear: "M4 7h9M17 7h3M4 17h3M11 17h9M15 4.500v5M9 14.500v5", back: "M14.500 5.500 8 12l6.500 6.500", next: "M9.500 5.500 16 12l-6.500 6.500", check: "m5 12.500 4.500 4.500L19 7.500", x: "M6.500 6.500l11 11M17.500 6.500l-11 11", up: "M12 16V4.500M7 9l5-5 5 5M4.500 15.500V19A1.500 1.500 0 0 0 6 20.500h12a1.500 1.500 0 0 0 1.500-1.500v-3.500",
  search: "M10.500 4a6.500 6.500 0 1 0 0 13 6.500 6.500 0 0 0 0-13zM15.500 15.500 20 20", clock: "M12 3.500a8.500 8.500 0 1 0 0 17 8.500 8.500 0 0 0 0-17zM12 7.500V12l3 2", down: "M12 4v11M7 10.500l5 5 5-5M5 20h14", words: "M5 6h14M5 11h14M5 16h8", cut: "M6 4.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5zM6 14.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5zM8 8.500 20 17M8 15.500 20 7", send: "M20.500 3.500 10 14M20.500 3.500 14 20.500 10 14 3.500 10z", alert: "M12 4 2.800 20h18.400zM12 10v4.500M12 17.200v.1", play: "M8 5.500v13l10.500-6.500z", phone: "M8 3h8a1.500 1.500 0 0 1 1.500 1.500v15A1.500 1.500 0 0 1 16 21H8a1.500 1.500 0 0 1-1.500-1.500v-15A1.500 1.500 0 0 1 8 3zM11 18h2",
};
export const Icon = ({ n }: { n: string }) => <svg className="i" viewBox="0 0 24 24" aria-hidden="true"><path d={P[n]} /></svg>;
export const Card = ({ title, side, children, id, className = "" }: { title?: ReactNode; side?: ReactNode; children: ReactNode; id?: string; className?: string }) => <section id={id} className={`card ${className}`}>{(title || side) && <div className="head">{title && <h2>{title}</h2>}{side}</div>}{children}</section>;
/** A ring that fills. v: 0 to 1. */
export const Ring = ({ v, children, size = 118, tone = "" }: { v: number; children?: ReactNode; size?: number; tone?: string }) => <div className={`ring ${tone}`} style={{ width: size, height: size }}><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="42" /><circle className="on" cx="50" cy="50" r="42" pathLength={100} style={{ "--v": 100 - Math.max(0, Math.min(1, v)) * 100, opacity: v > 0 ? 1 : 0 } as React.CSSProperties} /></svg><div>{children}</div></div>;
export const Thumb = ({ c, n = "clip" }: { c?: Row; n?: string }) => (c?.Cover ? <img className="thumb" loading="lazy" src={`/api/file/${c.Cover}`} alt="" /> : <span className="thumb"><Icon n={n} /></span>);
export const Switch = ({ on, set, children }: { on: boolean; set: () => void; children: ReactNode }) => <label className="switch"><span>{children}</span><input type="checkbox" role="switch" checked={on} onChange={set} /></label>;
export const Chips = ({ of, value, set, label }: { of: [string, string][]; value: string; set: (v: string) => void; label: string }) => <div className="chips" role="group" aria-label={label}>{of.map(([k, name]) => <button key={k} aria-pressed={k === value} onClick={() => set(k)}>{name}</button>)}</div>;
/** A number with a minus and a plus: no keyboard needed. */
export function Stepper({ label, value, set, by = 1, min, max, unit }: { label: string; value: number | string; set: (v: string) => void; by?: number; min: number; max: number; unit?: string }) {
  const n = Number(value) || 0, to = (x: number) => set(String(Math.max(min, Math.min(max, x))));
  return <div className="stepper"><label><span>{label}{unit && <small> {unit}</small>}</span><input type="number" inputMode="numeric" min={min} max={max} value={value} onChange={(e) => set(e.target.value)} /></label><button type="button" aria-label={`Less: ${label}`} disabled={n <= min} onClick={() => to(n % by ? Math.floor(n / by) * by : n - by)}><Icon n="minus" /></button><button type="button" aria-label={`More: ${label}`} disabled={n >= max} onClick={() => to(n % by ? Math.ceil(n / by) * by : n + by)}><Icon n="plus" /></button></div>;
}
