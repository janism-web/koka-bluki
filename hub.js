/* Spēļu kaste — hub (tēma, rekordu žetoni, offline statuss, droša rezerves kopija) */
(() => {
  'use strict';
  const moonIcon = document.getElementById('theme-icon-moon');
  const sunIcon = document.getElementById('theme-icon-sun');

  function syncIcons() {
    const isDark = document.documentElement.classList.contains('dark-mode');
    moonIcon.style.display = isDark ? 'none' : 'block';
    sunIcon.style.display = isDark ? 'block' : 'none';
    const tBtn = document.getElementById('theme-toggle-btn');
    if (tBtn) tBtn.setAttribute('aria-pressed', String(isDark));
    SK.applyDark(isDark);
  }
  syncIcons();

  function haptic(ms = 10) { if (navigator.vibrate) { try { navigator.vibrate(ms); } catch (e) {} } }
  document.getElementById('theme-toggle-btn').addEventListener('click', () => {
    haptic(10);
    SK.setDark(!document.documentElement.classList.contains('dark-mode'));
    syncIcons();
  });

  function showBadge(id, text) {
    const el = document.getElementById(id);
    if (!el) return;
    el.textContent = text;
    el.style.display = 'inline-block';
  }

  function refreshBadges() {
    const kokaBest = Number(SK.get('koka_bloki_best', '0'));
    if (kokaBest > 0) showBadge('koka-best-badge', `★ Rekords: ${kokaBest} p.`);

    // Spēle 15: pārbaudām 4×4 vai jebkuru citu izmēru, ja 4×4 vēl nav spēlēts
    let s15Text = null;
    for (const sz of [4, 3, 5]) {
      const rec = SK.getJSON(`spele15_best_${sz}`);
      if (rec && Number.isFinite(rec.seconds) && Number.isFinite(rec.moves)) {
        s15Text = `★ ${sz}×${sz}: ${SK.formatTime(rec.seconds)} (${rec.moves} gāj.)`;
        break;
      }
    }
    if (s15Text) showBadge('spele15-best-badge', s15Text);

    const st = SK.getJSON('sastregums_stats');
    if (st && Number.isFinite(st.solved) && st.solved > 0) {
      showBadge('sast-best-badge', `★ Atrisināti: ${st.solved}` + (st.perfect > 0 ? ` (3★: ${st.perfect})` : ''));
    }

    const bcMap = SK.getJSON('bumbas_cels_stars_map') || SK.getJSON('rb_stars_map');
    if (bcMap && typeof bcMap === 'object') {
      const vals = Object.values(bcMap).map(Number).filter((n) => n >= 1 && n <= 3);
      if (vals.length > 0) {
        const total = vals.reduce((a, b) => a + b, 0);
        showBadge('bumbas-best-badge', `★ Līmeņi: ${vals.length} (${total} ★)`);
      }
    }

    const dbStats = SK.getJSON('dambrete_stats');
    if (dbStats && Number.isFinite(dbStats.wins) && dbStats.wins > 0) {
      showBadge('dambrete-best-badge', `★ Uzvaras pret AI: ${dbStats.wins}`);
    }

    const lastGame = SK.get('spelu_kaste_last_game');
    document.querySelectorAll('.recent-tag').forEach((el) => { el.hidden = true; });
    if (lastGame) {
      const tag = document.getElementById('recent-' + lastGame);
      if (tag) tag.hidden = false;
    }
  }
  refreshBadges();
  window.addEventListener('pageshow', refreshBadges);
  window.addEventListener('sk-restored', (e) => {
    refreshBadges();
    syncIcons();
    if (e && e.detail && e.detail.count > 0 && typeof announceFeedback === 'function') {
      announceFeedback(`Dati automātiski atjaunoti no rezerves (${e.detail.count} ieraksti).`);
    }
  });

  /* ---------- Reāllaika bezsaistes (Offline / Service Worker) statuss ---------- */
  const offlineDot = document.getElementById('offline-dot');
  const offlineText = document.getElementById('offline-text');

  async function updateOfflineStatus() {
    if (!offlineDot || !offlineText) return;
    const online = navigator.onLine;
    let swReady = false;

    if ('serviceWorker' in navigator) {
      try {
        const reg = await navigator.serviceWorker.getRegistration();
        swReady = !!(reg && (reg.active || navigator.serviceWorker.controller));
      } catch (e) {}
    }

    offlineDot.classList.remove('ready', 'offline');
    if (!online) {
      offlineDot.classList.add('offline');
      offlineText.textContent = swReady
        ? 'Bezsaistes režīms aktīvs (Offline)'
        : 'Nav interneta savienojuma';
    } else if (swReady) {
      offlineDot.classList.add('ready');
      offlineText.textContent = 'Gatavs darbam arī bez interneta (Offline)';
    } else {
      offlineText.textContent = 'Sagatavo bezsaistes kešu...';
    }
  }

  updateOfflineStatus();
  window.addEventListener('online', updateOfflineStatus);
  window.addEventListener('offline', updateOfflineStatus);
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('controllerchange', updateOfflineStatus);
    navigator.serviceWorker.ready.then(updateOfflineStatus).catch(() => {});
  }

  /* ---------- Droša rezerves kopija (JSON) ar apstiprinājumu un aria-live ---------- */
  const fileInput = document.getElementById('backup-file');
  const feedbackEl = document.getElementById('backup-feedback');
  const confirmDialog = document.getElementById('import-confirm-dialog');
  const confirmDesc = document.getElementById('import-dialog-desc');
  const confirmBtn = document.getElementById('import-confirm-btn');
  const cancelBtn = document.getElementById('import-cancel-btn');

  let feedbackTimer = null;
  function announceFeedback(msg) {
    if (!feedbackEl) return;
    feedbackEl.textContent = msg;
    clearTimeout(feedbackTimer);
    feedbackTimer = setTimeout(() => { feedbackEl.textContent = ''; }, 5000);
  }

  document.getElementById('backup-export').addEventListener('click', () => {
    haptic(10);
    const data = SK.exportData();
    const count = Object.keys(data).length;
    if (count === 0) {
      announceFeedback('Nav saglabātu spēļu datu, ko eksportēt.');
      return;
    }
    const blob = new Blob([JSON.stringify({ app: 'spelu-kaste', version: 1, exportedAt: new Date().toISOString(), data }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'spelu-kaste-kopija-' + new Date().toISOString().slice(0, 10) + '.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    announceFeedback(`Kopija saglabāta (${count} ieraksti).`);
  });

  let pendingImportData = null;

  function applyPendingImport() {
    if (!pendingImportData) return;
    // Saglabājam īslaicīgu drošības kopiju pirms pārrakstīšanas
    try {
      sessionStorage.setItem('spelu_kaste_rollback', JSON.stringify(SK.exportData()));
    } catch (e) {}

    const n = SK.importData(pendingImportData);
    pendingImportData = null;
    refreshBadges();
    syncIcons();
    announceFeedback(n > 0 ? `Veiksmīgi atjaunoti ${n} spēļu ieraksti.` : 'Failā nav derīgu spēļu datu.');
  }

  if (confirmDialog) {
    confirmDialog.addEventListener('close', () => {
      if (history.state && history.state.modalId === 'import-confirm-dialog') {
        try { history.back(); } catch (err) {}
      }
    });
    window.addEventListener('popstate', () => {
      if (confirmDialog.open) {
        pendingImportData = null;
        confirmDialog.close();
      }
    });
  }
  document.querySelectorAll('.game-card').forEach((c) => c.addEventListener('click', () => {
    haptic(8);
    const g = c.getAttribute('data-game');
    if (g) SK.set('spelu_kaste_last_game', g);
  }));
  if (cancelBtn && confirmDialog) {
    cancelBtn.addEventListener('click', () => {
      pendingImportData = null;
      confirmDialog.close();
      announceFeedback('Atjaunošana atcelta.');
    });
    confirmDialog.addEventListener('click', (e) => {
      if (e.target === confirmDialog) {
        pendingImportData = null;
        confirmDialog.close();
      }
    });
  }

  if (confirmBtn && confirmDialog) {
    confirmBtn.addEventListener('click', () => {
      confirmDialog.close();
      applyPendingImport();
    });
  }

  document.getElementById('backup-import').addEventListener('click', () => { haptic(10); fileInput.click(); });

  fileInput.addEventListener('change', async () => {
    const f = fileInput.files && fileInput.files[0];
    fileInput.value = '';
    if (!f) return;

    try {
      if (f.size > 1024 * 1024) throw new Error('Fails ir pārāk liels.');
      const obj = JSON.parse(await f.text());
      if (!obj || obj.app !== 'spelu-kaste' || !obj.data || typeof obj.data !== 'object' || Array.isArray(obj.data)) {
        throw new Error('Nederīgs kopijas formāts.');
      }

      const validKeys = Object.keys(obj.data).filter((k) => /^(spele15_|koka_bloki_|sastregums_|bumbas_cels_|dambrete_|spelu_kaste_)/.test(k));
      if (validKeys.length === 0) {
        announceFeedback('Failā netika atrasti derīgi spēļu dati.');
        return;
      }

      pendingImportData = obj.data;
      if (confirmDialog && typeof confirmDialog.showModal === 'function') {
        confirmDesc.textContent = `Failā "${f.name}" atrasti ${validKeys.length} spēļu ieraksti. Esošie rekordi un saglabātās spēles tiks pārrakstītas.`;
        try { history.pushState({ modalId: 'import-confirm-dialog' }, ''); } catch (err) {}
        confirmDialog.showModal();
      } else if (confirm(`Atjaunot ${validKeys.length} spēļu ierakstus no "${f.name}"?`)) {
        applyPendingImport();
      }
    } catch (e) {
      pendingImportData = null;
      announceFeedback('Kļūda: izvēlētais fails nav derīga Spēļu kastes kopija.');
    }
  });
})();
