/* =========================================================
   POST /api/chat — sitets chatbot.

   Browseren sender hele samtalen ({ beskeder: [{role, content}], side }).
   Svaret er { svar } og, når den besøgende har bedt om at blive
   kontaktet, også { henvendelse }, som browseren sender til Netlify Forms
   (formularen "chat-henvendelse" i kontakt.html) — samme vej som
   kontaktformularen, så det lander i samme indbakke.

   Kræver miljøvariablen ANTHROPIC_API_KEY i Netlify.
   ========================================================= */
import Anthropic from "@anthropic-ai/sdk";
import { REGLER, VAERKTOEJER } from "../../chat/regler.mjs";
import { hentViden } from "../../chat/viden.mjs";
import { rensSamtale, tjekHenvendelse, lavBegraenser } from "../../chat/tjek.mjs";

const MODEL = "claude-opus-5-5";
const client = new Anthropic({ timeout: 20_000, maxRetries: 1 });
const forMange = lavBegraenser();

const svarJson = (data, status = 200) =>
  Response.json(data, { status, headers: { "cache-control": "no-store" } });

export default async (req, context) => {
  if (req.method !== "POST") return svarJson({ fejl: "metode" }, 405);

  // Kun fra vores egne sider
  const origin = req.headers.get("origin");
  if (origin && new URL(origin).host !== new URL(req.url).host) return svarJson({ fejl: "oprindelse" }, 403);

  const ip = context?.ip || req.headers.get("x-nf-client-connection-ip") || "ukendt";
  if (forMange(ip)) return svarJson({ fejl: "for_mange" }, 429);

  let body;
  try { body = await req.json(); } catch { return svarJson({ fejl: "format" }, 400); }
  const samtale = rensSamtale(body?.beskeder);
  if (!samtale) return svarJson({ fejl: "format" }, 400);

  const { tekst: viden, kontakt } = await hentViden();
  const ring = kontakt.telVis ? `ring på ${kontakt.telVis}` : "ring til os";

  // Hvilken side den besøgende står på, som en ekstra linje på den sidste besked
  const side = typeof body.side === "string" ? body.side.replace(/[^\w./-]/g, "").slice(0, 60) : "";
  const messages = samtale.slice(0, -1);
  const sidste = samtale[samtale.length - 1].content;
  messages.push({
    role: "user",
    content: side ? [{ type: "text", text: sidste }, { type: "text", text: `(Skrevet fra siden ${side})` }] : sidste,
  });

  let res;
  try {
    res = await client.beta.messages.create({
      model: MODEL,
      max_tokens: 4000,
      output_config: { effort: "low" },
      // Afviser modellen af sikkerhedsgrunde, prøver API'et selv en anden model
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: [
        { type: "text", text: REGLER },
        { type: "text", text: `<viden>\n${viden}\n</viden>`, cache_control: { type: "ephemeral" } },
      ],
      tools: VAERKTOEJER,
      messages,
    });
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) console.error("chat: rate limit hos Anthropic");
    else if (e instanceof Anthropic.AuthenticationError) console.error("chat: API-nøglen virker ikke");
    else if (e instanceof Anthropic.APIError) console.error(`chat: API-fejl ${e.status}`, e.message);
    else console.error("chat: fejl", e);
    return svarJson({ fejl: "ai" }, 502);
  }

  const u = res.usage ?? {};
  console.log(`chat: ${res.stop_reason} · ind ${u.input_tokens} (cache ${u.cache_read_input_tokens ?? 0}) · ud ${u.output_tokens}`);

  if (res.stop_reason === "refusal") {
    return svarJson({ svar: `Det kan jeg ikke hjælpe med her. Har du spørgsmål om en hjemmeside, så spørg løs — eller ${ring}.` });
  }

  // Botten vil sende en henvendelse: tjek den, og bekræft med fast tekst
  const kald = res.content.find((b) => b.type === "tool_use" && b.name === "send_henvendelse");
  if (kald) {
    const h = tjekHenvendelse(kald.input);
    if (!h.ok) {
      return svarJson({
        svar: h.mangler === "navn"
          ? "Hvad må jeg skrive, du hedder?"
          : "Jeg mangler et telefonnummer eller en mail, så vi kan få fat i dig. Hvad må vi bruge?",
      });
    }
    const fornavn = h.data.navn.split(" ")[0];
    const hvor = h.data.telefon ? `på ${h.data.telefon}` : `på ${h.data.mail}`;
    return svarJson({
      svar: `Tak, ${fornavn}. Jeg har sendt det videre, og vi vender tilbage ${hvor} inden for en hverdag. Vil du hellere tale med os nu, så ${ring}.`,
      henvendelse: h.data,
    });
  }

  const svar = res.content.filter((b) => b.type === "text").map((b) => b.text).join("\n\n").trim();
  if (!svar) return svarJson({ svar: `Jeg fik ikke formuleret et svar. Prøv at spørge igen — eller ${ring}.` });
  return svarJson({ svar });
};

export const config = { path: "/api/chat" };
