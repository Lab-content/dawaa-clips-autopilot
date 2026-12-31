// Muffled, like a nasheed heard from the next room: the words melt, the melody stays. Used on every audio of the owner's nasheed folder.
//   node studio/muffle.mjs in.mp3 out.mp3 [light|medium|strong]
import path from "node:path"; import { fileURLToPath } from "node:url"; import { ff } from "./page.mjs";
const CUT = { light: 1100, medium: 650, strong: 380 };
/** The ffmpeg filters: the top is closed twice (24 dB an octave), the walls answer a little, both ears hear nearly the same, and the level is evened. */
export const muffle = (how = "medium") => { const f = CUT[how] ?? CUT.medium; return `aformat=channel_layouts=stereo,highpass=f=70,lowpass=f=${f}:p=2,lowpass=f=${f}:p=2,aecho=0.85:0.7:43|71|113:0.24|0.17|0.11,lowpass=f=${f * 1.6}:p=2,stereotools=slev=0.55,equalizer=f=${f * .55}:t=q:w=1:g=3,acompressor=threshold=0.08:ratio=2.5:attack=60:release=700:makeup=2`; };
if (process.argv[1] === fileURLToPath(import.meta.url)) { const [i, o, how] = process.argv.slice(2); if (!i || !o || path.resolve(i) === path.resolve(o)) throw new Error("muffle.mjs in out [light|medium|strong]"); ff("-i", i, "-vn", "-map_metadata", -1, "-af", muffle(how) + ",loudnorm=I=-18:TP=-2:LRA=9", "-ar", 44100, "-b:a", "192k", o); }
