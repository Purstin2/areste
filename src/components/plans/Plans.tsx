import { Check, Crown, Lightning, Sparkle } from "@phosphor-icons/react/dist/ssr";
import { cn } from "@/lib/utils";

export const PLANS = [
  {
    id: "criador",
    name: "Criador",
    price: 47,
    hours: 10,
    pitch: "Para quem posta todo dia",
    features: ["10 h de vídeo por mês", "Cortes ilimitados", "Legendas karaokê e 10 estilos", "Rastreamento de rosto", "Exporta em 1080p sem marca d'água", "Dashboard e laboratório de ganchos"],
  },
  {
    id: "pro",
    name: "Pro",
    price: 97,
    hours: 30,
    pitch: "Para crescer em várias redes",
    highlight: true,
    features: ["30 h de vídeo por mês", "Tudo do Criador", "Agenda e publicação automática", "Testes A/B de gancho", "Trilhas livres de direitos", "Suporte no WhatsApp"],
  },
  {
    id: "agencia",
    name: "Agência",
    price: 197,
    hours: 100,
    pitch: "Para social medias e agências",
    features: ["100 h de vídeo por mês", "Tudo do Pro", "Até 10 perfis de clientes", "Equipe com permissões", "Brand kit por cliente", "Relatórios para enviar ao cliente"],
  },
] as const;

export function PlansGrid({ current, checkoutUrl }: { current?: string; checkoutUrl?: string }) {
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      {PLANS.map((p) => {
        const isCurrent = current === p.id;
        const highlight = "highlight" in p && p.highlight;
        return (
          <div
            key={p.id}
            className={cn(
              "relative flex flex-col rounded-[26px] border p-6",
              highlight ? "border-accent/60 bg-[linear-gradient(170deg,color-mix(in_oklab,var(--accent)_14%,var(--surface))_0%,var(--surface)_55%)] shadow-[0_30px_80px_-40px_var(--accent)]" : "border-line bg-surface",
            )}
          >
            {highlight && (
              <span className="absolute -top-3 left-6 inline-flex items-center gap-1 rounded-full bg-accent px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-accent-ink">
                <Sparkle weight="fill" className="size-3" /> Mais escolhido
              </span>
            )}
            <p className="flex items-center gap-2 font-display text-xl font-bold tracking-[-0.03em]">
              {p.id === "agencia" ? <Crown weight="fill" className="size-5 text-butter" /> : <Lightning weight="fill" className="size-5 text-accent" />}
              {p.name}
            </p>
            <p className="mt-1 text-sm text-ink-3">{p.pitch}</p>
            <p className="mt-5 flex items-end gap-1">
              <span className="text-sm text-ink-3">R$</span>
              <span className="font-display text-5xl font-bold leading-none tracking-[-0.05em]">{p.price}</span>
              <span className="pb-1 text-sm text-ink-3">/mês</span>
            </p>
            <p className="mt-1 text-xs text-ink-4">≈ R$ {(p.price / p.hours).toFixed(2).replace(".", ",")} por hora de vídeo</p>
            <ul className="mt-6 flex-1 space-y-2.5">
              {p.features.map((f) => (
                <li key={f} className="flex gap-2 text-sm text-ink-2">
                  <Check weight="bold" className="mt-0.5 size-4 shrink-0 text-mint" /> {f}
                </li>
              ))}
            </ul>
            {isCurrent ? (
              <span className="btn btn-soft mt-6 w-full">Seu plano atual</span>
            ) : (
              <a href={checkoutUrl || "#"} className={cn("btn mt-6 w-full", highlight ? "btn-primary" : "btn-ghost")}>
                {current ? "Mudar para este plano" : "Assinar pela Cakto"}
              </a>
            )}
          </div>
        );
      })}
    </div>
  );
}
