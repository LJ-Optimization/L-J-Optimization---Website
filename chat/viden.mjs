/* =========================================================
   Chatbottens viden — læst direkte fra sitets egne sider.

   Botten har ingen separat videnfil. Den læser <main> på de sider,
   der står i SIDER, og bruger teksten som sin viden. Ret en pris på
   priser.html, og botten kender den nye pris ved næste deploy.

   Det, der er skjult for skærmlæsere (aria-hidden), skjult (hidden),
   formularer og knapper, kommer ikke med — det er pynt og dubletter.
   ========================================================= */
import { readFile, access } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const SIDER = [
  ["index.html", "Forside"],
  ["ydelser.html", "Ydelser"],
  ["priser.html", "Priser"],
  ["om.html", "Om os"],
  ["arbejde.html", "Arbejde og demoer"],
  ["kontakt.html", "Kontakt"],
];

// Netlify lægger filerne fra `included_files` ved siden af funktionen;
// lokalt ligger de i projektets rod. Prøv de steder, de kan ligge.
const RODER = [
  process.cwd(),
  process.env.LAMBDA_TASK_ROOT,
  path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."),
].filter(Boolean);

async function find(fil) {
  for (const rod of RODER) {
    const p = path.join(rod, fil);
    try { await access(p); return p; } catch { /* prøv næste */ }
  }
  return null;
}

const VOID = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr", "use", "path"]);
const SKJUL = new Set(["script", "style", "svg", "noscript", "template", "form", "button", "head", "nav"]);
const START = {
  h1: "\n\n# ", h2: "\n\n## ", h3: "\n\n### ", h4: "\n\n#### ",
  li: "\n- ", tr: "\n", td: " | ", th: " | ", dt: "\n", dd: ": ",
  p: "\n", div: "\n", section: "\n", article: "\n", header: "\n", figure: "\n",
  ul: "\n", ol: "\n", dl: "\n", table: "\n", blockquote: "\n", figcaption: "\n",
};
// Inline-elementer får luft omkring sig, så "14<span>dage</span>" ikke bliver "14dage"
for (const t of ["span", "b", "strong", "em", "small", "i", "a"]) START[t] = " ";
const SLUT = {
  h1: "\n", h2: "\n", h3: "\n", h4: "\n", p: "\n", li: "", div: "\n", section: "\n",
  article: "\n", ul: "\n", ol: "\n", table: "\n", tr: "", blockquote: "\n",
  span: " ", b: " ", strong: " ", em: " ", small: " ", i: " ", a: " ",
};
const ENTITETER = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", shy: "",
  mdash: "—", ndash: "–", hellip: "…", rarr: "→", larr: "←", times: "×",
  laquo: "«", raquo: "»", copy: "©", middot: "·", bull: "•", minus: "−",
  aelig: "æ", oslash: "ø", aring: "å", AElig: "Æ", Oslash: "Ø", Aring: "Å",
};

function afkod(s) {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (hele, k) => {
    if (k[0] === "#") {
      const n = k[1] === "x" || k[1] === "X" ? parseInt(k.slice(2), 16) : parseInt(k.slice(1), 10);
      return Number.isFinite(n) ? String.fromCodePoint(n) : hele;
    }
    return ENTITETER[k] ?? hele;
  });
}

/** Gør én sides <main> til læsbar tekst med overskrifter og punkter. */
export function sideTilTekst(html) {
  const main = html.match(/<main[\s\S]*?<\/main>/i)?.[0] ?? html;
  const ud = [];
  const stak = []; // { navn, skjult }
  let skjult = 0;
  const re = /<!--[\s\S]*?-->|<(\/?)([a-zA-Z][\w-]*)((?:[^>"']|"[^"]*"|'[^']*')*?)(\/?)>|([^<]+)/g;

  for (const m of main.matchAll(re)) {
    if (m[0].startsWith("<!--")) continue;
    if (m[5] !== undefined) { if (!skjult) ud.push(m[5]); continue; }

    const [, luk, raa, attr, selvlukket] = m;
    const navn = raa.toLowerCase();

    if (!luk) {
      if (VOID.has(navn) || selvlukket) { if (!skjult && navn === "br") ud.push("\n"); continue; }
      const skjul = SKJUL.has(navn)
        || /\saria-hidden\s*=\s*["']true["']/i.test(attr)
        || /\shidden(?=[\s=/]|$)/i.test(attr)
        || /\sclass\s*=\s*["'][^"']*\bhp\b/i.test(attr);
      stak.push({ navn, skjul });
      if (skjul) skjult++;
      else if (!skjult) ud.push(START[navn] ?? "");
      continue;
    }

    // Lukketag: find det matchende åbne tag (tåler glemte </p> og </li>)
    const i = stak.map((x) => x.navn).lastIndexOf(navn);
    if (i === -1) continue;
    for (const x of stak.splice(i).reverse()) {
      if (x.skjul) { skjult--; continue; }
      if (!skjult) ud.push(SLUT[x.navn] ?? "");
    }
  }

  return afkod(ud.join(""))
    .replace(/[ \t\f\v ]+/g, " ")
    .split("\n").map((l) => l.trim()).join("\n")
    .replace(/^- *$/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Telefon og mail fra kontaktsiden, så faste beskeder altid bruger de rigtige. */
export function kontaktFra(html) {
  const tel = html.match(/href="tel:([^"]+)"[^>]*>(?:[\s\S]*?<span>)?([^<]+)/i);
  const mail = html.match(/href="mailto:([^"?]+)"/i);
  return {
    tel: tel?.[1] ?? "",
    telVis: afkod(tel?.[2] ?? "").trim(),
    mail: mail?.[1] ?? "",
  };
}

let gemt = null;

/** Henter viden én gang pr. opstart af funktionen og genbruger den derefter. */
export async function hentViden() {
  if (gemt) return gemt;
  const dele = [];
  let kontakt = { tel: "", telVis: "", mail: "" };

  for (const [fil, titel] of SIDER) {
    const sti = await find(fil);
    if (!sti) { console.error(`chat: fandt ikke ${fil}`); continue; }
    const html = await readFile(sti, "utf8");
    if (fil === "kontakt.html") kontakt = kontaktFra(html);
    dele.push(`<side titel="${titel}" adresse="${fil}">\n${sideTilTekst(html)}\n</side>`);
  }
  if (!dele.length) throw new Error("chat: ingen sider at læse viden fra");

  gemt = { tekst: dele.join("\n\n"), kontakt };
  return gemt;
}
