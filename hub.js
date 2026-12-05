/* Spēļu kaste — hub (tēma, rekordu žetoni, rezerves kopija) */
(() => {
  'use strict';
  const moonIcon = document.getElementById('theme-icon-moon');
  const sunIcon = document.getElementById('theme-icon-sun');

  function syncIcons() {
    const isDark = document.documentElement.classList.contains('dark-mode');
    moonIcon.style.display = isDark ? 'none' : 'block';
    sunIcon.style.display = isDark ? 'block' : 'none';
    SK.applyDark(isDark);
  }
  syncIcons();

  document.getElementById('theme-toggle-btn').addEventListener('click', () => {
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

    const s15 = SK.getJSON('spele15_best_4');
    if (s15 && Number.isFinite(s15.seconds) && Number.isFinite(s15.moves)) {
      showBadge('spele15-best-badge', `★ 4×4: ${SK.formatTime(s15.seconds)} (${s15.moves} gāj.)`);
    }

    const st = SK.getJSON('sastregums_stats');
    if (st && Number.isFinite(st.solved) && st.solved > 0) {
      showBadge('sast-best-badge', `★ Atrisināti: ${st.solved}` + (st.perfect > 0 ? ` (3★: ${st.perfect})` : ''));
    }
  }
  refreshBadges();
  window.addEventListener('pageshow', refreshBadges);

  /* ---------- Rezerves kopija (JSON) ---------- */
  const fileInput = document.getElementById('backup-file');
  document.getElementById('backup-export').addEventListener('click', () => {
    const data = SK.exportData();
    const blob = new Blob([JSON.stringify({ app: 'spelu-kaste', data }, null, 1)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'spelu-kaste-kopija-' + new Date().toISOString().slice(0, 10) + '.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  });
  document.getElementById('backup-import').addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', async () => {
    const f = fileInput.files && fileInput.files[0];
    fileInput.value = '';
    if (!f) return;
    try {
      if (f.size > 1024 * 1024) throw new Error('size');
      const obj = JSON.parse(await f.text());
      const n = SK.importData(obj && obj.app === 'spelu-kaste' ? obj.data : null);
      alert(n > 0 ? `Atjaunoti ieraksti: ${n}` : 'Failā nav derīgu datu.');
      refreshBadges();
      syncIcons();
    } catch (e) {
      alert('Neizdevās nolasīt kopiju.');
    }
  });
})();
