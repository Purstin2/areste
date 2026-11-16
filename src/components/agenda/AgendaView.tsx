"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { CalendarCheck, CaretLeft, CaretRight, Clock, Hash, Info, PaperPlaneTilt, X } from "@phosphor-icons/react";
import { useProjects } from "@/components/projects/useProjects";
import { PlatformIcon } from "@/components/ui/PlatformIcon";
import { useToast } from "@/components/ui/Toast";
import { saveProject } from "@/engine/store";
import type { Clip, Project } from "@/engine/types";
import { HOOKS, PLATFORM_LIST, PLATFORMS, type Platform } from "@/lib/social";
import { cn } from "@/lib/utils";

type Item = { id: string; title: string; at: Date; platforms: Platform[]; demo?: boolean; projectId?: string; clipId?: string; hue: number };

const WEEK = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

function demoItems(): Item[] {
  const base = new Date();
  base.setHours(19, 0, 0, 0);
  const titles = ["O erro que te deixa sem dinheiro", "3 apps que mudaram minha rotina", "Ninguém te conta isso sobre o 13º", "CLT ou PJ? A resposta vai te irritar", "Quando eu quase desisti de tudo", "Você sabe quanto custa seu café?"];
  return titles.map((t, i) => {
    const d = new Date(base.getTime() + (i * 2 - 3) * 86_400_000);
    d.setHours([12, 19, 20, 18, 21, 19][i]);
    return { id: `d${i}`, title: t, at: d, platforms: [PLATFORM_LIST[i % 3], PLATFORM_LIST[(i + 1) % 3]], demo: true, hue: i * 57 };
  });
}

function captionFor(clip: Clip) {
  const tags = ["#dicas", "#finanças", "#criadordeconteudo", "#viral", "#fy"];
  return `${clip.title}\n\n${clip.edits.cta.enabled ? clip.edits.cta.text : "Siga para mais"} 👇\n\n${tags.join(" ")}`;
}

export function AgendaView() {
  const { projects } = useProjects();
  const search = useSearchParams();
  const toast = useToast();
  const [cursor, setCursor] = useState(() => {
    const d = new Date();
    d.setDate(1);
    return d;
  });
  const [scheduling, setScheduling] = useState<{ project: Project; clip: Clip } | null>(null);
  const [demo, setDemo] = useState<Item[]>([]);
  useEffect(() => setDemo(demoItems()), []);

  // deep link from a clip card
  useEffect(() => {
    const pid = search.get("projeto");
    const cid = search.get("corte");
    if (!pid || !cid || !projects) return;
    const project = projects.find((p) => p.id === pid);
    const clip = project?.clips.find((c) => c.id === cid);
    if (project && clip) setScheduling({ project, clip });
  }, [search, projects]);

  const queue = useMemo(
    () => (projects ?? []).flatMap((p) => p.clips.filter((c) => c.status === "approved" || c.status === "exported").map((c) => ({ project: p, clip: c }))),
    [projects],
  );

  const items: Item[] = useMemo(() => {
    const real = (projects ?? []).flatMap((p) =>
      p.clips
        .filter((c) => c.status === "scheduled" && c.scheduledAt)
        .map((c) => ({ id: `${p.id}:${c.id}`, title: c.title, at: new Date(c.scheduledAt!), platforms: (c.platforms ?? []) as Platform[], projectId: p.id, clipId: c.id, hue: c.score * 7 })),
    );
    return [...real, ...demo];
  }, [projects, demo]);

  const days = useMemo(() => {
    const first = new Date(cursor);
    const start = new Date(first);
    start.setDate(1 - first.getDay());
    return Array.from({ length: 42 }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return d;
    });
  }, [cursor]);

  const today = new Date().toDateString();

  return (
    <div className="mx-auto max-w-[1360px] px-4 py-6 sm:px-6 lg:px-10 lg:py-9">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow mb-2">Publicação</p>
          <h1 className="text-[2rem] font-bold leading-none tracking-[-0.045em] sm:text-[2.6rem]">Agenda</h1>
          <p className="mt-2 text-ink-3">Constância vence algoritmo. Distribua os cortes aprovados pela semana.</p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" className="btn btn-soft btn-icon" aria-label="Mês anterior" onClick={() => setCursor((c) => new Date(c.getFullYear(), c.getMonth() - 1, 1))}>
            <CaretLeft className="size-4" />
          </button>
          <span className="min-w-[150px] text-center font-semibold capitalize">{cursor.toLocaleDateString("pt-BR", { month: "long", year: "numeric" })}</span>
          <button type="button" className="btn btn-soft btn-icon" aria-label="Próximo mês" onClick={() => setCursor((c) => new Date(c.getFullYear(), c.getMonth() + 1, 1))}>
            <CaretRight className="size-4" />
          </button>
        </div>
      </header>

      <div className="mt-6 grid gap-4 xl:grid-cols-[1fr_340px]">
        <div className="card overflow-hidden">
          <div className="grid grid-cols-7 border-b border-line">
            {WEEK.map((d) => (
              <div key={d} className="px-2 py-2.5 text-center text-xs font-medium uppercase tracking-wide text-ink-4">
                {d}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7">
            {days.map((d, i) => {
              const inMonth = d.getMonth() === cursor.getMonth();
              const dayItems = items.filter((it) => it.at.toDateString() === d.toDateString()).sort((a, b) => +a.at - +b.at);
              return (
                <div key={i} className={cn("min-h-[92px] border-b border-r border-line p-1.5 sm:min-h-[118px] sm:p-2", !inMonth && "bg-bg-2/60", i % 7 === 6 && "border-r-0")}>
                  <span className={cn("inline-grid size-6 place-items-center rounded-full text-xs", d.toDateString() === today ? "bg-accent font-bold text-accent-ink" : inMonth ? "text-ink-2" : "text-ink-4")}>
                    {d.getDate()}
                  </span>
                  <div className="mt-1 space-y-1">
                    {dayItems.slice(0, 3).map((it) => (
                      <div key={it.id} className="group flex items-center gap-1 overflow-hidden rounded-md bg-surface-2 px-1 py-0.5 text-[10.5px] leading-tight ring-1 ring-line" title={it.title}>
                        <span className="h-4 w-[9px] shrink-0 rounded-[2px]" style={{ background: `linear-gradient(160deg, hsl(${it.hue} 50% 45%), hsl(${it.hue + 40} 45% 22%))` }} />
                        <span className="hidden font-mono text-ink-4 sm:inline">{it.at.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}</span>
                        <span className="truncate text-ink-2">{it.title}</span>
                      </div>
                    ))}
                    {dayItems.length > 3 && <p className="text-[10px] text-ink-4">+{dayItems.length - 3}</p>}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <aside className="card flex flex-col p-5">
          <h2 className="font-semibold">Prontos para agendar</h2>
          <p className="text-sm text-ink-3">Cortes aprovados ou exportados</p>
          {queue.length === 0 ? (
            <div className="mt-5 rounded-2xl border border-dashed border-line-3 p-5 text-center text-sm text-ink-3">
              Aprove cortes em um projeto para eles aparecerem aqui.
              <Link href="/projetos" className="btn btn-soft btn-sm mt-3">
                Ver projetos
              </Link>
            </div>
          ) : (
            <ul className="mt-4 space-y-2">
              {queue.map(({ project, clip }) => (
                <li key={`${project.id}:${clip.id}`} className="flex items-center gap-3 rounded-2xl border border-line p-2.5">
                  <span className="grid h-12 w-[27px] shrink-0 place-items-center rounded-md bg-surface-3 font-mono text-[10px] font-bold text-accent">{clip.score}</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{clip.title}</p>
                    <p className="text-xs text-ink-4">{HOOKS[clip.hook].label}</p>
                  </div>
                  <button type="button" onClick={() => setScheduling({ project, clip })} className="btn btn-primary btn-sm shrink-0">
                    Agendar
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-auto pt-5">
            <div className="flex gap-2 rounded-2xl bg-surface-2 p-3 text-xs text-ink-3">
              <Info className="mt-0.5 size-4 shrink-0" />
              A publicação automática usa as APIs oficiais de cada rede. Enquanto a conexão oficial estiver em aprovação, o Clipo te lembra na hora certa com o arquivo e a legenda prontos.
            </div>
          </div>
        </aside>
      </div>

      <AnimatePresence>
        {scheduling && (
          <ScheduleDialog
            project={scheduling.project}
            clip={scheduling.clip}
            onClose={() => setScheduling(null)}
            onSave={async (at, platforms) => {
              const p = structuredClone(scheduling.project);
              const c = p.clips.find((x) => x.id === scheduling.clip.id);
              if (c) {
                c.status = "scheduled";
                c.scheduledAt = at.toISOString();
                c.platforms = platforms;
              }
              await saveProject(p);
              setScheduling(null);
              setCursor(new Date(at.getFullYear(), at.getMonth(), 1));
              toast({ title: "Corte agendado", body: `${at.toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "short" })} às ${at.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}` });
            }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

function ScheduleDialog({ clip, onClose, onSave }: { project: Project; clip: Clip; onClose: () => void; onSave: (at: Date, platforms: Platform[]) => void }) {
  const suggestion = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() + (d.getHours() >= 19 ? 1 : 0));
    d.setHours(19, 0, 0, 0);
    return d;
  }, []);
  const [date, setDate] = useState(suggestion.toISOString().slice(0, 10));
  const [time, setTime] = useState("19:00");
  const [platforms, setPlatforms] = useState<Platform[]>(["tiktok", "instagram", "youtube"]);
  const [caption, setCaption] = useState(captionFor(clip));

  return (
    <motion.div className="fixed inset-0 z-[80] grid place-items-end bg-black/60 backdrop-blur-sm sm:place-items-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <motion.div
        initial={{ y: 40, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 30, opacity: 0 }}
        transition={{ type: "spring", stiffness: 380, damping: 34 }}
        className="w-full max-w-lg rounded-t-[28px] border border-line-2 bg-surface p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] sm:rounded-[28px]"
        role="dialog"
        aria-modal="true"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="eyebrow mb-1">Agendar publicação</p>
            <h2 className="text-lg font-bold leading-snug">{clip.title}</h2>
          </div>
          <button type="button" className="btn btn-soft btn-icon btn-sm" onClick={onClose} aria-label="Fechar">
            <X className="size-4" />
          </button>
        </div>

        <p className="label mb-2 mt-5">Onde publicar</p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {PLATFORM_LIST.map((p) => {
            const on = platforms.includes(p);
            return (
              <button
                key={p}
                type="button"
                onClick={() => setPlatforms((s) => (on ? s.filter((x) => x !== p) : [...s, p]))}
                className={cn("flex items-center gap-2 rounded-xl border p-2.5 text-sm font-medium", on ? "border-accent bg-accent-soft" : "border-line text-ink-3")}
              >
                <PlatformIcon platform={p} className="size-6" /> {PLATFORMS[p].label}
              </button>
            );
          })}
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2">
          <label>
            <span className="label mb-2 block">Dia</span>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="input text-sm" />
          </label>
          <label>
            <span className="label mb-2 block">Horário</span>
            <input type="time" value={time} onChange={(e) => setTime(e.target.value)} className="input text-sm" />
          </label>
        </div>
        <p className="mt-2 flex items-center gap-1.5 text-xs text-ink-3">
          <Clock className="size-3.5 text-butter" /> Sugestão do laboratório: seus posts às 19h rendem acima da média.
        </p>

        <label className="mt-4 block">
          <span className="label mb-2 flex items-center gap-1.5">
            <Hash className="size-3.5" /> Legenda do post
          </span>
          <textarea value={caption} onChange={(e) => setCaption(e.target.value)} rows={5} className="input h-auto resize-none py-2.5 text-sm" />
        </label>

        <div className="mt-5 grid grid-cols-2 gap-2">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Cancelar
          </button>
          <button type="button" className="btn btn-primary" disabled={!platforms.length} onClick={() => onSave(new Date(`${date}T${time}:00`), platforms)}>
            <CalendarCheck weight="bold" className="size-4" /> Agendar
          </button>
        </div>
        <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-[11px] text-ink-4">
          <PaperPlaneTilt className="size-3.5" /> Publicação automática via conexões oficiais
        </p>
      </motion.div>
    </motion.div>
  );
}
