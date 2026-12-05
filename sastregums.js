'use strict';

// Rezerves garantēti atrisināms līmenis, ja ģeneratoram neizdodas izveidot 6+ gājienu līmeni
const FALLBACK_LEVEL = Object.freeze({
    par: 6,
    blocks: [
        { x: 1, y: 2, len: 2, dir: 'h', target: true },
        { x: 0, y: 0, len: 3, dir: 'v' },
        { x: 3, y: 0, len: 3, dir: 'v' },
        { x: 3, y: 3, len: 3, dir: 'h' },
        { x: 2, y: 4, len: 2, dir: 'v' },
        { x: 4, y: 4, len: 2, dir: 'h' }
    ]
});

let levelNumber = SK.getJSON('sastregums_level') || 0;
if (!Number.isInteger(levelNumber) || levelNumber < 0) levelNumber = 0;
let currentLevelData = null;
let blocks = [];
let moveHistory = [];
let levelBusy = false;
let moves = 0;
let soundEnabled = SK.get('sastregums_sound') !== '0';
let lastFocusedElement = null;
let snackbarTimer = null;

const gridBg = document.getElementById('gridBg');
const blocksLayer = document.getElementById('blocksLayer');
const moveCountEl = document.getElementById('moveCount');
const parCountEl = document.getElementById('parCount');
const levelTitleEl = document.getElementById('levelTitle');
const btnUndo = document.getElementById('btnUndo');
const btnHint = document.getElementById('btnHint');
const btnReset = document.getElementById('btnReset');
const btnSound = document.getElementById('btnSound');
const btnNewLevel = document.getElementById('btnNewLevel');
const winModal = document.getElementById('winModal');
const snackbarEl = document.getElementById('snackbar');

function showToast(message) {
    if (!snackbarEl) return;
    snackbarEl.textContent = String(message);
    snackbarEl.classList.add('visible');
    clearTimeout(snackbarTimer);
    snackbarTimer = setTimeout(() => {
        snackbarEl.classList.remove('visible');
    }, 2400);
}

function openModal(modal, focusSelector) {
    lastFocusedElement = document.activeElement;
    modal.hidden = false;
    modal.classList.add('active');
    const target = modal.querySelector(focusSelector);
    if (target) setTimeout(() => target.focus(), 30);
}

function closeModal(modal) {
    modal.classList.remove('active');
    modal.hidden = true;
    if (lastFocusedElement && typeof lastFocusedElement.focus === 'function') {
        lastFocusedElement.focus();
    }
}

// Skaņas sintezators
const AudioContextCtor = window.AudioContext || window.webkitAudioContext;
let audioCtx = null;
function getAudio() {
    if (!audioCtx && AudioContextCtor) {
        try { audioCtx = new AudioContextCtor(); } catch (e) { audioCtx = null; }
    }
    return audioCtx;
}

function playTone(freq, type, duration, vol = 0.1) {
    if (!soundEnabled) return;
    const audioCtx = getAudio();
    if (!audioCtx) return;
    if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
    gain.gain.setValueAtTime(vol, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + duration);
}

const playSlideSound = () => playTone(260, 'triangle', 0.08, 0.12);
const playHintSound = () => playTone(587.33, 'sine', 0.18, 0.12);
const playWinSound = () => {
    [523.25, 659.25, 783.99, 1046.50].forEach((freq, i) => {
        setTimeout(() => playTone(freq, 'sine', 0.25, 0.15), i * 90);
    });
};

// 6x6 režģa šūnas
const gridFragment = document.createDocumentFragment();
for (let i = 0; i < 36; i++) {
    const cell = document.createElement('div');
    cell.className = 'cell';
    gridFragment.appendChild(cell);
}
gridBg.appendChild(gridFragment);

// BFS algoritms īsākā ceļa un mājienu atrašanai
function solveBoard(initialBlocks, maxStates = 20000) {
    const serialize = (state) => state.map(b => `${b.x},${b.y}`).join('|');
    const start = initialBlocks.map(b => ({ ...b }));
    const nodes = [{ state: start, parent: -1, move: null }];
    const visited = new Set([serialize(start)]);

    for (let head = 0; head < nodes.length && visited.size < maxStates; head++) {
        const { state } = nodes[head];
        const target = state.find(b => b.target);
        if (target && target.x >= 4) {
            const path = [];
            for (let n = head; nodes[n].parent !== -1; n = nodes[n].parent) path.push(nodes[n].move);
            return path.reverse();
        }

        for (let i = 0; i < state.length; i++) {
            const b = state[i];
            const bounds = getBoundsForState(state, b);
            const orig = b.dir === 'h' ? b.x : b.y;
            for (let pos = bounds.min; pos <= bounds.max; pos++) {
                if (pos === orig) continue;
                const nextState = state.map((item, idx) => {
                    if (idx !== i) return item;
                    return b.dir === 'h' ? { ...item, x: pos } : { ...item, y: pos };
                });
                const key = serialize(nextState);
                if (!visited.has(key)) {
                    visited.add(key);
                    nodes.push({ state: nextState, parent: head, move: { blockIdx: i, pos } });
                }
            }
        }
    }
    return null;
}

// Nejauša 100% atrisināma līmeņa ģenerators
function generateRandomLevel() {
    for (let attempt = 0; attempt < 80; attempt++) {
        const generated = [{ x: Math.floor(Math.random() * 2), y: 2, len: 2, dir: 'h', target: true }];
        const targetCount = 8 + Math.floor(Math.random() * 5);

        for (let i = 0; i < 40 && generated.length < targetCount; i++) {
            const dir = Math.random() > 0.5 ? 'v' : 'h';
            const len = Math.random() > 0.65 ? 3 : 2;
            const x = Math.floor(Math.random() * (dir === 'h' ? 7 - len : 6));
            const y = Math.floor(Math.random() * (dir === 'v' ? 7 - len : 6));

            if (dir === 'h' && y === 2) continue;

            const overlaps = generated.some(b => {
                for (let a = 0; a < len; a++) {
                    const ax = dir === 'h' ? x + a : x;
                    const ay = dir === 'v' ? y + a : y;
                    for (let c = 0; c < b.len; c++) {
                        const bx = b.dir === 'h' ? b.x + c : b.x;
                        const by = b.dir === 'v' ? b.y + c : b.y;
                        if (ax === bx && ay === by) return true;
                    }
                }
                return false;
            });

            if (!overlaps) generated.push({ x, y, len, dir });
        }

        const solution = solveBoard(generated, 15000);
        if (solution && solution.length >= 6) {
            return { par: solution.length, blocks: generated };
        }
    }
    return FALLBACK_LEVEL;
}

function loadLevel(levelData, incrementNumber = true) {
    if (incrementNumber) levelNumber++;
    currentLevelData = levelData;
    levelTitleEl.textContent = `Bezgalīgais #${levelNumber}`;
    if (incrementNumber) SK.setJSON('sastregums_level', levelNumber);

    blocks = currentLevelData.blocks.map((b, i) => ({ ...b, id: i }));
    moveHistory = [];
    moves = 0;

    parCountEl.textContent = String(currentLevelData.par);
    updateStats();
    renderBlocks();
}

function updateStats() {
    moveCountEl.textContent = String(moves);
    btnUndo.disabled = moveHistory.length === 0;
    btnReset.disabled = moves === 0;
}

function getCellMetrics() {
    const rect = blocksLayer.getBoundingClientRect();
    const gap = 6;
    const cellSize = (rect.width - gap * 5) / 6;
    return { cellSize, gap, step: cellSize + gap };
}

function moveBlockTo(block, newGridPos) {
    const { step } = getCellMetrics();
    moveHistory.push(blocks.map(b => ({ ...b })));
    if (block.dir === 'h') block.x = newGridPos;
    else block.y = newGridPos;
    moves++;
    playSlideSound();
    if (navigator.vibrate) navigator.vibrate(12);
    updateStats();

    const el = blocksLayer.querySelector(`[data-id="${Number(block.id)}"]`);
    if (el) {
        if (block.dir === 'h') el.style.left = `${block.x * step}px`;
        else el.style.top = `${block.y * step}px`;
        el.setAttribute('aria-label', getBlockAriaLabel(block));
    }

    if (block.target && block.x >= 4) {
        if (el) el.style.left = `${6 * step}px`;
        handleWin();
    }
}

function getBlockAriaLabel(block) {
    const role = block.target ? 'Galvenais sarkanais bloks' : (block.dir === 'h' ? 'Horizontāls bloks' : 'Vertikāls bloks');
    const axis = block.dir === 'h' ? 'pa kreisi vai pa labi ar bulttaustiņiem' : 'uz augšu vai uz leju ar bulttaustiņiem';
    return `${role}, garums ${block.len}, pozīcija ${block.x + 1}, ${block.y + 1}. Pārvieto ${axis}.`;
}

const exitGapEl = document.querySelector('.exit-gap');
function positionExit() {
    if (!exitGapEl) return;
    const { cellSize, step } = getCellMetrics();
    exitGapEl.style.top = `${10 + 2 * step - 3}px`;
    exitGapEl.style.height = `${cellSize + 6}px`;
}

function renderBlocks() {
    positionExit();
    const focusedId = document.activeElement?.dataset?.id;
    blocksLayer.replaceChildren();
    const { cellSize, gap, step } = getCellMetrics();
    const fragment = document.createDocumentFragment();

    blocks.forEach(block => {
        const el = document.createElement('div');
        el.className = `block ${block.dir === 'h' ? 'horizontal' : 'vertical'} ${block.target ? 'target' : ''}`;
        el.dataset.id = String(block.id);
        el.tabIndex = 0;
        el.setAttribute('role', 'slider');
        el.setAttribute('aria-label', getBlockAriaLabel(block));

        const w = block.dir === 'h' ? block.len * cellSize + (block.len - 1) * gap : cellSize;
        const h = block.dir === 'v' ? block.len * cellSize + (block.len - 1) * gap : cellSize;

        el.style.width = `${w}px`;
        el.style.height = `${h}px`;
        el.style.left = `${block.x * step}px`;
        el.style.top = `${block.y * step}px`;

        attachDragEvents(el, block);
        attachKeyboardEvents(el, block);
        fragment.appendChild(el);
    });

    blocksLayer.appendChild(fragment);

    if (focusedId !== undefined && /^\d+$/.test(focusedId)) {
        const toFocus = blocksLayer.querySelector(`[data-id="${focusedId}"]`);
        if (toFocus) toFocus.focus();
    }
}

function getBoundsForState(state, targetBlock) {
    const occupied = Array.from({ length: 6 }, () => Array(6).fill(false));
    state.forEach((b) => {
        if (b === targetBlock || (b.id !== undefined && b.id === targetBlock.id)) return;
        for (let i = 0; i < b.len; i++) {
            const cx = b.dir === 'h' ? b.x + i : b.x;
            const cy = b.dir === 'v' ? b.y + i : b.y;
            occupied[cy][cx] = true;
        }
    });

    if (targetBlock.dir === 'h') {
        let minX = targetBlock.x;
        while (minX > 0 && !occupied[targetBlock.y][minX - 1]) minX--;

        let maxX = targetBlock.x;
        const limitX = targetBlock.target ? 5 : 6 - targetBlock.len;
        while (maxX < limitX && (maxX + targetBlock.len >= 6 || !occupied[targetBlock.y][maxX + targetBlock.len])) {
            maxX++;
            if (targetBlock.target && maxX === 5) break;
        }
        return { min: minX, max: maxX };
    } else {
        let minY = targetBlock.y;
        while (minY > 0 && !occupied[minY - 1][targetBlock.x]) minY--;

        let maxY = targetBlock.y;
        while (maxY < 6 - targetBlock.len && !occupied[maxY + targetBlock.len][targetBlock.x]) maxY++;
        return { min: minY, max: maxY };
    }
}

function attachKeyboardEvents(el, block) {
    el.addEventListener('keydown', (e) => {
        const bounds = getBoundsForState(blocks, block);
        const current = block.dir === 'h' ? block.x : block.y;
        let next = current;

        if (block.dir === 'h') {
            if (e.key === 'ArrowLeft') next = Math.max(bounds.min, current - 1);
            else if (e.key === 'ArrowRight') next = Math.min(bounds.max, current + 1);
            else return;
        } else {
            if (e.key === 'ArrowUp') next = Math.max(bounds.min, current - 1);
            else if (e.key === 'ArrowDown') next = Math.min(bounds.max, current + 1);
            else return;
        }

        e.preventDefault();
        if (next !== current) {
            moveBlockTo(block, next);
        } else {
            showToast('Ceļš ir bloķēts');
        }
    });
}

function attachDragEvents(el, block) {
    let startPointer = 0;
    let startGridPos = 0;
    let bounds = { min: 0, max: 0 };
    let activeId = null;

    const finish = (commit) => {
        if (activeId === null) return;
        if (el.hasPointerCapture && el.hasPointerCapture(activeId)) {
            try { el.releasePointerCapture(activeId); } catch (e) { /* jau atbrīvots */ }
        }
        activeId = null;
        el.classList.remove('dragging');

        const { step } = getCellMetrics();
        const currentPx = parseFloat(block.dir === 'h' ? el.style.left : el.style.top);
        let newGridPos = Math.round(currentPx / step);
        if (!Number.isFinite(newGridPos)) newGridPos = startGridPos;
        newGridPos = Math.max(bounds.min, Math.min(bounds.max, newGridPos));

        if (commit && newGridPos !== startGridPos) {
            moveBlockTo(block, newGridPos);
        } else {
            if (block.dir === 'h') el.style.left = `${block.x * step}px`;
            else el.style.top = `${block.y * step}px`;
        }
    };

    el.addEventListener('pointerdown', (e) => {
        if (!e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) return;
        if (activeId !== null) finish(false);
        e.preventDefault();
        el.focus({ preventScroll: true });
        try { el.setPointerCapture(e.pointerId); } catch (err) { /* nav. kritiski */ }
        activeId = e.pointerId;
        el.classList.add('dragging');

        startPointer = block.dir === 'h' ? e.clientX : e.clientY;
        startGridPos = block.dir === 'h' ? block.x : block.y;
        bounds = getBoundsForState(blocks, block);
    });

    el.addEventListener('pointermove', (e) => {
        if (e.pointerId !== activeId) return;
        const { step } = getCellMetrics();
        const currentPointer = block.dir === 'h' ? e.clientX : e.clientY;
        let newPx = startGridPos * step + (currentPointer - startPointer);
        newPx = Math.max(bounds.min * step, Math.min(bounds.max * step, newPx));
        if (block.dir === 'h') el.style.left = `${newPx}px`;
        else el.style.top = `${newPx}px`;
    });

    el.addEventListener('pointerup', (e) => { if (e.pointerId === activeId) finish(true); });
    el.addEventListener('pointercancel', (e) => { if (e.pointerId === activeId) finish(false); });
    el.addEventListener('lostpointercapture', (e) => { if (e.pointerId === activeId) finish(true); });
}

function handleWin() {
    playWinSound();
    if (navigator.vibrate) navigator.vibrate([40, 50, 80]);

    const par = currentLevelData.par;
    const stats = SK.getJSON('sastregums_stats') || {};
    stats.solved = (Number.isFinite(stats.solved) ? stats.solved : 0) + 1;
    stats.perfect = Number.isFinite(stats.perfect) ? stats.perfect : 0;
    let stars = 1;
    if (moves <= par) stars = 3;
    else if (moves <= par + 3) stars = 2;

    if (stars === 3) stats.perfect++;
    SK.setJSON('sastregums_stats', stats);

    setTimeout(() => {
        document.getElementById('winTotal').textContent = `Atrisināti kopā: ${stats.solved} (3★: ${stats.perfect})`;
        document.getElementById('winStars').textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars);
        document.getElementById('winStats').textContent = `Gājieni: ${moves} (Mērķis: ${par})`;
        openModal(winModal, '#btnNextLevel');
    }, 300);
}

// Pogas
btnUndo.addEventListener('click', () => {
    if (moveHistory.length === 0) return;
    blocks = moveHistory.pop();
    moves = Math.max(0, moves - 1);
    playSlideSound();
    updateStats();
    renderBlocks();
    showToast('Gājiens atsaukts');
});

btnHint.addEventListener('click', () => {
    btnHint.disabled = true;
    const solution = solveBoard(blocks);
    btnHint.disabled = false;

    if (!solution || solution.length === 0) {
        showToast('Nevarēja atrast mājienu — mēģini atsaukt gājienu');
        return;
    }

    const nextStep = solution[0];
    const block = blocks[nextStep.blockIdx];
    moveHistory.push(blocks.map(b => ({ ...b })));

    if (block.dir === 'h') block.x = nextStep.pos;
    else block.y = nextStep.pos;

    moves++;
    playHintSound();
    updateStats();
    renderBlocks();
    showToast('Izmantots mājiens (+1 gājiens)');

    const blockEl = blocksLayer.querySelector(`[data-id="${Number(block.id)}"]`);
    if (blockEl) blockEl.classList.add('hint-glow');

    if (block.target && block.x >= 4) {
        const { step } = getCellMetrics();
        if (blockEl) blockEl.style.left = `${6 * step}px`;
        handleWin();
    }
});

btnReset.addEventListener('click', () => {
    playSlideSound();
    loadLevel(currentLevelData, false);
    showToast('Līmenis sākts no jauna');
});

btnNewLevel.addEventListener('click', () => {
    playSlideSound();
    loadLevel(generateRandomLevel(), true);
    showToast('Ielādēts jauns nejaušais līmenis');
});

function syncSoundBtn() {
    btnSound.textContent = soundEnabled ? '🔊' : '🔇';
    const label = soundEnabled ? 'Skaņa ieslēgta' : 'Skaņa izslēgta';
    btnSound.title = label;
    btnSound.setAttribute('aria-label', label);
    btnSound.setAttribute('aria-pressed', String(soundEnabled));
}
syncSoundBtn();

btnSound.addEventListener('click', () => {
    soundEnabled = !soundEnabled;
    SK.set('sastregums_sound', soundEnabled ? '1' : '0');
    syncSoundBtn();
    showToast(soundEnabled ? 'Skaņa ieslēgta' : 'Skaņa izslēgta');
});

document.getElementById('btnNextLevel').addEventListener('click', () => {
    closeModal(winModal);
    loadLevel(generateRandomLevel(), true);
    showToast('Jauns nejaušais līmenis');
});

winModal.addEventListener('click', (e) => {
    if (e.target === winModal) closeModal(winModal);
});

document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && winModal.classList.contains('active')) {
        closeModal(winModal);
    }
});

// Pārrēķina izmērus bez bloku pārbūves (nezaudē vilkšanu)
function relayout() {
    positionExit();
    const { cellSize, gap, step } = getCellMetrics();
    blocksLayer.querySelectorAll('.block').forEach(el => {
        const block = blocks[Number(el.dataset.id)];
        if (!block || el.classList.contains('dragging')) return;
        el.style.width = `${block.dir === 'h' ? block.len * cellSize + (block.len - 1) * gap : cellSize}px`;
        el.style.height = `${block.dir === 'v' ? block.len * cellSize + (block.len - 1) * gap : cellSize}px`;
        el.style.left = `${block.x * step}px`;
        el.style.top = `${block.y * step}px`;
    });
}
if (window.ResizeObserver) new ResizeObserver(relayout).observe(blocksLayer);
else window.addEventListener('resize', relayout);

// Uzsāk spēli ar pirmo nejaušo līmeni
loadLevel(generateRandomLevel(), true);
