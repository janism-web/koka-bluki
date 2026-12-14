/* Kopīgie palīgi visām lapām (ielādē <head> sinhroni, lai nebūtu tēmas "mirgošanas"). */
(function () {
  'use strict';

  /* ---------- Drošs localStorage (nemet kļūdu privātajā režīmā / bloķētā krātuvē) ---------- */
  const mem = {};
  const SK = {
    get(key, fallback = null) {
      try {
        const v = localStorage.getItem(key);
        return v === null ? fallback : v;
      } catch (e) {
        return Object.prototype.hasOwnProperty.call(mem, key) ? mem[key] : fallback;
      }
    },
    set(key, value) {
      try { localStorage.setItem(key, String(value)); } catch (e) { mem[key] = String(value); }
    },
    remove(key) {
      try { localStorage.removeItem(key); } catch (e) { delete mem[key]; }
    },
    getJSON(key, fallback = null) {
      const raw = SK.get(key);
      if (raw === null) return fallback;
      try { return JSON.parse(raw); } catch (e) { return fallback; }
    },
    setJSON(key, value) {
      SK.set(key, JSON.stringify(value));
    },
    formatTime(sec) {
      const m = String(Math.floor(sec / 60)).padStart(2, '0');
      const s = String(sec % 60).padStart(2, '0');
      return m + ':' + s;
    },
    reducedMotion() {
      return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    }
  };

  /* ---------- Dienas / nakts režīms (hub + Spēle 15) ---------- */
  const THEME_KEY = 'spelu_kaste_theme';
  SK.isDark = function () {
    const t = SK.get(THEME_KEY);
    if (t === 'dark') return true;
    if (t === 'light') return false;
    return !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
  };
  SK.applyDark = function (isDark) {
    document.documentElement.classList.toggle('dark-mode', isDark);
    const meta = document.getElementById('meta-theme');
    if (meta) meta.setAttribute('content', isDark ? '#1C1E26' : '#FFF3B0');
  };
  SK.setDark = function (isDark) {
    SK.set(THEME_KEY, isDark ? 'dark' : 'light');
    SK.applyDark(isDark);
  };
  // Koka Bloki izmanto savas tēmas, tāpēc tas atzīmē lapu ar data-no-dark
  if (!document.documentElement.hasAttribute('data-no-dark')) {
    document.documentElement.classList.toggle('dark-mode', SK.isDark());
  }


  /* ---------- Rezerves kopija: tikai mūsu atslēgas, stingri validēti ieraksti ---------- */
  const KEY_RE = /^(spele15_|koka_bloki_|sastregums_|bumbas_cels_|dambrete_|spelu_kaste_)[A-Za-z0-9_]{0,60}$/;
  const FORBIDDEN_KEYS = new Set(['__proto__', 'prototype', 'constructor', 'spelu_kaste_rollback']);

  function isValidBackupEntry(key, val) {
    if (!KEY_RE.test(key) || FORBIDDEN_KEYS.has(key)) return false;
    if (typeof val !== 'string' || val.length > 150000) return false;

    if (key === 'spelu_kaste_theme') return val === 'dark' || val === 'light';
    if (key === 'sk_sound') return val === '0' || val === '1';
    if (key === 'spelu_kaste_last_game') {
      return ['spele15', 'koka-bloki', 'sastregums', 'bumbas-cels', 'dambrete'].includes(val);
    }
    if (key === 'dambrete_diff') return ['easy', 'medium', 'hard'].includes(val);
    if (key === 'koka_bloki_best' || key === 'bumbas_cels_level') {
      return /^\d{1,7}$/.test(val);
    }
    // Ja vērtība sākas ar { vai [, pārbaudām, ka tas ir derīgs JSON bez prototipa atslēgām
    if (val.startsWith('{') || val.startsWith('[')) {
      try {
        const parsed = JSON.parse(val);
        if (!parsed || typeof parsed !== 'object') return false;
        if (Object.prototype.hasOwnProperty.call(parsed, '__proto__')) return false;
      } catch (e) {
        return false;
      }
    }
    return true;
  }

  SK.exportData = function () {
    const out = Object.create(null);
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (KEY_RE.test(k) && !FORBIDDEN_KEYS.has(k)) out[k] = localStorage.getItem(k);
      }
    } catch (e) { /* krātuve nav pieejama */ }
    return out;
  };
  SK.importData = function (data) {
    if (!data || typeof data !== 'object' || Array.isArray(data)) return 0;
    let n = 0;
    for (const k of Object.keys(data).slice(0, 60)) {
      const v = data[k];
      if (!isValidBackupEntry(k, v)) continue;
      SK.set(k, v);
      n++;
    }
    return n;
  };
  SK.clearAll = function () {
    Object.keys(SK.exportData()).forEach((k) => SK.remove(k));
  };

  /* ---------- Kļūdu josla (nevis balts ekrāns) ---------- */
  let errShown = false;
  function showErrorBar() {
    if (errShown || !document.body) return;
    errShown = true;
    const box = document.createElement('div');
    box.setAttribute('role', 'alert');
    box.style.cssText =
      'position:fixed;left:8px;right:8px;top:calc(env(safe-area-inset-top,0px) + 8px);z-index:99998;' +
      'display:flex;flex-wrap:wrap;align-items:center;gap:8px;background:#1E1B18;color:#fff;' +
      'padding:10px 12px;border-radius:16px;font:700 14px system-ui,sans-serif;';
    const t = document.createElement('span');
    t.textContent = 'Kaut kas nogāja greizi.';
    t.style.flex = '1 1 auto';
    const mk = (label, fn) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = label;
      b.style.cssText = 'background:#FFD13B;color:#1E1B18;border:0;border-radius:999px;padding:7px 12px;font:800 13px system-ui,sans-serif;';
      b.addEventListener('click', fn);
      return b;
    };
    box.append(t,
      mk('Pārlādēt', () => location.reload()),
      mk('Dzēst spēļu datus', () => { if (confirm('Dzēst visus rekordus un saglabātās spēles?')) { SK.clearAll(); location.reload(); } }),
      mk('✕', () => box.remove()));
    document.body.appendChild(box);
  }
  window.addEventListener('error', (e) => {
    if (e && typeof e.message === 'string' && e.message.indexOf('ResizeObserver') !== -1) return;
    showErrorBar();
  });
  window.addEventListener('unhandledrejection', showErrorBar);

  /* ---------- Service worker + "Pieejama jauna versija" ---------- */
  function showUpdateToast(onAccept) {
    if (document.getElementById('sk-update-toast')) return;
    const box = document.createElement('div');
    box.id = 'sk-update-toast';
    box.setAttribute('role', 'status');
    box.style.cssText =
      'position:fixed;left:50%;transform:translateX(-50%);z-index:99999;' +
      'bottom:calc(env(safe-area-inset-bottom,0px) + 16px);display:flex;align-items:center;gap:12px;' +
      'background:#1E1B18;color:#fff;padding:10px 12px 10px 18px;border-radius:999px;' +
      'font:700 14px system-ui,-apple-system,sans-serif;box-shadow:0 6px 16px rgba(0,0,0,.35);max-width:92vw;';
    const txt = document.createElement('span');
    txt.textContent = 'Pieejama jauna versija';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = 'Atjaunināt';
    btn.style.cssText =
      'background:#FFD13B;color:#1E1B18;border:0;border-radius:999px;padding:7px 14px;' +
      'font:800 14px system-ui,-apple-system,sans-serif;cursor:pointer;';
    btn.addEventListener('click', () => { btn.disabled = true; btn.textContent = '…'; onAccept(); });
    box.appendChild(txt);
    box.appendChild(btn);
    document.body.appendChild(box);
  }

  function registerSW() {
    if (!('serviceWorker' in navigator)) return;
    const hadController = !!navigator.serviceWorker.controller;
    let reloading = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController || reloading) return;   // pirmā instalācija — nav jāpārlādē
      reloading = true;
      location.reload();
    });

    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').then((reg) => {
        const offer = (worker) => showUpdateToast(() => worker.postMessage({ type: 'SKIP_WAITING' }));
        if (reg.waiting && navigator.serviceWorker.controller) offer(reg.waiting);
        reg.addEventListener('updatefound', () => {
          const w = reg.installing;
          if (!w) return;
          w.addEventListener('statechange', () => {
            if (w.state === 'installed' && navigator.serviceWorker.controller) offer(w);
          });
        });
        document.addEventListener('visibilitychange', () => {
          if (!document.hidden) reg.update().catch(() => {});
        });
      }).catch(() => {});
    });
  }
  registerSW();

  window.SK = SK;
})();
