// Plans are shared by the server (limits) and the client (pricing pages).

export type PlanId = "criador" | "pro" | "agencia";

export type Plan = {
  id: PlanId;
  name: string;
  price: number;
  hours: number;
  accounts: number; // social accounts that can be connected (enforced)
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
    accounts: 2,
    pitch: "Para quem posta todo dia",
    checkout: process.env.NEXT_PUBLIC_CAKTO_CHECKOUT_URL ?? "",
    features: [
      "10 h de vídeo por mês",
      "Até 2 redes conectadas: publica, agenda e mede",
      "Cortes ilimitados com nota da IA",
      "60 legendas karaokê e 8 receitas de edição",
      "Aprende o estilo do seu vídeo de referência",
      "Nuvem, importação por link e 1080p sem marca d'água",
    ],
  },
  {
    id: "pro",
    name: "Pro",
    price: 97,
    hours: 30,
    accounts: 5,
    pitch: "Para crescer em várias redes",
    highlight: true,
    checkout: process.env.NEXT_PUBLIC_CAKTO_CHECKOUT_PRO ?? "",
    features: ["30 h de vídeo por mês", "Até 5 redes conectadas", "Tudo do Criador", "Ideal para um vídeo longo por dia"],
  },
  {
    id: "agencia",
    name: "Agência",
    price: 197,
    hours: 100,
    accounts: 15,
    pitch: "Para social medias e agências",
    checkout: process.env.NEXT_PUBLIC_CAKTO_CHECKOUT_AGENCIA ?? "",
    features: ["100 h de vídeo por mês", "Até 15 contas conectadas (várias marcas)", "Tudo do Pro", "O menor custo por hora de vídeo"],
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
