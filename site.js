/* L&J Optimization — site.js
   Alt hvad sitet har af JavaScript. Ingen afhængigheder. */

(function () {
  'use strict';

  /* --- År i footeren --- */
  document.querySelectorAll('[data-year]').forEach(function (el) {
    el.textContent = new Date().getFullYear();
  });

  /* --- Header: skygge når man scroller, og højden ud som variabel --- */
  var header = document.querySelector('.site-header');
  if (header) {
    var stick = function () {
      header.setAttribute('data-stuck', window.scrollY > 8 ? 'true' : 'false');
    };
    var measure = function () {
      document.documentElement.style.setProperty('--headerh', header.offsetHeight + 'px');
    };
    stick();
    measure();
    window.addEventListener('scroll', stick, { passive: true });
    window.addEventListener('resize', measure, { passive: true });
  }

  /* --- På denne side: vis hvilket afsnit man står i --- */
  var subnav = document.querySelector('.onthispage');
  if (subnav) {
    var spots = [];
    subnav.querySelectorAll('a[href^="#"]').forEach(function (link) {
      var target = document.getElementById(link.getAttribute('href').slice(1));
      if (target) spots.push({ link: link, target: target });
    });
    if (spots.length) {
      var mark = function () {
        var line = window.scrollY + subnav.offsetHeight + 120;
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
  var burger = document.querySelector('.burger');
  var nav = document.getElementById('hovedmenu');
  if (burger && nav) {
    /* Mens menuen er åben, er resten af siden inert: ellers kan Tab fortsætte ind i
       knapper og links, der ligger skjult bag menuen. */
    var behind = document.querySelectorAll('main, footer, .callbar');
    var setMenu = function (open) {
      nav.setAttribute('data-open', String(open));
      burger.setAttribute('aria-expanded', String(open));
      burger.setAttribute('aria-label', open ? 'Luk menu' : 'Åbn menu');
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
    document.addEventListener('keydown', function (e) {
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

  /* --- Reveal ved scroll --- */
  var revealables = document.querySelectorAll('.reveal');
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (revealables.length) {
    if (reduce || !('IntersectionObserver' in window)) {
      revealables.forEach(function (el) { el.classList.add('is-in'); });
    } else {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-in');
            io.unobserve(entry.target);
          }
        });
      }, { rootMargin: '0px 0px -12% 0px', threshold: 0.08 });
      revealables.forEach(function (el) { io.observe(el); });
    }
  }

  /* --- Før/efter-skyder --- */
  document.querySelectorAll('.compare').forEach(function (box) {
    var range = box.querySelector('.compare__range');
    if (!range) return;
    var set = function () {
      box.style.setProperty('--pos', range.value + '%');
      range.setAttribute('aria-valuetext', Math.round(range.value) + ' % af før-siden vises');
    };
    range.addEventListener('input', set);
    /* Step er 0,1 for at trækket med musen er glat — men så skal piletasterne tage større skridt */
    range.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight' && e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
      e.preventDefault();
      var dir = (e.key === 'ArrowRight' || e.key === 'ArrowUp') ? 1 : -1;
      range.value = Math.min(100, Math.max(0, parseFloat(range.value) + dir * 5));
      set();
    });
    set();
  });

  /* --- Vægtmåler: hvad vejer denne side rent faktisk? --- */
  var weight = document.querySelector('[data-weight]');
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
    if (document.readyState === 'complete') { setTimeout(report, 120); }
    else { window.addEventListener('load', function () { setTimeout(report, 120); }); }
  } else if (weight) {
    weight.hidden = true;
  }

  /* --- Formular: send uden at forlade siden (virker også uden JS) --- */
  var form = document.querySelector('form.lead-form');
  if (form) {
    var status = form.querySelector('.form__status');
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var btn = form.querySelector('button[type="submit"]');
      var original = btn.textContent;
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
        btn.textContent = original;
      });
    });
  }
})();
