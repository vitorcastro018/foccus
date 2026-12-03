import { NextResponse } from "next/server";
import { q } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { touchWatch } from "@/lib/live";

export const dynamic = "force-dynamic";

/** Batimento do visualizador (a cada poucos segundos). Só admin, só se o recurso estiver ligado. Registra auditoria ao iniciar. */
export async function POST(_: Request, { params }: { params: { id: string } }) {
  const s = getSession();
  if (!s || s.role !== "admin") return NextResponse.json({ error: "apenas administradores" }, { status: 403 });
  if (!/^[0-9a-f-]{36}$/i.test(params.id)) return NextResponse.json({ error: "id inválido" }, { status: 400 });

  const [d] = await q<{ id: string; live_view: boolean }>(
    `select d.id, o.live_view from devices d join organizations o on o.id=d.org_id where d.id=$1 and d.org_id=$2`,
    [params.id, s.orgId]
  );
  if (!d) return NextResponse.json({ error: "máquina não encontrada" }, { status: 404 });
  if (!d.live_view) return NextResponse.json({ error: "visualização ao vivo desligada nas configurações" }, { status: 403 });

  if (touchWatch(d.id)) {
    await q("insert into live_view_audit(org_id, device_id, user_id) values($1,$2,$3)", [s.orgId, d.id, s.userId]);
  }
  return NextResponse.json({ ok: true });
}
