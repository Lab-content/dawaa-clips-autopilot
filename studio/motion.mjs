#!/usr/bin/env node
// A sheet of moments in a row, to judge movement and transitions.   node studio/motion.mjs clip.json out.jpg from to [pictures]
import { spawnSync } from "node:child_process"; import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import { ff } from "./page.mjs";
const [, , edit, out, from, to, n = 24] = process.argv, tmp = fs.mkdtempSync(path.join(os.tmpdir(), "move-")), at = Array.from({ length: +n }, (_, i) => +from + (i * (to - from)) / (n - 1));
const r = spawnSync("node", [new URL("render.mjs", import.meta.url).pathname, edit, tmp, "--stills", "--at", at.map((x) => x.toFixed(3)).join(",")], { stdio: ["ignore", "inherit", "inherit"] }); if (r.status) process.exit(1); ff("-i", path.join(tmp, "sheet.jpg"), "-q:v", 3, out); fs.rmSync(tmp, { recursive: true });
