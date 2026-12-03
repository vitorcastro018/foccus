import { NextResponse } from "next/server";
import { q } from "@/lib/db";
import { sha256 } from "@/lib/auth";
import { dropFrame, isWatched, MAX_FRAME_BYTES, putFrame } from "@/lib/live";

export const dynamic = "force-dynamic";

async function authDevice(req: Request) {
  const key = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!key) return null;
  const [d] = await q<{ id: string; live_view: boolean }>(
    `select d.id, o.live_view from devices d join organizations o on o.id=d.org_id where d.device_key_hash=$1`,
    [sha256(key)]
  );
  return d ?? null;
}

/** O agente pergunta se alguém está assistindo a tela. Resposta: { watch } (sempre falso se o recurso estiver desligado). */
export async function GET(req: Request) {
  const d = await authDevice(req);
  if (!d) return NextResponse.json({ error: "dispositivo desconhecido" }, { status: 401 });
  const watch = d.live_view && isWatched(d.id);
  if (!watch) dropFrame(d.id); // ninguém assistindo: nada de quadro guardado
  return NextResponse.json({ watch });
}

/** O agente envia um quadro (image/jpeg). Resposta: { watch } indica se deve continuar enviando. */
export async function POST(req: Request) {
  const d = await authDevice(req);
  if (!d) return NextResponse.json({ error: "dispositivo desconhecido" }, { status: 401 });
  if (!d.live_view || !isWatched(d.id)) { dropFrame(d.id); return NextResponse.json({ watch: false }); }

  const buf = Buffer.from(await req.arrayBuffer());
  const isJpeg = buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8;
  if (!isJpeg || buf.length > MAX_FRAME_BYTES) return NextResponse.json({ error: "quadro inválido" }, { status: 400 });
  putFrame(d.id, buf);
  return NextResponse.json({ watch: true });
}
