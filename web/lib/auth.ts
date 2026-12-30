// One-user login: APP_PASSWORD -> HMAC-signed cookie (APP_SECRET). Server-only.
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

const COOKIE = "clips_session";
const DAYS = 30;

function sign(v: string) {
  return createHmac("sha256", process.env.APP_SECRET || "").update(v).digest("hex");
}

export function checkPassword(p: string): boolean {
  const want = Buffer.from(process.env.APP_PASSWORD || "");
  const got = Buffer.from(p || "");
  return !!process.env.APP_SECRET && want.length > 0 && want.length === got.length && timingSafeEqual(want, got);
}

export function sessionCookie() {
  const exp = String(Date.now() + DAYS * 864e5);
  return { name: COOKIE, value: `${exp}.${sign(exp)}`, httpOnly: true, secure: true, sameSite: "lax" as const, path: "/", maxAge: DAYS * 86400 };
}

export async function isAuthed(): Promise<boolean> {
  if (!process.env.APP_SECRET) return false;
  const v = (await cookies()).get(COOKIE)?.value || "";
  const [exp, sig] = v.split(".");
  if (!exp || !sig || Number(exp) < Date.now()) return false;
  const a = Buffer.from(sig), b = Buffer.from(sign(exp));
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function guard(): Promise<NextResponse | null> {
  return (await isAuthed()) ? null : NextResponse.json({ error: "login required" }, { status: 401 });
}

export const COOKIE_NAME = COOKIE;

/** Keys made from APP_SECRET, so there is nothing more to create or to store: "engine" for the editor, "tick" for the clock. */
export const keyFor = (use: "engine" | "tick") => createHmac("sha256", process.env.APP_SECRET || "").update("key:" + use).digest("base64url").slice(0, 32);
export function hasKey(use: "engine" | "tick", given: string): boolean {
  const a = Buffer.from(given || ""), b = Buffer.from(keyFor(use));
  return !!process.env.APP_SECRET && a.length === b.length && timingSafeEqual(a, b);
}
