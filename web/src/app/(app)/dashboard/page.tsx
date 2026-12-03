import Link from "next/link";
import { requireSession } from "@/lib/auth";
import { parseDays } from "@/lib/queries";
import { deviceOptions } from "@/lib/analytics";
import { PageHeader, PeriodTabs } from "@/components/ui";
import { Analytics } from "@/components/Analytics";
import { MachineSelect } from "@/components/MachineSelect";

export default async function Dashboard({ searchParams }: { searchParams: { d?: string; m?: string; u?: string } }) {
  const s = requireSession();
  const days = parseDays(searchParams.d);
  const devices = await deviceOptions(s.orgId);
  const users = Array.from(new Set(devices.map((d) => d.windows_user).filter((u): u is string => !!u))).sort((a, b) => a.localeCompare(b));

  const machine = devices.find((d) => d.id === searchParams.m);
  const user = !machine && searchParams.u && users.includes(searchParams.u) ? searchParams.u : undefined;
  // Escopo da análise: uma máquina, todas as máquinas de um usuário, ou tudo.
  const scope = machine ? machine.id : user ? devices.filter((d) => d.windows_user === user).map((d) => d.id) : undefined;
  const extra = machine ? `m=${machine.id}` : user ? `u=${encodeURIComponent(user)}` : undefined;

  return (
    <>
      <PageHeader
        title={machine ? `Dashboard · ${machine.hostname}` : user ? `Dashboard · ${user}` : "Dashboard"}
        subtitle={
          machine ? "Análise individual da máquina."
          : user ? "Análise do usuário em todas as máquinas em que ele usa o agente."
          : "Visão geral do uso de aplicativos e sites da sua equipe."
        }
        right={
          <div className="flex flex-wrap items-center gap-3">
            {machine && <Link href={`/devices/${machine.id}?d=${days}`} className="btn-ghost">Detalhes da máquina →</Link>}
            <MachineSelect devices={devices} users={users} machine={machine?.id ?? ""} user={user ?? ""} days={days} />
            <PeriodTabs base="/dashboard" days={days} extra={extra} />
          </div>
        }
      />
      {devices.length === 0 && (
        <div className="mb-8 rounded-xl border border-dashed border-line p-8 text-center text-sm text-muted">
          Nenhuma máquina conectada ainda. <Link href="/settings" className="text-brand2 underline">Gere um token de instalação</Link> para registrar o primeiro agente.
        </div>
      )}
      <Analytics orgId={s.orgId} days={days} device={scope} />
    </>
  );
}
