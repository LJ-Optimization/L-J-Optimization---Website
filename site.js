/* L&J Optimization — site.js
   Alt hvad sitet har af JavaScript. Ingen afhængigheder.

   Kernen er scroll-motoren: hver scene (.scene) får én variabel, --p (0 → 1),
   som løber efter scrollpositionen med en blød forsinkelse. Al animation ligger i CSS og
   regnes ud af --p. Derfor er overgangene lange og bløde, og derfor kan de slås fra uden at
   gå i stykker: uden JavaScript og med "reducer bevægelse" står alt i sin slutstilling. */

(function () {
  'use strict';

  var doc = document;
  var root = doc.documentElement;
  var STATIC = root.classList.contains('static');
  var FLAD = root.classList.contains('flad'); /* telefon: forsidens scene er en almindelig side */
  var FINE = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  function $(sel, ctx) { return (ctx || doc).querySelector(sel); }
  function $$(sel, ctx) { return Array.prototype.slice.call((ctx || doc).querySelectorAll(sel)); }
  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
  function lerp(a, b, t) { return a + (b - a) * t; }

  /* --- År i footeren --- */
  $$('[data-year]').forEach(function (el) { el.textContent = new Date().getFullYear(); });

  /* --- Header: pille når man scroller, højden ud som variabel, læsefremdrift --- */
  var header = $('.site-header');
  var vh = window.innerHeight;
  var docH = 1;
  function measureHeader() {
    if (header) root.style.setProperty('--headerh', header.offsetHeight + 'px');
  }
  if (header) {
    measureHeader();
    window.addEventListener('resize', measureHeader, { passive: true });
  }

  /* --- Ord: del overskrifter op, så de kan glide op bag en maske --- */
  function splitWords(el) {
    var n = 0;
    (function walk(node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (c) {
        if (c.nodeType === 3) {
          var parts = c.textContent.split(/(\s+)/);
          var frag = doc.createDocumentFragment();
          parts.forEach(function (p) {
            if (!p) return;
            if (/^\s+$/.test(p)) { frag.appendChild(doc.createTextNode(' ')); return; }
            var w = doc.createElement('span');
            w.className = 'w';
            var s = doc.createElement('span');
            s.textContent = p;
            s.style.setProperty('--wi', n++);
            w.appendChild(s);
            frag.appendChild(w);
          });
          c.parentNode.replaceChild(frag, c);
        } else if (c.nodeType === 1 && c.tagName !== 'BR' && !c.classList.contains('w')) {
          walk(c);
        }
      });
    })(el);
  }
  /* Ord der tændes af scroll */
  function wordsToLight(el) {
    var words = el.textContent.trim().split(/\s+/);
    el.textContent = '';
    words.forEach(function (w, i) {
      var s = doc.createElement('span');
      s.className = 'wd';
      s.style.setProperty('--i', i);
      s.textContent = w;
      el.appendChild(s);
      el.appendChild(doc.createTextNode(' '));
    });
    el.style.setProperty('--n', words.length);
  }

  if (!STATIC) {
    $$('[data-split]').forEach(splitWords);
    /* Forsidens kapitler: ordene flyver ind og ud med scroll (se .fly i site.css) */
    if (FLAD) $$('.story .ch:not(.ch--first)').forEach(function (ch) { ch.setAttribute('data-pass', ''); });
    /* Telefon: processens fire skridt følger scrollet enkeltvis (se .pstep under html.flad) */
    if (FLAD) $$('.proc .pstep').forEach(function (st) { st.setAttribute('data-pass', ''); });
    /* Telefon: også disse følger hver deres vej gennem skærmen */
    if (FLAD) $$('.manifesto__text, .xp__grid, .pledgescene .pl, .scard').forEach(function (el) { el.setAttribute('data-pass', ''); });
    else $$('.story [data-fly], .story .ch:not(.ch--first) .lead').forEach(function (el) {
      splitWords(el); el.classList.add('fly');
    });
    $$('[data-words]').forEach(wordsToLight);
  }

  /* --- Reveal ved scroll --- */
  var revealables = $$('.rv, .rv--clip, [data-split]');
  if (revealables.length) {
    if (STATIC || !('IntersectionObserver' in window)) {
      revealables.forEach(function (el) { el.classList.add('is-in'); });
    } else {
      var rio = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-in');
            rio.unobserve(entry.target);
          }
        });
      }, { rootMargin: '0px 0px -8% 0px', threshold: 0.01 });
      revealables.forEach(function (el) { rio.observe(el); });
    }
  }

  /* --- Fladeskift: fladen under siden skifter blødt, mens man scroller --- */
  var themed = $$('[data-theme]').filter(function (el) { return el !== doc.body; });
  function setTheme(t) { if (doc.body.getAttribute('data-theme') !== t) doc.body.setAttribute('data-theme', t); }
  if (themed.length) {
    setTheme(themed[0].getAttribute('data-theme'));
    if ('IntersectionObserver' in window) {
      var tio = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) setTheme(entry.target.getAttribute('data-theme'));
        });
      }, { rootMargin: '-45% 0px -45% 0px' });
      themed.forEach(function (el) { tio.observe(el); });
    }
  }

  /* --- Tællere --- */
  function fmt(n) { return n.toLocaleString('da-DK'); }
  var counters = $$('[data-count]');
  function countUp(el) {
    var to = parseFloat(el.getAttribute('data-count'));
    var from = parseFloat(el.getAttribute('data-from') || 0);
    var suffix = el.getAttribute('data-suffix') || '';
    var dur = 1900, t0 = null;
    function step(t) {
      if (t0 === null) t0 = t;
      var k = Math.min(1, (t - t0) / dur);
      var e = 1 - Math.pow(1 - k, 4);
      el.textContent = fmt(Math.round(lerp(from, to, e))) + suffix;
      if (k < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }
  if (counters.length && !STATIC && 'IntersectionObserver' in window) {
    counters.forEach(function (el) {
      el.textContent = fmt(parseFloat(el.getAttribute('data-from') || 0)) + (el.getAttribute('data-suffix') || '');
    });
    var cio = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) { countUp(entry.target); cio.unobserve(entry.target); }
      });
    }, { threshold: 0.6 });
    counters.forEach(function (el) { cio.observe(el); });
  }

  /* --- Scroll-motoren --- */
  var scenes = [];   /* høje scener: --p */
  var passes = [];   /* elementer, der bare passerer skærmen: --q */
  var marquees = [];
var stacks = [];   /* klæbende kort, der stables oven på hinanden */
  var SMOOTH = 0.075; /* lavere = længere, blødere eftersving */

  function registerScenes() {
    scenes = $$('.scene').map(function (el) {
      var gates = $$('[data-when]', el).map(function (g) {
        var r = g.getAttribute('data-when').split(',');
        return { el: g, a: parseFloat(r[0]), b: parseFloat(r[1]), on: null };
      });
      var binds = $$('[data-bind]', el).map(function (b) {
        return {
          el: b,
          from: parseFloat(b.getAttribute('data-from')), to: parseFloat(b.getAttribute('data-to')),
          a: parseFloat(b.getAttribute('data-a') || 0), b: parseFloat(b.getAttribute('data-b') || 1),
          unit: b.getAttribute('data-unit') || '', last: null
        };
      });
      // På telefon er scenerne almindelige sektioner. Forsidens scene følger enheden
      // (den gamle side), så forvandlingen sker, mens den glider op over skærmen.
      var dev = FLAD && el.classList.contains('story') ? $('.story__device', el) : null;
      return { el: el, top: 0, h: 0, cur: 0, tgt: 0, w: -1, gates: gates, binds: binds, flow: FLAD, dev: dev, devTop: 0 };
    });
    passes = $$('[data-pass]').map(function (el) {
      return { el: el, top: 0, h: 0, cur: 0, w: -1, out: el.getAttribute('data-pass') === 'out' };
    });
    stacks = $$('[data-stack]').map(function (el) { return { cards: $$('.scard', el) }; });
    marquees = $$('[data-marquee]').map(function (el) {
      var track = $('.marquee__track', el);
      return { el: el, track: track, top: 0, h: 0, half: 1, speed: parseFloat(el.getAttribute('data-marquee')) || 0.25 };
    });
  }

  function measure() {
    vh = window.innerHeight;
    var sy = window.scrollY || window.pageYOffset;
    docH = Math.max(1, doc.documentElement.scrollHeight - vh);
    scenes.forEach(function (s) {
      var r = s.el.getBoundingClientRect();
      s.top = r.top + sy; s.h = r.height;
      if (s.dev) { var dr = s.dev.getBoundingClientRect(); s.devTop = dr.top + sy; s.devH = dr.height; }
    });
    passes.forEach(function (p) {
      var r = p.el.getBoundingClientRect();
      p.top = r.top + sy; p.h = r.height;
    });
    marquees.forEach(function (m) {
      var r = m.el.getBoundingClientRect();
      m.top = r.top + sy; m.h = r.height;
      m.half = m.track ? m.track.scrollWidth / 2 : 1;
    });
    $$('[data-fit]').forEach(function (el) {
      var box = el.parentNode;
      var fit = Math.min(box.clientWidth / 670, box.clientHeight / 650);
      el.style.setProperty('--fit', clamp(fit, 0.3, 1.1).toFixed(3));
    });
    /* Vandret scroll: hvor langt skal sporet flytte sig? */
    $$('[data-shift]').forEach(function (el) {
      var cs = window.getComputedStyle(el.parentNode);
      var pad = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight);
      var shift = Math.max(0, el.scrollWidth - (el.parentNode.clientWidth - pad));
      el.style.setProperty('--shift', shift + 'px');
    });
  }

  /* Hvor langt er scenen? Computer: klæbende, 0 → 1 over sektionens længde.
     Telefon: sektionen scroller normalt, og --p følger den, mens den passerer skærmen
     (hurtigt, så siden aldrig føles stillestående). */
  function maal(s, sy) {
    if (s.flow) {
      if (s.dev) return clamp(sy / Math.max(1, s.devTop + (s.devH || 0) * 0.55 - 90), 0, 1);
      return clamp((sy + vh * 0.85 - s.top) / (s.h + vh * 0.2), 0, 1);
    }
    var span = s.h - vh;
    return span > 0 ? clamp((sy - s.top) / span, 0, 1) : 0;
  }

  function writeScene(s) {
    var p = s.cur;
    var str = p.toFixed(4);
    if (str !== s.w) { s.el.style.setProperty('--p', str); s.w = str; }
    if (s.el.__hooks) for (var h = 0; h < s.el.__hooks.length; h++) s.el.__hooks[h](p);
    s.gates.forEach(function (g) {
      var on = p >= g.a && p <= g.b;
      if (on !== g.on) { g.on = on; if (on) g.el.removeAttribute('inert'); else g.el.setAttribute('inert', ''); }
    });
    s.binds.forEach(function (b) {
      var v = Math.round(lerp(b.from, b.to, clamp((p - b.a) / (b.b - b.a), 0, 1)));
      if (v !== b.last) { b.last = v; b.el.textContent = v + b.unit; }
    });
  }

  var raf = 0, lastT = 0;
  function frame(now) {
    raf = 0;
    var sy = window.scrollY || window.pageYOffset;
    var dt = Math.min(64, now - lastT || 16.7);
    lastT = now;
    var k = 1 - Math.pow(1 - SMOOTH, dt / 16.7);
    var busy = false;

    if (header) header.setAttribute('data-stuck', sy > 24 ? 'true' : 'false');
    root.style.setProperty('--sp', clamp(sy / docH, 0, 1).toFixed(4));

    scenes.forEach(function (s) {
      var span = s.h - vh;
      s.tgt = maal(s, sy);
      var near = sy + vh * 2 > s.top && sy - vh < s.top + s.h;
      if (!near) {
        if (s.cur !== s.tgt) { s.cur = s.tgt; writeScene(s); }
        return;
      }
      var d = s.tgt - s.cur;
      if (Math.abs(d) < 0.0004) { s.cur = s.tgt; }
      else { s.cur += d * k; busy = true; }
      writeScene(s);
    });

    passes.forEach(function (p) {
      var near = p.out ? sy < p.top + p.h + vh : (sy + vh * 1.5 > p.top && sy - vh * 0.5 < p.top + p.h);
      if (!near) return;
      var t = p.out ? clamp(sy / (p.top + p.h), 0, 1) : clamp((sy + vh - p.top) / (vh + p.h), 0, 1);
      var d = t - p.cur;
      if (Math.abs(d) < 0.0004) p.cur = t; else { p.cur += d * k * 1.4; busy = true; }
      var str = p.cur.toFixed(4);
      if (str !== p.w) { p.el.style.setProperty('--q', str); p.w = str; }
    });

    stacks.forEach(function (st) {
      st.cards.forEach(function (card, i) {
        var next = st.cards[i + 1];
        var k = 0;
        if (next) {
          var rect = next.getBoundingClientRect();
          var stick = parseFloat(window.getComputedStyle(next).top) || 0;
          k = clamp(1 - (rect.top - stick) / Math.max(1, vh * 0.55), 0, 1);
        }
        var str = k.toFixed(3);
        if (card.__k !== str) { card.__k = str; card.style.setProperty('--k', str); }
      });
    });

    marquees.forEach(function (m) {
      if (!m.track) return;
      if (sy + vh < m.top || sy > m.top + m.h) return;
      var x = -((((sy - m.top) * m.speed) % m.half) + m.half) % m.half;
      m.track.style.transform = 'translate3d(' + x.toFixed(1) + 'px,0,0)';
    });

    if (busy) raf = requestAnimationFrame(frame);
  }
  function request() { if (!raf) { lastT = performance.now(); raf = requestAnimationFrame(frame); } }

  function initEngine() {
    registerScenes();
    measure();
    if (STATIC) {
      scenes.forEach(function (s) { s.el.style.setProperty('--p', '1'); });
      if (header) header.setAttribute('data-stuck', 'false');
      window.addEventListener('scroll', function () {
        if (header) header.setAttribute('data-stuck', (window.scrollY > 24) ? 'true' : 'false');
      }, { passive: true });
      passes.forEach(function (p) { p.el.style.setProperty('--q', '0'); });
      $$('[data-fit]').forEach(function (el) { el.style.setProperty('--fit', '0.8'); });
      return;
    }
    var sy = window.scrollY || window.pageYOffset;
    scenes.forEach(function (s) {
      var span = s.h - vh;
      s.cur = s.tgt = maal(s, sy);
      s.w = -1;
      writeScene(s);
    });
    passes.forEach(function (p) {
      p.cur = p.out ? clamp(sy / (p.top + p.h), 0, 1) : clamp((sy + vh - p.top) / (vh + p.h), 0, 1);
      p.el.style.setProperty('--q', p.cur.toFixed(4));
    });
    request();
    window.addEventListener('scroll', request, { passive: true });
    window.addEventListener('resize', function () { measure(); request(); }, { passive: true });
    window.addEventListener('load', function () { measure(); request(); });
    if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(function () { measure(); request(); });
    if ('ResizeObserver' in window) {
      var ro = new ResizeObserver(function () { measure(); request(); });
      ro.observe(doc.body);
    }
  }
  /* --- Forsidens før/efter-greb ---
     I toppen af forsiden kan den besøgende selv trække mellem den gamle og den nye side
     (mus: gribet følger musen; touch: træk; tastatur: piletaster). Scroller man videre,
     lukker gribet sig, og scenen overtager. */
  (function compare() {
    var story = $('.story');
    if (!story || STATIC || FLAD) return;
    var dev = $('.dev', story), vp = $('.dev__vp', story), knob = $('.cmp__knob', story);
    if (!dev || !vp || !knob) return;
    var GRAENSE = 0.06;
    var fin = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    var pos = 100, valgt = 50, aktiv = false, foerste = true, roert = false, drag = false, anim = 0;

    function set(v) {
      pos = clamp(v, 0, 100);
      dev.style.setProperty('--pos', pos.toFixed(2));
      var r = Math.round(pos);
      knob.setAttribute('aria-valuenow', r);
      knob.setAttribute('aria-valuetext', r + ' % gammel side, ' + (100 - r) + ' % ny side');
    }
    function tween(til, ms, efter) {
      cancelAnimationFrame(anim);
      var fra = pos, t0 = performance.now();
      (function step(nu) {
        var t = clamp((nu - t0) / ms, 0, 1);
        var e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
        set(fra + (til - fra) * e);
        if (t < 1) anim = requestAnimationFrame(step); else if (efter) efter();
      })(t0);
    }
    function roer() {
      if (!roert) { roert = true; story.classList.add('is-touched'); }
      cancelAnimationFrame(anim);
    }

    (story.__hooks = story.__hooks || []).push(function (p) {
      var skal = p < GRAENSE;
      if (skal === aktiv) return;
      aktiv = skal;
      knob.setAttribute('tabindex', skal ? '0' : '-1');
      if (skal) {
        story.classList.add('is-cmp');
        set(100);
        if (foerste) {
          // Første gang: vis forvandlingen af sig selv, så man ser, at man kan trække
          foerste = false;
          setTimeout(function () { if (!roert && aktiv) tween(14, 1700, function () { if (!roert && aktiv) tween(valgt, 900); }); }, 700);
        } else {
          tween(valgt, 800);
        }
      } else {
        if (document.activeElement === knob) knob.blur();
        tween(100, 420, function () { if (!aktiv) story.classList.remove('is-cmp'); });
      }
    });

    function fraPeger(e) {
      var r = vp.getBoundingClientRect();
      return (e.clientX - r.left) / r.width * 100;
    }
    vp.addEventListener('pointerdown', function (e) {
      if (!aktiv) return;
      roer(); drag = true; story.classList.add('is-dragging');
      try { vp.setPointerCapture(e.pointerId); } catch (x) { /* ældre browser */ }
      set(fraPeger(e)); valgt = pos;
    });
    vp.addEventListener('pointermove', function (e) {
      if (!aktiv || !(drag || (fin && e.pointerType === 'mouse'))) return;
      roer(); set(fraPeger(e)); valgt = pos;
    });
    function slip() { drag = false; story.classList.remove('is-dragging'); }
    vp.addEventListener('pointerup', slip);
    vp.addEventListener('pointercancel', slip);
    knob.addEventListener('keydown', function (e) {
      var d = { ArrowLeft: -5, ArrowDown: -5, ArrowRight: 5, ArrowUp: 5, PageDown: -20, PageUp: 20, Home: -100, End: 100 }[e.key];
      if (d === undefined) return;
      e.preventDefault(); roer(); set(pos + d); valgt = pos;
    });

    // Enheden vipper let med musen, hele vejen gennem scenen
    if (fin) {
      var stage = $('.scene__stage', story);
      var tx = 0, ty = 0, cx = 0, cy = 0, traf = 0;
      var vip = function () {
        traf = 0;
        cx += (tx - cx) * 0.08; cy += (ty - cy) * 0.08;
        dev.style.setProperty('--mx', cx.toFixed(3));
        dev.style.setProperty('--my', cy.toFixed(3));
        if (Math.abs(tx - cx) + Math.abs(ty - cy) > 0.002) traf = requestAnimationFrame(vip);
      };
      stage.addEventListener('pointermove', function (e) {
        tx = (e.clientX / window.innerWidth - 0.5) * 2;
        ty = (e.clientY / window.innerHeight - 0.5) * 2;
        if (!traf) traf = requestAnimationFrame(vip);
      });
      stage.addEventListener('pointerleave', function () { tx = ty = 0; if (!traf) traf = requestAnimationFrame(vip); });
    }
  })();

  /* --- Forsidens kapitler: ordene flyver ind og ud med scroll ---
     Hvert kapitel har et vindue (--a … --b i --p-tid). Ordene kommer ind ét ad gangen
     nedefra og flyver op og ud igen, mens næste kapitel er på vej. */
  (function flyvendeOrd() {
    var story = $('.story');
    if (!story || STATIC || FLAD) return;
    var BLOD = 0.035, LAENGDE = 0.07;
    function num(el, navn, std) { var v = parseFloat(el.style.getPropertyValue(navn)); return isNaN(v) ? std : v; }
    var kapitler = $$('.ch', story).map(function (ch) {
      var foerste = ch.classList.contains('ch--first');
      var ord = $$(foerste ? 'h1 .w>span' : '.fly .w>span', ch).map(function (s) {
        return { el: s, i: parseFloat(s.style.getPropertyValue('--wi')) || 0, ks: s.closest('.lead') ? 0.022 : (foerste ? 0.12 : 0.09), sidst: null };
      });
      return { a: foerste ? -1 : num(ch, '--a', 0), b: num(ch, '--b', 1), foerste: foerste, ord: ord, noegle: null };
    });
    (story.__hooks = story.__hooks || []).push(function (p) {
      kapitler.forEach(function (k) {
        var ind = k.foerste ? 1 : clamp((p - k.a + BLOD) / LAENGDE, 0, 1);
        var ud = clamp((k.b - p + BLOD) / LAENGDE, 0, 1);
        var noegle = ind.toFixed(3) + ud.toFixed(3);
        if (noegle === k.noegle) return;
        k.noegle = noegle;
        k.ord.forEach(function (o) {
          var wi = clamp(ind * 1.8 - o.i * o.ks, 0, 1);
          var wu = clamp((1 - ud) * 1.8 - o.i * o.ks, 0, 1);
          var str;
          if (k.foerste) {
            // Overskriften i toppen: kun på vej ud (indgangen klares af data-split)
            str = wu > 0 ? '0 ' + (-wu * 118).toFixed(1) + '%' : '';
            if (str !== o.sidst) { o.sidst = str; o.el.style.translate = str; }
            return;
          }
          var y = (1 - wi) * 115 - wu * 115, r = (1 - wi) * 8 - wu * 6;
          str = (y === 0 && r === 0) ? 'none' : 'translate3d(0,' + y.toFixed(1) + '%,0) rotate(' + r.toFixed(2) + 'deg)';
          if (str !== o.sidst) { o.sidst = str; o.el.style.transform = str; }
        });
      });
    });
  })();

  initEngine();

  /* --- Mus: lys, magnetiske knapper, hældende kort --- */
  if (FINE && !STATIC) {
    var glow = $('.glow');
    var gx = 0, gy = 0, tx = 0, ty = 0, graf = 0;
    function glowTick() {
      gx += (tx - gx) * 0.12; gy += (ty - gy) * 0.12;
      glow.style.transform = 'translate3d(' + gx.toFixed(1) + 'px,' + gy.toFixed(1) + 'px,0)';
      if (Math.abs(tx - gx) + Math.abs(ty - gy) > 0.5) graf = requestAnimationFrame(glowTick); else graf = 0;
    }
    if (glow) {
      window.addEventListener('pointermove', function (e) {
        tx = e.clientX; ty = e.clientY;
        glow.setAttribute('data-on', 'true');
        if (!graf) graf = requestAnimationFrame(glowTick);
      }, { passive: true });
    }

    $$('[data-magnet]').forEach(function (el) {
      el.addEventListener('pointermove', function (e) {
        var r = el.getBoundingClientRect();
        var x = (e.clientX - (r.left + r.width / 2)) / r.width;
        var y = (e.clientY - (r.top + r.height / 2)) / r.height;
        el.style.transform = 'translate3d(' + (x * 14).toFixed(1) + 'px,' + (y * 12).toFixed(1) + 'px,0)';
      });
      el.addEventListener('pointerleave', function () { el.style.transform = ''; });
    });

    $$('[data-tilt]').forEach(function (el) {
      var inner = el;
      el.addEventListener('pointermove', function (e) {
        var r = el.getBoundingClientRect();
        var x = (e.clientX - r.left) / r.width - 0.5;
        var y = (e.clientY - r.top) / r.height - 0.5;
        inner.style.transition = 'transform .25s ease-out';
        inner.style.transform = 'perspective(1000px) rotateY(' + (x * 10).toFixed(2) + 'deg) rotateX(' + (-y * 8).toFixed(2) + 'deg) translateZ(0)';
        el.style.setProperty('--gx', ((x + 0.5) * 100).toFixed(1) + '%');
        el.style.setProperty('--gy', ((y + 0.5) * 100).toFixed(1) + '%');
      });
      el.addEventListener('pointerleave', function () {
        inner.style.transition = 'transform .9s cubic-bezier(.16,1,.3,1)';
        inner.style.transform = '';
      });
    });
  }

  /* --- På denne side: vis hvilket afsnit man står i --- */
  var subnav = $('.onthispage');
  if (subnav) {
    var spots = [];
    $$('a[href^="#"]', subnav).forEach(function (link) {
      var target = doc.getElementById(link.getAttribute('href').slice(1));
      if (target) spots.push({ link: link, target: target });
    });
    if (spots.length) {
      var mark = function () {
        var line = window.scrollY + subnav.offsetHeight + 160;
        var current = spots[0];
        spots.forEach(function (spot) {
          if (spot.target.getBoundingClientRect().top + window.scrollY <= line) current = spot;
        });
        spots.forEach(function (spot) {
          spot.link.setAttribute('data-active', String(spot === current));
        });
      };
      mark();
      window.addEventListener('scroll', mark, { passive: true });
      window.addEventListener('resize', mark, { passive: true });
    }
  }

  /* --- Mobilmenu --- */
  var burger = $('.burger');
  var nav = doc.getElementById('hovedmenu');
  if (burger && nav) {
    /* Mens menuen er åben, er resten af siden inert: ellers kan Tab fortsætte ind i
       knapper og links, der ligger skjult bag menuen. */
    var behind = $$('main, footer, .callbar');
    var setMenu = function (open) {
      nav.setAttribute('data-open', String(open));
      burger.setAttribute('aria-expanded', String(open));
      burger.setAttribute('aria-label', open ? 'Luk menu' : 'Åbn menu');
      if (header) header.setAttribute('data-menu', open ? 'open' : 'closed');
      root.style.overflow = open ? 'hidden' : '';
      behind.forEach(function (el) {
        if (open) el.setAttribute('inert', ''); else el.removeAttribute('inert');
      });
    };
    burger.addEventListener('click', function () {
      setMenu(nav.getAttribute('data-open') !== 'true');
    });
    nav.addEventListener('click', function (e) {
      if (e.target.tagName === 'A') setMenu(false);
    });
    doc.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && nav.getAttribute('data-open') === 'true') {
        setMenu(false);
        burger.focus();
      }
    });
    /* Vokser vinduet ud over mobilbredden, mens menuen er åben, lukkes den */
    window.matchMedia('(min-width: 981px)').addEventListener('change', function (e) {
      if (e.matches) setMenu(false);
    });
  }

  /* --- FAQ: bløde åbne/lukke-bevægelser (details/summary virker stadig uden JavaScript) --- */
  $$('.faq details').forEach(function (d) {
    var summary = $('summary', d);
    var body = $('.faq__a', d);
    if (!summary || !body) return;
    var anim = null;
    summary.addEventListener('click', function (e) {
      if (STATIC) return;
      e.preventDefault();
      if (anim) anim.cancel();
      if (!d.open) {
        d.open = true;
        var h = body.scrollHeight;
        anim = body.animate({ height: ['0px', h + 'px'], opacity: [0, 1] }, { duration: 650, easing: 'cubic-bezier(.16,1,.3,1)' });
        anim.onfinish = function () { anim = null; };
      } else {
        var h0 = body.offsetHeight;
        anim = body.animate({ height: [h0 + 'px', '0px'], opacity: [1, 0] }, { duration: 450, easing: 'cubic-bezier(.65,0,.35,1)' });
        anim.onfinish = function () { d.open = false; anim = null; };
      }
    });
  });

  /* --- Vægtmåler: hvad vejer denne side rent faktisk? --- */
  var weight = $('[data-weight]');
  if (weight && window.performance && performance.getEntriesByType) {
    var report = function () {
      try {
        var navEntry = performance.getEntriesByType('navigation')[0];
        var bytes = navEntry ? (navEntry.transferSize || 0) : 0;
        performance.getEntriesByType('resource').forEach(function (r) {
          bytes += r.transferSize || 0;
        });
        var ms = navEntry ? navEntry.domContentLoadedEventEnd : 0;
        if (!bytes || !ms) { weight.hidden = true; return; }
        var kb = Math.round(bytes / 1024);
        var sec = (ms / 1000).toFixed(2).replace('.', ',');
        weight.textContent = 'Denne side: ' + kb + ' KB · klar på ' + sec + ' s';
        weight.hidden = false;
      } catch (err) {
        weight.hidden = true;
      }
    };
    if (doc.readyState === 'complete') { setTimeout(report, 120); }
    else { window.addEventListener('load', function () { setTimeout(report, 120); }); }
  } else if (weight) {
    weight.hidden = true;
  }

  /* --- Formular: send uden at forlade siden (virker også uden JS) --- */
  var form = $('form.lead-form');
  if (form) {
    var status = $('.form__status', form);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var btn = $('button[type="submit"]', form);
      var original = btn.innerHTML;
      btn.disabled = true;
      btn.textContent = 'Sender …';

      fetch('/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams(new FormData(form)).toString()
      }).then(function (res) {
        if (!res.ok) throw new Error(res.status);
        form.reset();
        status.setAttribute('data-state', 'ok');
        status.textContent = 'Tak. Vi har din besked og vender tilbage inden for en hverdag.';
        btn.textContent = 'Sendt';
      }).catch(function () {
        status.setAttribute('data-state', 'error');
        status.textContent = 'Beskeden gik ikke igennem. Ring til os på 12 34 56 78, eller skriv til hej@ljoptimization.com.';
        btn.disabled = false;
        btn.innerHTML = original;
      });
    });
  }
})();
