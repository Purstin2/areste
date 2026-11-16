"use client";

import { useRef, useState } from "react";
import { motion } from "motion/react";
import { Bell, Camera, CheckCircle, Circle, Copy, Key, Palette, UserCircle, WhatsappLogo } from "@phosphor-icons/react";
import { CaptionStylePicker } from "@/components/editor/CaptionStylePicker";
import { Avatar } from "@/components/ui/Avatar";
import { useToast } from "@/components/ui/Toast";
import { captionFontClass } from "@/engine/captionFonts";
import type { IntegrationStatus } from "@/lib/env";
import { cn } from "@/lib/utils";

const TABS = [
  { id: "perfil", label: "Perfil", icon: UserCircle },
  { id: "marca", label: "Brand kit", icon: Palette },
  { id: "integracoes", label: "Integrações", icon: Key },
  { id: "notificacoes", label: "Notificações", icon: Bell },
] as const;

type Props = {
  user: { name: string; email: string; avatar?: string; role: string };
  status: IntegrationStatus;
  webhookUrl: string;
  store: string;
};

async function resizeImage(file: File, size = 256): Promise<string> {
  const bmp = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const s = Math.min(bmp.width, bmp.height);
  ctx.drawImage(bmp, (bmp.width - s) / 2, (bmp.height - s) / 2, s, s, 0, 0, size, size);
  return canvas.toDataURL("image/jpeg", 0.82);
}

export function SettingsView({ user, status, webhookUrl, store }: Props) {
  const toast = useToast();
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("perfil");
  const [name, setName] = useState(user.name);
  const [email, setEmail] = useState(user.email);
  const [avatar, setAvatar] = useState(user.avatar);
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const demo = user.role === "demo";

  async function saveProfile(patch: Record<string, unknown>) {
    setSaving(true);
    const r = await fetch("/api/me", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(patch) });
    const data = (await r.json().catch(() => ({}))) as { error?: string; emailRequest?: string | null; demo?: boolean };
    setSaving(false);
    if (!r.ok) return toast({ title: "Não foi possível salvar", body: data.error, tone: "error" });
    if (data.demo) return toast({ title: "Conta de demonstração", body: "Na conta real, isso fica salvo no seu perfil.", tone: "info" });
    if (data.emailRequest) toast({ title: "Confirme o novo e-mail", body: `Enviamos um link para ${data.emailRequest}. Seu acesso continua ligado ao e-mail da compra.`, tone: "info" });
    else toast({ title: "Perfil atualizado" });
  }

  return (
    <div className={cn("mx-auto max-w-[1100px] px-4 py-6 sm:px-6 lg:px-10 lg:py-9", captionFontClass)}>
      <p className="eyebrow mb-2">Conta</p>
      <h1 className="text-[2rem] font-bold leading-none tracking-[-0.045em] sm:text-[2.6rem]">Configurações</h1>

      <div className="mt-6 grid gap-6 md:grid-cols-[220px_1fr]">
        <nav className="no-scrollbar flex gap-1 overflow-x-auto md:flex-col">
          {TABS.map((t) => {
            const Icon = t.icon;
            const on = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={cn("relative flex shrink-0 items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors", on ? "text-ink" : "text-ink-3 hover:text-ink")}
              >
                {on && <motion.span layoutId="settings-tab" className="absolute inset-0 rounded-xl bg-surface-2 ring-1 ring-line-2" />}
                <Icon weight={on ? "fill" : "regular"} className={cn("relative size-5", on && "text-accent")} />
                <span className="relative">{t.label}</span>
              </button>
            );
          })}
        </nav>

        <motion.div key={tab} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
          {tab === "perfil" && (
            <>
              <Panel title="Foto e nome" sub="Como você aparece no Clipo">
                <div className="flex items-center gap-4">
                  <button type="button" onClick={() => fileRef.current?.click()} className="group relative rounded-full" aria-label="Trocar foto">
                    <Avatar name={name} src={avatar} size={76} />
                    <span className="absolute inset-0 grid place-items-center rounded-full bg-black/50 text-white opacity-0 transition-opacity group-hover:opacity-100">
                      <Camera className="size-6" />
                    </span>
                  </button>
                  <div className="text-sm text-ink-3">
                    <button type="button" className="btn btn-soft btn-sm" onClick={() => fileRef.current?.click()}>
                      Trocar foto
                    </button>
                    <p className="mt-1.5 text-xs">JPG ou PNG, recortada em quadrado.</p>
                  </div>
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      const url = await resizeImage(f);
                      setAvatar(url);
                      await saveProfile({ avatar: url });
                    }}
                  />
                </div>
                <label className="mt-5 block">
                  <span className="label mb-2 block">Nome</span>
                  <input value={name} onChange={(e) => setName(e.target.value)} className="input" />
                </label>
                <button type="button" disabled={saving || name.trim().length < 2} onClick={() => saveProfile({ name })} className="btn btn-primary mt-4">
                  Salvar
                </button>
              </Panel>
              <Panel title="E-mail" sub="O acesso é liberado pelo e-mail usado na compra">
                <input value={email} onChange={(e) => setEmail(e.target.value)} className="input" type="email" disabled={demo} />
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <button type="button" disabled={saving || email === user.email} onClick={() => saveProfile({ email })} className="btn btn-soft">
                    Trocar e-mail
                  </button>
                  <span className="text-xs text-ink-4">Senha não é necessária — você entra com Google ou com o e-mail da compra.</span>
                </div>
              </Panel>
            </>
          )}

          {tab === "marca" && (
            <>
              <Panel title="Estilo padrão de legenda" sub="Usado em todos os novos projetos">
                <CaptionStylePicker value="marca-texto" onChange={() => toast({ title: "Estilo padrão atualizado" })} />
              </Panel>
              <Panel title="Identidade" sub="Cores, @ e chamada padrão">
                <div className="grid gap-3 sm:grid-cols-2">
                  <label>
                    <span className="label mb-2 block">Seu @ principal</span>
                    <input className="input" placeholder="@seuperfil" />
                  </label>
                  <label>
                    <span className="label mb-2 block">CTA padrão</span>
                    <input className="input" defaultValue="Siga para mais dicas" />
                  </label>
                </div>
                <p className="label mb-2 mt-4">Cores da marca</p>
                <div className="flex gap-2">
                  {["#FF5B3A", "#FFD447", "#5FE0A8", "#B79DFF", "#F4EDE4"].map((c) => (
                    <span key={c} className="size-10 rounded-xl ring-1 ring-line-2" style={{ background: c }} />
                  ))}
                </div>
              </Panel>
              <Panel title="Dicionário" sub="Palavras que a transcrição costuma errar (seu nome, sua marca)">
                <textarea className="input h-auto resize-none py-2.5 text-sm" rows={3} placeholder="Clipo, Bia Rocha, CDB, Nubank…" />
              </Panel>
            </>
          )}

          {tab === "integracoes" && (
            <>
              <Panel title="Webhook da Cakto" sub="Libera e bloqueia o acesso automaticamente conforme o pagamento">
                <div className="flex items-center gap-2">
                  <code className="min-w-0 flex-1 truncate rounded-xl bg-surface-2 px-3 py-2.5 font-mono text-xs text-ink-2">{webhookUrl}</code>
                  <button
                    type="button"
                    className="btn btn-soft btn-icon"
                    aria-label="Copiar URL"
                    onClick={() => {
                      void navigator.clipboard.writeText(webhookUrl);
                      toast({ title: "URL copiada" });
                    }}
                  >
                    <Copy className="size-4" />
                  </button>
                </div>
                <p className="mt-2 text-xs text-ink-4">
                  Na Cakto: Integrações → Webhooks → cole esta URL e marque compra aprovada, reembolso, chargeback, assinatura cancelada e renovada.
                </p>
              </Panel>
              <Panel title="Serviços" sub="O que já está ligado neste ambiente">
                <ul className="divide-y divide-line">
                  {[
                    ["Banco de dados", status.database, status.database ? "Postgres (Neon)" : `local (${store})`],
                    ["Login com Google", status.google, "Google Identity"],
                    ["Webhook Cakto", status.cakto, "segredo configurado"],
                    ["Transcrição", true, status.transcriptionProvider ?? "no aparelho (Whisper local)"],
                    ["IA para títulos e ganchos", status.claude, "Claude"],
                    ["YouTube (dados públicos)", status.youtube, "YouTube Data API"],
                    ["Armazenamento na nuvem", status.r2, "Cloudflare R2"],
                    ["Publicação automática", status.late, "agregador de redes"],
                    ["E-mails", status.email, "Resend"],
                  ].map(([label, on, detail]) => (
                    <li key={label as string} className="flex items-center gap-3 py-3 text-sm">
                      {on ? <CheckCircle weight="fill" className="size-5 text-mint" /> : <Circle className="size-5 text-ink-4" />}
                      <span className="flex-1">{label as string}</span>
                      <span className="text-xs text-ink-4">{on ? (detail as string) : "não configurado"}</span>
                    </li>
                  ))}
                </ul>
              </Panel>
            </>
          )}

          {tab === "notificacoes" && (
            <Panel title="Avisos" sub="Saiba quando seus cortes ficarem prontos ou viralizarem">
              {[
                { label: "Cortes prontos", hint: "quando o processamento terminar", on: true },
                { label: "Alerta de viral", hint: "quando um corte passar de 2x a sua média", on: true },
                { label: "Lembrete de postagem", hint: "no horário agendado", on: true },
                { label: "Resumo semanal", hint: "toda segunda às 9h", on: false },
              ].map((n) => (
                <NotifRow key={n.label} {...n} />
              ))}
              <label className="mt-4 block">
                <span className="label mb-2 flex items-center gap-1.5">
                  <WhatsappLogo weight="fill" className="size-4 text-mint" /> WhatsApp para avisos
                </span>
                <input className="input" placeholder="+55 (11) 90000-0000" inputMode="tel" />
              </label>
            </Panel>
          )}
        </motion.div>
      </div>
    </div>
  );
}

function NotifRow({ label, hint, on: initial }: { label: string; hint: string; on: boolean }) {
  const [on, setOn] = useState(initial);
  return (
    <button type="button" onClick={() => setOn(!on)} className="flex w-full items-center gap-3 border-b border-line py-3 text-left last:border-0" aria-pressed={on}>
      <span className="flex-1">
        <span className="block text-sm font-medium">{label}</span>
        <span className="block text-xs text-ink-4">{hint}</span>
      </span>
      <span className="toggle" data-on={on} />
    </button>
  );
}

function Panel({ title, sub, children }: { title: string; sub: string; children: React.ReactNode }) {
  return (
    <section className="card p-5 sm:p-6">
      <h2 className="font-semibold">{title}</h2>
      <p className="mb-4 text-sm text-ink-3">{sub}</p>
      {children}
    </section>
  );
}
