/* =========================================================
   L&J Optimization — chat.js
   Chatvinduet. Snakker med /api/chat (netlify/functions/chat.mjs).

   - Ingen cookies. Samtalen ligger i sessionStorage, så den følger med,
     når man skifter side, og forsvinder, når fanen lukkes.
   - Uden JS findes chatten ikke; kontaktformularen virker stadig.
   - Henvendelser sendes til Netlify Forms ("chat-henvendelse").
   ========================================================= */
(function () {
  'use strict';

  var NOEGLE = 'lj-chat';
  var MAX = 30;
  var FORSLAG = ['Hvad koster en hjemmeside?', 'Hvilken pakke passer til mig?', 'Hvor lang tid tager det?'];

  var telLink = document.querySelector('a[href^="tel:"]');
  var tel = telLink ? telLink.getAttribute('href') : '';
  var telVis = tel ? tel.replace('tel:+45', '').replace(/(\d{2})(?=\d)/g, '$1 ') : '';
  var ring = tel ? '[ring på ' + telVis + '](' + tel + ')' : 'ring til os';

  var tilstand = { beskeder: [], aaben: false };
  try {
    var gemt = JSON.parse(sessionStorage.getItem(NOEGLE) || 'null');
    if (gemt && Array.isArray(gemt.beskeder)) tilstand = gemt;
  } catch (e) { /* privat vindue o.l. — start forfra */ }
  function gem() {
    try { sessionStorage.setItem(NOEGLE, JSON.stringify(tilstand)); } catch (e) { /* ingen lagring */ }
  }

  /* ---------- Opbygning ---------- */
  var knap = el('button', { class: 'chat-fab', type: 'button', 'aria-expanded': 'false', 'aria-controls': 'chat' });
  knap.innerHTML = '<span class="chat-fab__dot" aria-hidden="true"></span>' +
    '<svg class="chat-fab__ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 4.5h16v11H10l-6 4.5z" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/></svg>' +
    '<span class="chat-fab__txt">Spørg om priser</span>';

  var panel = el('section', { class: 'chat', id: 'chat', role: 'dialog', 'aria-labelledby': 'chat-titel', hidden: '' });
  panel.innerHTML =
    '<header class="chat__head">' +
      '<div><p class="chat__kicker">AI-assistent<span class="chat__kx"> · svarer med det samme</span></p><h2 class="chat__titel" id="chat-titel">Spørg L&amp;J</h2></div>' +
      '<div class="chat__ctl">' +
        '<button class="chat__ny" type="button">Start forfra</button>' +
        '<button class="chat__stor" type="button" aria-label="Gør chatten større" aria-pressed="false">' +
          '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
        '</button>' +
        '<button class="chat__luk" type="button" aria-label="Luk chatten"><span aria-hidden="true">×</span></button>' +
      '</div>' +
    '</header>' +
    '<div class="chat__log" role="log" aria-live="polite" aria-relevant="additions"></div>' +
    '<div class="chat__forslag"></div>' +
    '<form class="chat__form">' +
      '<label class="chat__sr" for="chat-input">Skriv din besked</label>' +
      '<textarea id="chat-input" rows="1" maxlength="1500" placeholder="Skriv dit spørgsmål …" autocomplete="off"></textarea>' +
      '<button class="chat__send" type="submit" aria-label="Send besked"><span aria-hidden="true">→</span></button>' +
    '</form>' +
    '<p class="chat__note">Du skriver med en AI, og den kan tage fejl. Beskeder sendes til Anthropic, som leverer den. Skriv ikke CPR-nummer eller lignende.</p>';

  document.body.appendChild(knap);
  document.body.appendChild(panel);

  var log = panel.querySelector('.chat__log');
  var forslag = panel.querySelector('.chat__forslag');
  var form = panel.querySelector('.chat__form');
  var felt = panel.querySelector('textarea');
  var send = panel.querySelector('.chat__send');
  var travl = false;

  /* ---------- Visning ---------- */
  function el(navn, attr) {
    var e = document.createElement(navn);
    for (var k in attr) e.setAttribute(k, attr[k]);
    return e;
  }

  function esc(s) {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  // Lille, sikker markdown: afsnit, punkter, **fed** og links til egne sider, tel: og mailto:
  function formater(tekst) {
    var html = esc(tekst)
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, function (hele, t, url) {
        var ok = /^(?:[a-z0-9-]+\.html(?:#[\w-]+)?|tel:\+?[\d ]+|mailto:[^\s@]+@[^\s@]+)$/i.test(url);
        return ok ? '<a href="' + url + '">' + t + '</a>' : t;
      });
    return html.split(/\n{2,}/).map(function (blok) {
      var linjer = blok.split('\n');
      if (linjer.every(function (l) { return /^\s*[-•]\s+/.test(l); })) {
        return '<ul>' + linjer.map(function (l) { return '<li>' + l.replace(/^\s*[-•]\s+/, '') + '</li>'; }).join('') + '</ul>';
      }
      return '<p>' + linjer.join('<br>') + '</p>';
    }).join('');
  }

  function vis(rolle, tekst, ekstra) {
    var b = el('div', { class: 'chat__msg chat__msg--' + rolle + (ekstra ? ' ' + ekstra : '') });
    if (rolle === 'user') b.textContent = tekst;
    else b.innerHTML = formater(tekst);
    log.appendChild(b);
    log.scrollTop = log.scrollHeight;
    return b;
  }

  function velkomst() {
    vis('bot', 'Hej. Jeg kan svare på, hvad en hjemmeside koster hos os, hvad der er med, og hvordan forløbet er. Vil du hellere tale med et menneske, så ' + ring + '.', 'chat__msg--intro');
  }

  function tegnForslag() {
    forslag.innerHTML = '';
    if (tilstand.beskeder.length) return;
    FORSLAG.forEach(function (t) {
      var b = el('button', { type: 'button', class: 'chat__chip' });
      b.textContent = t;
      b.addEventListener('click', function () { spoerg(t); });
      forslag.appendChild(b);
    });
  }

  var ny = panel.querySelector('.chat__ny');

  function genopbyg() {
    log.innerHTML = '';
    velkomst();
    tilstand.beskeder.forEach(function (b) { vis(b.role === 'user' ? 'user' : 'bot', b.content); });
    tegnForslag();
    laas();
  }

  function laas() {
    var fuld = tilstand.beskeder.length >= MAX - 1;
    ny.hidden = !tilstand.beskeder.length;
    felt.disabled = travl || fuld;
    send.disabled = travl || fuld;
    felt.placeholder = fuld ? 'Samtalen er lang nu — start forfra' : 'Skriv dit spørgsmål …';
  }

  /* ---------- Åbn og luk ---------- */
  var mobil = window.matchMedia('(max-width: 720px)');

  // Tastaturet på telefonen: løft kortet, så tekstfeltet ikke gemmes bag det.
  // Kun mens feltet har fokus — ellers hopper kortet, når adresselinjen glider ind og ud.
  var vv = window.visualViewport, kbRaf = 0;
  function tastatur() {
    kbRaf = 0;
    var kb = 0;
    if (vv && mobil.matches && !panel.hidden && document.activeElement === felt) {
      kb = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
    }
    var paa = kb > 120;
    if (paa) {
      panel.style.setProperty('--kb', Math.round(kb) + 'px');
      panel.style.setProperty('--vvh', Math.round(vv.height) + 'px');
    }
    panel.classList.toggle('is-kb', paa);
  }
  function planlaeg() { if (!kbRaf) kbRaf = requestAnimationFrame(tastatur); }
  if (vv) { vv.addEventListener('resize', planlaeg); vv.addEventListener('scroll', planlaeg); }
  felt.addEventListener('focus', function () { planlaeg(); setTimeout(planlaeg, 350); });
  felt.addEventListener('blur', function () { setTimeout(planlaeg, 60); });

  // Lille eller stor (kun telefon)
  var stor = panel.querySelector('.chat__stor');
  function saetStoerrelse(paa) {
    tilstand.stor = !!paa; gem();
    panel.classList.toggle('is-stor', !!paa);
    stor.setAttribute('aria-pressed', paa ? 'true' : 'false');
    stor.setAttribute('aria-label', paa ? 'Gør chatten mindre' : 'Gør chatten større');
    stor.innerHTML = paa
      ? '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 14h6v6M20 10h-6V4M10 14l-7 7M14 10l7-7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>'
      : '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    requestAnimationFrame(function () { log.scrollTop = log.scrollHeight; });
  }
  stor.addEventListener('click', function () { saetStoerrelse(!tilstand.stor); });
  saetStoerrelse(tilstand.stor);

  function aabn(fokus) {
    panel.hidden = false;
    knap.setAttribute('aria-expanded', 'true');
    document.documentElement.classList.add('chat-open');
    requestAnimationFrame(function () { panel.classList.add('is-in'); });
    tilstand.aaben = true; gem();
    tastatur();
    log.scrollTop = log.scrollHeight;
    if (fokus !== false) felt.focus({ preventScroll: true });
  }

  function luk() {
    panel.classList.remove('is-in');
    knap.setAttribute('aria-expanded', 'false');
    document.documentElement.classList.remove('chat-open');
    tilstand.aaben = false; gem();
    var faerdig = function () { if (!panel.classList.contains('is-in')) panel.hidden = true; };
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) faerdig();
    else setTimeout(faerdig, 320);
    knap.focus({ preventScroll: true });
  }

  knap.addEventListener('click', function () { panel.hidden ? aabn() : luk(); });
  panel.querySelector('.chat__luk').addEventListener('click', luk);
  panel.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.preventDefault(); luk(); } });
  panel.querySelector('.chat__ny').addEventListener('click', function () {
    tilstand.beskeder = []; gem(); genopbyg(); felt.focus();
  });

  /* ---------- Skriv og send ---------- */
  function tilpas() { felt.style.height = 'auto'; felt.style.height = Math.min(felt.scrollHeight, 140) + 'px'; }
  felt.addEventListener('input', tilpas);
  felt.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); form.requestSubmit ? form.requestSubmit() : form.dispatchEvent(new Event('submit')); }
  });
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var t = felt.value.trim();
    if (t) spoerg(t);
  });

  function spoerg(tekst) {
    if (travl) return;
    if (panel.hidden) aabn(false);
    tekst = tekst.slice(0, 1500);
    felt.value = ''; tilpas();
    forslag.innerHTML = '';
    vis('user', tekst);
    tilstand.beskeder.push({ role: 'user', content: tekst });
    gem();

    travl = true; laas();
    var venter = vis('bot', '', 'chat__msg--typing');
    venter.innerHTML = '<span class="chat__dots" aria-label="Skriver"><i></i><i></i><i></i></span>';

    fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ beskeder: tilstand.beskeder, side: location.pathname.split('/').pop() || 'index.html' })
    }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (data) {
        if (!res.ok || !data.svar) throw { status: res.status, data: data };
        if (!data.henvendelse) return data.svar;
        return sendHenvendelse(data.henvendelse).then(function () { return data.svar; }, function () {
          return 'Det lykkedes ikke at sende din henvendelse. Prøv igen om lidt, ' + ring + ' eller skriv via [kontaktsiden](kontakt.html).';
        });
      });
    }).then(function (svar) {
      venter.remove();
      vis('bot', svar);
      tilstand.beskeder.push({ role: 'assistant', content: svar });
      gem();
    }).catch(function (fejl) {
      venter.remove();
      // Beskeden blev ikke besvaret: tag den ud af samtalen, og læg teksten tilbage i feltet
      tilstand.beskeder.pop(); gem();
      var mine = log.querySelectorAll('.chat__msg--user');
      if (mine.length) mine[mine.length - 1].classList.add('is-failed');
      felt.value = tekst; tilpas();
      var hvorfor = fejl && fejl.status === 429
        ? 'Du har skrevet mange beskeder på kort tid. Prøv igen om lidt — eller ' + ring + '.'
        : 'Jeg kan ikke svare lige nu. Prøv igen om lidt, ' + ring + ' eller skriv via [kontaktsiden](kontakt.html).';
      vis('bot', hvorfor, 'chat__msg--error');
    }).then(function () {
      travl = false; laas();
      if (!panel.hidden) felt.focus({ preventScroll: true });
    });
  }

  function sendHenvendelse(h) {
    var samtale = tilstand.beskeder.map(function (b) {
      return (b.role === 'user' ? 'Kunde: ' : 'Bot: ') + b.content;
    }).join('\n\n');
    var data = new URLSearchParams({
      'form-name': 'chat-henvendelse',
      navn: h.navn, telefon: h.telefon, mail: h.mail, firma: h.firma, fag: h.fag, behov: h.behov,
      side: location.pathname, samtale: samtale
    });
    return fetch('/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: data.toString()
    }).then(function (res) { if (!res.ok) throw new Error(res.status); });
  }

  /* ---------- Start ---------- */
  genopbyg();
  if (tilstand.aaben && !mobil.matches) aabn(false);
})();
