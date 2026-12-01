/* =========================================================
   Kontrol af det, browseren sender — og af henvendelser.
   Ren logik uden netværk, så den kan testes for sig.
   ========================================================= */

export const GRAENSER = {
  beskeder: 30,          // pr. samtale
  tegnBruger: 1500,      // pr. besked fra den besøgende
  tegnAssistent: 4000,   // pr. tidligere svar fra botten
  kaldPrVindue: 30,      // pr. IP …
  vindueMs: 10 * 60_000, // … pr. ti minutter
};

/**
 * Gør browserens samtale til `messages` til API'et — eller null, hvis den
 * ikke ser rigtig ud. Skal starte og slutte med den besøgende og skifte
 * mellem de to roller.
 */
export function rensSamtale(raa) {
  if (!Array.isArray(raa) || raa.length === 0 || raa.length > GRAENSER.beskeder) return null;
  const ud = [];
  for (let i = 0; i < raa.length; i++) {
    const b = raa[i];
    const rolle = i % 2 === 0 ? "user" : "assistant";
    if (!b || b.role !== rolle || typeof b.content !== "string") return null;
    const tekst = b.content.trim();
    const max = rolle === "user" ? GRAENSER.tegnBruger : GRAENSER.tegnAssistent;
    if (!tekst || tekst.length > max) return null;
    ud.push({ role: rolle, content: tekst });
  }
  return ud[ud.length - 1].role === "user" ? ud : null;
}

const kort = (s, n) => (typeof s === "string" ? s.trim().replace(/\s+/g, " ").slice(0, n) : "");

/** Tjekker værktøjskaldet fra modellen. Returnerer { ok, data } eller { ok:false, mangler }. */
export function tjekHenvendelse(input) {
  const d = {
    navn: kort(input?.navn, 100),
    telefon: kort(input?.telefon, 40),
    mail: kort(input?.mail, 120),
    firma: kort(input?.firma, 120),
    fag: kort(input?.fag, 80),
    behov: typeof input?.behov === "string" ? input.behov.trim().slice(0, 1500) : "",
  };
  const cifre = d.telefon.replace(/\D/g, "");
  const telOk = cifre.length >= 8 && cifre.length <= 15;
  const mailOk = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(d.mail);
  if (!telOk) d.telefon = "";
  if (!mailOk) d.mail = "";

  if (!d.navn) return { ok: false, mangler: "navn" };
  if (!telOk && !mailOk) return { ok: false, mangler: "kontakt" };
  return { ok: true, data: d };
}

/** Enkel hastighedsgrænse pr. IP. Gælder pr. kørende instans — loftet i Anthropic-konsollen er den rigtige bremse. */
export function lavBegraenser({ antal = GRAENSER.kaldPrVindue, vindueMs = GRAENSER.vindueMs } = {}) {
  const kald = new Map();
  return function forMange(noegle, nu = Date.now()) {
    const liste = (kald.get(noegle) ?? []).filter((t) => nu - t < vindueMs);
    liste.push(nu);
    kald.set(noegle, liste);
    if (kald.size > 5000) kald.clear(); // hold hukommelsen nede
    return liste.length > antal;
  };
}
