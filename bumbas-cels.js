/* Bumbas ceļš — Spēles loģika, BFS risinātājs, līmeņu sistēma un droša DOM uzbūve */
(function () {
  'use strict';

  const GRID = 4;
  const SVG_NS = 'http://www.w3.org/2000/svg';

  const DIR_DELTA = {
    N: [-1, 0, 'S'],
    E: [0, 1, 'W'],
    S: [1, 0, 'N'],
    W: [0, -1, 'E']
  };

  const PIPE_OPENINGS = {
    'start-N': ['N'], 'start-E': ['E'], 'start-S': ['S'], 'start-W': ['W'],
    'goal-N': ['N'],  'goal-E': ['E'],  'goal-S': ['S'],  'goal-W': ['W'],
    'pipe-NS': ['N', 'S'],
    'pipe-EW': ['E', 'W'],
    'pipe-NE': ['N', 'E'],
    'pipe-NW': ['N', 'W'],
    'pipe-SE': ['S', 'E'],
    'pipe-SW': ['S', 'W'],
    'block': []
  };

  const PRESET_LEVELS = [
    {
      par: 3,
      cells: [
        { t: 'start-S', f: true }, { t: 'block' }, { t: 'block' }, { t: 'block' },
        { t: 'pipe-NS', s: true }, { t: 'block' }, null, { t: 'goal-S', f: true },
        { t: 'pipe-NE' }, { t: 'pipe-EW', s: true }, { t: 'block' }, { t: 'pipe-EW' },
        { t: 'block' }, { t: 'block' }, { t: 'block' }, { t: 'pipe-NW', s: true }
      ]
    },
    {
      par: 4,
      cells: [
        { t: 'start-E', f: true }, { t: 'pipe-EW', s: true }, { t: 'pipe-SW' }, { t: 'block' },
        { t: 'pipe-SE', s: true }, { t: 'pipe-NW' }, { t: 'block' }, { t: 'pipe-SW' },
        { t: 'block' }, { t: 'pipe-NE' }, { t: 'pipe-EW', s: true }, null,
        { t: 'block' }, { t: 'block' }, { t: 'block' }, { t: 'goal-N', f: true }
      ]
    },
    {
      par: 5,
      cells: [
        { t: 'start-S', f: true }, { t: 'block' }, { t: 'block' }, null,
        { t: 'pipe-NS', s: true }, { t: 'block', f: true }, { t: 'block' }, { t: 'goal-S', f: true },
        { t: 'pipe-NE' }, { t: 'pipe-EW', s: true }, { t: 'block' }, { t: 'pipe-EW' },
        { t: 'block' }, { t: 'block' }, { t: 'block' }, { t: 'pipe-NW', s: true }
      ]
    },
    {
      par: 6,
      cells: [
        { t: 'start-E', f: true }, { t: 'pipe-EW', s: true }, { t: 'pipe-SW' }, { t: 'block' },
        { t: 'block' }, { t: 'block', f: true }, { t: 'pipe-NE' }, { t: 'pipe-SW', s: true },
        { t: 'goal-S', f: true }, { t: 'pipe-EW' }, { t: 'pipe-EW' }, { t: 'pipe-NS' },
        null, { t: 'pipe-NE', s: true }, { t: 'block' }, { t: 'pipe-NW' }
      ]
    },
    {
      par: 8,
      cells: [
        { t: 'start-S', f: true }, { t: 'pipe-SE', s: true }, { t: 'pipe-SW' }, { t: 'block' },
        { t: 'pipe-NE' }, { t: 'pipe-NW', f: true }, { t: 'pipe-NS', s: true }, { t: 'block' },
        { t: 'pipe-NE', s: true }, { t: 'block' }, { t: 'block' }, { t: 'pipe-SW' },
        null, { t: 'block' }, { t: 'block' }, { t: 'goal-N', f: true }
      ]
    },
    {
      par: 8,
      cells: [
        { t: 'pipe-SE', s: true }, { t: 'start-S', f: true }, { t: 'block' }, { t: 'block' },
        { t: 'pipe-NS' }, { t: 'pipe-NW' }, { t: 'block', f: true }, { t: 'goal-S', f: true },
        { t: 'block' }, { t: 'block' }, null, { t: 'pipe-NW' },
        { t: 'pipe-NE' }, { t: 'pipe-EW', s: true }, { t: 'pipe-NS', s: true }, { t: 'pipe-EW' }
      ]
    },
    {
      par: 9,
      cells: [
        { t: 'start-E', f: true }, { t: 'pipe-EW' }, { t: 'pipe-EW', s: true }, { t: 'pipe-SW' },
        { t: 'pipe-NE' }, { t: 'pipe-SE' }, { t: 'pipe-EW' }, null,
        { t: 'pipe-EW', s: true }, { t: 'pipe-EW' }, { t: 'pipe-SW', s: true }, { t: 'pipe-NW' },
        { t: 'block' }, { t: 'block' }, { t: 'pipe-NE' }, { t: 'goal-W', f: true }
      ]
    },
    {
      par: 10,
      cells: [
        { t: 'start-E', f: true }, { t: 'pipe-SW', s: true }, { t: 'pipe-NS' }, { t: 'pipe-SW' },
        { t: 'pipe-SE' }, { t: 'pipe-NW' }, { t: 'pipe-SE', s: true }, null,
        { t: 'pipe-NS', s: true }, { t: 'block', f: true }, { t: 'pipe-NS' }, { t: 'block' },
        { t: 'pipe-NE' }, { t: 'pipe-EW' }, { t: 'pipe-NW' }, { t: 'goal-N', f: true }
      ]
    }
  ];

  function generateProceduralLevel(seedIdx) {
    const idx = Math.abs(seedIdx) % PRESET_LEVELS.length;
    const base = PRESET_LEVELS[idx].cells.map(c => (c ? { ...c } : null));
    let emptyIdx = base.findIndex(c => c === null);
    let prevEmpty = -1;
    const extraMoves = 5 + (Math.abs(seedIdx) % 4);

    for (let step = 0; step < extraMoves; step++) {
      const r = Math.floor(emptyIdx / GRID);
      const col = emptyIdx % GRID;
      const neighbors = [];
      for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
        const nr = r + dr, nc = col + dc;
        if (nr >= 0 && nr < GRID && nc >= 0 && nc < GRID) {
          const nIdx = nr * GRID + nc;
          if (nIdx !== prevEmpty && base[nIdx] && !base[nIdx].f) neighbors.push(nIdx);
        }
      }
      if (!neighbors.length) break;
      const pick = neighbors[(Math.abs(seedIdx) * 7 + step * 3) % neighbors.length];
      base[emptyIdx] = base[pick];
      base[pick] = null;
      prevEmpty = emptyIdx;
      emptyIdx = pick;
    }

    const solved = solveBoardBFS(base, 25000);
    return {
      par: solved && solved.length > 0 ? solved.length : 6,
      cells: base
    };
  }

  /* ---------- Skaņas un haptika ---------- */
  let audioCtx = null;
  let soundEnabled = SK.get('sk_sound', '1') !== '0';

  function playTone(freq, type = 'sine', dur = 0.08, vol = 0.12) {
    if (!soundEnabled) return;
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
      gain.gain.setValueAtTime(vol, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + dur);
    } catch (e) {}
  }

  function haptic(ms = 10) {
    if (navigator.vibrate) { try { navigator.vibrate(ms); } catch (e) {} }
  }

  /* ---------- Ceļa pārbaude ---------- */
  function traceBallPath(cells) {
    const startIdx = cells.findIndex(c => c && c.t.startsWith('start-'));
    if (startIdx === -1) return null;

    const path = [];
    let curIdx = startIdx;
    let outDir = cells[startIdx].t.split('-')[1];
    const visited = new Set([startIdx]);

    path.push({ idx: curIdx, entry: null, exit: outDir, star: false });

    while (true) {
      const r = Math.floor(curIdx / GRID);
      const col = curIdx % GRID;
      const [dr, dc, oppDir] = DIR_DELTA[outDir];
      const nr = r + dr;
      const nc = col + dc;

      if (nr < 0 || nr >= GRID || nc < 0 || nc >= GRID) return null;
      const nextIdx = nr * GRID + nc;
      const nextTile = cells[nextIdx];
      if (!nextTile) return null;

      const openings = PIPE_OPENINGS[nextTile.t] || [];
      if (!openings.includes(oppDir)) return null;

      if (nextTile.t.startsWith('goal-')) {
        path.push({ idx: nextIdx, entry: oppDir, exit: null, star: !!nextTile.s });
        return path;
      }

      if (visited.has(nextIdx)) return null;
      visited.add(nextIdx);

      const nextExit = openings.find(d => d !== oppDir);
      if (!nextExit) return null;

      path.push({ idx: nextIdx, entry: oppDir, exit: nextExit, star: !!nextTile.s });
      curIdx = nextIdx;
      outDir = nextExit;
    }
  }

  /* ---------- BFS Risinātājs ---------- */
  function serializeState(cells) {
    return cells.map(c => (c ? `${c.t}${c.s ? '*' : ''}` : '.')).join('|');
  }

  function solveBoardBFS(initialCells, maxNodes = 25000) {
    if (traceBallPath(initialCells)) return [];
    const startEmpty = initialCells.findIndex(c => c === null);
    if (startEmpty === -1) return null;

    const queue = [{ cells: initialCells, empty: startEmpty, moves: [] }];
    const visited = new Set([serializeState(initialCells)]);
    let head = 0;

    while (head < queue.length && head < maxNodes) {
      const { cells, empty, moves } = queue[head++];
      const r = Math.floor(empty / GRID);
      const col = empty % GRID;

      for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
        const nr = r + dr;
        const nc = col + dc;
        if (nr < 0 || nr >= GRID && nc < 0 || nc >= GRID) continue;
        if (nr < 0 || nr >= GRID || nc < 0 || nc >= GRID) continue;
        const fromIdx = nr * GRID + nc;
        const tile = cells[fromIdx];
        if (!tile || tile.f) continue;

        const nextCells = cells.slice();
        nextCells[empty] = tile;
        nextCells[fromIdx] = null;

        const nextMoves = moves.concat([{ from: fromIdx, to: empty }]);
        if (traceBallPath(nextCells)) return nextMoves;

        const key = serializeState(nextCells);
        if (!visited.has(key)) {
          visited.add(key);
          queue.push({ cells: nextCells, empty: fromIdx, moves: nextMoves });
        }
      }
    }
    return null;
  }

  /* ---------- Droša DOM SVG flīzes uzbūve (bez innerHTML) ---------- */
  function svgEl(tag, attrs = {}) {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) {
      el.setAttribute(k, String(v));
    }
    return el;
  }

  function buildTileSVGNode(tile) {
    const EDGE_PT = { N: '50 0', E: '100 50', S: '50 100', W: '0 50' };
    let groovePath = '';

    if (tile.t.startsWith('start-')) {
      const dir = tile.t.split('-')[1];
      groovePath = `M 50 50 L ${EDGE_PT[dir]}`;
    } else if (tile.t.startsWith('goal-')) {
      const dir = tile.t.split('-')[1];
      groovePath = `M ${EDGE_PT[dir]} L 50 50`;
    } else if (tile.t.startsWith('pipe-')) {
      const code = tile.t.split('-')[1];
      const [d1, d2] = code.split('');
      if ((d1 === 'N' && d2 === 'S') || (d1 === 'S' && d2 === 'N') ||
          (d1 === 'E' && d2 === 'W') || (d1 === 'W' && d2 === 'E')) {
        groovePath = `M ${EDGE_PT[d1]} L ${EDGE_PT[d2]}`;
      } else {
        groovePath = `M ${EDGE_PT[d1]} Q 50 50 ${EDGE_PT[d2]}`;
      }
    }

    const svg = svgEl('svg', { viewBox: '0 0 100 100', 'aria-hidden': 'true' });

    if (tile.f) {
      [[15, 15], [85, 15], [15, 85], [85, 85]].forEach(([cx, cy]) => {
        svg.appendChild(svgEl('circle', { cx, cy, r: '4.5', fill: '#1E1B18', opacity: '0.55' }));
      });
    } else {
      svg.appendChild(svgEl('path', { d: 'M 14 26 Q 50 22 86 26', fill: 'none', stroke: '#8C531E', 'stroke-width': '2', opacity: '0.28' }));
      svg.appendChild(svgEl('path', { d: 'M 14 74 Q 50 78 86 74', fill: 'none', stroke: '#8C531E', 'stroke-width': '2', opacity: '0.28' }));
    }

    if (groovePath) {
      svg.appendChild(svgEl('path', { d: groovePath, fill: 'none', stroke: '#3D210D', 'stroke-width': '34', 'stroke-linecap': 'butt' }));
      svg.appendChild(svgEl('path', { d: groovePath, fill: 'none', stroke: '#6B3C1A', 'stroke-width': '22', 'stroke-linecap': 'butt' }));
    }

    if (tile.t.startsWith('start-')) {
      svg.appendChild(svgEl('circle', { cx: '50', cy: '50', r: '21', fill: '#1E293B' }));
      svg.appendChild(svgEl('circle', { cx: '50', cy: '50', r: '15', fill: '#CBD5E1', stroke: '#1E1B18', 'stroke-width': '3' }));
      svg.appendChild(svgEl('circle', { cx: '45', cy: '45', r: '4.5', fill: '#FFFFFF' }));
    } else if (tile.t.startsWith('goal-')) {
      svg.appendChild(svgEl('circle', { cx: '50', cy: '50', r: '20', fill: '#7F1D1D', stroke: '#1E1B18', 'stroke-width': '3' }));
      svg.appendChild(svgEl('circle', { cx: '50', cy: '50', r: '10', fill: '#FCA5A5' }));
    }

    if (tile.s) {
      const g = svgEl('g', { class: 'star-shape' });
      g.appendChild(svgEl('polygon', {
        points: '50,31 55.5,43 68.5,44.5 59,53.5 61.5,66.5 50,60 38.5,66.5 41,53.5 31.5,44.5 44.5,43',
        fill: '#FFD13B',
        stroke: '#1E1B18',
        'stroke-width': '3.2',
        'stroke-linejoin': 'round'
      }));
      svg.appendChild(g);
    }

    return svg;
  }

  /* ---------- Droša saglabāto datu pārbaude ---------- */
  function loadProgressMap() {
    const raw = SK.getJSON('bumbas_cels_stars_map') || SK.getJSON('rb_stars_map', {});
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
    const clean = {};
    for (const [k, v] of Object.entries(raw)) {
      const lvl = parseInt(k, 10);
      const st = parseInt(v, 10);
      if (lvl >= 1 && lvl <= 999 && st >= 1 && st <= 3) clean[lvl] = st;
    }
    return clean;
  }

  let levelStarsMap = loadProgressMap();
  let levelNum = Math.min(999, Math.max(1, parseInt(SK.get('bumbas_cels_level') || SK.get('rb_level', '1'), 10) || 1));
  let currentLevel = null;
  let cells = [];
  let moveCount = 0;
  let moveHistory = [];
  let isRolling = false;
  let fastRoll = false;
  let hintTileIdx = -1;

  const gridBg = document.getElementById('gridBg');
  const tilesLayer = document.getElementById('tilesLayer');
  const ballSprite = document.getElementById('ballSprite');
  const winDialog = document.getElementById('winDialog');
  const levelsDialog = document.getElementById('levelsDialog');
  const btnHint = document.getElementById('btnHint');
  const btnHintLabel = document.getElementById('btnHintLabel');

  for (let i = 0; i < GRID * GRID; i++) {
    const cell = document.createElement('div');
    cell.className = 'grid-cell';
    gridBg.appendChild(cell);
  }

  function getTotalStars() {
    return Object.values(levelStarsMap).reduce((sum, s) => sum + s, 0);
  }

  let snackbarTimeout = null;
  function showSnackbar(msg) {
    const sb = document.getElementById('snackbar');
    sb.textContent = msg;
    sb.classList.add('show');
    clearTimeout(snackbarTimeout);
    snackbarTimeout = setTimeout(() => sb.classList.remove('show'), 2600);
  }

  function updateHeaderStats() {
    document.getElementById('levelTitle').textContent = `Līmenis #${levelNum}`;
    document.getElementById('moveCount').textContent = String(moveCount);
    document.getElementById('parCount').textContent = String(currentLevel.par);
    document.getElementById('btnUndo').disabled = moveHistory.length === 0 || isRolling;

    btnHintLabel.textContent = isRolling ? 'Ātrāk ⏩' : 'Mājiens +1';

    const path = traceBallPath(cells);
    const starsOnPath = path ? path.filter(p => p.star).length : 0;
    document.getElementById('pathStars').textContent = '★'.repeat(starsOnPath) + '☆'.repeat(3 - starsOnPath);
  }

  function loadLevel(num) {
    levelNum = num;
    SK.set('bumbas_cels_level', levelNum);
    isRolling = false;
    fastRoll = false;
    hintTileIdx = -1;
    ballSprite.style.display = 'none';

    if (num <= PRESET_LEVELS.length) {
      const p = PRESET_LEVELS[num - 1];
      currentLevel = { par: p.par, cells: p.cells.map(c => (c ? { ...c } : null)) };
    } else {
      currentLevel = generateProceduralLevel(num);
    }

    cells = currentLevel.cells.map(c => (c ? { ...c } : null));
    moveCount = 0;
    moveHistory = [];
    renderBoard();
    updateHeaderStats();
  }

  function getCellMetrics() {
    const w = tilesLayer.clientWidth;
    const gap = 6;
    const step = (w + gap) / GRID;
    return { step, size: step - gap };
  }

  function renderBoard() {
    tilesLayer.replaceChildren();
    const { step } = getCellMetrics();

    cells.forEach((tile, idx) => {
      if (!tile) return;
      const r = Math.floor(idx / GRID);
      const col = idx % GRID;

      const el = document.createElement('div');
      let cls = 'tile ';
      const isMovable = !tile.f && !tile.t.startsWith('start-') && !tile.t.startsWith('goal-');
      if (tile.t.startsWith('start-')) cls += 'start';
      else if (tile.t.startsWith('goal-')) cls += 'goal';
      else if (tile.f) cls += 'fixed';
      else cls += 'wood';
      if (idx === hintTileIdx) cls += ' hint-pulse';

      el.className = cls;
      el.dataset.idx = String(idx);
      el.style.transform = `translate(${col * step}px, ${r * step}px)`;
      el.appendChild(buildTileSVGNode(tile));

      if (isMovable) {
        el.tabIndex = 0;
        el.setAttribute('role', 'button');
        el.setAttribute('aria-label', `Koka bloks ${r + 1}. rindā, ${col + 1}. kolonnā`);
        attachTileDrag(el, idx);
        el.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            trySlideTile(idx);
          }
        });
      } else {
        el.addEventListener('pointerdown', () => {
          playTone(150, 'sawtooth', 0.06, 0.06);
          haptic(6);
        });
      }

      tilesLayer.appendChild(el);
    });
  }

  function trySlideTile(idx) {
    if (isRolling) return;
    const emptyIdx = cells.findIndex(c => c === null);
    const r = Math.floor(idx / GRID), col = idx % GRID;
    const er = Math.floor(emptyIdx / GRID), ecol = emptyIdx % GRID;
    if (Math.abs(er - r) + Math.abs(ecol - col) === 1) {
      performSlide(idx, emptyIdx);
    } else {
      playTone(160, 'triangle', 0.05, 0.06);
    }
  }

  function attachTileDrag(el, idx) {
    el.addEventListener('pointerdown', (e) => {
      if (isRolling) return;
      e.preventDefault();
      el.setPointerCapture(e.pointerId);

      const emptyIdx = cells.findIndex(c => c === null);
      const r = Math.floor(idx / GRID), col = idx % GRID;
      const er = Math.floor(emptyIdx / GRID), ecol = emptyIdx % GRID;
      const dr = er - r, dc = ecol - col;
      const canSlide = (Math.abs(dr) + Math.abs(dc)) === 1;

      const { step } = getCellMetrics();
      const baseX = col * step;
      const baseY = r * step;
      const startX = e.clientX;
      const startY = e.clientY;
      let curOffsetX = 0;
      let curOffsetY = 0;
      let moved = false;

      el.classList.add('dragging');

      const onMove = (ev) => {
        const dx = ev.clientX - startX;
        const dy = ev.clientY - startY;
        if (Math.abs(dx) > 5 || Math.abs(dy) > 5) moved = true;
        if (!canSlide) return;

        if (dc !== 0) {
          curOffsetX = dc > 0 ? Math.max(0, Math.min(step, dx)) : Math.min(0, Math.max(-step, dx));
        } else if (dr !== 0) {
          curOffsetY = dr > 0 ? Math.max(0, Math.min(step, dy)) : Math.min(0, Math.max(-step, dy));
        }
        el.style.transform = `translate(${baseX + curOffsetX}px, ${baseY + curOffsetY}px)`;
      };

      const onEnd = () => {
        el.removeEventListener('pointermove', onMove);
        el.removeEventListener('pointerup', onEnd);
        el.removeEventListener('pointercancel', onEnd);
        el.classList.remove('dragging');

        if (!canSlide) {
          el.style.transform = `translate(${baseX}px, ${baseY}px)`;
          playTone(160, 'triangle', 0.05, 0.06);
          return;
        }

        const slidEnough = Math.abs(curOffsetX) > step * 0.3 || Math.abs(curOffsetY) > step * 0.3;
        if (!moved || slidEnough) {
          performSlide(idx, emptyIdx);
        } else {
          el.style.transform = `translate(${baseX}px, ${baseY}px)`;
        }
      };

      el.addEventListener('pointermove', onMove);
      el.addEventListener('pointerup', onEnd);
      el.addEventListener('pointercancel', onEnd);
    });
  }

  function performSlide(fromIdx, toIdx) {
    hintTileIdx = -1;
    moveHistory.push({ from: fromIdx, to: toIdx });
    cells[toIdx] = cells[fromIdx];
    cells[fromIdx] = null;
    moveCount++;

    playTone(320, 'triangle', 0.07, 0.14);
    haptic(10);

    renderBoard();
    updateHeaderStats();

    const winPath = traceBallPath(cells);
    if (winPath) {
      startBallRollAnimation(winPath);
    }
  }

  /* ---------- Bumbiņas ripošanas animācija ---------- */
  function startBallRollAnimation(path) {
    isRolling = true;
    fastRoll = false;
    updateHeaderStats();

    const { step, size } = getCellMetrics();
    const pad = 12;

    const getCellCenter = (idx) => {
      const r = Math.floor(idx / GRID);
      const col = idx % GRID;
      return {
        x: pad + col * step + size / 2,
        y: pad + r * step + size / 2
      };
    };

    const getEdgePoint = (idx, dir) => {
      const c = getCellCenter(idx);
      const half = (size + 6) / 2;
      if (dir === 'N') return { x: c.x, y: c.y - half };
      if (dir === 'S') return { x: c.x, y: c.y + half };
      if (dir === 'E') return { x: c.x + half, y: c.y };
      if (dir === 'W') return { x: c.x - half, y: c.y };
      return c;
    };

    const waypoints = [];
    path.forEach((stepInfo, i) => {
      const center = getCellCenter(stepInfo.idx);
      if (i === 0) {
        waypoints.push({ ...center, starIdx: -1 });
        waypoints.push({ ...getEdgePoint(stepInfo.idx, stepInfo.exit), starIdx: -1 });
      } else if (i === path.length - 1) {
        waypoints.push({ ...center, starIdx: -1 });
      } else {
        waypoints.push({ ...center, starIdx: stepInfo.star ? stepInfo.idx : -1 });
        waypoints.push({ ...getEdgePoint(stepInfo.idx, stepInfo.exit), starIdx: -1 });
      }
    });

    ballSprite.style.left = `${waypoints[0].x}px`;
    ballSprite.style.top = `${waypoints[0].y}px`;
    ballSprite.style.display = 'block';

    let seg = 0;
    let t = 0;
    const collectedStars = new Set();

    function animateStep() {
      if (seg >= waypoints.length - 1) {
        finishLevelWin(collectedStars.size);
        return;
      }

      const p0 = waypoints[seg];
      const p1 = waypoints[seg + 1];
      const speed = SK.reducedMotion() ? 0.5 : (fastRoll ? 0.36 : 0.14);
      t += speed;

      if (t >= 1) {
        t = 0;
        seg++;
        if (p1.starIdx !== -1 && !collectedStars.has(p1.starIdx)) {
          collectedStars.add(p1.starIdx);
          const tileEl = tilesLayer.querySelector(`.tile[data-idx="${p1.starIdx}"]`);
          if (tileEl) tileEl.classList.add('star-collected');
          playTone(580 + collectedStars.size * 140, 'sine', 0.14, 0.16);
          haptic(14);
        }
        ballSprite.style.left = `${p1.x}px`;
        ballSprite.style.top = `${p1.y}px`;
      } else {
        const x = p0.x + (p1.x - p0.x) * t;
        const y = p0.y + (p1.y - p0.y) * t;
        ballSprite.style.left = `${x}px`;
        ballSprite.style.top = `${y}px`;
      }

      requestAnimationFrame(animateStep);
    }

    requestAnimationFrame(animateStep);
  }

  function openDialogWithHistory(dlg) {
    if (typeof dlg.showModal === 'function' && !dlg.open) {
      try { history.pushState({ modalId: dlg.id }, ''); } catch (e) {}
      dlg.showModal();
    } else {
      dlg.setAttribute('open', '');
    }
  }

  function closeDialogClean(dlg) {
    if (dlg.open && typeof dlg.close === 'function') dlg.close();
    else dlg.removeAttribute('open');
  }

  function finishLevelWin(collectedCount) {
    isRolling = false;
    fastRoll = false;
    updateHeaderStats();

    haptic(25);
    playTone(523, 'triangle', 0.12, 0.15);
    setTimeout(() => playTone(659, 'triangle', 0.12, 0.15), 110);
    setTimeout(() => playTone(784, 'triangle', 0.24, 0.18), 220);

    let earned = Math.max(1, collectedCount);
    if (earned === 3 && moveCount > currentLevel.par + 3) earned = 2;

    const prevBest = levelStarsMap[levelNum] || 0;
    if (earned > prevBest) {
      levelStarsMap[levelNum] = earned;
      SK.setJSON('bumbas_cels_stars_map', levelStarsMap);
    }

    document.getElementById('winStars').textContent = '★'.repeat(earned) + '☆'.repeat(3 - earned);
    document.getElementById('winStats').textContent = `Gājieni: ${moveCount} (Mērķis: ${currentLevel.par}) · Zvaigznes: ${collectedCount}/3`;
    document.getElementById('winTotal').textContent = `Kopā sakrātas: ${getTotalStars()} ★`;

    openDialogWithHistory(winDialog);
  }

  /* ---------- Līmeņu izvēlnes logs ---------- */
  function openLevelsMenu() {
    if (isRolling) return;
    haptic(10);
    document.getElementById('levelsTotalSummary').textContent = `Kopā sakrātas: ${getTotalStars()} ★`;
    const grid = document.getElementById('levelsGrid');
    grid.replaceChildren();

    for (let i = 1; i <= PRESET_LEVELS.length; i++) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'lvl-btn' + (i === levelNum ? ' current' : '');
      const st = levelStarsMap[i] || 0;

      const numSpan = document.createElement('span');
      numSpan.textContent = `#${i}`;
      const starSpan = document.createElement('span');
      starSpan.className = 'lvl-stars';
      starSpan.textContent = '★'.repeat(st) + '☆'.repeat(3 - st);

      btn.append(numSpan, starSpan);
      btn.setAttribute('aria-label', `Līmenis ${i}, ${st} no 3 zvaigznēm`);
      btn.addEventListener('click', () => {
        haptic(8);
        closeDialogClean(levelsDialog);
        loadLevel(i);
      });
      grid.appendChild(btn);
    }

    openDialogWithHistory(levelsDialog);
  }

  /* ---------- Vadības notikumi ---------- */
  function undoLastMove() {
    if (isRolling || moveHistory.length === 0) return;
    const last = moveHistory.pop();
    cells[last.from] = cells[last.to];
    cells[last.to] = null;
    moveCount = Math.max(0, moveCount - 1);
    hintTileIdx = -1;
    playTone(250, 'triangle', 0.06, 0.1);
    haptic(8);
    renderBoard();
    updateHeaderStats();
  }

  document.getElementById('btnUndo').addEventListener('click', undoLastMove);

  btnHint.addEventListener('click', () => {
    if (isRolling) {
      fastRoll = true;
      return;
    }
    const sol = solveBoardBFS(cells, 25000);
    if (sol && sol.length > 0) {
      hintTileIdx = sol[0].from;
      moveCount++;
      playTone(460, 'sine', 0.12, 0.12);
      haptic(12);
      renderBoard();
      updateHeaderStats();
      showSnackbar('Mājiens: pabīdi iezīmēto bloku!');
    } else {
      showSnackbar('Iestrēdzis! Nospied "No jauna", lai sāktu tīri.');
    }
  });

  document.getElementById('btnReset').addEventListener('click', () => {
    if (isRolling) return;
    haptic(10);
    loadLevel(levelNum);
    showSnackbar('Līmenis sākts no jauna');
  });

  document.getElementById('btnLevels').addEventListener('click', openLevelsMenu);
  document.getElementById('btnCloseLevels').addEventListener('click', () => closeDialogClean(levelsDialog));

  document.getElementById('btnRandomLevel').addEventListener('click', () => {
    haptic(12);
    closeDialogClean(levelsDialog);
    const nextRand = Math.max(PRESET_LEVELS.length + 1, levelNum + 1);
    loadLevel(nextRand);
  });

  document.getElementById('btnNextLevel').addEventListener('click', () => {
    closeDialogClean(winDialog);
    loadLevel(levelNum + 1);
  });


  [winDialog, levelsDialog].forEach((dlg) => {
    dlg.addEventListener('click', (e) => { if (e.target === dlg) closeDialogClean(dlg); });
    dlg.addEventListener('close', () => {
      if (history.state && history.state.modalId === dlg.id) {
        try { history.back(); } catch (e) {}
      }
    });
  });

  window.addEventListener('popstate', () => {
    if (winDialog.open) winDialog.close();
    if (levelsDialog.open) levelsDialog.close();
  });

  // Tastatūras bultiņas laukuma vadībai
  window.addEventListener('keydown', (e) => {
    if (winDialog.open || levelsDialog.open || isRolling) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      undoLastMove();
      return;
    }
    const dirMap = { ArrowUp: [1, 0], ArrowDown: [-1, 0], ArrowLeft: [0, 1], ArrowRight: [0, -1] };
    if (dirMap[e.key]) {
      const emptyIdx = cells.findIndex(c => c === null);
      const er = Math.floor(emptyIdx / GRID), ecol = emptyIdx % GRID;
      const [dr, dc] = dirMap[e.key];
      const sr = er + dr, sc = ecol + dc;
      if (sr >= 0 && sr < GRID && sc >= 0 && sc < GRID) {
        const fromIdx = sr * GRID + sc;
        const tile = cells[fromIdx];
        if (tile && !tile.f && !tile.t.startsWith('start-') && !tile.t.startsWith('goal-')) {
          e.preventDefault();
          performSlide(fromIdx, emptyIdx);
        }
      }
    }
  });

  // Skaņas un tēmas pogas ar SVG ikonām
  const btnSound = document.getElementById('btnSound');
  const iconSound = document.getElementById('iconSound');
  function syncSoundBtn() {
    btnSound.setAttribute('aria-pressed', String(soundEnabled));
    btnSound.setAttribute('aria-label', soundEnabled ? 'Skaņa ieslēgta' : 'Skaņa izslēgta');
    btnSound.title = soundEnabled ? 'Skaņa ieslēgta' : 'Skaņa izslēgta';
    iconSound.replaceChildren(
      svgEl('polygon', { points: '11 5 6 9 2 9 2 15 6 15 11 19 11 5' }),
      ...(soundEnabled
        ? [
            svgEl('path', { d: 'M15.54 8.46a5 5 0 0 1 0 7.07' }),
            svgEl('path', { d: 'M19.07 4.93a10 10 0 0 1 0 14.14' })
          ]
        : [
            svgEl('line', { x1: '22', y1: '9', x2: '16', y2: '15' }),
            svgEl('line', { x1: '16', y1: '9', x2: '22', y2: '15' })
          ])
    );
  }
  syncSoundBtn();

  btnSound.addEventListener('click', () => {
    soundEnabled = !soundEnabled;
    SK.set('sk_sound', soundEnabled ? '1' : '0');
    syncSoundBtn();
    if (soundEnabled) playTone(440, 'sine', 0.08, 0.1);
  });


  window.addEventListener('resize', () => {
    if (!isRolling) renderBoard();
  });

  loadLevel(levelNum);
})();
