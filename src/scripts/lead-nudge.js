/*!
 * lead-nudge.js — всплывающая заявка для сайтов TIPA, v2 (04.12.2026).
 * Одинаковый файл во всех сайтах клубов; правки делать во всех копиях сразу.
 *
 * Сам окно не рисует: открывает готовое окно заявки сайта (его дизайн,
 * его отправка в Calltouch / 1С / Таску, его цели).
 *
 * Когда показывает — что наступит раньше, но не раньше 8 с на текущей странице:
 *   1. Человек вовлечён: 15 с на сайте и прокрутил 40% страницы или 2 экрана.
 *   2. Читает без прокрутки: 40 с на сайте.
 *   3. Уходит: курсор ушёл за верх окна (компьютер) или резкая прокрутка
 *      вверх после хотя бы одного экрана (телефон, тянется к адресной строке).
 * Время считается от начала визита, а не от каждой страницы. Не в фоновой
 * вкладке, не чаще раза в 3 дня, не тем, кто уже оставил заявку, не поверх
 * другого окна или cookie-плашки, не на служебных страницах.
 * ?lead_popup=1 открывает сразу (для проверки).
 *
 *   LeadNudge.init({
 *     open: () => { ...открыть окно заявки сайта... },   // обязательно
 *     goal: (name) => ym(..., 'reachGoal', name),          // цель popup_open
 *     busy: () => false,       // своя проверка «сейчас мешать нельзя»
 *     skip: /policy|oferta/,   // служебные страницы
 *   });
 *   LeadNudge.markLead();      // после успешной отправки любой формы
 */
(function (w, d) {
  'use strict';
  var SHOWN = 'tipa-nudge-shown', LEAD = 'tipa-nudge-lead', START = 'tipa-nudge-start';
  var MIN_PAGE = 8000, ENGAGED_AFTER = 15000, READ_AFTER = 40000;
  var SCROLL_SHARE = 0.4, SCROLL_SCREENS = 2, EVERY = 3 * 864e5;
  var get = function (k) { try { return Number(w.localStorage.getItem(k)) || 0; } catch { return 0; } };
  var set = function (k) { try { w.localStorage.setItem(k, String(Date.now())); } catch { /* хранилище недоступно */ } };

  function defaultBusy() {
    if (d.hidden) return true;
    if (d.querySelector('dialog[open], [aria-modal="true"]:not([hidden])')) return true;
    if (d.body.style.overflow === 'hidden') return true;
    // Cookie-плашки наших сайтов: пока человек не нажал, не перекрываем.
    var ck = d.querySelector('.ck:not([hidden]), .cookie:not([hidden]), .cookie-notice, [data-cookie]:not([hidden]), #cookie-banner:not([hidden])');
    return Boolean(ck && ck.offsetParent !== null);
  }

  var LeadNudge = {
    markLead: function () { set(LEAD); },
    init: function (o) {
      if (!o || typeof o.open !== 'function') return;
      var forced = /[?&]lead_popup=1\b/.test(w.location.search);
      var skip = o.skip || /polic|privacy|oferta|offer|agree|soglas|consent|legal|spasibo|thank|404/i;
      if (!forced) {
        if (skip.test(w.location.pathname)) return;
        if (get(LEAD)) return;
        if (Date.now() - get(SHOWN) < EVERY) return;
      }
      var done = false, retry = 0, timers = [];
      var loaded = Date.now(), start = loaded;
      try { start = Number(w.sessionStorage.getItem(START)) || loaded; w.sessionStorage.setItem(START, String(start)); } catch { /* хранилище недоступно */ }
      var mobile = w.matchMedia && w.matchMedia('(max-width: 767px), (pointer: coarse)').matches;
      var maxDepth = 0, lastY = w.scrollY, lastT = Date.now();

      var cleanup = function () {
        timers.forEach(w.clearTimeout); w.clearTimeout(retry);
        w.removeEventListener('scroll', onScroll);
        d.removeEventListener('mouseout', onOut);
      };
      var show = function () {
        if (done) return;
        if (!forced && Date.now() - loaded < MIN_PAGE) { w.clearTimeout(retry); retry = w.setTimeout(show, MIN_PAGE - (Date.now() - loaded)); return; }
        if (!forced && (defaultBusy() || (o.busy && o.busy()))) { w.clearTimeout(retry); retry = w.setTimeout(show, 4000); return; }
        done = true; cleanup(); set(SHOWN);
        try { o.open(); } catch { return; }
        if (o.goal) { try { o.goal('popup_open'); } catch { /* аналитика не ломает окно */ } }
      };
      var engaged = function () {
        var max = d.documentElement.scrollHeight - w.innerHeight;
        return maxDepth >= Math.min(max * SCROLL_SHARE, w.innerHeight * SCROLL_SCREENS);
      };
      var early = function () { return Date.now() - loaded < MIN_PAGE; };
      var onOut = function (e) { if (!e.relatedTarget && e.clientY <= 0 && !early()) show(); };
      var onScroll = function () {
        var y = w.scrollY, t = Date.now();
        if (y > maxDepth) maxDepth = y;
        if (engaged() && t - start >= ENGAGED_AFTER) show();
        // Телефон: резкий рывок вверх (больше полэкрана за 0,4 с) после хотя бы одного экрана — похоже на уход.
        if (mobile && !early() && maxDepth > w.innerHeight && lastY - y > w.innerHeight * 0.5 && t - lastT < 400) show();
        if (t - lastT > 120) { lastY = y; lastT = t; }
      };

      if (forced) { w.setTimeout(show, 300); return; }
      var since = Date.now() - start;
      timers.push(w.setTimeout(function () { if (engaged()) show(); }, Math.max(0, ENGAGED_AFTER - since)));
      timers.push(w.setTimeout(show, Math.max(MIN_PAGE, READ_AFTER - since)));
      w.addEventListener('scroll', onScroll, { passive: true });
      if (!mobile) d.addEventListener('mouseout', onOut);
    },
  };
  w.LeadNudge = LeadNudge;
})(window, document);
