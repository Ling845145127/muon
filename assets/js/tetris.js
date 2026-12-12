/* =========================================================
   桌面上的「俄羅斯方塊」tetris.js
   - 方向鍵 ← → 移動、↑ 旋轉、↓ 加速、空白鍵直接落下、P 暫停
   - 只有這個視窗在最上層時才吃鍵盤；切到別的視窗會自動暫停
   - 最高分：一開始是 Marks 留下的（tetris-data.js），玩家打破就換成玩家的（localStorage muon-tetris-best）
   - 音效都用 MuonAudio.blip 即時合成（移動、旋轉、落地、消行、升級、開始、暫停、結束）
   ========================================================= */

function renderTetris(container) {
    const COLS = 10, ROWS = 20, CELL = 18;
    const STORE = 'muon-tetris-best';

    // 七種方塊（顏色只用全站的青綠／灰／紅色系）
    const SHAPES = {
        I: { c: '#7fe0d6', m: [[0,0,0,0],[1,1,1,1],[0,0,0,0],[0,0,0,0]] },
        O: { c: '#c8d0d2', m: [[1,1],[1,1]] },
        T: { c: '#3fbfae', m: [[0,1,0],[1,1,1],[0,0,0]] },
        S: { c: '#2a8a7e', m: [[0,1,1],[1,1,0],[0,0,0]] },
        Z: { c: '#d0605a', m: [[1,1,0],[0,1,1],[0,0,0]] },
        J: { c: '#8a9497', m: [[1,0,0],[1,1,1],[0,0,0]] },
        L: { c: '#1d5f58', m: [[0,0,1],[1,1,1],[0,0,0]] },
    };

    const sound = (name, arg) => {
        if (typeof MuonAudio !== 'undefined' && typeof MuonAudio[name] === 'function') MuonAudio[name](arg);
    };
    const blip = (freq, o) => {
        if (typeof MuonAudio !== 'undefined' && MuonAudio.blip) MuonAudio.blip(freq, o);
    };
    // 一串音（arpeggio）：notes＝音高陣列，gap＝間隔秒數
    const notes = (list, o = {}, gap = 0.07) => list.forEach((f, i) => blip(f, { ...o, delay: i * gap }));

    const SFX = {
        move:    () => blip(196, { type: 'square', vol: 0.025, len: 0.035 }),
        rotate:  () => blip(330, { type: 'triangle', vol: 0.06, len: 0.07, to: 440 }),
        blocked: () => blip(98,  { type: 'square', vol: 0.03, len: 0.05 }),
        soft:    () => blip(130, { type: 'triangle', vol: 0.025, len: 0.03 }),
        land:    () => { blip(110, { type: 'sine', vol: 0.18, len: 0.14, to: 55 }); blip(220, { type: 'square', vol: 0.02, len: 0.03 }); },
        drop:    () => { blip(880, { type: 'triangle', vol: 0.05, len: 0.09, to: 160 }); blip(90, { type: 'sine', vol: 0.25, len: 0.18, delay: 0.06, to: 45 }); },
        clear:   n => {
            const scale = [523, 659, 784, 1047, 1319];
            notes(scale.slice(0, n + 1), { type: 'triangle', vol: 0.08, len: 0.14 }, 0.06);
            if (n === 4) notes([1568, 2093], { type: 'square', vol: 0.03, len: 0.2 }, 0.08);   // 一次四行：多一段亮的
        },
        level:   () => notes([392, 523, 659, 784], { type: 'square', vol: 0.04, len: 0.1 }, 0.08),
        start:   () => notes([262, 392, 523], { type: 'triangle', vol: 0.08, len: 0.12 }, 0.09),
        pause:   () => notes([523, 392], { type: 'triangle', vol: 0.06, len: 0.1 }, 0.08),
        resume:  () => notes([392, 523], { type: 'triangle', vol: 0.06, len: 0.1 }, 0.08),
        over:    () => { notes([392, 370, 349, 330, 294, 262, 196], { type: 'triangle', vol: 0.08, len: 0.18 }, 0.13); sound('glitch', 0.4); },
        record:  () => notes([523, 659, 784, 1047, 784, 1047], { type: 'square', vol: 0.04, len: 0.12 }, 0.09),
    };
    const make = (tag, cls, text) => {
        const e = document.createElement(tag);
        if (cls) e.className = cls;
        if (text !== undefined) e.textContent = text;
        return e;
    };

    /* ---------- 畫面 ---------- */
    const app = make('div', 'tet-app');
    const boardWrap = make('div', 'tet-board');
    const canvas = make('canvas', 'tet-canvas');
    canvas.width = COLS * CELL;
    canvas.height = ROWS * CELL;
    const overlay = make('div', 'tet-overlay');
    boardWrap.append(canvas, overlay);

    const side = make('div', 'tet-side');
    const stat = (label) => {
        const box = make('div', 'tet-stat');
        const num = make('span', 'tet-num', '0');
        box.append(make('span', 'tet-label', label), num);
        side.appendChild(box);
        return num;
    };
    const scoreEl = stat('分數');
    const bestEl = stat('最高分');
    const linesEl = stat('行數');
    const levelEl = stat('等級');
    const nextBox = make('div', 'tet-stat');
    const nextCanvas = make('canvas', 'tet-next');
    nextCanvas.width = 4 * CELL;
    nextCanvas.height = 3 * CELL;
    nextBox.append(make('span', 'tet-label', '下一個'), nextCanvas);
    side.appendChild(nextBox);

    app.append(boardWrap, side);
    container.appendChild(app);

    const ctx = canvas.getContext('2d');
    const nctx = nextCanvas.getContext('2d');

    /* ---------- 最高分 ---------- */
    function myBest() {
        try { return Number(localStorage.getItem(STORE)) || 0; } catch (e) { return 0; }
    }
    const best = () => Math.max(TETRIS_DATA.best || 0, myBest());

    /* ---------- 遊戲狀態 ---------- */
    let grid, piece, next, bag, score, lines, level, dropTimer, mode = 'title';
    let last = 0, raf = 0;

    function newBag() {
        const keys = Object.keys(SHAPES);
        for (let i = keys.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [keys[i], keys[j]] = [keys[j], keys[i]];
        }
        return keys;
    }
    function take() {
        if (!bag.length) bag = newBag();
        const k = bag.pop();
        return { k, c: SHAPES[k].c, m: SHAPES[k].m.map(r => [...r]), x: 0, y: 0 };
    }
    function spawn() {
        piece = next || take();
        next = take();
        piece.x = Math.floor((COLS - piece.m[0].length) / 2);
        piece.y = piece.k === 'I' ? -1 : 0;
        if (collides(piece.m, piece.x, piece.y)) gameOver();
    }
    function reset() {
        grid = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
        bag = [];
        next = null;
        score = 0; lines = 0; level = 0; dropTimer = 0;
        spawn();
        updateStats();
    }
    const interval = () => Math.max(80, 800 * Math.pow(0.85, level));

    function collides(m, x, y) {
        for (let r = 0; r < m.length; r++) {
            for (let c = 0; c < m[r].length; c++) {
                if (!m[r][c]) continue;
                const gx = x + c, gy = y + r;
                if (gx < 0 || gx >= COLS || gy >= ROWS) return true;
                if (gy >= 0 && grid[gy][gx]) return true;
            }
        }
        return false;
    }
    function rotate(m) {
        const n = m.length;
        return m.map((row, r) => row.map((_, c) => m[n - 1 - c][r]));
    }

    function move(dx) {
        if (!collides(piece.m, piece.x + dx, piece.y)) { piece.x += dx; SFX.move(); }
        else SFX.blocked();
    }
    function turn() {
        const m = rotate(piece.m);
        for (const kick of [0, -1, 1, -2, 2]) {        // 靠牆時往旁邊推一點再試
            if (!collides(m, piece.x + kick, piece.y)) {
                piece.m = m;
                piece.x += kick;
                SFX.rotate();
                return;
            }
        }
        SFX.blocked();
    }
    function softDrop() {
        if (!collides(piece.m, piece.x, piece.y + 1)) { piece.y++; score += 1; updateStats(); SFX.soft(); }
        else lock();
        dropTimer = 0;
    }
    function hardDrop() {
        let n = 0;
        while (!collides(piece.m, piece.x, piece.y + 1)) { piece.y++; n++; }
        score += n * 2;
        lock(true);
    }

    function lock(dropped = false) {
        piece.m.forEach((row, r) => row.forEach((v, c) => {
            if (v && piece.y + r >= 0) grid[piece.y + r][piece.x + c] = piece.c;
        }));
        // 消行
        let cleared = 0;
        for (let r = ROWS - 1; r >= 0; r--) {
            if (grid[r].every(Boolean)) {
                grid.splice(r, 1);
                grid.unshift(Array(COLS).fill(null));
                cleared++;
                r++;
            }
        }
        if (dropped) SFX.drop(); else SFX.land();
        if (cleared) {
            score += [0, 100, 300, 500, 800][cleared] * (level + 1);
            lines += cleared;
            const before = level;
            level = Math.floor(lines / 10);
            SFX.clear(cleared);
            if (level > before) setTimeout(SFX.level, 420);
        }
        updateStats();
        if (mode === 'play') spawn();
    }

    function updateStats() {
        scoreEl.textContent = score;
        bestEl.textContent = Math.max(best(), score);
        bestEl.classList.toggle('new', score > best());
        linesEl.textContent = lines;
        levelEl.textContent = level + 1;
    }

    /* ---------- 畫圖 ---------- */
    // 一格：像素風，左上亮、右下暗
    function cell(g, x, y, color, size = CELL) {
        g.fillStyle = color;
        g.fillRect(x, y, size, size);
        g.fillStyle = 'rgba(255,255,255,.22)';
        g.fillRect(x, y, size, 2);
        g.fillRect(x, y, 2, size);
        g.fillStyle = 'rgba(0,0,0,.35)';
        g.fillRect(x, y + size - 2, size, 2);
        g.fillRect(x + size - 2, y, 2, size);
    }

    function draw() {
        ctx.fillStyle = '#010303';                      // 遊戲區：比視窗背景暗很多，一眼分得出來
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        // 格線
        ctx.fillStyle = 'rgba(63,191,174,.1)';
        for (let x = 1; x < COLS; x++) ctx.fillRect(x * CELL, 0, 1, canvas.height);
        for (let y = 1; y < ROWS; y++) ctx.fillRect(0, y * CELL, canvas.width, 1);

        grid.forEach((row, r) => row.forEach((v, c) => { if (v) cell(ctx, c * CELL, r * CELL, v); }));

        if (piece && mode !== 'title') {
            // 落點預覽（虛線框）
            let gy = piece.y;
            while (!collides(piece.m, piece.x, gy + 1)) gy++;
            ctx.strokeStyle = 'rgba(200,208,210,.25)';
            ctx.lineWidth = 1;
            piece.m.forEach((row, r) => row.forEach((v, c) => {
                if (v && gy + r >= 0) ctx.strokeRect((piece.x + c) * CELL + 1.5, (gy + r) * CELL + 1.5, CELL - 3, CELL - 3);
            }));
            piece.m.forEach((row, r) => row.forEach((v, c) => {
                if (v && piece.y + r >= 0) cell(ctx, (piece.x + c) * CELL, (piece.y + r) * CELL, piece.c);
            }));
        }

        // 下一個
        nctx.clearRect(0, 0, nextCanvas.width, nextCanvas.height);
        if (next && mode !== 'title') {
            const m = next.m.filter(row => row.some(Boolean));
            const w = m[0].length * CELL, h = m.length * CELL;
            const ox = (nextCanvas.width - w) / 2, oy = (nextCanvas.height - h) / 2;
            m.forEach((row, r) => row.forEach((v, c) => { if (v) cell(nctx, ox + c * CELL, oy + r * CELL, next.c); }));
        }
    }

    /* ---------- 主迴圈 ---------- */
    function frame(now) {
        if (!canvas.isConnected) return;               // 視窗關掉就停
        const dt = last ? now - last : 0;
        last = now;
        if (mode === 'play') {
            dropTimer += dt;
            if (dropTimer >= interval()) {
                dropTimer = 0;
                if (!collides(piece.m, piece.x, piece.y + 1)) piece.y++;
                else lock();
            }
        }
        draw();
        raf = requestAnimationFrame(frame);
    }

    /* ---------- 開始／暫停／結束畫面 ---------- */
    function showOverlay(lines, buttonText) {
        overlay.innerHTML = '';
        overlay.hidden = false;
        lines.forEach(([text, cls]) => overlay.appendChild(make('p', cls || '', text)));
        if (buttonText) {
            const b = make('button', 'tet-btn', buttonText);
            b.type = 'button';
            b.addEventListener('click', e => { e.stopPropagation(); start(); });
            overlay.appendChild(b);
        }
    }

    function title() {
        mode = 'title';
        showOverlay([
            ['俄羅斯方塊', 'tet-title'],
            [`上次遊玩：${TETRIS_DATA.lastPlayed}`, 'tet-dim'],
            ['← → 移動　↑ 旋轉　↓ 加速', 'tet-dim'],
            ['空白鍵 落下　P 暫停', 'tet-dim'],
        ], '開始');
    }

    function start() {
        reset();
        mode = 'play';
        overlay.hidden = true;
        SFX.start();
        app.focus();
    }

    function pause(on) {
        if (on && mode === 'play') {
            mode = 'pause';
            SFX.pause();
            showOverlay([['暫停', 'tet-title'], ['按 P 繼續', 'tet-dim']]);
        } else if (!on && mode === 'pause') {
            mode = 'play';
            overlay.hidden = true;
            last = 0;
            SFX.resume();
        }
    }

    function gameOver() {
        mode = 'over';
        const record = score > best();
        if (record) {
            try { localStorage.setItem(STORE, String(score)); } catch (e) { /* 忽略 */ }
            SFX.record();
        } else {
            SFX.over();
        }
        updateStats();
        showOverlay([
            ['GAME OVER', 'tet-title warn'],
            [`分數 ${score}`, ''],
            [record ? '新紀錄。' : '', 'tet-dim'],
        ], '再玩一次');
    }

    /* ---------- 鍵盤：只有這個視窗在最上層時才有反應 ---------- */
    app.tabIndex = 0;
    const isActive = () => {
        const win = app.closest('.window');
        return win && win.classList.contains('active');
    };
    function onKey(e) {
        if (!app.isConnected) { document.removeEventListener('keydown', onKey); return; }
        if (!isActive()) return;
        const tag = (e.target.tagName || '').toLowerCase();
        if (tag === 'input' || tag === 'textarea') return;
        const k = e.key;
        if ((mode === 'title' || mode === 'over') && (k === 'Enter' || k === ' ')) { e.preventDefault(); start(); return; }
        if (k === 'p' || k === 'P') { pause(mode === 'play'); return; }
        if (mode !== 'play') return;
        if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '].includes(k)) e.preventDefault();
        if (k === 'ArrowLeft') move(-1);
        else if (k === 'ArrowRight') move(1);
        else if (k === 'ArrowUp') turn();
        else if (k === 'ArrowDown') softDrop();
        else if (k === ' ') hardDrop();
    }
    document.addEventListener('keydown', onKey);

    // 切到別的視窗 → 自動暫停
    setTimeout(() => {
        const win = app.closest('.window');
        if (!win) return;
        new MutationObserver(() => {
            if (!win.classList.contains('active')) pause(true);
        }).observe(win, { attributes: true, attributeFilter: ['class'] });
    }, 0);

    reset();
    title();
    raf = requestAnimationFrame(frame);
}
