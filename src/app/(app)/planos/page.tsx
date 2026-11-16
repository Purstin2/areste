import type { Metadata } from "next";
import { PlansGrid } from "@/components/plans/Plans";
import { env } from "@/lib/env";

export const metadata: Metadata = { title: "Plano e uso" };

export default function PlanPage() {
  const used = 3.2;
  const total = 10;
  return (
    <div className="mx-auto max-w-[1180px] px-4 py-6 sm:px-6 lg:px-10 lg:py-9">
      <p className="eyebrow mb-2">Assinatura</p>
      <h1 className="text-[2rem] font-bold leading-none tracking-[-0.045em] sm:text-[2.6rem]">Plano e uso</h1>

      <section className="card mt-6 grid gap-6 p-6 md:grid-cols-[1.2fr_1fr]">
        <div>
          <p className="text-sm text-ink-3">Seu plano</p>
          <p className="mt-1 font-display text-3xl font-bold tracking-[-0.04em]">Criador</p>
          <p className="mt-1 text-sm text-ink-3">Renova em 12 dias · cobrança mensal via Cakto (Pix ou cartão)</p>
        </div>
        <div>
          <div className="flex items-baseline justify-between">
            <span className="text-sm text-ink-3">Minutos de vídeo processados</span>
            <span className="font-mono text-sm">
              {used.toLocaleString("pt-BR")}h / {total}h
            </span>
          </div>
          <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-surface-3">
            <div className="h-full rounded-full bg-gradient-to-r from-accent to-butter" style={{ width: `${(used / total) * 100}%` }} />
          </div>
          <p className="mt-2 text-xs text-ink-4">Os cortes e exportações são ilimitados. A franquia conta só o vídeo bruto enviado.</p>
        </div>
      </section>

      <h2 className="mb-4 mt-10 text-xl font-bold tracking-[-0.03em]">Trocar de plano</h2>
      <PlansGrid current="criador" checkoutUrl={env.caktoCheckoutUrl} />
      <p className="mt-6 text-center text-xs text-ink-4">Garantia de 7 dias. Cancele quando quiser — sem multa.</p>
    </div>
  );
}
