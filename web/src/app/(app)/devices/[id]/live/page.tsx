import Link from "next/link";
import { notFound } from "next/navigation";
import { requireSession } from "@/lib/auth";
import { q } from "@/lib/db";
import { PageHeader } from "@/components/ui";
import { LiveScreen } from "@/components/LiveScreen";

export default async function LivePage({ params }: { params: { id: string } }) {
  const s = requireSession();
  if (!/^[0-9a-f-]{36}$/i.test(params.id)) notFound();
  const [d] = await q<{ id: string; hostname: string; windows_user: string | null; live_view: boolean }>(
    `select d.id, d.hostname, d.windows_user, o.live_view from devices d join organizations o on o.id=d.org_id where d.id=$1 and d.org_id=$2`,
    [params.id, s.orgId]
  );
  if (!d) notFound();

  return (
    <>
      <Link href={`/devices/${d.id}`} className="mb-4 inline-block text-sm text-muted hover:text-white">← {d.hostname}</Link>
      <PageHeader title={`Tela ao vivo · ${d.hostname}`} subtitle={d.windows_user ?? "usuário desconhecido"} />
      {s.role !== "admin" ? (
        <p className="card text-sm text-muted">Apenas administradores podem ver a tela das máquinas.</p>
      ) : !d.live_view ? (
        <p className="card text-sm text-muted">
          A visualização em tempo real está desligada. Ative em <Link href="/settings" className="text-brand2 underline">Configurações</Link>.
        </p>
      ) : (
        <>
          <LiveScreen deviceId={d.id} />
          <p className="mt-3 text-xs text-muted">O colaborador é avisado pelo agente enquanto você assiste. Esta visualização foi registrada na auditoria.</p>
        </>
      )}
    </>
  );
}
