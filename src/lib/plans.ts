// Plans are shared by the server (limits) and the client (pricing pages).

export type PlanId = "criador" | "pro" | "agencia";

export type Plan = {
  id: PlanId;
  name: string;
  price: number;
  hours: number;
  pitch: string;
  highlight?: boolean;
  checkout: string;
  features: string[];
};

export const PLANS: Plan[] = [
  {
    id: "criador",
    name: "Criador",
    price: 47,
    hours: 10,
    pitch: "Para quem posta todo dia",
    checkout: process.env.NEXT_PUBLIC_CAKTO_CHECKOUT_URL ?? "",
    features: ["10 h de vídeo por mês", "Cortes ilimitados com IA", "Mais de 50 estilos de legenda", "Rastreamento de rosto", "Exporta em 1080p sem marca d'água", "Dashboard e laboratório de ganchos"],
  },
  {
    id: "pro",
    name: "Pro",
    price: 97,
    hours: 30,
    pitch: "Para crescer em várias redes",
    highlight: true,
    checkout: process.env.NEXT_PUBLIC_CAKTO_CHECKOUT_PRO ?? "",
    features: ["30 h de vídeo por mês", "Tudo do Criador", "Publicação e agenda automáticas", "Aprende o estilo de um vídeo de referência", "Testes A/B de gancho", "Armazenamento na nuvem"],
  },
  {
    id: "agencia",
    name: "Agência",
    price: 197,
    hours: 100,
    pitch: "Para social medias e agências",
    checkout: process.env.NEXT_PUBLIC_CAKTO_CHECKOUT_AGENCIA ?? "",
    features: ["100 h de vídeo por mês", "Tudo do Pro", "Vários perfis de clientes", "Brand kit por cliente", "Relatórios para enviar ao cliente", "Suporte prioritário"],
  },
];

export const planById = (id: PlanId) => PLANS.find((p) => p.id === id) ?? PLANS[0];

/** Maps the product/offer name sent by Cakto to a plan. */
export function planFromName(name?: string | null): PlanId {
  const n = (name ?? "").toLowerCase();
  if (/ag[eê]ncia/.test(n)) return "agencia";
  if (/\bpro\b/.test(n)) return "pro";
  return "criador";
}
