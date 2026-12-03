import { getSession } from "@/lib/auth";
import { q } from "@/lib/db";
import { getFrame } from "@/lib/live";

export const dynamic = "force-dynamic";

/** Último quadro da tela da máquina (image/jpeg). 204 enquanto o agente ainda não enviou. */
export async function GET(_: Request, { params }: { params: { id: string } }) {
  const s = getSession();
  if (!s || s.role !== "admin") return new Response(null, { status: 403 });
  if (!/^[0-9a-f-]{36}$/i.test(params.id)) return new Response(null, { status: 400 });
  const [d] = await q<{ id: string }>("select id from devices where id=$1 and org_id=$2", [params.id, s.orgId]);
  if (!d) return new Response(null, { status: 404 });

  const f = getFrame(d.id);
  if (!f || Date.now() - f.at > 30_000) return new Response(null, { status: 204 });
  return new Response(new Uint8Array(f.buf), {
    headers: { "Content-Type": "image/jpeg", "Cache-Control": "no-store", "X-Frame-At": String(f.at) },
  });
}
