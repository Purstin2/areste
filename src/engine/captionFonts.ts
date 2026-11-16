import {
  Anton,
  Archivo_Black,
  Bangers,
  Bebas_Neue,
  Black_Ops_One,
  Bricolage_Grotesque,
  Caveat,
  Fredoka,
  Kanit,
  Lilita_One,
  Luckiest_Guy,
  Montserrat,
  Oswald,
  Permanent_Marker,
  Playfair_Display,
  Poppins,
  Rubik,
  Russo_One,
  Teko,
  Titan_One,
} from "next/font/google";

// Fonts burned into the video. Only routes that import this file load them,
// and each file downloads only when a style actually uses it.

const anton = Anton({ weight: "400", subsets: ["latin", "latin-ext"], variable: "--cap-anton", display: "swap", preload: false });
const montserrat = Montserrat({ weight: ["700", "800", "900"], subsets: ["latin", "latin-ext"], variable: "--cap-montserrat", display: "swap", preload: false });
const archivo = Archivo_Black({ weight: "400", subsets: ["latin", "latin-ext"], variable: "--cap-archivo", display: "swap", preload: false });
const luckiest = Luckiest_Guy({ weight: "400", subsets: ["latin"], variable: "--cap-luckiest", display: "swap", preload: false });
const bebas = Bebas_Neue({ weight: "400", subsets: ["latin", "latin-ext"], variable: "--cap-bebas", display: "swap", preload: false });
const poppins = Poppins({ weight: ["600", "700", "800"], subsets: ["latin", "latin-ext"], variable: "--cap-poppins", display: "swap", preload: false });
const bricolage = Bricolage_Grotesque({ weight: ["700", "800"], subsets: ["latin", "latin-ext"], variable: "--cap-bricolage", display: "swap", preload: false });
const bangers = Bangers({ weight: "400", subsets: ["latin", "latin-ext"], variable: "--cap-bangers", display: "swap", preload: false });
const oswald = Oswald({ weight: ["500", "700"], subsets: ["latin", "latin-ext"], variable: "--cap-oswald", display: "swap", preload: false });
const marker = Permanent_Marker({ weight: "400", subsets: ["latin"], variable: "--cap-marker", display: "swap", preload: false });
const rubik = Rubik({ weight: ["500", "700", "900"], subsets: ["latin", "latin-ext"], variable: "--cap-rubik", display: "swap", preload: false });
const lilita = Lilita_One({ weight: "400", subsets: ["latin", "latin-ext"], variable: "--cap-lilita", display: "swap", preload: false });
const titan = Titan_One({ weight: "400", subsets: ["latin", "latin-ext"], variable: "--cap-titan", display: "swap", preload: false });
const russo = Russo_One({ weight: "400", subsets: ["latin", "latin-ext"], variable: "--cap-russo", display: "swap", preload: false });
const teko = Teko({ weight: ["600"], subsets: ["latin", "latin-ext"], variable: "--cap-teko", display: "swap", preload: false });
const fredoka = Fredoka({ weight: ["600", "700"], subsets: ["latin", "latin-ext"], variable: "--cap-fredoka", display: "swap", preload: false });
const blackops = Black_Ops_One({ weight: "400", subsets: ["latin", "latin-ext"], variable: "--cap-blackops", display: "swap", preload: false });
const kanit = Kanit({ weight: ["600", "700", "800"], subsets: ["latin", "latin-ext"], variable: "--cap-kanit", display: "swap", preload: false });
const playfair = Playfair_Display({ weight: ["700", "900"], style: ["normal", "italic"], subsets: ["latin", "latin-ext"], variable: "--cap-playfair", display: "swap", preload: false });
const caveat = Caveat({ weight: ["700"], subsets: ["latin", "latin-ext"], variable: "--cap-caveat", display: "swap", preload: false });

export const captionFontClass = [anton, montserrat, archivo, luckiest, bebas, poppins, bricolage, bangers, oswald, marker, rubik, lilita, titan, russo, teko, fredoka, blackops, kanit, playfair, caveat]
  .map((f) => f.variable)
  .join(" ");

export const CAPTION_FONT_VARS = {
  anton: "--cap-anton",
  montserrat: "--cap-montserrat",
  archivo: "--cap-archivo",
  luckiest: "--cap-luckiest",
  bebas: "--cap-bebas",
  poppins: "--cap-poppins",
  bricolage: "--cap-bricolage",
  bangers: "--cap-bangers",
  oswald: "--cap-oswald",
  marker: "--cap-marker",
  rubik: "--cap-rubik",
  lilita: "--cap-lilita",
  titan: "--cap-titan",
  russo: "--cap-russo",
  teko: "--cap-teko",
  fredoka: "--cap-fredoka",
  blackops: "--cap-blackops",
  kanit: "--cap-kanit",
  playfair: "--cap-playfair",
  caveat: "--cap-caveat",
} as const;
