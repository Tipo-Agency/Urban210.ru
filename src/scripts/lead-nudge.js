/*!
 * lead-nudge.js — всплывающая заявка для сайтов TIPA, v1 (04.12.2026).
 * Одинаковый файл во всех сайтах клубов; правки делать во всех копиях сразу.
 *
 * Сам окно не рисует: открывает готовое окно заявки сайта (его дизайн,
 * его отправка в Calltouch / 1С / Таску, его цели). Когда показывает:
 * что наступит раньше — 25 с на сайте, курсор ушёл за верх окна (компьютер)
 * или прокручено 60% страницы (телефон). Не чаще раза в 3 дня, не тем, кто
 * уже оставил заявку, не поверх другого окна или cookie-плашки, не на
 * служебных страницах. ?lead_popup=1 открывает сразу (для проверки).
 *
 *   LeadNudge.init({
 *     open: () => { ...открыть окно заявки сайта... },   // обязательно
 *     goal: (name) => ym(..., 'reachGoal', name),          // цель popup_open
 *     busy: () => false,       // своя проверка «сейчас мешать нельзя»
 *     skip: /policy|oferta/,   // служебные страницы
 *     delay: 25000, everyDays: 3, scrollShare: 0.6,
 *   });
 *   LeadNudge.markLead();      // после успешной отправки любой формы
 */
(function (w, d) {
  'use strict';
  var SHOWN = 'tipa-nudge-shown', LEAD = 'tipa-nudge-lead';
  var get = function (k) { try { return Number(w.localStorage.getItem(k)) || 0; } catch { return 0; } };
  var set = function (k) { try { w.localStorage.setItem(k, String(Date.now())); } catch { /* хранилище недоступно */ } };

  function defaultBusy() {
    if (d.querySelector('dialog[open], [aria-modal="true"]:not([hidden])')) return true;
    if (d.body.style.overflow === 'hidden') return true;
    // Cookie-плашки наших сайтов: пока человек не нажал, не перекрываем.
    var ck = d.querySelector('.ck:not([hidden]), .cookie:not([hidden]), [data-cookie]:not([hidden]), #cookie-banner:not([hidden])');
    return Boolean(ck && ck.offsetParent !== null);
  }

  var LeadNudge = {
    markLead: function () { set(LEAD); },
    init: function (o) {
      if (!o || typeof o.open !== 'function') return;
      var delay = o.delay || 25000, every = (o.everyDays || 3) * 864e5, share = o.scrollShare || 0.6;
      var forced = /[?&]lead_popup=1\b/.test(w.location.search);
      var path = w.location.pathname;
      var skip = o.skip || /polic|privacy|oferta|offer|agree|soglas|consent|legal|spasibo|thank|404/i;
      if (!forced) {
        if (skip.test(path)) return;
        if (get(LEAD)) return;
        if (Date.now() - get(SHOWN) < every) return;
      }
      var done = false, retry = 0, timer = 0;
      var mobile = w.matchMedia && w.matchMedia('(max-width: 767px), (pointer: coarse)').matches;
      var cleanup = function () {
        w.clearTimeout(timer); w.clearTimeout(retry);
        w.removeEventListener('scroll', onScroll);
        d.removeEventListener('mouseout', onOut);
      };
      var show = function () {
        if (done) return;
        var busy = !forced && (defaultBusy() || (o.busy && o.busy()));
        if (busy) { w.clearTimeout(retry); retry = w.setTimeout(show, 5000); return; }
        done = true; cleanup(); set(SHOWN);
        try { o.open(); } catch { return; }
        if (o.goal) { try { o.goal('popup_open'); } catch { /* аналитика не ломает окно */ } }
      };
      var onOut = function (e) { if (!e.relatedTarget && e.clientY <= 0) show(); };
      var onScroll = function () {
        var max = d.documentElement.scrollHeight - w.innerHeight;
        if (max > 0 && w.scrollY / max >= share) show();
      };
      if (forced) { w.setTimeout(show, 300); return; }
      // 25 с считаем от начала визита, а не от каждой страницы: на многостраничных сайтах
      // иначе окно не дождётся. Но не раньше чем через 5 с после загрузки страницы.
      var start = Date.now();
      try { start = Number(w.sessionStorage.getItem('tipa-nudge-start')) || start; w.sessionStorage.setItem('tipa-nudge-start', String(start)); } catch { /* хранилище недоступно */ }
      timer = w.setTimeout(show, Math.max(5000, start + delay - Date.now()));
      if (mobile) w.addEventListener('scroll', onScroll, { passive: true });
      else d.addEventListener('mouseout', onOut);
    },
  };
  w.LeadNudge = LeadNudge;
})(window, document);
