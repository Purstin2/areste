import Link from "next/link";
import { Logo } from "@/components/brand/Logo";

export function LegalPage({ title, updated, sections }: { title: string; updated: string; sections: { h: string; p: string[] }[] }) {
  return (
    <main className="min-h-dvh px-4 py-6 sm:px-8">
      <header className="mx-auto flex max-w-3xl items-center justify-between">
        <Link href="/login">
          <Logo />
        </Link>
        <Link href="/login" className="text-sm text-ink-3 hover:text-ink">
          Entrar
        </Link>
      </header>
      <article className="mx-auto mt-12 max-w-3xl pb-20">
        <p className="eyebrow mb-3">Atualizado em {updated}</p>
        <h1 className="text-[2.4rem] font-bold leading-[1.02] tracking-[-0.045em]">{title}</h1>
        {sections.map((s) => (
          <section key={s.h} className="mt-10">
            <h2 className="text-xl font-semibold tracking-[-0.02em]">{s.h}</h2>
            {s.p.map((t, i) => (
              <p key={i} className="mt-3 leading-relaxed text-ink-2">
                {t}
              </p>
            ))}
          </section>
        ))}
      </article>
    </main>
  );
}
