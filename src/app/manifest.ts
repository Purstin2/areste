import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Clipo — cortes virais no automático",
    short_name: "Clipo",
    description: "Seu vídeo bruto vira cortes que viralizam: ganchos, legendas, enquadramento e métricas.",
    start_url: "/dashboard",
    display: "standalone",
    background_color: "#0e0c0b",
    theme_color: "#0e0c0b",
    orientation: "portrait",
    lang: "pt-BR",
    categories: ["productivity", "social", "video"],
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
      { src: "/apple-icon.png", sizes: "180x180", type: "image/png" },
    ],
    shortcuts: [
      { name: "Novo projeto", url: "/criar" },
      { name: "Projetos", url: "/projetos" },
    ],
  };
}
