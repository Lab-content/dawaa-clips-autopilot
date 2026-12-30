import { NextResponse } from "next/server";
import { guard } from "@/lib/auth";
import { dir, uploadUrl } from "@/lib/drive";

/** A one-use address: the browser sends the video or the audio straight to Drive. */
export async function POST(req: Request) {
  const no = await guard();
  if (no) return no;
  const { name, mime, size } = await req.json(), ext = String(name).toLowerCase().match(/\.(mp4|mov|m4v|webm|mkv|mp3|m4a|m4b|wav|aac|ogg|opus|flac)$/)?.[0];
  if (!ext || !(size > 0 && size <= 4e9)) return NextResponse.json({ error: "Choose a video or audio file under 4 GB." }, { status: 400 });
  const file = `up-${Date.now()}${ext}`;
  try { return NextResponse.json({ url: await uploadUrl(file, await dir("uploads"), mime || "application/octet-stream", size, new URL(req.url).origin), name: file }); }
  catch { return NextResponse.json({ error: "Google Drive did not answer. Check the GOOGLE_ values in Vercel." }, { status: 502 }); }
}
