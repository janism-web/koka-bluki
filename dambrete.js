/* Dambrete (8×8) — Pilni noteikumi (obligātā sišana, vairākkārtēji sitieni, lidojošās dāmas) + Alpha-Beta AI */
(function () {
  'use strict';

  const SIZE = 8;
  const SVG_NS = 'http://www.w3.org/2000/svg';

  // Kauliņu kodi:
  // 0 = tukšs, 1 = spēlētājs (balts), 2 = spēlētāja dāma, -1 = AI (tumšs), -2 = AI dāma
  const EMPTY = 0;
  const W_MAN = 1;
  const W_KING = 2;
  const B_MAN = -1;
  const B_KING = -2;

  const DIRS = [[-1, -1], [-1, 1], [1, -1], [1, 1]];

  function isWhite(p) { return p > 0; }
  function isBlack(p) { return p < 0; }
  function isKing(p) { return Math.abs(p) === 2; }
  function belongsTo(p, side) { return side === 1 ? p > 0 : p < 0; }
  function isOpponent(p, side) { return side === 1 ? p < 0 : p > 0; }
  function inBounds(r, c) { return r >= 0 && r < SIZE && c >= 0 && c < SIZE; }

  function cloneBoard(b) {
    return b.map(row => row.slice());
  }

  function createInitialBoard() {
    const b = Array.from({ length: SIZE }, () => Array(SIZE).fill(EMPTY));
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        if ((r + c) % 2 === 1) {
          if (r < 3) b[r][c] = B_MAN;
          else if (r > 4) b[r][c] = W_MAN;
        }
      }
    }
    return b;
  }

  /* ---------- Gājienu un sitienu ģenerators (atbalsta lidojošās dāmas un ķēdes sitienus) ---------- */
  function getCaptureSequencesFrom(board, r, c, piece, capturedSet, path, landingSquares) {
    const side = piece > 0 ? 1 : -1;
    const king = isKing(piece);
    let foundContinuation = false;

    for (const [dr, dc] of DIRS) {
      if (!king) {
        // Parastais kauliņš sit 1 lauciņu pāri pretiniekam (visos 4 virzienos)
        const mr = r + dr;
        const mc = c + dc;
        const lr = r + dr * 2;
        const lc = c + dc * 2;
        if (!inBounds(lr, lc)) continue;
        const midKey = `${mr},${mc}`;
        if (isOpponent(board[mr][mc], side) && !capturedSet.has(midKey) && board[lr][lc] === EMPTY) {
          foundContinuation = true;
          const nextPiece = (side === 1 && lr === 0) ? W_KING : (side === -1 && lr === 7) ? B_KING : piece;
          const nextBoard = cloneBoard(board);
          nextBoard[r][c] = EMPTY;
          nextBoard[lr][lc] = nextPiece;

          const nextCaptured = new Set(capturedSet);
          nextCaptured.add(midKey);

          getCaptureSequencesFrom(
            nextBoard,
            lr,
            lc,
            nextPiece,
            nextCaptured,
            path.concat([{ r: lr, c: lc, capR: mr, capC: mc }]),
            landingSquares
          );
        }
      } else {
        // Lidojošā dāma: var piezemēties jebkurā tukšā lauciņā aiz nosistā pretinieka kauliņa
        let step = 1;
        let enemyPos = null;
        while (inBounds(r + dr * step, c + dc * step)) {
          const cr = r + dr * step;
          const cc = c + dc * step;
          const cell = board[cr][cc];
          const key = `${cr},${cc}`;

          if (cell === EMPTY) {
            if (enemyPos) {
              foundContinuation = true;
              const nextBoard = cloneBoard(board);
              nextBoard[r][c] = EMPTY;
              nextBoard[cr][cc] = piece;

              const nextCaptured = new Set(capturedSet);
              nextCaptured.add(`${enemyPos.r},${enemyPos.c}`);

              getCaptureSequencesFrom(
                nextBoard,
                cr,
                cc,
                piece,
                nextCaptured,
                path.concat([{ r: cr, c: cc, capR: enemyPos.r, capC: enemyPos.c }]),
                landingSquares
              );
            }
          } else if (isOpponent(cell, side) && !capturedSet.has(key)) {
            if (enemyPos) break; // Nevar pārlēkt 2 pretiniekus pēc kārtas bez tukša lauciņa
            enemyPos = { r: cr, c: cc };
          } else {
            break; // Savs kauliņš vai jau šajā gājienā nosists kauliņš bloķē ceļu
          }
          step++;
        }
      }
    }

    if (!foundContinuation && path.length > 0) {
      landingSquares.push({
        fromR: path[0].fromR,
        fromC: path[0].fromC,
        toR: r,
        toC: c,
        steps: path.map(s => ({ r: s.r, c: s.c, capR: s.capR, capC: s.capC })),
        isCapture: true
      });
    }
  }

  function getAllLegalMoves(board, side) {
    const captures = [];
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        const p = board[r][c];
        if (!belongsTo(p, side)) continue;
        const seqs = [];
        // Sākuma punkta saglabāšana pirmajā solī
        const startWrapper = [];
        getCaptureSequencesFrom(board, r, c, p, new Set(), [], startWrapper);
        for (const s of startWrapper) {
          s.fromR = r;
          s.fromC = c;
          seqs.push(s);
        }
        captures.push(...seqs);
      }
    }

    // Obligātā sišana: ja ir kaut viens sitiens, parastie gājieni nav atļauti
    if (captures.length > 0) return captures;

    const moves = [];
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        const p = board[r][c];
        if (!belongsTo(p, side)) continue;
        const king = isKing(p);
        const dirs = king ? DIRS : (side === 1 ? [[-1, -1], [-1, 1]] : [[1, -1], [1, 1]]);

        for (const [dr, dc] of dirs) {
          let step = 1;
          while (inBounds(r + dr * step, c + dc * step)) {
            const nr = r + dr * step;
            const nc = c + dc * step;
            if (board[nr][nc] !== EMPTY) break;
            moves.push({
              fromR: r,
              fromC: c,
              toR: nr,
              toC: nc,
              steps: [{ r: nr, c: nc }],
              isCapture: false
            });
            if (!king) break;
            step++;
          }
        }
      }
    }
    return moves;
  }

  function applyMoveToBoard(board, move) {
    const next = cloneBoard(board);
    const piece = next[move.fromR][move.fromC];
    next[move.fromR][move.fromC] = EMPTY;

    if (move.isCapture) {
      for (const st of move.steps) {
        if (st.capR !== undefined) next[st.capR][st.capC] = EMPTY;
      }
    }

    let finalPiece = piece;
    if (piece === W_MAN && move.toR === 0) finalPiece = W_KING;
    else if (piece === B_MAN && move.toR === SIZE - 1) finalPiece = B_KING;

    // Pārbaudām arī, vai dambretes noteikumos parastais kauliņš šķērsoja pēdējo līniju sitiena vidū
    if (move.isCapture && Math.abs(piece) === 1) {
      for (const st of move.steps) {
        if (piece === W_MAN && st.r === 0) finalPiece = W_KING;
        if (piece === B_MAN && st.r === SIZE - 1) finalPiece = B_KING;
      }
    }

    next[move.toR][move.toC] = finalPiece;
    return next;
  }

  /* ---------- AI (Minimax ar Alpha-Beta atzarošanu) ---------- */
  function evaluateBoard(board) {
    let score = 0;
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        const p = board[r][c];
        if (p === EMPTY) continue;
        const centerBonus = (c >= 2 && c <= 5 && r >= 2 && r <= 5) ? 12 : 0;
        if (p === B_MAN) {
          score += 100 + r * 6 + centerBonus;
        } else if (p === B_KING) {
          score += 310 + centerBonus;
        } else if (p === W_MAN) {
          score -= 100 + (7 - r) * 6 + centerBonus;
        } else if (p === W_KING) {
          score -= 310 + centerBonus;
        }
      }
    }
    return score;
  }

  let aiNodesVisited = 0;
  const MAX_AI_NODES = 35000;

  function minimax(board, depth, alpha, beta, maximizingBlack) {
    aiNodesVisited++;
    const side = maximizingBlack ? -1 : 1;
    const moves = getAllLegalMoves(board, side);
    if (moves.length === 0) {
      return maximizingBlack ? -10000 - depth * 50 : 10000 + depth * 50;
    }
    if (depth === 0 || aiNodesVisited >= MAX_AI_NODES) {
      return evaluateBoard(board);
    }

    // Kārtojam sitienus vispirms labākai alpha-beta atzarošanai
    moves.sort((a, b) => (b.isCapture ? b.steps.length : 0) - (a.isCapture ? a.steps.length : 0));

    if (maximizingBlack) {
      let maxEval = -Infinity;
      aiNodesVisited = 0;
    for (const m of moves) {
        const val = minimax(applyMoveToBoard(board, m), depth - 1, alpha, beta, false);
        if (val > maxEval) maxEval = val;
        if (val > alpha) alpha = val;
        if (beta <= alpha) break;
      }
      return maxEval;
    } else {
      let minEval = Infinity;
      for (const m of moves) {
        const val = minimax(applyMoveToBoard(board, m), depth - 1, alpha, beta, true);
        if (val < minEval) minEval = val;
        if (val < beta) beta = val;
        if (beta <= alpha) break;
      }
      return minEval;
    }
  }

  function chooseAIMove(board, diff) {
    const moves = getAllLegalMoves(board, -1);
    if (moves.length === 0) return null;
    if (moves.length === 1) return moves[0];

    if (diff === 'easy') {
      // Viegls: 65% nejaušs gājiens, 35% 1 soļa novērtējums
      if (Math.random() < 0.65) {
        return moves[Math.floor(Math.random() * moves.length)];
      }
    }

    const depth = diff === 'hard' ? 5 : (diff === 'medium' ? 3 : 1);
    let bestScore = -Infinity;
    let bestMoves = [];

    for (const m of moves) {
      const nextB = applyMoveToBoard(board, m);
      const score = minimax(nextB, depth - 1, -Infinity, Infinity, false) + (Math.random() * 6 - 3);
      if (score > bestScore + 0.1) {
        bestScore = score;
        bestMoves = [m];
      } else if (Math.abs(score - bestScore) <= 0.1) {
        bestMoves.push(m);
      }
    }

    return bestMoves[Math.floor(Math.random() * bestMoves.length)];
  }

  function coordName(r, c) {
    return `${'abcdefgh'[c]}${SIZE - r}`;
  }

  function pieceLabel(p) {
    if (p === W_MAN) return 'Tavs kauliņš';
    if (p === W_KING) return 'Tava dāma';
    if (p === B_MAN) return 'AI kauliņš';
    if (p === B_KING) return 'AI dāma';
    return 'Tukšs lauciņš';
  }

  function choosePlayerHint(board) {
    const moves = getAllLegalMoves(board, 1);
    if (moves.length === 0) return null;
    if (moves.length === 1) return moves[0];
    let bestScore = Infinity;
    let bestMove = moves[0];
    for (const m of moves) {
      const nextB = applyMoveToBoard(board, m);
      const score = minimax(nextB, 2, -Infinity, Infinity, true);
      if (score < bestScore) {
        bestScore = score;
        bestMove = m;
      }
    }
    return bestMove;
  }

  /* ---------- Skaņa un haptika ---------- */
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

  /* ---------- Spēles stāvoklis un UI ---------- */
  function loadStats() {
    const raw = SK.getJSON('dambrete_stats', { wins: 0, played: 0 });
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { wins: 0, played: 0 };
    const played = Math.min(999999, Math.max(0, parseInt(raw.played, 10) || 0));
    const wins = Math.min(played, Math.max(0, parseInt(raw.wins, 10) || 0));
    return { wins, played };
  }

  let stats = loadStats();
  let difficulty = ['easy', 'medium', 'hard'].includes(SK.get('dambrete_diff')) ? SK.get('dambrete_diff') : 'medium';
  let board = createInitialBoard();
  let turn = 1; // 1 = spēlētājs, -1 = AI
  let selectedPos = null; // { r, c }
  let activeChainMoves = null; // Vairākkārtējas sišanas gadījumā
  let lastMoveHighlight = null; // { fromR, fromC, toR, toC }
  let hintMove = null; // { fromR, fromC, toR, toC }
  let undoStack = [];
  let moveCounter = 0;
  let noProgressMoves = 0;
  let gameOver = false;
  let aiTimer = null;

  function saveGameState() {
    if (gameOver || moveCounter === 0) {
      SK.remove('dambrete_saved_game');
      return;
    }
    SK.setJSON('dambrete_saved_game', {
      board,
      difficulty,
      lastMoveHighlight,
      moveCounter,
      noProgressMoves
    });
  }

  function isValidCoord(v) {
    return Number.isInteger(v) && v >= 0 && v < SIZE;
  }

  function tryRestoreSavedGame() {
    const saved = SK.getJSON('dambrete_saved_game');
    if (!saved || typeof saved !== 'object' || Array.isArray(saved) || !Array.isArray(saved.board) || saved.board.length !== SIZE) {
      return false;
    }
    let wCount = 0, bCount = 0;
    for (let r = 0; r < SIZE; r++) {
      if (!Array.isArray(saved.board[r]) || saved.board[r].length !== SIZE) return false;
      for (let c = 0; c < SIZE; c++) {
        const val = saved.board[r][c];
        if (![-2, -1, 0, 1, 2].includes(val)) return false;
        // Gaišajiem lauciņiem vienmēr jābūt tukšiem
        if ((r + c) % 2 === 0 && val !== EMPTY) return false;
        if (val > 0) wCount++;
        if (val < 0) bCount++;
      }
    }
    if (wCount === 0 || bCount === 0 || wCount > 12 || bCount > 12) return false;

    board = saved.board.map(row => row.slice());
    if (['easy', 'medium', 'hard'].includes(saved.difficulty)) difficulty = saved.difficulty;

    const hl = saved.lastMoveHighlight;
    if (hl && typeof hl === 'object' &&
        isValidCoord(hl.fromR) && isValidCoord(hl.fromC) &&
        isValidCoord(hl.toR) && isValidCoord(hl.toC)) {
      lastMoveHighlight = { fromR: hl.fromR, fromC: hl.fromC, toR: hl.toR, toC: hl.toC };
    } else {
      lastMoveHighlight = null;
    }

    moveCounter = Math.min(9999, Math.max(0, parseInt(saved.moveCounter, 10) || 0));
    noProgressMoves = Math.min(30, Math.max(0, parseInt(saved.noProgressMoves, 10) || 0));
    return true;
  }

  const boardGrid = document.getElementById('boardGrid');
  const turnBanner = document.getElementById('turnBanner');
  const playerPill = document.getElementById('playerPill');
  const aiPill = document.getElementById('aiPill');
  const endDialog = document.getElementById('endDialog');

  let snackbarTimer = null;
  function showSnackbar(msg) {
    const sb = document.getElementById('snackbar');
    sb.textContent = msg;
    sb.classList.add('show');
    clearTimeout(snackbarTimer);
    snackbarTimer = setTimeout(() => sb.classList.remove('show'), 2400);
  }

  function svgEl(tag, attrs = {}) {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
    return el;
  }

  function countPieces() {
    let w = 0, b = 0;
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        if (board[r][c] > 0) w++;
        else if (board[r][c] < 0) b++;
      }
    }
    return { w, b };
  }

  function updateStatusUI(legalMoves) {
    const { w, b } = countPieces();
    document.getElementById('whiteCount').textContent = String(w);
    document.getElementById('blackCount').textContent = String(b);
    document.getElementById('btnUndo').disabled = undoStack.length === 0 || turn !== 1 || gameOver;
    const hintBtn = document.getElementById('btnHint');
    if (hintBtn) hintBtn.disabled = turn !== 1 || gameOver;
    const statsChip = document.getElementById('statsChip');
    if (statsChip) statsChip.textContent = `${stats.wins} uzvaras`;

    playerPill.classList.toggle('active-turn', turn === 1 && !gameOver);
    aiPill.classList.toggle('active-turn', turn === -1 && !gameOver);

    turnBanner.classList.remove('must-capture', 'ai-thinking');
    if (gameOver) return;

    if (turn === 1) {
      const mustCap = legalMoves.some(m => m.isCapture);
      if (activeChainMoves) {
        turnBanner.textContent = 'Turpini sist!';
        turnBanner.classList.add('must-capture');
      } else if (mustCap) {
        turnBanner.textContent = 'Tavs gājiens · Jāsit!';
        turnBanner.classList.add('must-capture');
      } else {
        turnBanner.textContent = 'Tavs gājiens';
      }
    } else {
      turnBanner.textContent = 'AI domā...';
      turnBanner.classList.add('ai-thinking');
    }
  }

  function renderBoard() {
    const legalMoves = gameOver ? [] : (activeChainMoves || (turn === 1 ? getAllLegalMoves(board, 1) : []));
    updateStatusUI(legalMoves);

    // Atrodam, kurus kauliņus spēlētājs drīkst kustināt un kuriem ir obligātais sitiens
    const movableFrom = new Set(legalMoves.map(m => `${m.fromR},${m.fromC}`));
    const mustJumpFrom = new Set(legalMoves.filter(m => m.isCapture).map(m => `${m.fromR},${m.fromC}`));

    // Atrodam atļautos mērķa lauciņus pašreiz izvēlētajam kauliņam
    const destMap = new Map();
    if (selectedPos && turn === 1 && !gameOver) {
      for (const m of legalMoves) {
        if (m.fromR === selectedPos.r && m.fromC === selectedPos.c) {
          const nextStep = m.steps[0];
          destMap.set(`${nextStep.r},${nextStep.c}`, m);
        }
      }
    }

    boardGrid.replaceChildren();

    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        const isDarkSq = (r + c) % 2 === 1;
        const sq = document.createElement('button');
        sq.type = 'button';
        sq.className = 'sq' + (isDarkSq ? ' dark' : '');
        sq.dataset.r = String(r);
        sq.dataset.c = String(c);
        sq.disabled = !isDarkSq;

        const key = `${r},${c}`;
        const piece = board[r][c];

        if (lastMoveHighlight &&
            ((lastMoveHighlight.fromR === r && lastMoveHighlight.fromC === c) ||
             (lastMoveHighlight.toR === r && lastMoveHighlight.toC === c))) {
          sq.classList.add('last-move');
        }

        if (selectedPos && selectedPos.r === r && selectedPos.c === c) {
          sq.classList.add('selected');
        }

        if (turn === 1 && !gameOver && mustJumpFrom.has(key) && !selectedPos) {
          sq.classList.add('must-jump');
        }

        if (hintMove && hintMove.fromR === r && hintMove.fromC === c) {
          sq.classList.add('hint-from');
        }
        if (hintMove && hintMove.steps && hintMove.steps[0].r === r && hintMove.steps[0].c === c) {
          sq.classList.add('hint-to');
        }

        if (destMap.has(key)) {
          const targetMove = destMap.get(key);
          sq.classList.add('valid-dest', 'clickable');
          if (targetMove.isCapture) sq.classList.add('valid-capture');
          sq.setAttribute('aria-label', `${targetMove.isCapture ? 'Sist uz' : 'Pārvietot uz'} ${coordName(r, c)}`);
          sq.addEventListener('click', () => handleDestinationClick(r, c, legalMoves));
        } else if (isDarkSq && turn === 1 && !gameOver && movableFrom.has(key)) {
          sq.classList.add('clickable');
          sq.setAttribute('aria-label', `${pieceLabel(piece)} uz ${coordName(r, c)}, izvēlēties`);
          sq.addEventListener('click', () => {
            if (activeChainMoves) return;
            selectedPos = { r, c };
            playTone(360, 'sine', 0.05, 0.08);
            haptic(8);
            renderBoard();
          });
        } else if (isDarkSq) {
          sq.setAttribute('aria-label', `${pieceLabel(piece)} uz ${coordName(r, c)}`);
          sq.addEventListener('click', () => {
            if (turn === 1 && !gameOver && mustJumpFrom.size > 0 && piece > 0) {
              showSnackbar('Obligātā sišana! Izvēlies iezīmēto kauliņu.');
              playTone(160, 'triangle', 0.06, 0.07);
            }
          });
        }

        if (c === 0) {
          const rk = document.createElement('span');
          rk.className = 'coord-rank';
          rk.setAttribute('aria-hidden', 'true');
          rk.textContent = String(SIZE - r);
          sq.appendChild(rk);
        }
        if (r === SIZE - 1) {
          const fl = document.createElement('span');
          fl.className = 'coord-file';
          fl.setAttribute('aria-hidden', 'true');
          fl.textContent = 'abcdefgh'[c];
          sq.appendChild(fl);
        }

        if (piece !== EMPTY) {
          const ch = document.createElement('div');
          ch.className = 'checker ' + (piece > 0 ? 'white' : 'black') + (isKing(piece) ? ' king' : '');
          sq.appendChild(ch);
        }

        boardGrid.appendChild(sq);
      }
    }
  }

  function handleDestinationClick(destR, destC, legalMoves) {
    if (!selectedPos || turn !== 1 || gameOver) return;

    // Pirms pirmā posma saglabājam stāvokli atsaukšanai
    if (!activeChainMoves) {
      undoStack.push({
        board: cloneBoard(board),
        lastMoveHighlight: lastMoveHighlight ? { ...lastMoveHighlight } : null,
        moveCounter
      });
    }

    const matchingMoves = legalMoves.filter(
      m => m.fromR === selectedPos.r && m.fromC === selectedPos.c &&
           m.steps[0].r === destR && m.steps[0].c === destC
    );
    if (matchingMoves.length === 0) return;

    const chosenFirstStep = matchingMoves[0].steps[0];
    const origFromR = selectedPos.r;
    const origFromC = selectedPos.c;

    // Izpildām vienu soli uz priekšu
    hintMove = null;
    let piece = board[origFromR][origFromC];
    board[origFromR][origFromC] = EMPTY;
    if (chosenFirstStep.capR !== undefined) {
      board[chosenFirstStep.capR][chosenFirstStep.capC] = EMPTY;
      noProgressMoves = 0;
      playTone(520, 'triangle', 0.09, 0.14);
      haptic(14);
    } else {
      if (Math.abs(piece) === 1) noProgressMoves = 0;
      else noProgressMoves++;
      playTone(300, 'triangle', 0.06, 0.11);
      haptic(10);
    }

    if (piece === W_MAN && destR === 0) {
      piece = W_KING;
      playTone(660, 'sine', 0.14, 0.14);
    }
    board[destR][destC] = piece;
    lastMoveHighlight = { fromR: origFromR, fromC: origFromC, toR: destR, toC: destC };

    // Pārbaudām, vai šim pašam kauliņam turpinās vairākkārtējā sišana
    const continuations = matchingMoves
      .filter(m => m.steps.length > 1)
      .map(m => ({
        fromR: destR,
        fromC: destC,
        toR: m.toR,
        toC: m.toC,
        steps: m.steps.slice(1),
        isCapture: true
      }));

    if (continuations.length > 0) {
      selectedPos = { r: destR, c: destC };
      activeChainMoves = continuations;
      renderBoard();
      return;
    }

    // Spēlētāja gājiens pabeigts
    selectedPos = null;
    activeChainMoves = null;
    moveCounter++;

    if (checkEndOfGame(-1)) return;

    turn = -1;
    saveGameState();
    renderBoard();

    clearTimeout(aiTimer);
    aiTimer = setTimeout(executeAITurn, 420);
  }

  function executeAITurn() {
    if (gameOver || turn !== -1) return;
    const aiMove = chooseAIMove(board, difficulty);
    if (!aiMove) {
      finishGame('win');
      return;
    }

    // Animējam AI soļus secīgi (īpaši uzskatāmi, ja AI sit vairākus kauliņus pēc kārtas)
    let stepIdx = 0;
    let curR = aiMove.fromR;
    let curC = aiMove.fromC;

    function runAIStep() {
      if (gameOver) return;
      const st = aiMove.steps[stepIdx];
      let piece = board[curR][curC];
      board[curR][curC] = EMPTY;

      if (st.capR !== undefined) {
        board[st.capR][st.capC] = EMPTY;
        noProgressMoves = 0;
        playTone(220, 'triangle', 0.09, 0.13);
        haptic(12);
      } else {
        if (Math.abs(piece) === 1) noProgressMoves = 0;
        else noProgressMoves++;
        playTone(260, 'sine', 0.06, 0.1);
      }

      if (piece === B_MAN && st.r === SIZE - 1) piece = B_KING;
      board[st.r][st.c] = piece;
      lastMoveHighlight = { fromR: curR, fromC: curC, toR: st.r, toC: st.c };

      curR = st.r;
      curC = st.c;
      stepIdx++;

      if (stepIdx < aiMove.steps.length) {
        renderBoard();
        aiTimer = setTimeout(runAIStep, 320);
      } else {
        if (checkEndOfGame(1)) return;
        turn = 1;
        saveGameState();
        // Ja spēlētājam ir tikai viens kauliņš ar obligāto sitienu, automātiski to iezīmējam ērtībai
        const nextLegal = getAllLegalMoves(board, 1);
        const uniqueFrom = new Set(nextLegal.map(m => `${m.fromR},${m.fromC}`));
        if (uniqueFrom.size === 1) {
          const [fr, fc] = [...uniqueFrom][0].split(',').map(Number);
          selectedPos = { r: fr, c: fc };
        }
        renderBoard();
      }
    }

    runAIStep();
  }

  function checkEndOfGame(nextSide) {
    const { w, b } = countPieces();
    if (b === 0) {
      finishGame('win');
      return true;
    }
    if (w === 0) {
      finishGame('loss');
      return true;
    }
    if (noProgressMoves >= 30) {
      finishGame('draw');
      return true;
    }
    const nextMoves = getAllLegalMoves(board, nextSide);
    if (nextMoves.length === 0) {
      finishGame(nextSide === -1 ? 'win' : 'loss');
      return true;
    }
    return false;
  }

  function finishGame(outcome) {
    gameOver = true;
    turn = 1;
    selectedPos = null;
    activeChainMoves = null;
    hintMove = null;
    SK.remove('dambrete_saved_game');
    renderBoard();

    const playerWon = outcome === 'win';
    const isDraw = outcome === 'draw';
    stats.played++;
    if (playerWon) stats.wins++;
    SK.setJSON('dambrete_stats', stats);
    updateStatusUI([]);

    const diffNames = { easy: 'Viegls', medium: 'Vidējs', hard: 'Grūts' };
    document.getElementById('endBadge').textContent = playerWon ? '🏆' : (isDraw ? '🤝' : '🤖');
    document.getElementById('endModalTitle').textContent = playerWon ? 'Uzvara!' : (isDraw ? 'Neizšķirts!' : 'AI uzvarēja');
    turnBanner.textContent = playerWon ? 'Uzvara!' : (isDraw ? 'Neizšķirts' : 'Spēle beigusies');
    document.getElementById('endSubtitle').textContent = playerWon
      ? `Tu pārspēji AI (${diffNames[difficulty]}) ${moveCounter} gājienos.`
      : (isDraw
        ? `30 gājieni bez izmaiņām — partija noslēdzās neizšķirti.`
        : `AI (${diffNames[difficulty]}) uzvarēja ${moveCounter} gājienos.`);
    document.getElementById('endStatsSummary').textContent = `Uzvaras pret AI: ${stats.wins} · Spēles: ${stats.played}`;

    if (playerWon) {
      haptic(25);
      playTone(523, 'triangle', 0.12, 0.15);
      setTimeout(() => playTone(659, 'triangle', 0.12, 0.15), 110);
      setTimeout(() => playTone(784, 'triangle', 0.24, 0.18), 220);
    } else {
      haptic(15);
      playTone(300, 'sawtooth', 0.15, 0.1);
      setTimeout(() => playTone(220, 'sawtooth', 0.25, 0.1), 150);
    }

    if (typeof endDialog.showModal === 'function' && !endDialog.open) {
      try { history.pushState({ modalId: 'endDialog' }, ''); } catch (e) {}
      endDialog.showModal();
    } else {
      endDialog.setAttribute('open', '');
    }
  }

  function startNewGame() {
    clearTimeout(aiTimer);
    board = createInitialBoard();
    turn = 1;
    selectedPos = null;
    activeChainMoves = null;
    lastMoveHighlight = null;
    hintMove = null;
    undoStack = [];
    moveCounter = 0;
    noProgressMoves = 0;
    gameOver = false;
    SK.remove('dambrete_saved_game');
    renderBoard();
  }

  /* ---------- Notikumu apstrāde ---------- */
  document.getElementById('btnUndo').addEventListener('click', () => {
    if (undoStack.length === 0 || turn !== 1 || gameOver) return;
    const prev = undoStack.pop();
    board = prev.board;
    lastMoveHighlight = prev.lastMoveHighlight;
    moveCounter = prev.moveCounter;
    selectedPos = null;
    activeChainMoves = null;
    playTone(250, 'triangle', 0.06, 0.1);
    haptic(8);
    renderBoard();
    showSnackbar('Pēdējais gājiens atsaukts');
  });

  document.getElementById('btnReset').addEventListener('click', () => {
    haptic(10);
    startNewGame();
    showSnackbar('Jauna spēle sākta');
  });

  document.getElementById('btnPlayAgain').addEventListener('click', () => {
    if (endDialog.open && typeof endDialog.close === 'function') endDialog.close();
    else endDialog.removeAttribute('open');
    startNewGame();
  });

  endDialog.addEventListener('click', (e) => {
    if (e.target === endDialog && typeof endDialog.close === 'function') endDialog.close();
  });

  endDialog.addEventListener('close', () => {
    if (history.state && history.state.modalId === 'endDialog') {
      try { history.back(); } catch (e) {}
    }
  });

  window.addEventListener('popstate', () => {
    if (endDialog.open) endDialog.close();
  });

  // AI grūtības pogas
  const segBtns = document.querySelectorAll('.seg-btn');
  function syncDiffUI() {
    segBtns.forEach((btn) => {
      const active = btn.dataset.diff === difficulty;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
  }
  syncDiffUI();

  segBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextDiff = btn.dataset.diff;
      if (!nextDiff || nextDiff === difficulty) return;
      difficulty = nextDiff;
      SK.set('dambrete_diff', difficulty);
      syncDiffUI();
      haptic(10);
      startNewGame();
      const labels = { easy: 'Viegls', medium: 'Vidējs', hard: 'Grūts' };
      showSnackbar(`AI grūtība: ${labels[difficulty]}`);
    });
  });

  // Skaņas un tēmas pārslēgšana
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


  const btnHint = document.getElementById('btnHint');
  if (btnHint) {
    btnHint.addEventListener('click', () => {
      if (turn !== 1 || gameOver) return;
      const suggested = choosePlayerHint(board);
      if (suggested) {
        hintMove = suggested;
        selectedPos = { r: suggested.fromR, c: suggested.fromC };
        playTone(460, 'sine', 0.1, 0.12);
        haptic(12);
        renderBoard();
        showSnackbar(`Ieteikums: ${coordName(suggested.fromR, suggested.fromC)} → ${coordName(suggested.steps[0].r, suggested.steps[0].c)}`);
      }
    });
  }

  // Tastatūras bultiņu navigācija starp lauciņiem (Accessibility)
  boardGrid.addEventListener('keydown', (e) => {
    const active = document.activeElement;
    if (!active || !active.classList.contains('sq')) return;
    const r = Number(active.dataset.r);
    const c = Number(active.dataset.c);
    const deltas = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
    if (!deltas[e.key]) return;
    e.preventDefault();
    const [dr, dc] = deltas[e.key];
    let nr = r + dr, nc = c + dc;
    while (inBounds(nr, nc)) {
      if ((nr + nc) % 2 === 1) {
        const nextBtn = boardGrid.querySelector(`.sq[data-r="${nr}"][data-c="${nc}"]`);
        if (nextBtn) nextBtn.focus();
        break;
      }
      nr += dr;
      nc += dc;
    }
  });

  if (tryRestoreSavedGame()) {
    syncDiffUI();
    renderBoard();
    showSnackbar('Turpini iepriekš iesākto partiju');
  } else {
    startNewGame();
  }
})();
