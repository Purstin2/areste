import { Anton, Archivo_Black, Bebas_Neue, Bricolage_Grotesque, Luckiest_Guy, Montserrat, Poppins } from "next/font/google";

// Fonts burned into the video. Only routes that import this file load them.

const anton = Anton({ weight: "400", subsets: ["latin", "latin-ext"], variable: "--cap-anton", display: "swap", preload: false });
const montserrat = Montserrat({ weight: ["700", "800", "900"], subsets: ["latin", "latin-ext"], variable: "--cap-montserrat", display: "swap", preload: false });
const archivo = Archivo_Black({ weight: "400", subsets: ["latin", "latin-ext"], variable: "--cap-archivo", display: "swap", preload: false });
const luckiest = Luckiest_Guy({ weight: "400", subsets: ["latin"], variable: "--cap-luckiest", display: "swap", preload: false });
const bebas = Bebas_Neue({ weight: "400", subsets: ["latin", "latin-ext"], variable: "--cap-bebas", display: "swap", preload: false });
const poppins = Poppins({ weight: ["700", "800"], subsets: ["latin", "latin-ext"], variable: "--cap-poppins", display: "swap", preload: false });
const bricolage = Bricolage_Grotesque({ weight: ["700", "800"], subsets: ["latin", "latin-ext"], variable: "--cap-bricolage", display: "swap", preload: false });

export const captionFontClass = [anton, montserrat, archivo, luckiest, bebas, poppins, bricolage].map((f) => f.variable).join(" ");

export const CAPTION_FONT_VARS = {
  anton: "--cap-anton",
  montserrat: "--cap-montserrat",
  archivo: "--cap-archivo",
  luckiest: "--cap-luckiest",
  bebas: "--cap-bebas",
  poppins: "--cap-poppins",
  bricolage: "--cap-bricolage",
} as const;
