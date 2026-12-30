import { NextResponse } from "next/server";
import { guard } from "@/lib/auth";
import { create, query } from "@/lib/notion";

export async function POST(req: Request) {
  const no = await guard();
  if (no) return no;
  const s = await req.json();
  if (!/^https:\/\//.test(s?.endpoint) || !s?.keys?.p256dh || !s?.keys?.auth) return NextResponse.json({ error: "bad subscription" }, { status: 400 });
  const Text = JSON.stringify({ endpoint: s.endpoint, keys: s.keys });
  if (!(await query("System", { Kind: ["Device"] })).some((r) => r.Text === Text)) await create("System", { Name: "phone or computer", Kind: "Device", Text });
  return NextResponse.json({ ok: true });
}
