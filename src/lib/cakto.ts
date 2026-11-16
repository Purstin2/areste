import "server-only";
import type { MemberStatus } from "./members";

// Cakto sends JSON like { secret, event, data: { customer: { email, name, phone }, product, offer, ... } }.
// We parse defensively so that small payload differences never lose an event.

export type CaktoParsed = {
  event: string;
  email: string | null;
  name?: string;
  phone?: string;
  plan?: string;
  secret?: string;
  orderId?: string;
};

type Json = Record<string, unknown>;

const isObj = (v: unknown): v is Json => typeof v === "object" && v !== null && !Array.isArray(v);

function findKey(obj: unknown, key: string, depth = 0): unknown {
  if (!isObj(obj) || depth > 5) return undefined;
  if (key in obj && obj[key] != null && obj[key] !== "") return obj[key];
  for (const v of Object.values(obj)) {
    const found = findKey(v, key, depth + 1);
    if (found !== undefined) return found;
  }
  return undefined;
}

export function parseCakto(body: unknown): CaktoParsed {
  const root = isObj(body) ? body : {};
  const data = isObj(root.data) ? root.data : root;
  const customer = isObj(data.customer) ? data.customer : isObj(root.customer) ? root.customer : {};
  const product = isObj(data.product) ? data.product : {};
  const offer = isObj(data.offer) ? data.offer : {};

  const email = (customer.email ?? findKey(data, "email")) as string | undefined;
  return {
    event: String(root.event ?? root.type ?? data.event ?? "unknown"),
    email: email ? String(email) : null,
    name: (customer.name as string) ?? undefined,
    phone: (customer.phone as string) ?? undefined,
    plan: ((product.name ?? offer.name) as string) ?? undefined,
    secret: (root.secret ?? findKey(root, "secret")) as string | undefined,
    orderId: (data.id ?? data.refId) as string | undefined,
  };
}

/** Map a Cakto event to what it means for platform access. `null` = informational only. */
export function statusForEvent(event: string): MemberStatus | null {
  const e = event.toLowerCase();
  if (["purchase_approved", "subscription_created", "subscription_renewed", "subscription_reactivated"].includes(e))
    return "active";
  if (e === "refund" || e === "purchase_refunded") return "refunded";
  if (e === "chargeback") return "chargeback";
  if (e === "subscription_canceled" || e === "subscription_cancelled") return "canceled";
  if (e === "subscription_renewal_refused" || e === "subscription_overdue") return "past_due";
  return null;
}

export const EVENT_LABEL: Record<string, string> = {
  purchase_approved: "Compra aprovada",
  purchase_refused: "Compra recusada",
  refund: "Reembolso",
  chargeback: "Chargeback",
  subscription_created: "Assinatura criada",
  subscription_renewed: "Assinatura renovada",
  subscription_canceled: "Assinatura cancelada",
  subscription_renewal_refused: "Renovação recusada",
  checkout_abandonment: "Checkout abandonado",
  pix_gerado: "Pix gerado",
  boleto_gerado: "Boleto gerado",
};
