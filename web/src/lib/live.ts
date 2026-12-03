// Estado em memória da visualização ao vivo (processo único). Nada vai para disco nem para o banco:
// o último quadro de cada máquina existe só enquanto alguém assiste e é descartado em seguida.
type Frame = { buf: Buffer; at: number };
type State = { watch: Map<string, number>; frames: Map<string, Frame> };
const g = globalThis as unknown as { __foccusLive?: State };
const st: State = (g.__foccusLive ??= { watch: new Map(), frames: new Map() });

/** Sem batimento do visualizador por este tempo, a transmissão para. */
export const WATCH_TTL_MS = 20_000;
export const MAX_FRAME_BYTES = 3 * 1024 * 1024;

/** Renova a visualização. Retorna true se ela estava parada (início de uma nova sessão). */
export function touchWatch(deviceId: string): boolean {
  const wasActive = (st.watch.get(deviceId) ?? 0) > Date.now();
  st.watch.set(deviceId, Date.now() + WATCH_TTL_MS);
  return !wasActive;
}
export const isWatched = (deviceId: string) => (st.watch.get(deviceId) ?? 0) > Date.now();
export function putFrame(deviceId: string, buf: Buffer) { st.frames.set(deviceId, { buf, at: Date.now() }); }
export const getFrame = (deviceId: string) => st.frames.get(deviceId);
export function dropFrame(deviceId: string) { st.frames.delete(deviceId); st.watch.delete(deviceId); }
