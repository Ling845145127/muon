/* =========================================================
   遊戲本體 game.js（原型）
   流程：黑幕 → 開機與連線文字、進度條 → 終端機（謎題 1：入侵）
        → 用 service 翻資料、拼出 maint_03（Marks）的密碼
        → 登入成功 → 點陣十字白光（電視開機）→ 員工桌面
   終端機的程式在 terminal.js，檔案內容在 term-files.js
   ========================================================= */

const REDUCE = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const terminal = document.getElementById('terminal');
const output   = document.getElementById('term-output');
const scroller = document.getElementById('term-scroll');
const entry    = document.getElementById('term-entry');
const hint     = document.getElementById('term-hint');

/* ---------------------------------------------------------
   小工具
   --------------------------------------------------------- */

// 開機時點擊畫面可以加速：加速時所有等待時間縮短
let fast = false;
let booting = true;
terminal.addEventListener('click', () => {
    if (booting) fast = true;
    else if (!entry.hidden && !getSelection().toString()) shell.focus();   // 點畫面就回到輸入框（選取文字時不搶焦點）
});

function sleep(ms) {
    return new Promise(res => setTimeout(res, fast || REDUCE ? Math.min(ms, 30) : ms));
}

function scrollDown() { scroller.scrollTop = scroller.scrollHeight; }

// 新增一行（可指定顏色：dim / warn / ok）
function newLine(type = '') {
    const line = document.createElement('div');
    if (type) line.className = type;
    output.appendChild(line);
    scrollDown();
    return line;
}

// 一個字一個字打出來
async function typeLine(text, { type = '', speed = 22 } = {}) {
    const line = newLine(type);
    for (const ch of text) {
        line.textContent += ch;
        if (ch !== ' ') MuonAudio.tick();
        await sleep(speed);
    }
    scrollDown();
    return line;
}

// 整行直接出現（像系統一次吐出來的訊息）
async function printLine(text, type = '', wait = 120) {
    newLine(type).textContent = text || '\u00a0';   // 空行也要保留高度
    await sleep(wait);
}

// 文字進度條：[██████░░░░░░] 52%
async function progressBar(label, duration = 2200) {
    const line = newLine();
    const WIDTH = 24;
    let p = 0;
    while (p < 100) {
        // 每次前進的量不固定，看起來比較像真的在讀取
        p = Math.min(100, p + Math.random() * 9 + 1);
        const filled = Math.round(WIDTH * p / 100);
        line.textContent = `${label} [${'█'.repeat(filled)}${'░'.repeat(WIDTH - filled)}] ${String(Math.floor(p)).padStart(3)}%`;
        await sleep(duration / 18);
    }
    await sleep(200);
}

// 終端機本體（謎題 1）
const shell = new MuonShell({
    output,
    scrollEl:  scroller,
    input:     document.getElementById('term-input'),
    promptEl:  document.getElementById('term-prompt'),
    suggestEl: document.getElementById('term-suggest'),
    barEl:     document.getElementById('term-bar'),
    files:     TERM_FILES,
    accounts:  TERM_ACCOUNTS,
    hints:     TERM_HINTS,
    // 登入 maint_03 就離開終端機，換成桌面
    onLogin: async account => {
        if (account !== 'maint_03') return false;
        await loginSuccess();
        return true;
    },
});

/* ---------------------------------------------------------
   1. 開機與連線
   --------------------------------------------------------- */

async function boot() {
    await sleep(1800);                              // 先黑一段時間

    await printLine('MUON-LINK 遠端終端程式  v2.3.0', 'ok', 80);
    await printLine('(C) IDOA 深海資訊部', 'dim', 400);
    await printLine('', '', 200);

    await typeLine('> 初始化網路介面…………… OK');
    await typeLine('> 載入加密模組…………… OK');
    await typeLine('> 掃描公開頻道');
    await progressBar('  SCAN', 2600);
    await printLine('', '', 100);

    await typeLine('> 偵測到未登記的訊號源', { type: 'warn' });
    await printLine('  位置：不明　　頻段：ELF-07　　延遲：4,812 ms', 'dim', 600);
    await typeLine('> 嘗試建立連線');
    await progressBar('  LINK', 2000);
    await typeLine('> 連線建立。');
    await printLine('', '', 500);

    MuonAudio.beep();
    await printLine('════════════════════════════════════', 'dim', 60);
    await printLine('  MUON-07 中央系統　v4.1.2', 'ok', 60);
    await printLine('  上次登入：214 天前', 'dim', 60);
    await printLine('════════════════════════════════════', 'dim', 500);
    await printLine('', '', 200);
    await typeLine('請登入。輸入 login 帳號，或輸入 help 查看指令。', { type: 'dim' });

    // 開機結束，換玩家打字
    booting = false;
    fast = false;
    hint.hidden = true;
    entry.hidden = false;
    shell.focus();
    scrollDown();
}

/* ---------------------------------------------------------
   3. 登入成功 → 電視開機 → 桌面
   --------------------------------------------------------- */

async function loginSuccess() {
    entry.hidden = true;
    await sleep(500);
    await typeLine('認證成功。', { type: 'ok' });
    await typeLine('> 載入使用者設定檔');
    await progressBar('  LOAD', 1400);
    await typeLine('歡迎回來，maint_03。', { type: 'ok', speed: 60 });

    // 存檔：首頁的「繼續上次的進度」就能按了；電量 12% → 11%
    MuonProgress.reach('desktop');
    markContinue();

    await sleep(1400);
    MuonAudio.glitch(0.4);
    terminal.classList.add('fade-out');
    await sleep(700);
    terminal.hidden = true;

    await sleep(500);                              // 全黑一下
    await crtPowerOn();
    showDesktop();
}

/* ---------------------------------------------------------
   點陣十字白光
   原理和首頁的走廊一樣：低解析度算亮度，再用 Bayer 抖色變成網點
   亮度 = 一條橫的光 + 一條直的光（十字），中心最亮，慢慢擴散到整個畫面
   --------------------------------------------------------- */

const crt = document.getElementById('crt');
const cctx = crt.getContext('2d');
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + 0.5) / 16);
const LEVELS = [[0, 0, 0], [40, 60, 58], [150, 200, 194], [235, 250, 248]];   // 黑 → 帶一點青的白

function crtPowerOn() {
    return new Promise(resolve => {
        if (REDUCE) { resolve(); return; }

        const W = 200;
        const H = Math.max(100, Math.round(W * innerHeight / innerWidth));
        crt.width = W;
        crt.height = H;
        crt.style.display = 'block';
        const img = cctx.createImageData(W, H);
        const DURATION = 1500;
        const start = performance.now();
        MuonAudio.crt();

        function frame(now) {
            const t = Math.min(1, (now - start) / DURATION);
            const cx = W / 2, cy = H / 2;

            // 動畫分三段：
            // 0.00～0.35  中心亮點拉成十字（橫的比直的長）
            // 0.35～0.70  十字變粗、發光
            // 0.70～1.00  白光充滿整個畫面，最後整片淡掉
            const grow  = Math.min(1, t / 0.35);
            const thick = t < 0.35 ? 0.6 : 0.6 + (t - 0.35) / 0.35 * 5;
            const lenX  = grow * W * 0.75;
            const lenY  = grow * H * 0.75;
            const flood = t < 0.7 ? 0 : (t - 0.7) / 0.3;
            const fade  = t < 0.88 ? 1 : 1 - (t - 0.88) / 0.12;

            const d = img.data;
            for (let y = 0; y < H; y++) {
                for (let x = 0; x < W; x++) {
                    const dx = x - cx, dy = y - cy;
                    // 橫線：越靠近中線越亮，超過長度就漸暗
                    const h = Math.exp(-(dy * dy) / (2 * thick * thick)) * Math.max(0, 1 - Math.abs(dx) / (lenX + 1));
                    const v = Math.exp(-(dx * dx) / (2 * thick * thick * 0.6)) * Math.max(0, 1 - Math.abs(dy) / (lenY + 1)) * 0.8;
                    const glow = Math.exp(-(dx * dx + dy * dy) / (2 * (8 + thick * 6) ** 2)) * (t < 0.7 ? t : 0.7);
                    let b = Math.max(h, v) + glow * 0.6;
                    b = (b + flood * 1.2) * fade;
                    let level = Math.floor(b * (LEVELS.length - 1) + BAYER[(y % 4) * 4 + (x % 4)]);
                    level = Math.max(0, Math.min(LEVELS.length - 1, level));
                    const c = LEVELS[level];
                    const o = (y * W + x) * 4;
                    d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2];
                    // 白光後段整片變透明，讓背後的桌面透出來
                    d[o + 3] = Math.round(255 * fade);
                }
            }
            cctx.putImageData(img, 0, 0);

            // 白光最亮的時候，把桌面放到後面準備好
            if (t >= 0.85 && document.getElementById('desktop').hidden) showDesktop();

            if (t < 1) requestAnimationFrame(frame);
            else { crt.style.display = 'none'; resolve(); }
        }
        requestAnimationFrame(frame);
    });
}

/* ---------------------------------------------------------
   4. 員工桌面
   --------------------------------------------------------- */

// 像素圖示：每個字元代表一格。x＝淺灰  t＝青綠  d＝深青綠  r＝紅  .＝透明
const PIXEL_ICONS = {
    folder: [
        '................',
        '.ttttt..........',
        'tdddddt.........',
        'tttttttttttttttt',
        'tddddddddddddddt',
        'tddddddddddddddt',
        'tddddddddddddddt',
        'tddddddddddddddt',
        'tddddddddddddddt',
        'tddddddddddddddt',
        'tttttttttttttttt',
    ],
    chat: [
        '.xxxxxxxxxxxxxx.',
        'x..............x',
        'x..............x',
        'x..tt..tt..tt..x',
        'x..tt..tt..tt..x',
        'x..............x',
        '.xxxxxxxxxxxxxx.',
        '....xx..........',
        '....x...........',
    ],
    mail: [           // 郵件：信封
        'xxxxxxxxxxxxxxxx',
        'xtx..........xtx',
        'x.tt........tt.x',
        'x...tt....tt...x',
        'x.....tttt.....x',
        'x..............x',
        'x..............x',
        'x..............x',
        'xxxxxxxxxxxxxxxx',
    ],
    camera: [
        '...xxxx.........',
        'xxxxxxxxxxxxxxx.',
        'x.............xx',
        'x.....tttt....xx',
        'x....t....t...xx',
        'x....t.dd.t...x.',
        'x....t.dd.t...x.',
        'x....t....t...xx',
        'x.....tttt....xx',
        'x.............xx',
        'xxxxxxxxxxxxxxx.',
    ],
    terminal: [
        'xxxxxxxxxxxxxxxx',
        'xddddddddddddddx',
        'xdtddddddddddddx',
        'xddtdddddddddddx',
        'xdtddddddddddddx',
        'xddddddttttddddx',
        'xddddddddddddddx',
        'xxxxxxxxxxxxxxxx',
        '.....xxxxxx.....',
    ],
    text: [
        'xxxxxxxxxx......',
        'x........xx.....',
        'x........x.x....',
        'x.tttttt.xxxx...',
        'x...........x...',
        'x.tttttttt..x...',
        'x...........x...',
        'x.ttttttt...x...',
        'x...........x...',
        'x.tttt......x...',
        'xxxxxxxxxxxxx...',
    ],
    sheet: [
        'xxxxxxxxxxxxx...',
        'xtttxtttxtttx...',
        'xxxxxxxxxxxxx...',
        'x...x...x...x...',
        'xxxxxxxxxxxxx...',
        'x...x...x...x...',
        'xxxxxxxxxxxxx...',
        'x...x...x...x...',
        'xxxxxxxxxxxxx...',
    ],
    cards: [
        '...xxxxxxxx.....',
        '..xx......x.....',
        '.xx.r.....xxxx..',
        'xx.rrr....x..x..',
        'x...r.....x..x..',
        'x.........x..x..',
        'x.....r...x..x..',
        'x....rrr..xxxx..',
        'x.....r...x.....',
        'xxxxxxxxxxx.....',
    ],
    muon: [           // MUON-07 主控台：五條線（五線譜）
        'xxxxxxxxxxxxxxxx',
        'x..............x',
        'x.tttttttttttt.x',
        'x..............x',
        'x.tttttttttttt.x',
        'x..............x',
        'x.tttttttttttt.x',
        'x..............x',
        'x.tttttttttttt.x',
        'x..............x',
        'x.tttttttttttt.x',
        'x..............x',
        'xxxxxxxxxxxxxxxx',
    ],
    blocks: [         // 俄羅斯方塊：上面一塊正在掉下來，下面堆了幾層
        '.....tttttt.....',
        '.....tttttt.....',
        '.......tt.......',
        '.......tt.......',
        '................',
        'xx..............',
        'xx..............',
        'xxxxxx....dddddd',
        'xxxxxx....dddddd',
        'dddd..tttt..xxxx',
        'dddd..tttt..xxxx',
        'ddddttttttttxxxx',
        'ddddttttttttxxxx',
    ],
    power: [          // D 區配電管理：配電盤上的閃電
        'xxxxxxxxxxxxxxxx',
        'x..............x',
        'x.......tt.....x',
        'x......tt......x',
        'x.....tt.......x',
        'x....tttttt....x',
        'x.......tt.....x',
        'x......tt......x',
        'x.....tt.......x',
        'x..............x',
        'xxxxxxxxxxxxxxxx',
        '..x..........x..',
    ],
    trash: [
        '....xxxxxx......',
        'xxxxxxxxxxxxxx..',
        '.xttdtxdtttdx...',
        '.x.x.x.x.x.x....',
        '.x.x.x.x.x.x....',
        '.x.x.x.x.x.x....',
        '.x.x.x.x.x.x....',
        '.xxxxxxxxxxx....',
    ],
};

const PIXEL_COLORS = { x: '#c8d0d2', t: '#3fbfae', d: '#1d5f58', r: '#d0605a' };

function pixelSVG(rows) {
    const h = rows.length, w = 16;
    let rects = '';
    rows.forEach((row, y) => {
        [...row].forEach((ch, x) => {
            if (PIXEL_COLORS[ch]) rects += `<rect x="${x}" y="${y}" width="1" height="1" fill="${PIXEL_COLORS[ch]}"/>`;
        });
    });
    return `<svg viewBox="0 ${-(16 - h) / 2} ${w} 16" aria-hidden="true">${rects}</svg>`;
}

// 桌面上的東西：四個主要程式，加上偷懶員工亂丟的檔案
const DESKTOP_ITEMS = [
    { label: '檔案',       icon: 'folder',   render: renderFiles, width: 720, wide: true },   // files.js
    { label: 'Echo',       icon: 'chat',     render: renderChat, width: 780, wide: true },
    { label: '郵件',       icon: 'mail',     render: renderMail, width: 860, wide: true },
    { label: '監視器',     icon: 'camera',   render: renderCameras, width: 800, wide: true },   // camera.js
    { label: '終端機',     icon: 'terminal', render: renderTerminal, width: 640 },   // desk-term.js
    // 連上主控台之後才出現（progress.js 的 MUON_UNLOCKS）
    // 還沒叫醒＝節能狀態；機房配電叫醒之後＝無音
    { label: 'MUON-07 主控台', icon: 'muon', width: 520,
      // 還沒叫醒＝節能狀態；醒了＝無音；醒了但人工智能模式被切掉（過熱停機）＝停機畫面
      render: c => renderMuonConsole(c, !MuonProgress.has('awake') ? MUON_TALK_DORMANT
          : muonAiPowered() ? MUON_TALK : MUON_TALK_HALTED) },
    POWER_ITEM,                                    // 第一次連上配電管理之後才出現（desk-term.js）
    { label: '俄羅斯方塊', icon: 'blocks',   render: renderTetris, width: 420 },   // tetris.js
    { label: '資源回收筒', icon: 'trash',    render: renderTrash, width: 640, wide: true },   // files.js
];

const iconsEl = document.getElementById('icons');
const windowsEl = document.getElementById('windows');

let shownIcons = null;                 // 目前桌面上有哪些圖示（用來找出新出現的）

function buildDesktop() {
    iconsEl.innerHTML = '';
    const before = shownIcons;
    shownIcons = new Set();
    // 還沒解鎖的程式不顯示（解鎖條件在 progress.js 的 MUON_UNLOCKS）
    DESKTOP_ITEMS.filter(item => MuonProgress.unlocked(item.label)).forEach(item => {
        shownIcons.add(item.label);
        const isNew = before && !before.has(item.label);     // 剛解鎖的捷徑
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'icon' + (isNew ? ' new' : '');
        if (isNew) deskToast(item);
        btn.innerHTML = pixelSVG(PIXEL_ICONS[item.icon]);
        const label = document.createElement('span');
        label.textContent = item.label;
        btn.appendChild(label);

        // 點一下選取，點兩下（或按 Enter）開啟，跟一般電腦一樣
        btn.addEventListener('click', e => {
            e.stopPropagation();
            document.querySelectorAll('.icon.selected').forEach(i => i.classList.remove('selected'));
            btn.classList.add('selected');
        });
        btn.addEventListener('dblclick', () => openWindow(item));
        btn.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); openWindow(item); } });

        iconsEl.appendChild(btn);
    });

}

// 右下角的小通知：桌面新增了捷徑
function deskToast(item) {
    const box = document.createElement('div');
    box.className = 'desk-toast';
    box.setAttribute('role', 'status');
    const icon = document.createElement('span');
    icon.className = 'desk-toast-icon';
    icon.innerHTML = pixelSVG(PIXEL_ICONS[item.icon]);
    const text = document.createElement('div');
    text.innerHTML = '<p class="desk-toast-title">已新增桌面捷徑</p>';
    const name = document.createElement('p');
    name.textContent = item.label;
    text.appendChild(name);
    box.append(icon, text);
    document.getElementById('desktop').appendChild(box);
    if (typeof MuonAudio !== 'undefined' && MuonAudio.blip) {
        MuonAudio.blip(784, { type: 'triangle', vol: 0.07, len: 0.12 });
        MuonAudio.blip(1047, { type: 'triangle', vol: 0.07, len: 0.18, delay: 0.1 });
    }
    // 好幾個同時出現時往上疊
    const others = document.querySelectorAll('.desk-toast');
    box.style.bottom = (56 + (others.length - 1) * 76) + 'px';
    setTimeout(() => box.classList.add('out'), 4200);
    setTimeout(() => box.remove(), 4700);
}

// 點桌面空白處取消選取
document.getElementById('desktop').addEventListener('click', () => {
    document.querySelectorAll('.icon.selected').forEach(i => i.classList.remove('selected'));
});

// 進度改變（例如解鎖了主控台）→ 重排桌面圖示
document.addEventListener('muon:progress', () => {
    if (!document.getElementById('desktop').hidden) buildDesktop();
});

/* ---------------------------------------------------------
   存檔提示（12/16）
   - 每次存檔：工作列的「已儲存」亮一下，顯示存檔時間
   - 重要的進度（走到下一步、解開檔案、找到新主機…）：右下角跳「進度已儲存」
   - 進入桌面之前（終端機階段）不會存檔
   --------------------------------------------------------- */
const SAVE_QUIET_FLAGS = ['muon-booted'];       // 這些小旗標只亮工作列，不跳通知
let lastSave = (() => {
    const snap = () => ({ stage: MuonProgress.stage(), flags: MuonProgress.saved() ? Object.keys((JSON.parse(localStorage.getItem('muon-save') || '{}').flags) || {}) : [] });
    try { return snap(); } catch (e) { return { stage: 'start', flags: [] }; }
})();

// 工作列顯示上次存檔的時間（打開遊戲時，或剛存檔時）
function showSaveTime(time, flash) {
    const el = document.getElementById('save-state');
    if (!el || !time) return;
    const d = new Date(time);
    el.textContent = `▪ 已儲存 ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    if (flash) { el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); }
}
try { const sv = JSON.parse(localStorage.getItem('muon-save')); if (sv) showSaveTime(sv.time); } catch (e) { /* 忽略 */ }

function saveToast(title, body) {
    const box = document.createElement('div');
    box.className = 'desk-toast save-toast';
    box.setAttribute('role', 'status');
    const mark = document.createElement('span');
    mark.className = 'save-toast-mark mono';
    mark.textContent = '▪';
    const text = document.createElement('div');
    const t = document.createElement('p');
    t.className = 'desk-toast-title';
    t.textContent = title;
    const b = document.createElement('p');
    b.textContent = body;
    text.append(t, b);
    box.append(mark, text);
    document.getElementById('desktop').appendChild(box);
    const others = document.querySelectorAll('.desk-toast');
    box.style.bottom = (56 + (others.length - 1) * 76) + 'px';
    setTimeout(() => box.classList.add('out'), 3600);
    setTimeout(() => box.remove(), 4100);
}

document.addEventListener('muon:progress', e => {
    const data = e.detail;
    if (!data) { lastSave = { stage: 'start', flags: [] }; return; }   // 重新開始
    const desk = document.getElementById('desktop');
    if (desk.hidden) {
        // 剛登入成功、桌面還沒出現：等桌面出來再提示第一次存檔
        if (data.stage === 'desktop' && lastSave.stage === 'start') {
            lastSave = { stage: 'desktop', flags: Object.keys(data.flags || {}) };
            const wait = setInterval(() => {
                if (!desk.hidden) { clearInterval(wait); showSaveTime(Date.now(), true); setTimeout(() => saveToast('進度已儲存', '之後從首頁「繼續上次的進度」接續'), 1200); }
            }, 300);
        }
        return;                                       // 還在終端機：不會存檔，也不提示
    }

    // 工作列：已儲存 HH:MM，亮一下
    showSaveTime(Date.now(), true);

    // 重要的進度 → 右下角通知
    const now = { stage: data.stage, flags: Object.keys(data.flags || {}) };
    const order = MuonProgress.steps.map(s => s.id);
    const stageUp = order.indexOf(now.stage) > order.indexOf(lastSave.stage);
    const newFlag = now.flags.some(f => !lastSave.flags.includes(f) && !SAVE_QUIET_FLAGS.includes(f));
    lastSave = now;
    if (now.stage === 'verified') return;            // 體驗版結束畫面會蓋住，不用提示
    if (stageUp && now.stage === 'desktop') saveToast('進度已儲存', '之後從首頁「繼續上次的進度」接續');
    else if (stageUp || newFlag) saveToast('進度已儲存', '可以隨時離開，下次接著玩');
});

/* ---------------------------------------------------------
   聊天軟體「Echo」
   內容在 chat-data.js。左邊是頻道列表，右邊是訊息。
   這是 214 天前留下的紀錄，所以只能看、不能傳訊息。
   --------------------------------------------------------- */

function el(tag, className, text) {
    const e = document.createElement(tag);
    if (className) e.className = className;
    if (text !== undefined) e.textContent = text;
    return e;
}

// 把「@名字」變成標記
function withMentions(text) {
    const frag = document.createDocumentFragment();
    const names = Object.keys(CHAT_DATA.people).concat('All');   // @All＝標記所有人
    const pattern = new RegExp('@(' + names.join('|') + ')', 'g');
    let last = 0, m;
    while ((m = pattern.exec(text))) {
        if (m.index > last) frag.append(text.slice(last, m.index));
        const tag = el('span', 'mention' + (m[1] === CHAT_DATA.me ? ' me' : ''), m[0]);
        frag.append(tag);
        last = m.index + m[0].length;
    }
    if (last < text.length) frag.append(text.slice(last));
    return frag;
}

// 頭像：像素風的小圖（程式畫的）。每個字元代表一格
// x＝淺灰  g＝灰  t＝青綠  d＝深青綠  r＝紅  .＝透明
const AVATARS = {
    moon: [           // 月亮
        '...gggg...',
        '..ggg.....',
        '.ggg......',
        '.gg.......',
        '.gg.......',
        '.gg.......',
        '.ggg......',
        '..ggg.....',
        '...gggg...',
    ],
    star: [           // 星星
        '....xx....',
        '....xx....',
        '...xxxx...',
        'xxxxxxxxxx',
        '.xxxxxxxx.',
        '..xxxxxx..',
        '..xxxxxx..',
        '.xxx..xxx.',
        '.xx....xx.',
    ],
    bolt: [           // 閃電
        '.....ttt..',
        '....ttt...',
        '...ttt....',
        '..tttttt..',
        '....ttt...',
        '...ttt....',
        '..ttt.....',
        '.tt.......',
    ],
    cup: [            // 咖啡杯（Reika）
        '..g..g....',
        '...g..g...',
        '..g..g....',
        'xxxxxxx...',
        'xxxxxxxgg.',
        'xxxxxxx.g.',
        'xxxxxxxgg.',
        '.xxxxx....',
        '..xxx.....',
    ],
    heart: [          // 愛心
        '.rr....rr.',
        'rrrr..rrrr',
        'rrrrrrrrrr',
        'rrrrrrrrrr',
        '.rrrrrrrr.',
        '..rrrrrr..',
        '...rrrr...',
        '....rr....',
    ],
    drop: [           // 水滴
        '....dd....',
        '...dddd...',
        '...dddd...',
        '..dddddd..',
        '.dddxdddd.',
        '.ddxddddd.',
        '.dddddddd.',
        '..dddddd..',
        '...dddd...',
    ],
    diamond: [        // 菱形
        '....xx....',
        '...xxxx...',
        '..xxxxxx..',
        '.xxxxxxxx.',
        'xxxxxxxxxx',
        '.xxxxxxxx.',
        '..xxxxxx..',
        '...xxxx...',
        '....xx....',
    ],
    circle: [         // 圓圈
        '...tttt...',
        '.tttttttt.',
        '.tt....tt.',
        'tt......tt',
        'tt......tt',
        'tt......tt',
        '.tt....tt.',
        '.tttttttt.',
        '...tttt...',
    ],
    triangle: [       // 三角形
        '....rr....',
        '....rr....',
        '...rrrr...',
        '...rrrr...',
        '..rrrrrr..',
        '..rrrrrr..',
        '.rrrrrrrr.',
        'rrrrrrrrrr',
    ],
    square: [         // 方塊
        'gggggggggg',
        'gggggggggg',
        'gg......gg',
        'gg......gg',
        'gg......gg',
        'gg......gg',
        'gggggggggg',
        'gggggggggg',
    ],
    smile: [          // 笑臉
        '..rrrrrr..',
        '.rr....rr.',
        'rr.r..r.rr',
        'rr......rr',
        'rr.r..r.rr',
        'rr..rr..rr',
        '.rr....rr.',
        '..rrrrrr..',
    ],
    bird: [           // 小鳥（麻雀）
        '..xxx.....',
        '.xxgxx....',
        'rxxxxx....',
        '.xxxxxxx..',
        '..xxxxxxxx',
        '..xxxxxx.x',
        '...xxxx...',
        '....g.g...',
    ],
    plus: [           // 十字
        '...gggg...',
        '...gggg...',
        '...gggg...',
        'gggggggggg',
        'gggggggggg',
        '...gggg...',
        '...gggg...',
        '...gggg...',
    ],
    wave: [           // 波浪
        '..........',
        '.ttt...ttt',
        'tt.tt.tt..',
        '.....t....',
        '..........',
        '.ddd...ddd',
        'dd.dd.dd..',
        '.....d....',
    ],
    flower: [         // 花
        '...xx.....',
        '..xxxx.xx.',
        '.xx..xxxxx',
        'xxxxrrxxx.',
        '.xxxrrxx..',
        '..xxxxxxx.',
        '.xxx..xxxx',
        '.xx....xx.',
    ],
    key: [            // 鑰匙
        '.dddd.....',
        'dd..dd....',
        'dd..dd....',
        '.dddd.....',
        '..dd......',
        '..dddd....',
        '..dd......',
        '..ddd.....',
    ],
    gear: [           // 群組「工程部」：齒輪
        '....tt....',
        '.t.tttt.t.',
        '..tttttt..',
        '.ttt..ttt.',
        'tttt..tttt',
        '.ttt..ttt.',
        '..tttttt..',
        '.t.tttt.t.',
        '....tt....',
    ],
    leaf: [           // 葉子（Mashiro）
        '......ttt.',
        '....ttttt.',
        '...tttttt.',
        '..tttttdt.',
        '..ttttdtt.',
        '..tttdttt.',
        '...dttt...',
        '..d.......',
        '.d........',
    ],
    hex: [            // 六角形（Phalen）
        '...xxxx...',
        '..xx..xx..',
        '.xx....xx.',
        'xx......xx',
        'xx......xx',
        '.xx....xx.',
        '..xx..xx..',
        '...xxxx...',
    ],
    arrow: [          // 箭頭（Eirian）
        '....gg....',
        '...gggg...',
        '..gggggg..',
        '.gg.gg.gg.',
        '....gg....',
        '....gg....',
        '....gg....',
        '....gg....',
    ],
    anchor: [         // 船錨（Jonathon）
        '....dd....',
        '...d..d...',
        '....dd....',
        '..dddddd..',
        '....dd....',
        'd...dd...d',
        'dd..dd..dd',
        '.dd.dd.dd.',
        '..dddddd..',
    ],
    house: [          // 群組「維生部大家庭!」
        '....tt....',
        '...tttt...',
        '..tttttt..',
        '.tttttttt.',
        'tttttttttt',
        '.xx....xx.',
        '.xx.dd.xx.',
        '.xx.dd.xx.',
        '.xxxddxxx.',
    ],
    shield: [         // 管理群
        'tttttttttt',
        'tddddddddt',
        'tddxxxxddt',
        'tddxxxxddt',
        'tdddxxdddt',
        '.tddxxddt.',
        '.tddddddt.',
        '..tddddt..',
        '...tttt...',
    ],
    fish: [           // 群組「海底總動員」
        '..........',
        '....ttt...',
        't..ttttt..',
        'tt.ttxttt.',
        'ttttttttt.',
        'tt.ttttttt',
        't..ttttt..',
        '....ttt...',
        '..........',
        '..........',
    ],
    folder: [         // 八卦群「新增資料夾」：預設資料夾的圖示
        '..........',
        'tttt......',
        'tddtt.....',
        'tttttttttt',
        'tddddddddt',
        'tddddddddt',
        'tddddddddt',
        'tddddddddt',
        'tttttttttt',
        '..........',
    ],
    station: [        // 全站群組：基地的剪影
        '....xx....',
        '....xx....',
        '..xxxxxx..',
        '.xxttttxx.',
        'xxxxxxxxxx',
        'x.x.xx.x.x',
        'xxxxxxxxxx',
        '.d.d..d.d.',
        'dddddddddd',
        '..........',
    ],
};
const AVATAR_COLORS = { x: '#c8d0d2', g: '#6f7a7d', t: '#3fbfae', d: '#1d5f58', r: '#d0605a' };

function pixelAvatar(key, className = 'chat-avatar') {
    const rows = AVATARS[key];
    const wrap = el('span', className);
    wrap.setAttribute('aria-hidden', 'true');
    if (!rows) return wrap;
    let rects = '';
    rows.forEach((row, y) => [...row].forEach((ch, x) => {
        if (AVATAR_COLORS[ch]) rects += `<rect x="${x}" y="${y}" width="1" height="1" fill="${AVATAR_COLORS[ch]}"/>`;
    }));
    wrap.innerHTML = `<svg viewBox="-1 -1 12 12" shape-rendering="crispEdges">${rects}</svg>`;
    return wrap;
}

function avatar(name) {
    const person = CHAT_DATA.people[name];
    return pixelAvatar(person && person.avatar);
}

function renderChat(container) {
    const app = el('div', 'chat-app');
    const side = el('nav', 'chat-side');
    side.setAttribute('aria-label', '聊天頻道');
    const main = el('section', 'chat-main');
    app.append(side, main);
    container.appendChild(app);

    const brand = el('p', 'chat-brand');
    brand.append(el('span', 'chat-brand-name mono', 'Echo'), el('span', 'chat-brand-ver small', 'v2.1'));
    side.appendChild(brand);
    side.appendChild(el('p', 'chat-side-title small', '頻道'));

    const buttons = [];
    // 群組在上面，私訊（dm: true）排在「私訊」標題底下
    // hidden: true 的群組（Marks 不在裡面）不顯示
    const visible = CHAT_DATA.channels.filter(c => !c.hidden);
    const ordered = visible.filter(c => !c.dm).concat(visible.filter(c => c.dm));
    ordered.forEach((ch, i) => {
        if (ch.dm && (i === 0 || !ordered[i - 1].dm)) side.appendChild(el('p', 'chat-side-title small', '私訊'));
        const btn = el('button', 'chat-channel');
        btn.type = 'button';
        const count = ch.dm ? 0 : (ch.members ? ch.members.length : ch.memberCount);
        const info = el('span', 'chat-channel-info');
        info.append(el('span', 'chat-channel-name', ch.name + (count ? ` (${count})` : '')));
        const lastMsg = [...ch.messages].reverse().find(m => m.from);
        const preview = !lastMsg ? '（沒有訊息）'
            : `${lastMsg.from}：${lastMsg.text !== undefined ? lastMsg.text : (lastMsg.call || (lastMsg.image ? '［圖片］' : '此訊息已被刪除'))}`;
        info.append(el('span', 'chat-channel-preview', preview));
        btn.append(pixelAvatar(ch.icon, 'chat-avatar small-avatar'), info);
        btn.addEventListener('click', () => {
            buttons.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            showChannel(ch);
        });
        buttons.push(btn);
        side.appendChild(btn);
        if (i === 0) btn.classList.add('active');
    });

    function showChannel(ch) {
        main.innerHTML = '';

        // 頂部：群組名稱和成員
        const head = el('header', 'chat-head');
        const count = ch.dm ? 0 : (ch.members ? ch.members.length : ch.memberCount);
        head.append(el('span', 'chat-head-name', `${ch.name}${count ? ` (${count})` : ''}`));
        if (ch.dm) head.append(el('span', 'chat-head-members small', '私訊'));
        else if (ch.members) head.append(el('span', 'chat-head-members small', ch.members.join('、')));
        main.appendChild(head);

        // 訊息列表
        const list = el('div', 'chat-list');
        list.setAttribute('role', 'log');
        // 最上面：更早的訊息已經過期（所以只看得到這幾段）
        list.appendChild(el('div', 'chat-date chat-expired small', '以上訊息已過期，無法顯示'));
        if (!ch.messages.length) {
            list.appendChild(el('p', 'chat-empty small', '內容製作中。'));
        }
        let prevFrom = null;
        ch.messages.forEach(msg => {
            if (msg.date) {
                list.appendChild(el('div', 'chat-date small', msg.date));
                prevFrom = null;
                return;
            }
            const mine = msg.from === CHAT_DATA.me;
            const isCall = msg.call !== undefined;       // 未接來電之類的系統訊息
            const isImage = msg.image !== undefined;     // 傳過的圖片（已過期，看不到）
            const isDeleted = msg.text === undefined && !isCall && !isImage;     // 被刪除的訊息（內容在 msg.deleted）
            const mentionsMe = msg.text !== undefined && msg.text.includes('@' + CHAT_DATA.me);
            const first = msg.from !== prevFrom;
            prevFrom = msg.from;

            const row = el('div', 'chat-msg' + (mine ? ' mine' : '') + (first ? ' first' : '') + (mentionsMe ? ' to-me' : ''));
            row.appendChild(first ? avatar(msg.from) : el('span', 'chat-avatar spacer'));
            if (first) row.firstChild.title = msg.from;
            const bubbleWrap = el('div', 'chat-content');
            if (first) {
                const person = CHAT_DATA.people[msg.from];
                const nameLine = el('span', 'chat-name small', msg.from);
                if (person && person.role) nameLine.appendChild(el('span', 'chat-role', '　' + person.role));
                bubbleWrap.appendChild(nameLine);
            }
            const line = el('div', 'chat-line');
            const bubble = el('p', 'chat-bubble' + (isDeleted ? ' deleted' : '') + (isCall ? ' call' : '') + (isImage ? ' image' : ''));
            if (isCall) bubble.textContent = msg.call;
            else if (isImage) bubble.textContent = '▨ ' + msg.image;
            else if (isDeleted) bubble.textContent = '此訊息已被刪除';
            else bubble.appendChild(withMentions(msg.text));
            line.append(bubble, el('time', 'chat-time small', msg.time));
            bubbleWrap.appendChild(line);
            row.appendChild(bubbleWrap);
            list.appendChild(row);
        });
        main.appendChild(list);

        // 輸入列：只能看，不能傳
        const input = el('div', 'chat-input small', '唯讀紀錄　｜　連線權限不足，無法傳送訊息');
        main.appendChild(input);

        list.scrollTop = list.scrollHeight;    // 打開時停在最新的訊息
    }

    showChannel(ordered[0]);
}

/* ---------------------------------------------------------
   視窗管理
   - 可以同時開好幾個視窗，新視窗會往右下錯開一點
   - 在視窗上任何地方按下滑鼠，那個視窗就會跑到最上層；
     只是調整前後順序，不會擋住視窗裡按鈕、文字的功能
   - 拖曳標題列可以移動視窗
   - 同一個圖示再點兩下，只會把已經開著的視窗叫到最上層
   - 工作列會列出開著的視窗，點一下也能叫到最上層
   --------------------------------------------------------- */

const taskWindowsEl = document.getElementById('task-windows');
const openWindows = new Map();     // 圖示名稱 → { win, taskBtn }
let topZ = 10;                     // 目前最上層的 z-index
let cascade = 0;                   // 新視窗錯開的次數

function focusWindow(win) {
    topZ += 1;
    win.style.zIndex = topZ;
    // 只有最上層的視窗標題列是亮的，其他變暗
    openWindows.forEach(({ win: w, taskBtn }) => {
        const active = w === win;
        w.classList.toggle('active', active);
        taskBtn.classList.toggle('active', active);
    });
}

function closeWindow(label) {
    const entry = openWindows.get(label);
    if (!entry) return;
    entry.win.remove();
    entry.taskBtn.remove();
    openWindows.delete(label);
    // 關掉後，讓剩下最上層的那個變成作用中
    let top = null;
    openWindows.forEach(({ win }) => {
        if (!top || Number(win.style.zIndex) > Number(top.style.zIndex)) top = win;
    });
    if (top) focusWindow(top);
}

function openWindow(item) {
    // 已經開著：叫到最上層就好
    if (openWindows.has(item.label)) {
        focusWindow(openWindows.get(item.label).win);
        return;
    }

    const win = document.createElement('div');
    win.className = 'window';
    win.setAttribute('role', 'dialog');
    win.setAttribute('aria-label', item.label);

    // ---- 標題列 ----
    const bar = document.createElement('div');
    bar.className = 'win-bar';
    const title = document.createElement('span');
    title.className = 'win-title';
    title.textContent = item.label;
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'win-close';
    close.setAttribute('aria-label', '關閉視窗');
    close.textContent = '✕';
    close.addEventListener('click', () => closeWindow(item.label));
    bar.append(title, close);

    // ---- 內容 ----
    const body = document.createElement('div');
    body.className = 'win-body' + (item.mono ? ' mono' : '') + (item.render ? ' custom' : '');
    const text = document.createElement('p');
    if (item.render) {
        item.render(body);                         // 有自己畫面的程式（例如聊天紀錄）
    } else {
        text.textContent = item.body;
        body.appendChild(text);
    }

    // 有些檔案裡有按鈕（例如接龍），用來確認視窗裡的功能都能正常操作
    if (item.action) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'win-action';
        btn.textContent = item.action.label;
        btn.addEventListener('click', () => {
            text.textContent = item.action.result;
            btn.remove();
            MuonAudio.glitch(0.2);
        });
        body.appendChild(btn);
    }

    win.append(bar, body);

    // ---- 位置：從畫面中間偏左上開始，每開一個就往右下錯開 28px ----
    const desk = document.getElementById('desktop');
    const W = Math.min(item.width || 440, desk.clientWidth * 0.94);
    const step = cascade % 8;
    cascade += 1;
    const left = Math.max(8, (desk.clientWidth - W) / 2 - (item.wide ? 0 : 80) + step * 28);
    const top = Math.max(8, desk.clientHeight * (item.wide ? 0.08 : 0.18) + step * 28);
    win.style.width = W + 'px';
    win.style.left = left + 'px';
    win.style.top = top + 'px';

    // ---- 按下視窗任何地方 → 移到最上層（用 capture，先處理順序，再讓裡面的按鈕正常運作）----
    win.addEventListener('pointerdown', () => focusWindow(win), true);
    win.addEventListener('click', e => e.stopPropagation());   // 不要讓桌面取消圖示選取

    makeDraggable(win, bar);

    // ---- 工作列按鈕 ----
    const taskBtn = document.createElement('button');
    taskBtn.type = 'button';
    taskBtn.className = 'task-win';
    taskBtn.textContent = item.label;
    taskBtn.addEventListener('click', e => { e.stopPropagation(); focusWindow(win); });
    taskWindowsEl.appendChild(taskBtn);

    windowsEl.appendChild(win);
    openWindows.set(item.label, { win, taskBtn });
    focusWindow(win);
    MuonAudio.tick();
    close.focus();
}

// 拖曳標題列移動視窗
function makeDraggable(win, handle) {
    let startX, startY, startLeft, startTop, dragging = false;

    handle.addEventListener('pointerdown', e => {
        if (e.target.closest('.win-close')) return;       // 按關閉鍵不算拖曳
        dragging = true;
        startX = e.clientX;
        startY = e.clientY;
        startLeft = win.offsetLeft;
        startTop = win.offsetTop;
        handle.setPointerCapture(e.pointerId);
        win.classList.add('dragging');
    });

    handle.addEventListener('pointermove', e => {
        if (!dragging) return;
        const desk = document.getElementById('desktop');
        // 限制範圍：標題列不能拖出畫面，避免視窗找不回來
        const maxLeft = desk.clientWidth - 80;
        const maxTop = desk.clientHeight - 44 - handle.offsetHeight;
        const left = Math.min(maxLeft, Math.max(80 - win.offsetWidth, startLeft + e.clientX - startX));
        const top = Math.min(maxTop, Math.max(0, startTop + e.clientY - startY));
        win.style.left = left + 'px';
        win.style.top = top + 'px';
    });

    const stop = () => { dragging = false; win.classList.remove('dragging'); };
    handle.addEventListener('pointerup', stop);
    handle.addEventListener('pointercancel', stop);
}

// Esc 關閉最上層的視窗
document.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || !openWindows.size) return;
    let topLabel = null, topValue = -1;
    openWindows.forEach(({ win }, label) => {
        const z = Number(win.style.zIndex);
        if (z > topValue) { topValue = z; topLabel = label; }
    });
    closeWindow(topLabel);
});

function showDesktop() {
    const desk = document.getElementById('desktop');
    if (!desk.hidden) return;
    buildDesktop();
    desk.hidden = false;
    desk.classList.add('power-on');
    updateClock();
}

// 工作列時鐘：顯示玩家電腦的真實時間
function updateClock() {
    const now = new Date();
    document.getElementById('task-clock').textContent =
        String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
}
setInterval(updateClock, 10000);

/* ---------------------------------------------------------
   開始
   有存檔又是從「繼續上次的進度」進來：跳過開機，直接開桌面
   --------------------------------------------------------- */

const params = new URLSearchParams(location.search);

// 進到桌面之後，把網址換成「繼續」版：重新整理時接著玩，不會清掉進度、從終端機重來
function markContinue() {
    try { history.replaceState(null, '', location.pathname + '?continue=1'); } catch (e) { /* 忽略 */ }
}

// 示範模式：game.html?jump=desktop／console／awake／verified 直接跳到那一步（上台報告用）
const jumpTo = params.get('jump');
// game.html?jump=end：直接看體驗版結束畫面（上台展示用）
if (jumpTo === 'end' && MuonProgress.jump('awake')) {
    if (typeof MuonPlayTime !== 'undefined') MuonPlayTime.clear();
    markContinue();
    terminal.hidden = true;
    setTimeout(() => { showDesktop(); setTimeout(() => muonTrialEnd(), 1200); }, 100);
} else if (jumpTo && jumpTo !== 'start' && MuonProgress.jump(jumpTo)) {
    if (typeof MuonPlayTime !== 'undefined') MuonPlayTime.clear();   // 示範模式不算遊玩時間
    markContinue();                                // 重新整理不會再跳一次（不然解開的東西會被清掉）
    terminal.hidden = true;
    setTimeout(showDesktop, 100);
} else if (params.get('continue') && MuonProgress.saved()) {
    terminal.hidden = true;
    setTimeout(async () => { await crtPowerOn(); showDesktop(); }, 600);
} else {
    MuonProgress.reset();                          // 從頭開始：進度清掉，電量回到 12%
    if (typeof MuonPlayTime !== 'undefined') MuonPlayTime.start();   // 遊玩時間從這裡開始算
    boot();
}
