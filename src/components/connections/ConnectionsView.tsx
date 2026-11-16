"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowSquareOut,
  At,
  CheckCircle,
  Clock,
  GoogleLogo,
  Hourglass,
  LinkedinLogo,
  Lightning,
  ShieldCheck,
  TiktokLogo,
  X,
  XLogo,
  YoutubeLogo,
  InstagramLogo,
  FacebookLogo,
  PlayCircle,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import { useToast } from "@/components/ui/Toast";
import { cn, fmt } from "@/lib/utils";

type Net = "youtube" | "tiktok" | "instagram" | "facebook" | "kwai" | "linkedin" | "x";
type Conn = { handle: string; mode: "public" | "demo" | "oauth"; at: string; followers?: number; title?: string; avatar?: string };
const KEY = "clipo-connections";

const NETS: { id: Net; label: string; icon: Icon; color: string; what: string; official: string; publicOk: boolean }[] = [
  { id: "youtube", label: "YouTube", icon: YoutubeLogo, color: "var(--series-1)", what: "Shorts e vídeos longos · inscritos, views, likes", official: "Login Google + verificação do app", publicOk: true },
  { id: "tiktok", label: "TikTok", icon: TiktokLogo, color: "var(--series-2)", what: "Vídeos · seguidores, views, curtidas", official: "Auditoria da Content Posting API", publicOk: true },
  { id: "instagram", label: "Instagram", icon: InstagramLogo, color: "var(--series-3)", what: "Reels · alcance, views, salvos (conta profissional)", official: "Revisão do app pela Meta", publicOk: true },
  { id: "facebook", label: "Facebook", icon: FacebookLogo, color: "var(--series-4)", what: "Reels da página · alcance e views", official: "Revisão do app pela Meta", publicOk: true },
  { id: "kwai", label: "Kwai", icon: PlayCircle, color: "#ff8a3d", what: "Vídeos curtos · popular no Brasil", official: "Sem API pública — exportar e postar", publicOk: false },
  { id: "linkedin", label: "LinkedIn", icon: LinkedinLogo, color: "#4c8bd6", what: "Vídeos nativos · impressões", official: "Programa de parceiros do LinkedIn", publicOk: false },
  { id: "x", label: "X (Twitter)", icon: XLogo, color: "#a7a7a7", what: "Vídeos · impressões", official: "API paga do X", publicOk: false },
];

function load(): Partial<Record<Net, Conn>> {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "{}");
  } catch {
    return {};
  }
}

export function ConnectionsView({ youtubeKey, googleLogin }: { youtubeKey: boolean; googleLogin: boolean }) {
  const toast = useToast();
  const [conns, setConns] = useState<Partial<Record<Net, Conn>>>({});
  const [open, setOpen] = useState<Net | null>(null);
  useEffect(() => setConns(load()), []);

  const save = (next: Partial<Record<Net, Conn>>) => {
    setConns(next);
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {}
  };

  const connected = Object.keys(conns).length;

  return (
    <div className="mx-auto max-w-[1180px] px-4 py-6 sm:px-6 lg:px-10 lg:py-9">
      <header className="max-w-2xl">
        <p className="eyebrow mb-2">Plug and play</p>
        <h1 className="text-[2rem] font-bold leading-[1.02] tracking-[-0.045em] sm:text-[2.6rem]">Conexões</h1>
        <p className="mt-2 text-ink-3">
          Conecte cada rede uma vez e o Clipo passa a medir, comparar e publicar sozinho. Nenhum código, nenhuma senha — só o botão de cada plataforma.
        </p>
      </header>

      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        <Stat icon={<CheckCircle weight="fill" className="size-5 text-mint" />} label="Redes conectadas" value={`${connected} de ${NETS.length}`} />
        <Stat icon={<Lightning weight="fill" className="size-5 text-butter" />} label="Atualização das métricas" value="a cada 6 horas" />
        <Stat icon={<ShieldCheck weight="fill" className="size-5 text-accent" />} label="Segurança" value="tokens criptografados" />
      </div>

      <ul className="mt-6 grid gap-3 md:grid-cols-2">
        {NETS.map((n) => {
          const c = conns[n.id];
          const Icon = n.icon;
          return (
            <li key={n.id} className="card card-hover flex items-center gap-4 p-4">
              <span className="grid size-12 shrink-0 place-items-center rounded-2xl" style={{ background: `color-mix(in oklab, ${n.color} 16%, transparent)`, color: n.color }}>
                <Icon weight="fill" className="size-6" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-2 font-semibold">
                  {n.label}
                  {c && (
                    <span className={cn("rounded-full px-1.5 py-px text-[10px] font-bold uppercase", c.mode === "public" ? "bg-mint-soft text-mint" : "bg-butter-soft text-butter")}>
                      {c.mode === "public" ? "ao vivo" : "demo"}
                    </span>
                  )}
                </p>
                <p className="truncate text-xs text-ink-3">{c ? `${c.title ?? c.handle}${c.followers ? ` · ${fmt.compact(c.followers)} seguidores` : ""}` : n.what}</p>
              </div>
              {c ? (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => {
                    const next = { ...conns };
                    delete next[n.id];
                    save(next);
                    toast({ title: `${n.label} desconectado`, tone: "info" });
                  }}
                >
                  Desconectar
                </button>
              ) : (
                <button type="button" className="btn btn-primary btn-sm" onClick={() => setOpen(n.id)}>
                  Conectar
                </button>
              )}
            </li>
          );
        })}
      </ul>

      <section className="card mt-6 p-5 sm:p-6">
        <h2 className="flex items-center gap-2 font-semibold">
          <GoogleLogo weight="bold" className="size-5" /> Conta Google
        </h2>
        <p className="mt-1 text-sm text-ink-3">
          {googleLogin ? "Login com Google ativo. Use a mesma conta para conectar o YouTube." : "O login com Google será ativado quando o Client ID for configurado."}
        </p>
      </section>

      <AnimatePresence>
        {open && (
          <ConnectDialog
            net={NETS.find((n) => n.id === open)!}
            youtubeKey={youtubeKey}
            onClose={() => setOpen(null)}
            onConnected={(c) => {
              save({ ...conns, [open]: c });
              setOpen(null);
              toast({ title: "Conectado!", body: c.mode === "public" ? "Puxamos os dados públicos ao vivo." : "Usando dados de demonstração até a conexão oficial ser aprovada." });
            }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

function Stat({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="card flex items-center gap-3 p-4">
      <span className="grid size-10 place-items-center rounded-xl bg-surface-2">{icon}</span>
      <div>
        <p className="text-xs text-ink-3">{label}</p>
        <p className="font-semibold">{value}</p>
      </div>
    </div>
  );
}

function ConnectDialog({ net, youtubeKey, onClose, onConnected }: { net: (typeof NETS)[number]; youtubeKey: boolean; onClose: () => void; onConnected: (c: Conn) => void }) {
  const [handle, setHandle] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const Icon = net.icon;

  async function connectPublic() {
    const h = handle.trim().replace(/^@?/, "@");
    if (h.length < 3) return setError("Digite o @ da conta.");
    setLoading(true);
    setError(null);
    if (net.id === "youtube" && youtubeKey) {
      const r = await fetch(`/api/youtube?handle=${encodeURIComponent(h)}`);
      const data = (await r.json().catch(() => ({}))) as { channel?: { title: string; subscribers: number; avatar?: string }; error?: string };
      setLoading(false);
      if (!r.ok || !data.channel) return setError(data.error ?? "Não encontramos esse canal.");
      return onConnected({ handle: h, mode: "public", at: new Date().toISOString(), followers: data.channel.subscribers, title: data.channel.title, avatar: data.channel.avatar });
    }
    setLoading(false);
    onConnected({ handle: h, mode: "demo", at: new Date().toISOString() });
  }

  return (
    <motion.div className="fixed inset-0 z-[80] grid place-items-end bg-black/60 backdrop-blur-sm sm:place-items-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <motion.div
        role="dialog"
        aria-modal="true"
        initial={{ y: 40, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 30, opacity: 0 }}
        transition={{ type: "spring", stiffness: 380, damping: 34 }}
        className="w-full max-w-md rounded-t-[28px] border border-line-2 bg-surface p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] sm:rounded-[28px]"
      >
        <div className="flex items-start justify-between">
          <span className="grid size-12 place-items-center rounded-2xl" style={{ background: `color-mix(in oklab, ${net.color} 16%, transparent)`, color: net.color }}>
            <Icon weight="fill" className="size-6" />
          </span>
          <button type="button" className="btn btn-soft btn-icon btn-sm" onClick={onClose} aria-label="Fechar">
            <X className="size-4" />
          </button>
        </div>
        <h2 className="mt-4 text-xl font-bold tracking-[-0.03em]">Conectar {net.label}</h2>
        <p className="mt-1 text-sm text-ink-3">{net.what}</p>

        <div className="mt-5 rounded-2xl border border-line p-4">
          <p className="flex items-center gap-2 text-sm font-semibold">
            <Hourglass weight="fill" className="size-4 text-butter" /> Conexão oficial (publicar + métricas completas)
          </p>
          <p className="mt-1 text-xs text-ink-3">
            {net.official}. {net.publicOk ? "Em aprovação — em modo de teste já funciona com contas cadastradas." : "Por enquanto, exporte o corte e poste pelo app."}
          </p>
          <button type="button" disabled className="btn btn-ghost btn-sm mt-3 w-full">
            <Clock className="size-4" /> Aguardando aprovação da plataforma
          </button>
        </div>

        {net.publicOk && (
          <div className="mt-3 rounded-2xl border border-accent/40 bg-accent-soft p-4">
            <p className="flex items-center gap-2 text-sm font-semibold">
              <Lightning weight="fill" className="size-4 text-accent" /> Acompanhar agora por @usuário
            </p>
            <p className="mt-1 text-xs text-ink-3">
              {net.id === "youtube" && youtubeKey ? "Dados públicos ao vivo do canal (inscritos, views e vídeos recentes)." : "Começa com dados de demonstração e troca pelos reais assim que a conexão oficial liberar."}
            </p>
            <div className="relative mt-3">
              <At className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-4" />
              <input value={handle} onChange={(e) => setHandle(e.target.value)} placeholder="seucanal" className="input pl-9 text-sm" onKeyDown={(e) => e.key === "Enter" && connectPublic()} />
            </div>
            {error && <p className="mt-2 text-xs text-danger">{error}</p>}
            <button type="button" onClick={connectPublic} disabled={loading} className="btn btn-primary mt-3 w-full">
              {loading ? "Buscando…" : "Conectar"} <ArrowSquareOut className="size-4" />
            </button>
          </div>
        )}
      </motion.div>
    </motion.div>
  );
}
