# L&J Optimization I/S — projektkontekst

## Hvad det er
Firmahjemmeside for L&J Optimization I/S, et tomandsinteressentskab i København,
der bygger hjemmesider til håndværksvirksomheder — primært VVS, el og byg.

Sitet har to job: skaffe kundeemner, og fungere som arbejdsprøve. Alt hvad vi
gør på det, skal kunne forsvares over for en potentiel kunde, der kigger med.

## Teknik
- Statisk HTML og CSS. Ingen framework, ingen build, ingen afhængigheder i selve
  sitet. Den eneste afhængighed er Anthropics SDK til chatfunktionen (se nedenfor);
  den kører på serveren og sendes aldrig til browseren.
- Hostes på Netlify, deployes fra GitHub `main`. Push = deploy.
- Alle stier er relative, så sitet også kan åbnes direkte fra disk.
- `site.css`, `site.js` og `chat.js` linkes med `?v=N`. Laver du en stor ændring,
  så tæl N op i alle HTML-filer. CSS og JS caches med `max-age=0, must-revalidate`
  i `netlify.toml` — sæt den ikke op igen, så får besøgende gammel CSS på ny HTML.
- Filerne ligger fladt i roden (`site.css`, ikke `assets/css/site.css`).
  Det var et bevidst valg efter problemer med mappestruktur ved upload.
  Skal det laves om til mapper igen, skal alle stier i alle HTML-filer rettes.
- Header og footer er kopieret ind i hver enkelt fil. Med seks sider er det
  til at overskue. Bliver det til femten, så flyt sitet til Eleventy.
- Kontaktformularen kører på Netlify Forms (`data-netlify="true"` plus skjult
  `form-name`). Den virker ikke lokalt, kun efter deploy.

## Chatbotten
- Knappen "Spørg om priser" og chatvinduet kommer fra `chat.js` (+ en blok
  nederst i `site.css`). Den taler med `netlify/functions/chat.mjs` på
  `/api/chat`, som kalder Claude. Kræver `ANTHROPIC_API_KEY` i Netlifys
  miljøvariabler. Nøglen må aldrig stå i koden.
- **Botten har ingen egen videnfil.** Den læser `<main>` på de seks sider i
  `chat/viden.mjs` ved hver opstart. Ret en pris på `priser.html`, og botten
  kender den efter næste deploy. Det, der er `aria-hidden`, skjult, formularer
  og knapper, kommer ikke med. Tilføjes en ny side, skal den på listen i
  `chat/viden.mjs` og i `included_files` i `netlify.toml`.
- Reglerne for, hvad den må sige, står i `chat/regler.mjs`. Priserne kan
  diskuteres (besluttet dec. 2026, indtil kundeflowet er i gang): botten siger ja
  til at tale om det og sender en henvendelse, men lover aldrig selv en rabat. Kør
  `chat/testspoergsmaal.md` igennem efter ændringer i regler eller tekster.
- Vil en besøgende kontaktes, kalder botten værktøjet `send_henvendelse`.
  Serveren tjekker navn og telefon/mail og bekræfter med fast tekst; browseren
  sender henvendelsen til Netlify Forms (`chat-henvendelse`, skjult formular i
  `kontakt.html`) med hele samtalen. Den lander samme sted som kontaktformularen.
- Ingen cookies: samtalen ligger i `sessionStorage` og forsvinder, når fanen
  lukkes. Chatten står ikke på demoerne — de er opdigtede virksomheder.
- Værn: max 30 beskeder pr. samtale, 1.500 tegn pr. besked, 30 kald pr. IP pr.
  ti minutter, kun fra egen oprindelse. Den rigtige bremse er forbrugsloftet i
  Anthropic-konsollen — det skal altid være sat.

## Design
- Farver og skrifttyper står som CSS-variabler øverst i `site.css`. Rediger dem
  dér, ikke spredt ud i filen.
- Farvesystemet er varm/kold: koldt blåt (`--cold`) til information og labels,
  flammeorange (`--flame`) til handling og knapper. Bland dem ikke sammen.
  Primære knapper har ink-tekst på flamme (4,6:1), ikke hvid (3,8:1).
- Skrifter: Archivo til overskrifter, IBM Plex Sans til brødtekst,
  IBM Plex Mono til labels, tal og "spec"-agtige detaljer.
- Vægtmåleren i footeren måler siden i browseren via Performance API. Den er
  et løfte, ikke pynt: bliver sitet tungt, står det dér. Fjern den ikke for at
  skjule et problem — fjern problemet.

### Flydende flader og scener (v2)
Sitet er bygget som én lang bevægelse, ikke som stablede bånd.

- **Flader**: `body` har `--bg` og `--fg` (registreret med `@property`, så de kan
  animeres). Hver sektion siger `data-theme="ink|paper|cold"`, og `site.js`
  skifter fladen blødt, når sektionen rammer midten af skærmen. Ingen hårde
  kanter. Alt andet (kort, hårlinjer, dæmpet tekst) er regnet ud af `--fg`
  med `color-mix`, så det følger med. Gør en sektion kortere end ca. 600 px,
  skal den arve sin nabos tema — ellers flimrer fladen.
- **Scener**: `.scene` er en høj sektion (`--len`, i skærmhøjder) med en klæbende
  `.scene__stage`. `site.js` skriver én variabel, `--p` (0 → 1), som løber
  efter scroll med blød forsinkelse. Al animation ligger i CSS: `.tl` har
  `--s` (start) og `--d` (varighed) i `--p`-tid og giver `--e` (blød 0 → 1);
  `.win` har `--a`/`--b` og giver `--v` (synlig mellem to punkter).
  Elementer med `data-when="a,b"` bliver `inert` uden for vinduet.
- **Andre hooks**: `data-pass` (`--q`, elementets gennemløb af skærmen; `out`
  giver udtoning ved scroll fra toppen), `data-stack` (klæbende kort der
  stables), `data-marquee`, `data-count` (tæller), `data-split` (ord glider op),
  `data-words` (ord tændes af scroll), `data-magnet`/`data-tilt` (kun med mus),
  `data-fit` (skalerer enheden), `data-shift` (vandret scroll).
- **Uden JS og med "reducer bevægelse"** (`html:not(.js)` / `html.static`) står
  alt i slutstilling: scenerne er almindelige sektioner, kapitlerne står som
  tekst. Ny animation skal have en sådan stilling — ellers er den ikke færdig.
- **Forsidens hovedscene** viser en opdigtet gammel side (Nordvest VVS) der
  ryddes og bygges om. Den skal fortsat være tydeligt mærket som opdigtet, og
  tal på den gamle side må ikke opfindes (vægtbjælken viser ingen tal for
  "før"; "13 KB" er `demo-vvs.html` + `demo.css`, gzippet, målt dec. 2026).
- Byggeklodser: `.story` (før → efter), `.manifesto`, `.xp-scene` (eksploderet
  telefon i CSS 3D), `.proc` (vandret scroll), `.stack`/`.scard`, `.vsteps`
  (tidslinje der tegner sig), `.pledgescene`, `.play` (de otte variabler som
  legeplads, ren CSS med `:has`), `.marquee`, `.stats`, `.nextnav`, `.endcta`,
  `.onthispage`, `.callbar` (fast handlingsbjælke på mobil ≤720px).
- Sideskift bruger View Transitions (`@view-transition`), hvor browseren kan.

- **Telefon (≤720px)**: `<head>` sætter `html.flad` på alle sider. Så er ingen scene
  klæbende: sektionerne scroller normalt, og `--p` følger sektionens vej gennem
  skærmen (`maal()` i `site.js`). Forsidens forvandling følger enheden og er færdig,
  når den er gledet op over skærmen. De fem trin bevæger sig med via `data-pass`.
  Ingen træk-greb på telefon. Besluttet dec. 2026: siden må aldrig føles, som om den
  står stille på en telefon. Computeren har de klæbende scener.

### Isometriske renders
Ikonerne er håndtegnet SVG i isometrisk projektion — ikke fotos, ikke billeder
fra et bibliotek. De vejer et par KB, er knivskarpe og bruger sitets egne farver.

- Projektionen er 2:1. SVG bruger `matrix(0.866,0.5,-0.866,0.5,x,y)` til
  gulvplan; CSS 3D-scener bruger `rotateX(~60deg) rotateZ(~-40deg)`.
- Skygger: tre toner pr. objekt (top lysest, højre side, venstre side mørkest).
  Neutral `#24485A / #16323F / #0E2430`, kold `#7FC4DC / #4E9DBB / #2E7F9E`,
  flamme `#F0764F / #E2542B / #B93D18`.
- Ikonsættet ligger som `<symbol>` i toppen af `index.html` og `ydelser.html`
  (og kopieres ind på de sider, der bruger det — sitet har ingen build).
- Erstat aldrig en render med et stockfoto. Har vi rigtige billeder fra
  kundeopgaver, er de bedre — men opfundne "kontor"-fotos er de ikke.

## Tone i teksterne
- Skriv til en håndværker, ikke til et bureau. "Du", ikke "De" eller "man".
- Korte, konkrete sætninger. Ingen buzzwords, ingen "løsninger" og "synergier".
- Vær specifik frem for smart. Priser og dage nævnes ved navn.
- Vi lover aldrig noget, vi ikke styrer. Ingen garanti om førstepladser på Google.

## Beslutninger der ikke må rulles tilbage uden at spørge
- **Priserne står på siden.** Ingen "kontakt os for et tilbud".
- **Vi siger nej på skrift.** Tabellen i `ydelser.html` over det, vi ikke laver
  (webshop, booking, kundelogin, Google Ads), bliver stående. Den er et
  kompetencesignal, ikke en mangel.
- **Ingen falske cases eller anbefalinger.** Erstat aldrig noget med opfundne
  kundecitater, logoer eller tal. Vi har ingen kunder at referere til endnu,
  og det skal ikke skjules med noget opdigtet. Det skal bare ikke stå som en
  undskyldning heller — se punktet herunder.
- **Vi taler ikke os selv ned.** Sitet solgte før på, at vi var nye: "vi har
  ikke tyve cases", "de første tre kunder får 25 % rabat mod at måtte vise
  siden frem". Det er skrevet ud, og det skal ikke tilbage. Rabat som
  undskyldning for manglende erfaring sætter prisen som det eneste argument
  og inviterer til at forhandle om resten.
  Beviset er i stedet arbejdet og løfterne: de to demoer, der ligger live,
  det delte stylesheet, og de fire ting under "Det du kan holde os op på" i
  `om.html` (fast pris, stop efter første udkast, du ejer domæne og kode, en
  måneds opsigelse). Skal der laves en kampagne, så lav den på en grund vi
  kan sige højt — ikke på, at vi er nye.
- **Ingen påstande vi ikke kan bakke op.** Prisskiltet hed "Mest solgte", før
  vi havde solgt noget. Det hedder nu "Vores anbefaling". Samme regel gælder
  besøgstal, antal kunder og anmeldelser.
- **Demoerne er opdigtede virksomheder.** `demo-vvs.html` og `demo-el.html`
  skal beholde den sorte bjælke øverst, der siger det, og deres `noindex`.
  De må ikke fremstilles som rigtige kunder.
  Demoerne (v2, dec. 2026) har **ingen JavaScript**: prisvælger og områdekort er
  radioknapper + `:has()`, animationer er CSS `animation-timeline`, spørgsmål er
  `<details>`. Begge sider deler `demo.css` og sætter kun otte variabler hver
  (syv farver og `--radius`; knapperne følger radius via `--pill`). Det er de
  påstande, `arbejde.html` og forsiden bygger på — hold dem sande, og mål
  vægten igen, hvis demoerne ændres.
- **Ingen cookies.** Der er intet cookiebanner, fordi der ikke sættes cookies.
  Tilføjes analytics, skal det være serverside (Netlify Analytics eller
  Plausible) — ellers skal der samtykke til, og så mister vi den fordel.

## Endnu ikke rettet (pladsholdere i koden)
- `12 34 56 78` og `+4512345678` → rigtigt nummer
- `hej@ljoptimization.dk` → rigtig mail
- `ljoptimization.dk` → rigtigt domæne (canonical, sitemap, robots, JSON-LD)
- `[Fornavn Efternavn]` i `om.html` → rigtige navne. Billedrammerne
  (`.person__photo`) står klar med monogram; læg et 4:3-portræt ind i stedet
  for `span`-elementet. Det er den enkeltting, der løfter siden mest.
- `CVR 00 00 00 00` → rigtigt CVR
- **Priserne er gæt.** 6.900 / 11.900 / 149 kr. er forslag, ikke aftalte tal.
- `og.jpg` (1200×630) mangler i roden. Uden den ser delte links tomme ud.

## Kvalitetskrav ved ændringer
- Test på mobil, ikke kun i et smalt browservindue.
- Tastaturnavigation skal virke, og fokus skal kunne ses.
- `prefers-reduced-motion` skal respekteres.
- Kontraster skal kunne læses i sollys — folk står udenfor med telefonen.
- Tjek at interne links stadig peger på filer, der findes, efter omdøbninger.
