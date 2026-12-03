"use client";

import { useRouter } from "next/navigation";

type Props = {
  devices: { id: string; hostname: string }[];
  users: string[];
  machine: string;
  user: string;
  days: number;
};

const sel = "rounded-lg border border-line bg-panel px-3 py-2 text-sm outline-none focus:border-brand";

/** Filtros do dashboard: por usuário do Windows ou por máquina (escolher um limpa o outro). */
export function MachineSelect({ devices, users, machine, user, days }: Props) {
  const router = useRouter();
  const go = (k: "m" | "u", v: string) => router.push(`/dashboard?d=${days}${v ? `&${k}=${encodeURIComponent(v)}` : ""}`);
  return (
    <>
      <select value={user} onChange={(e) => go("u", e.target.value)} className={sel} aria-label="Filtrar por usuário">
        <option value="">Todos os usuários</option>
        {users.map((u) => <option key={u} value={u}>{u}</option>)}
      </select>
      <select value={machine} onChange={(e) => go("m", e.target.value)} className={sel} aria-label="Filtrar por máquina">
        <option value="">Todas as máquinas</option>
        {devices.map((d) => <option key={d.id} value={d.id}>{d.hostname}</option>)}
      </select>
    </>
  );
}
