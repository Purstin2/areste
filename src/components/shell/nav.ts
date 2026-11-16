import type { Icon } from "@phosphor-icons/react";
import {
  CalendarDots,
  Crown,
  FilmStrip,
  Flask,
  GearSix,
  House,
  PlugsConnected,
  ShieldCheck,
} from "@phosphor-icons/react";
import type { Role } from "@/lib/jwt";

export type NavItem = {
  href: string;
  label: string;
  icon: Icon;
  badge?: string;
  roles?: Role[];
};

export const NAV: { section: string; items: NavItem[] }[] = [
  {
    section: "Criar",
    items: [
      { href: "/dashboard", label: "Início", icon: House },
      { href: "/projetos", label: "Projetos", icon: FilmStrip },
    ],
  },
  {
    section: "Crescer",
    items: [
      { href: "/laboratorio", label: "Laboratório de ganchos", icon: Flask, badge: "novo" },
      { href: "/agenda", label: "Agenda", icon: CalendarDots },
      { href: "/conexoes", label: "Conexões", icon: PlugsConnected },
    ],
  },
  {
    section: "Conta",
    items: [
      { href: "/configuracoes", label: "Configurações", icon: GearSix },
      { href: "/planos", label: "Plano e uso", icon: Crown },
      { href: "/admin", label: "Admin", icon: ShieldCheck, roles: ["admin", "demo"] },
    ],
  },
];

export function isActive(pathname: string, href: string) {
  if (href === "/dashboard") return pathname === "/dashboard";
  return pathname === href || pathname.startsWith(`${href}/`);
}
