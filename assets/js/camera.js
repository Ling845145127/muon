/* =========================================================
   桌面上的「監視器」camera.js
   - 左邊鏡頭清單，右邊畫面（240×135 低解析度光線投射＋Bayer 點陣抖色，約 12fps）
   - CAM-B6 觀景走廊（氣氛）、CAM-E1 補給港（線索：讀卡機上的卡）可以看，其他離線
   - 畫面跟著配電變：B 照明關掉 → B6 變暗；E 區斷電 → 港口全黑；
     E 照明 → 看得到卡；逃生系統通電 → 讀卡機紅燈；撤離模式 → 紅色警示燈
   - 放大：滾輪（對準滑鼠的位置）或 ＋／－ 按鈕；放大後可以拖曳移動
     放大是真的把鏡頭拉近重新算圖，不是把圖片放大，所以卡上的字放大才看得清楚
   - 鏡頭清單、文字在 CAMERA_DATA（這個檔案最上面）
   ========================================================= */

const CAMERA_DATA = [
    { id: 'B6', name: 'CAM-B6', place: 'B 觀景走廊', scene: 'b6' },
    { id: 'E1', name: 'CAM-E1', place: 'E 補給港',   scene: 'e1' },
    { id: 'A1', name: 'CAM-A1', place: 'A 餐廳' },
    { id: 'C1', name: 'CAM-C1', place: 'C 研究艙' },
    { id: 'D2', name: 'CAM-D2', place: 'D 配電室' },
    { id: 'M1', name: 'CAM-M1', place: '無音區' },
];
const CAMERA_TEXT = {
    offline: '離線（電力不足）',
    sealed: '封鎖', noPower: '斷電', normal: '正常', evac: '撤離中',
    date: '2009/11/17',
};

function renderCameras(container) {
    const W = 240, H = 135;
    const make = (tag, cls, text) => {
        const e = document.createElement(tag);
        if (cls) e.className = cls;
        if (text !== undefined) e.textContent = text;
        return e;
    };
    const sound = (name, arg) => {
        if (typeof MuonAudio !== 'undefined' && typeof MuonAudio[name] === 'function') MuonAudio[name](arg);
    };

    /* ---------- 版面 ---------- */
    const app = make('div', 'cam-app');
    const side = make('div', 'cam-list');
    const main = make('div', 'cam-main');
    const screen = make('div', 'cam-screen');
    const canvas = make('canvas', 'cam-canvas');
    canvas.width = W; canvas.height = H;
    const ovTL = make('div', 'cam-ov tl');
    const ovTR = make('div', 'cam-ov tr');
    ovTR.innerHTML = '<span class="cam-rec">●</span> REC';
    const ovBL = make('div', 'cam-ov bl');
    const ovBR = make('div', 'cam-ov br');
    const offline = make('div', 'cam-offline', CAMERA_TEXT.offline);
    screen.append(canvas, make('div', 'cam-scan'), ovTL, ovTR, ovBL, ovBR, offline);

    const bar = make('div', 'cam-bar');
    const zoomOut = make('button', 'cam-zoom', '－');
    const zoomIn = make('button', 'cam-zoom', '＋');
    zoomOut.type = zoomIn.type = 'button';
    zoomOut.setAttribute('aria-label', '縮小');
    zoomIn.setAttribute('aria-label', '放大');
    const zoomLabel = make('span', 'cam-zoom-label');
    bar.append(zoomOut, zoomLabel, zoomIn);
    main.append(screen, bar);
    app.append(side, main);
    container.appendChild(app);

    const ctx = canvas.getContext('2d');
    const img = ctx.createImageData(W, H);
    const lum = new Float32Array(W * H);
    const pal = new Uint8Array(W * H);          // 0 灰、1 青綠、2 紅

    /* ---------- 配電狀態 ---------- */
    function powerState() {
        const saved = MuonProgress.get('power') || {};
        const s = {};
        POWER_SWITCHES.forEach(sw => { s[sw.id] = sw.id in saved ? saved[sw.id] : sw.on; });
        return s;
    }

    /* ---------- 鏡頭清單 ---------- */
    let current = CAMERA_DATA[0];
    let zoom = 1, cx = 0, cy = 0;                // 放大倍率、畫面中心（-1～1）

    function renderList() {
        side.innerHTML = '';
        CAMERA_DATA.forEach(c => {
            const b = make('button', 'cam-item' + (c === current ? ' active' : '') + (c.scene ? '' : ' off'));
            b.type = 'button';
            b.append(make('span', 'cam-item-name', c.name), make('span', 'cam-item-place', c.place));
            b.addEventListener('click', () => {
                if (c === current) return;
                current = c;
                zoom = 1; cx = cy = 0;
                sound('glitch', 0.15);
                renderList();
                updateOverlay();
            });
            side.appendChild(b);
        });
    }

    function status() {
        if (current.id === 'B6') return { text: CAMERA_TEXT.sealed, warn: false };
        if (current.id === 'E1') {
            const p = powerState();
            if (MuonEvac.state() === 'on') return { text: CAMERA_TEXT.evac, warn: true };
            if (!p['e-light'] && !p['e-gate'] && !p['e-evac']) return { text: CAMERA_TEXT.noPower, warn: true };
            return { text: CAMERA_TEXT.normal, warn: false };
        }
        return { text: '', warn: false };
    }

    function updateOverlay() {
        ovTL.textContent = `${current.name}　${current.place}`;
        const st = status();
        ovBR.innerHTML = '';
        ovBR.append(`ZOOM ×${zoom.toFixed(1)}`);
        if (st.text) {
            ovBR.append('　｜　區域狀態：');
            ovBR.appendChild(make('span', st.warn ? 'warn-text' : '', st.text));
        }
        zoomLabel.textContent = `×${zoom.toFixed(1)}`;
        offline.hidden = !!current.scene;
        screen.classList.toggle('is-off', !current.scene);
        zoomOut.disabled = !current.scene || zoom <= 1;
        zoomIn.disabled = !current.scene || zoom >= 8;
    }

    function clock() {
        const n = new Date();
        const p = v => String(v).padStart(2, '0');
        ovBL.textContent = `${CAMERA_TEXT.date}　${p(n.getHours())}:${p(n.getMinutes())}:${p(n.getSeconds())}`;
    }

    /* ---------- 放大 ---------- */
    function clampCenter() {
        const m = 1 - 1 / zoom;
        cx = Math.max(-m, Math.min(m, cx));
        cy = Math.max(-m, Math.min(m, cy));
    }
    function setZoom(z, fx = null, fy = null) {
        if (!current.scene) return;
        const old = zoom;
        zoom = Math.max(1, Math.min(8, z));
        // 對準滑鼠的位置放大：那一點在畫面上不動
        if (fx !== null) {
            cx += fx / old - fx / zoom;
            cy += fy / old - fy / zoom;
        }
        clampCenter();
        if (zoom !== old) sound('blip', zoom > old ? 520 : 390);
        updateOverlay();
    }
    const screenPos = e => {
        const r = canvas.getBoundingClientRect();
        return [((e.clientX - r.left) / r.width) * 2 - 1, ((e.clientY - r.top) / r.height) * 2 - 1];
    };
    screen.addEventListener('wheel', e => {
        if (!current.scene) return;
        e.preventDefault();
        const [fx, fy] = screenPos(e);
        setZoom(zoom * (e.deltaY < 0 ? 1.25 : 0.8), fx, fy);
    }, { passive: false });
    zoomIn.addEventListener('click', () => setZoom(zoom * 1.5));
    zoomOut.addEventListener('click', () => setZoom(zoom / 1.5));
    // 放大後拖曳移動
    let drag = null;
    screen.addEventListener('pointerdown', e => {
        if (zoom <= 1) return;
        drag = { x: e.clientX, y: e.clientY, cx, cy };
        screen.setPointerCapture(e.pointerId);
        screen.classList.add('dragging');
    });
    screen.addEventListener('pointermove', e => {
        if (!drag) return;
        const r = canvas.getBoundingClientRect();
        cx = drag.cx - (e.clientX - drag.x) / r.width * 2 / zoom;
        cy = drag.cy - (e.clientY - drag.y) / r.height * 2 / zoom;
        clampCenter();
    });
    const endDrag = () => { drag = null; screen.classList.remove('dragging'); };
    screen.addEventListener('pointerup', endDrag);
    screen.addEventListener('pointercancel', endDrag);

    /* ---------- 光線投射的小工具 ---------- */
    const BY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + 0.5) / 16);
    const PAL = [
        [[5, 7, 8], [20, 26, 27], [48, 58, 60], [111, 122, 125], [205, 212, 214]],   // 灰
        [[5, 7, 8], [10, 38, 36], [29, 95, 88], [63, 191, 174], [127, 224, 214]],    // 青綠
        [[5, 7, 8], [40, 14, 13], [95, 36, 34], [208, 96, 90], [240, 165, 160]],     // 紅
    ];
    const nrm = v => { const l = Math.hypot(v[0], v[1], v[2]); return [v[0] / l, v[1] / l, v[2] / l]; };
    function basis(fwd) {
        const f = nrm(fwd), r = nrm([f[2], 0, -f[0]]);
        return { f, r, u: [f[1] * r[2] - f[2] * r[1], f[2] * r[0] - f[0] * r[2], f[0] * r[1] - f[1] * r[0]] };
    }
    const hash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5; return s - Math.floor(s); };

    // 每個畫素的視線方向（考慮放大和中心點）
    function rays(cam, fn) {
        const { f, r, u } = cam.b, FX = 0.95 / zoom, FY = 0.95 * H / W / zoom;
        for (let j = 0; j < H; j++) {
            const py = -(cy + (2 * j / H - 1) / zoom) * zoom;   // 換回 -1～1 再乘回去（下面統一除 zoom）
            for (let i = 0; i < W; i++) {
                const px = (cx + (2 * i / W - 1) / zoom) * zoom;
                const d = nrm([f[0] + px * FX * r[0] + py * FY * u[0], f[1] + px * FX * r[1] + py * FY * u[1], f[2] + px * FX * r[2] + py * FY * u[2]]);
                fn(j * W + i, d);
            }
        }
    }

    /* ---------- CAM-B6：觀景走廊（海底隧道） ---------- */
    const B6 = { o: [0.85, 2.05, -0.6], b: basis([-0.09, -0.2, 1]), WD: 1.7, ZE: 19 };
    function renderB6(ts, p) {
        const { o, WD, ZE } = B6;
        const lightsOn = !!p['b-light'];
        const lightOn = [];
        for (let k = 0; k < 7; k++) {
            let on = lightsOn ? 1 : 0;
            if (k === 2 && on) on = (Math.sin(ts * 11) + Math.sin(ts * 4.3) > 0.5) ? 1 : 0.05;   // 日光燈不規則地閃
            if (k === 4) on = 0;                                                                  // 壞掉的一支
            lightOn.push(on);
        }
        const TOP = 1 + WD;
        rays(B6, (id, d) => {
            let best = 1e9, kind = 0;
            if (d[1] < 0) { const t = -o[1] / d[1], xx = o[0] + t * d[0]; if (Math.abs(xx) <= WD && t < best) { best = t; kind = 1; } }
            if (d[0] !== 0) { const t = ((d[0] > 0 ? WD : -WD) - o[0]) / d[0], yy = o[1] + t * d[1]; if (t > 0 && yy >= 0 && yy <= 1 && t < best) { best = t; kind = 2; } }
            { const a = d[0] * d[0] + d[1] * d[1], b = 2 * (o[0] * d[0] + (o[1] - 1) * d[1]), c = o[0] * o[0] + (o[1] - 1) ** 2 - WD * WD, D = b * b - 4 * a * c;
              if (D > 0) { const t = (-b + Math.sqrt(D)) / (2 * a), yy = o[1] + t * d[1]; if (t > 0 && yy >= 1 && t < best) { best = t; kind = 3; } } }
            const te = (ZE - o[2]) / d[2]; if (te > 0 && te < best) { best = te; kind = 4; }
            const P = [o[0] + best * d[0], o[1] + best * d[1], o[2] + best * d[2]];
            const fz = ((P[2] % 3) + 3) % 3, seg = Math.floor(P[2] / 3);
            let alb = 0.3, glass = false, emit = 0;
            if (kind === 1) { alb = 0.2; if (fz < 0.05 || Math.abs(P[0]) > WD - 0.1) alb = 0.12; }
            else if (kind === 2 || kind === 3) {
                const pillar = fz < 0.38;
                const tube = kind === 3 && Math.abs(P[0]) < 0.12 && fz > 0.8 && fz < 2.3;
                const isGlass = !pillar && !tube && ((kind === 2 && P[1] > 0.32) || (kind === 3 && P[1] < TOP - 0.25));
                if (tube) { emit = (lightOn[seg] ?? 0) * 1.5; alb = 0.2; }
                else if (isGlass) {
                    glass = true;
                    let s = 0.1 + 0.05 * Math.sin(P[2] * 1.7 + ts * 0.6 + P[1] * 3) + 0.04 * Math.sin(P[1] * 9 - ts);
                    const hh = hash(Math.floor(P[2] * 5), Math.floor(P[1] * 7) + (P[0] > 0 ? 50 : 0));
                    if (hh > 0.985) s += 0.55 * (0.5 + 0.5 * Math.sin(ts * 2 + hh * 90));          // 生物螢光
                    // 6 號窗下緣的裂縫（左側第三段）
                    if (P[0] < 0 && seg === 2 && kind === 2) {
                        const dz = P[2] - 7.4;
                        if (Math.abs(dz) < 0.35 && Math.abs((P[1] - 0.4) - 0.5 * Math.abs(dz) + 0.03 * Math.sin(P[2] * 60)) < 0.018) s = 0.95;
                    }
                    alb = s;
                } else alb = pillar ? 0.38 : 0.3;
            } else if (kind === 4) {
                alb = 0.15;
                if (Math.abs(P[0]) < 0.8 && P[1] < 1.35) { alb = (p['a-light'] ? 0.6 : 0.08) + 0.05 * Math.sin(ts * 0.7); if (((P[1] * 12) | 0) % 2 === 0) alb = 0.2; }
            }
            let L;
            if (glass) L = alb;
            else if (emit > 0) L = emit;
            else {
                let li = 0.09;
                for (let k = 0; k < 7; k++) {
                    if (!lightOn[k]) continue;
                    const dx = P[0], dy = P[1] - (TOP - 0.1), dz = P[2] - (k * 3 + 1.55);
                    li += lightOn[k] * 1.15 / (1 + (dx * dx + dy * dy + dz * dz) * 0.7);
                }
                if (kind === 4 && alb > 0.5) li = 1;
                L = alb * li * 1.9;
            }
            L *= Math.exp(-best * 0.035);
            lum[id] = L; pal[id] = glass ? 1 : 0;
        });
    }

    /* ---------- CAM-E1：補給港（逃生艙、讀卡機） ---------- */
    // 房間 x -3～3、y 0～2.6、z -1～6.5；後牆 z=6.5 有逃生艙門、讀卡機、緊急出口標示
    const BACK = 6.5;
    const E1 = { o: [2.3, 2.25, 0], b: basis([-2.6, -1.05, 6.5]) };
    // 卡片表面（小貼圖）：放大才讀得到字
    const CARD_W = 72, CARD_H = 44;
    const cardTex = (() => {
        const c = document.createElement('canvas');
        c.width = CARD_W; c.height = CARD_H;
        const g = c.getContext('2d');
        g.fillStyle = '#e6eaeb'; g.fillRect(0, 0, CARD_W, CARD_H);
        g.fillStyle = '#1b2324'; g.fillRect(0, 0, CARD_W, 9);
        g.fillStyle = '#1b2324';
        g.font = 'bold 15px "Noto Sans TC", "Microsoft JhengHei", sans-serif';
        g.textBaseline = 'middle';
        g.fillText('維生部', 6, 23);
        g.font = '8px sans-serif';
        g.fillText('CLEMENTIA', 6, 36);
        g.fillRect(56, 16, 10, 14);
        const data = g.getImageData(0, 0, CARD_W, CARD_H).data;
        const t = new Float32Array(CARD_W * CARD_H);
        for (let i = 0; i < t.length; i++) t[i] = data[i * 4] / 255;
        return t;
    })();
    const CARD = { x0: 0.38, x1: 0.82, y0: 1.04, y1: 1.31 };

    function renderE1(ts, p) {
        const { o } = E1;
        const lights = !!p['e-light'], reader = !!p['e-evac'];
        const evac = MuonEvac.state() === 'on';
        const beacon = evac ? (0.5 + 0.5 * Math.sin(ts * 6)) : 0;          // 紅色警示燈一明一暗
        const tubes = [1.2, 3.4, 5.6];
        rays(E1, (id, d) => {
            let best = 1e9, kind = 0;
            const hit = (t, k) => { if (t > 0.01 && t < best) { best = t; kind = k; } };
            if (d[1] < 0) hit(-o[1] / d[1], 1);                    // 地板
            if (d[1] > 0) hit((2.6 - o[1]) / d[1], 2);             // 天花板
            if (d[2] > 0) hit((BACK - o[2]) / d[2], 3);            // 後牆
            if (d[0] < 0) hit((-3 - o[0]) / d[0], 4);              // 左牆
            if (d[0] > 0) hit((3 - o[0]) / d[0], 5);               // 右牆
            const P = [o[0] + best * d[0], o[1] + best * d[1], o[2] + best * d[2]];
            let alb = 0.25, emit = 0, palId = 0, red = 0;
            if (kind === 1) {
                alb = 0.18;
                if (P[2] > BACK - 1.6 && P[0] < 0 && ((Math.floor((P[0] + P[2]) * 2.5)) & 1)) alb = 0.32;   // 艙門前的警示斜紋
            } else if (kind === 2) {
                alb = 0.14;
                for (const tz of tubes) if (Math.abs(P[0]) < 0.1 && Math.abs(P[2] - tz) < 0.7) { emit = lights ? 1.5 : 0.04; }
            } else if (kind === 3) {
                alb = 0.27;
                // 逃生艙門
                if (P[0] > -2.3 && P[0] < -0.1 && P[1] < 2.15) {
                    const edge = P[0] < -2.18 || P[0] > -0.22 || P[1] > 2.03;
                    alb = edge ? 0.14 : 0.36;
                    const rx = P[0] + 1.2, ry = P[1] - 1.35;
                    if (rx * rx + ry * ry < 0.09) { alb = 0.08; palId = 1; }          // 圓窗
                    if (Math.abs(P[1] - 0.9) < 0.03) alb = 0.2;                       // 門把的橫槓
                }
                // 緊急出口標示（備用電池，永遠微亮）
                if (P[0] > -1.6 && P[0] < -0.8 && P[1] > 2.24 && P[1] < 2.44) { emit = 0.55; palId = 1; }
                // 紅色警示燈
                if (Math.abs(P[0] + 0.05) < 0.1 && Math.abs(P[1] - 2.35) < 0.08) { emit = evac ? 0.3 + 0.9 * beacon : 0.06; palId = 2; }
                // 讀卡機面板
                if (P[0] > 0.3 && P[0] < 0.9 && P[1] > 0.95 && P[1] < 1.66) {
                    alb = 0.42;
                    // 插著的卡
                    if (P[0] > CARD.x0 && P[0] < CARD.x1 && P[1] > CARD.y0 && P[1] < CARD.y1) {
                        const u = (P[0] - CARD.x0) / (CARD.x1 - CARD.x0), v = 1 - (P[1] - CARD.y0) / (CARD.y1 - CARD.y0);
                        alb = 0.95 * cardTex[Math.min(CARD_H - 1, (v * CARD_H) | 0) * CARD_W + Math.min(CARD_W - 1, (u * CARD_W) | 0)];
                    }
                    // 讀卡機的燈
                    if (P[0] > 0.54 && P[0] < 0.66 && P[1] > 1.5 && P[1] < 1.58) {
                        emit = reader ? 1.2 : 0.05; palId = 2;
                    }
                }
            } else if (kind === 4) {
                alb = 0.22;
                if (P[2] > 0.8 && P[2] < 4.8 && P[1] < 2.2) alb = ((P[1] * 5) | 0) % 2 ? 0.3 : 0.18;   // 對接閘門的橫紋
            } else if (kind === 5) alb = 0.22;

            let L;
            if (emit > 0) L = emit;
            else {
                let li = 0.025;
                if (lights) for (const tz of tubes) { const dx = P[0], dy = P[1] - 2.5, dz = P[2] - tz; li += 1.1 / (1 + (dx * dx + dy * dy + dz * dz) * 0.3); }
                // 緊急出口標示的微光
                { const dx = P[0] + 1.2, dy = P[1] - 2.3, dz = P[2] - (BACK - 0.1); li += 0.18 / (1 + (dx * dx + dy * dy + dz * dz) * 1.2); }
                // 讀卡機的紅燈照到卡
                if (reader) { const dx = P[0] - 0.6, dy = P[1] - 1.5, dz = P[2] - (BACK - 0.05); red += 0.35 / (1 + (dx * dx + dy * dy + dz * dz) * 25); }
                // 警示燈
                if (evac) { const dx = P[0] + 0.05, dy = P[1] - 2.3, dz = P[2] - (BACK - 0.2); red += beacon * 1.0 / (1 + (dx * dx + dy * dy + dz * dz) * 0.2); }
                L = alb * (li + red) * 2.1;
                if (red > li * 0.45 && red > 0.06) palId = 2;   // 紅光比較強的地方用紅色
            }
            L *= Math.exp(-best * 0.03);
            lum[id] = L; pal[id] = palId;
        });
    }

    /* ---------- 雜訊和輸出 ---------- */
    function output() {
        const q = img.data;
        // 小範圍錯位：偶爾一兩個小矩形橫向錯開幾格
        const blocks = [];
        if (Math.random() < 0.09) {
            const n = Math.random() < 0.3 ? 2 : 1;
            for (let b = 0; b < n; b++) blocks.push([Math.random() * W | 0, Math.random() * H | 0, 10 + Math.random() * 35 | 0, 2 + Math.random() * 5 | 0, (Math.random() * 8 - 4) | 0]);
        }
        for (let j = 0; j < H; j++) {
            for (let i = 0; i < W; i++) {
                let si = i;
                for (const [bx, by, bw, bh, sh] of blocks) if (i >= bx && i < bx + bw && j >= by && j < by + bh) si = Math.max(0, Math.min(W - 1, i + sh));
                const id = j * W + si;
                let L = lum[id] + (Math.random() - 0.5) * 0.08;
                L = L < 0 ? 0 : L > 1 ? 1 : L;
                let lv = Math.floor(L * 4 + BY[(j % 4) * 4 + (i % 4)]);
                lv = lv < 0 ? 0 : lv > 4 ? 4 : lv;
                const c = PAL[pal[id]][lv], k = (j * W + i) * 4;
                q[k] = c[0]; q[k + 1] = c[1]; q[k + 2] = c[2]; q[k + 3] = 255;
            }
        }
        ctx.putImageData(img, 0, 0);
    }

    // 離線：只剩雜訊
    function renderStatic() {
        const q = img.data;
        for (let k = 0; k < q.length; k += 4) {
            const v = Math.random() < 0.08 ? 40 + Math.random() * 40 : 8 + Math.random() * 10;
            q[k] = q[k + 1] = q[k + 2] = v; q[k + 3] = 255;
        }
        ctx.putImageData(img, 0, 0);
    }

    /* ---------- 主迴圈（約 12fps，故意有點卡） ---------- */
    let last = 0, tick = 0;
    function frame(t) {
        if (!canvas.isConnected) return;
        requestAnimationFrame(frame);
        if (t - last < 80) return;
        last = t;
        if (++tick % 12 === 0) { clock(); updateOverlay(); }
        if (!current.scene) return renderStatic();
        const p = powerState();
        if (current.scene === 'b6') renderB6(t / 1000, p);
        else renderE1(t / 1000, p);
        output();
    }

    renderList();
    updateOverlay();
    clock();
    requestAnimationFrame(frame);
}
