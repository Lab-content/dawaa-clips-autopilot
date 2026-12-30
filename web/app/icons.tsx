const P: Record<string, string> = {
  Home: "M4 9.5 10 4l6 5.5V16h-4v-4H8v4H4z", Links: "M8.5 11.5l3-3M7 9l-2 2a3 3 0 0 0 4 4l2-2M13 11l2-2a3 3 0 0 0-4-4l-2 2", Clips: "M3 5h14v10H3zM8.5 8v4l3.5-2z", Stats: "M4 16v-4M8 16V8M12 16v-6M16 16V4", Settings: "M3 6h7M14 6h3M3 14h3M10 14h7M12 4v4M8 12v4",
  x: "m6 6 8 8M14 6l-8 8", live: "M10 9a1 1 0 1 0 0 2 1 1 0 0 0 0-2zM6.5 6.5a5 5 0 0 0 0 7M13.5 6.5a5 5 0 0 1 0 7", back: "m11 5-5 5 5 5M6 10h9", clock: "M10 3a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM10 6.5V10l2.5 1.5",
};
export const Icon = ({ n }: { n: string }) => <svg viewBox="0 0 20 20" aria-hidden="true"><path d={P[n]} /></svg>;
