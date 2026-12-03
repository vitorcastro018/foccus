"use client";

import { useEffect, useRef, useState } from "react";

type Status = "starting" | "live" | "waiting" | "error";

/**
 * Exibe a tela da máquina quase em tempo real: mantém a visualização ativa (batimento a cada 5 s)
 * e busca o último quadro enviado pelo agente (~1 por segundo). Ao sair da página o batimento para
 * e o agente deixa de enviar.
 */
export function LiveScreen({ deviceId }: { deviceId: string }) {
  const img = useRef<HTMLImageElement>(null);
  const [status, setStatus] = useState<Status>("starting");
  const [msg, setMsg] = useState("");
  const [age, setAge] = useState<number | null>(null);

  useEffect(() => {
    let stop = false;
    let last = "";

    const beat = async () => {
      try {
        const r = await fetch(`/api/devices/${deviceId}/watch`, { method: "POST" });
        if (!r.ok) { setStatus("error"); setMsg((await r.json().catch(() => ({}))).error ?? "Falha ao iniciar."); }
      } catch { /* tenta de novo no próximo ciclo */ }
    };

    const pull = async () => {
      while (!stop) {
        try {
          const r = await fetch(`/api/devices/${deviceId}/frame`, { cache: "no-store" });
          if (r.status === 200) {
            const url = URL.createObjectURL(await r.blob());
            if (img.current) img.current.src = url;
            if (last) URL.revokeObjectURL(last);
            last = url;
            setAge(Date.now() - Number(r.headers.get("X-Frame-At") ?? Date.now()));
            setStatus((s) => (s === "error" ? s : "live"));
          } else if (r.status === 204) {
            setStatus((s) => (s === "error" ? s : "waiting"));
          }
        } catch { /* rede instável */ }
        await new Promise((res) => setTimeout(res, 1000));
      }
    };

    beat();
    const t = setInterval(beat, 5000);
    pull();
    return () => { stop = true; clearInterval(t); if (last) URL.revokeObjectURL(last); };
  }, [deviceId]);

  return (
    <div>
      <div className="mb-3 flex items-center gap-2 text-sm">
        <span className={`h-2.5 w-2.5 rounded-full ${status === "live" ? "bg-bad animate-pulse" : "bg-muted"}`} />
        {status === "live" && <span>Ao vivo{age != null && age > 4000 ? ` · atraso de ${Math.round(age / 1000)} s` : ""}</span>}
        {status === "starting" && <span className="text-muted">Conectando…</span>}
        {status === "waiting" && <span className="text-muted">Aguardando o agente enviar a tela (até alguns segundos). Se a máquina estiver desligada, bloqueada ou offline, nada será exibido.</span>}
        {status === "error" && <span className="text-bad">{msg}</span>}
      </div>
      <div className="overflow-hidden rounded-xl border border-line bg-black">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img ref={img} alt="Tela da máquina" className={`mx-auto max-h-[75vh] w-full object-contain ${status === "live" ? "" : "hidden"}`} />
        {status !== "live" && <div className="flex h-72 items-center justify-center text-sm text-muted">Sem imagem</div>}
      </div>
    </div>
  );
}
