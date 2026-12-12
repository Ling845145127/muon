/* =========================================================
   D 區 配電管理 power.js（12/11 v2）
   - 終端機 connect pwr-d.muon07 打開
   - 左邊開關清單（照區域分組）、右邊基地地圖、上面長長的總電力條
   - 維生系統要主管感應卡授權：E 區逃生系統通電 → 讀到 Clementia 的卡
     → 緊急撤離模式（警報、地圖轉紅）→ 到主控台解除 → 才能關維生系統
   - 人工智能模式：無音區主機冷卻要開著，不然「主機溫度過高」
   - 關掉基地管理模式 → 全站斷電、玩家斷線（小失敗）
   - 內容和數字在 power-data.js；狀態存在進度裡（power／evac、flag auth-clementia）
   ========================================================= */

/* ---------- 全站共用：撤離模式、授權 ---------- */
const MuonEvac = {
    state: () => MuonProgress.get('evac') || 'off',          // off 從沒啟用／on 啟用中／cleared 已解除
    auth: () => MuonProgress.flag('auth-clementia'),           // 讀到過主管的卡
    // 主控台呼叫：解除撤離模式
    clear() {
        if (MuonEvac.state() !== 'on') return false;
        MuonProgress.set('evac', 'cleared');
        return true;
    },
};

// 無音區主機過熱：無音醒著（人工智能模式開著）時關掉主機冷卻 → 越來越熱 → 緊急停機
const MuonHeat = {
    level: 0,          // 0～1
    dir: 0,            // 1 升溫中、-1 降溫中、0 沒事
    timer: null,
    last: 0,
    heating() { return this.dir > 0; },
    run() {
        if (this.timer) return;
        this.last = performance.now();
        this.timer = setInterval(() => {
            const now = performance.now(), dt = (now - this.last) / 1000;
            this.last = now;
            const secs = this.dir > 0 ? POWER_HEAT_SECONDS : POWER_COOL_SECONDS;
            this.level = Math.max(0, Math.min(1, this.level + this.dir * dt / secs));
            document.dispatchEvent(new CustomEvent('muon:heat', { detail: this.level }));
            if (this.dir > 0 && this.level >= 1) this.halt();
            else if (this.dir < 0 && this.level <= 0) this.stop();
        }, 150);
    },
    start()  { this.dir = 1; this.run(); },                  // 關掉冷卻：從現在的溫度繼續往上
    cancel() { if (this.level > 0) { this.dir = -1; this.run(); } },   // 打開冷卻：慢慢降溫
    stop() {
        clearInterval(this.timer);
        this.timer = null;
        this.dir = 0;
        this.level = 0;
    },
    halt() {
        this.stop();
        document.dispatchEvent(new CustomEvent('muon:halt'));     // 主控台：停機演出
        const s = { ...(MuonProgress.get('power') || {}) };
        s.ai = false;                                             // 人工智能模式被切掉
        MuonProgress.set('power', s);
        MuonProgress.set('halted', true);                         // 下次打開：先跑重新啟動
    },
};

// 人工智能模式現在有沒有電（沒存過配電狀態，例如示範模式，就當作開著）
function muonAiPowered() {
    const s = MuonProgress.get('power');
    return !s || s.ai !== false;
}

// 重新整理時：冷卻是關的、人工智能模式卻開著 → 直接算過熱停機
setTimeout(() => {
    const s = MuonProgress.get('power');
    if (s && s.ai && s['muon-cool'] === false && MuonProgress.has('awake')) {
        s.ai = false;
        MuonProgress.set('power', s);
    }
}, 0);

// 撤離模式中：警報一直響（不管開著哪個視窗）
function syncEvacAlarm() {
    const on = MuonEvac.state() === 'on';
    if (typeof MuonAudio !== 'undefined' && MuonAudio.alarm) MuonAudio.alarm(on);
    document.body.classList.toggle('evac-mode', on);
    // 工作列：撤離模式中亮一個紅色標示（切到別的視窗也看得到）
    const right = document.querySelector('.task-right');
    if (right) {
        let flag = right.querySelector('.evac-flag');
        if (!flag) {
            flag = document.createElement('span');
            flag.className = 'evac-flag';
            flag.textContent = POWER_TEXT.taskbar;
            right.prepend(flag);
        }
        flag.hidden = !on;
    }
}
document.addEventListener('muon:progress', syncEvacAlarm);
setTimeout(syncEvacAlarm, 0);

/* ---------- 視窗 ---------- */
function renderPower(container) {
    const make = (tag, cls, text) => {
        const e = document.createElement(tag);
        if (cls) e.className = cls;
        if (text !== undefined) e.textContent = text;
        return e;
    };
    const sound = (name, arg) => {
        if (typeof MuonAudio !== 'undefined' && typeof MuonAudio[name] === 'function') MuonAudio[name](arg);
    };
    const T = (key, vars = {}) => POWER_TEXT[key].replace(/\{(\w+)\}/g, (_, k) => vars[k]);
    const SVG = 'http://www.w3.org/2000/svg';
    const svgEl = (tag, attrs = {}) => {
        const e = document.createElementNS(SVG, tag);
        for (const k in attrs) e.setAttribute(k, attrs[k]);
        return e;
    };

    // 目前的開關狀態（存過就用存的）
    const state = {};
    function loadState() {
        const saved = MuonProgress.get('power') || {};
        POWER_SWITCHES.forEach(s => { state[s.id] = s.id in saved ? saved[s.id] : s.on; });
        state.base = true;                                    // 基地管理模式斷線後一定會自動恢復
        // 示範模式直接跳到醒來：照正常流程，人工智能模式開著、維生系統關著
        if (MuonProgress.has('awake') && !('ai' in saved)) { state.ai = true; state.life = false; }
    }
    loadState();
    const save = () => MuonProgress.set('power', { ...state });

    const used = () => POWER_SWITCHES.reduce((sum, s) => sum + (state[s.id] ? s.load : 0), 0);
    const evacOn = () => MuonEvac.state() === 'on';
    const isLocked = s => {
        if (s.role === 'life') return !MuonEvac.auth() || evacOn();
        if (s.role === 'ai') return MuonProgress.has('awake') && !!state.ai;   // 醒著時關不掉；過熱停機後可以重開
        return !!s.lock && !MuonEvac.auth();                  // 拿到主管授權後，權限變多
    };

    /* ---------- 版面 ---------- */
    const app = make('div', 'pwr-app');

    // 上：標題＋電池＋長長的總電力條
    const head = make('div', 'pwr-head');
    const title = make('div', 'pwr-title');
    const batt = make('span', 'pwr-batt');
    const authTag = make('span', 'pwr-auth');
    const titleRight = make('span', 'pwr-title-right');
    titleRight.append(authTag, batt);
    title.append(make('span', '', 'PDU-D2　D 區 配電管理'), titleRight);
    const banner = make('div', 'pwr-banner', POWER_TEXT.banner);
    const bar = make('div', 'pwr-bar');
    const barUsed = make('div', 'pwr-bar-used');
    const barFree = make('div', 'pwr-bar-free');
    bar.append(barUsed, barFree);
    const barLabel = make('div', 'pwr-bar-label');
    const barNum = make('span', 'pwr-bar-num');
    barLabel.append(barNum, make('span', 'pwr-bar-rated', `額定 ${POWER_RATED} kW`));
    head.append(title, bar, barLabel);

    // 中：左清單、右地圖
    const body = make('div', 'pwr-body');
    const list = make('div', 'pwr-list');
    const mapWrap = make('div', 'pwr-map');
    const svg = svgEl('svg', { viewBox: '0 0 300 200', 'aria-hidden': 'true' });
    mapWrap.appendChild(svg);
    body.append(list, mapWrap);

    // 下：系統訊息
    const log = make('div', 'pwr-log');
    log.setAttribute('aria-live', 'polite');

    app.append(banner, head, body, log);
    container.appendChild(app);

    function say(text, cls = '') {
        log.textContent = text;
        log.className = 'pwr-log ' + cls;
    }

    /* ---------- 地圖 ---------- */
    // 維生系統的管線：港口 → 居住艙 → 走廊 → 核心 → 無音區，核心往上到機房、往下到研究艙
    const pipes = svgEl('g', { class: 'pwr-pipes' });
    [
        'M32 100 H232', 'M201 78 V58', 'M201 122 V142',
    ].forEach(d => pipes.appendChild(svgEl('path', { d })));
    svg.appendChild(pipes);
    // 隔離艙門
    svg.appendChild(svgEl('line', { x1: 233, y1: 82, x2: 233, y2: 118, class: 'pwr-door' }));

    const areaEls = {};
    POWER_AREAS.filter(a => a.map).forEach(a => {
        const [x, y, w, h] = a.map;
        const g = svgEl('g', { class: 'pwr-area' + (a.sealed ? ' sealed' : ''), 'data-area': a.id });
        g.appendChild(svgEl('rect', { x, y, width: w, height: h }));
        const label = svgEl('text', { x: x + 5, y: y + 12 });
        label.textContent = a.short;
        g.appendChild(label);
        g.addEventListener('click', () => {
            const header = list.querySelector(`[data-group="${a.id}"]`);
            if (header) list.scrollTo({ top: header.offsetTop - list.offsetTop, behavior: 'smooth' });
            flash(a.id);
        });
        svg.appendChild(g);
        areaEls[a.id] = g;
    });
    // 港口的讀卡機（小方塊）
    const reader = svgEl('rect', { x: 40, y: 104, width: 6, height: 6, class: 'pwr-reader' });
    svg.appendChild(reader);

    function flash(id) {
        const g = areaEls[id];
        if (!g) return;
        g.classList.remove('hl');
        void g.getBoundingClientRect();
        g.classList.add('hl');
    }

    function updateMap() {
        POWER_AREAS.filter(a => a.map).forEach(a => {
            const sw = POWER_SWITCHES.filter(s => s.area === a.id);
            const lit = sw.some(s => s.light && state[s.id]) || (a.id === 'muon' && state.ai);
            const powered = sw.some(s => state[s.id]);
            const g = areaEls[a.id];
            g.classList.toggle('lit', lit);
            g.classList.toggle('powered', powered && !lit);
            g.classList.toggle('dark', !powered);
        });
        pipes.classList.toggle('flow', !!state.life);
        reader.classList.toggle('on', !!state['e-evac']);
        svg.classList.toggle('evac', evacOn());
    }

    /* ---------- 清單 ---------- */
    const LOCK_SVG = '<svg viewBox="0 0 8 9" aria-hidden="true"><rect x="2" y="0" width="4" height="1"/><rect x="1" y="1" width="1" height="3"/><rect x="6" y="1" width="1" height="3"/><rect x="0" y="4" width="8" height="5"/></svg>';

    function renderList() {
        const top = list.scrollTop;
        list.innerHTML = '';
        POWER_AREAS.forEach(a => {
            const sw = POWER_SWITCHES.filter(s => s.area === a.id);
            if (!sw.length) return;
            const h = make('div', 'pwr-group', a.name);
            h.dataset.group = a.id;
            list.appendChild(h);
            sw.forEach(s => {
                const on = !!state[s.id];
                const locked = isLocked(s);
                const forced = s.role === 'life' && evacOn();
                const row = make('div', 'pwr-row' + (on ? ' on' : '') + (locked ? ' locked' : '') + (forced ? ' forced' : ''));
                row.dataset.id = s.id;
                row.append(make('span', 'pwr-name', s.name), make('span', 'pwr-kw', s.load + ' kW'));
                const btn = make('button', 'pwr-switch');
                btn.type = 'button';
                btn.innerHTML = (locked ? LOCK_SVG : '') + `<span>${on ? 'ON' : 'OFF'}</span>`;
                btn.setAttribute('aria-pressed', on ? 'true' : 'false');
                btn.setAttribute('aria-label', `${a.name} ${s.name}：${on ? '開' : '關'}${locked ? '（鎖定）' : ''}`);
                btn.addEventListener('click', () => toggle(s, row));
                row.addEventListener('mouseenter', () => flash(s.area));
                row.appendChild(btn);
                list.appendChild(row);
            });
        });
        list.scrollTop = top;
    }

    function update() {
        const u = used();
        batt.textContent = `電池 ${MuonProgress.power()}%`;
        barNum.textContent = `${u} / ${POWER_CAPACITY} kW`;
        barUsed.style.width = (u / POWER_RATED * 100) + '%';
        barFree.style.width = (Math.max(0, POWER_CAPACITY - u) / POWER_RATED * 100) + '%';
        bar.classList.toggle('full', u >= POWER_CAPACITY);
        const authed = MuonEvac.auth();
        authTag.textContent = authed ? T('authCard') : T('authNone');
        authTag.classList.toggle('on', authed);
        banner.hidden = !evacOn();
        renderList();
        updateMap();
    }
    // 進度改變（例如主控台解除撤離模式）→ 重畫；視窗關掉之後就不再聽
    function onProgress() {
        if (!app.isConnected) { document.removeEventListener('muon:progress', onProgress); return; }
        loadState();                                // 別的地方改了配電狀態（例如過熱停機）
        update();
    }
    document.addEventListener('muon:progress', onProgress);
    const onHalt = () => {
        if (!app.isConnected) { document.removeEventListener('muon:halt', onHalt); return; }
        sound('glitch', 0.5);
        say(T('halted'), 'warn');
    };
    document.addEventListener('muon:halt', onHalt);

    function shake(row) {
        row.classList.remove('shake');
        void row.offsetWidth;
        row.classList.add('shake');
        sound('blip', 98);
    }

    /* ---------- 切換 ---------- */
    function toggle(s, row) {
        const on = !!state[s.id];

        if (s.role === 'base') return confirmBaseOff();

        if (isLocked(s)) {
            shake(row);
            if (s.role === 'life') say(evacOn() ? T('lifeEvac') : T('lifeAuth'), 'warn');
            else if (s.role === 'ai') say(T('aiLocked'));
            return;
        }

        if (!on) {
            const free = POWER_CAPACITY - used();
            const rescue = s.role === 'cooling' && MuonHeat.heating();   // 過熱中打開冷卻：優先供電
            if (s.load > free && !rescue) {
                shake(row);
                sound('glitch', 0.15);
                return say(T('noPower', { need: s.load, free }), 'warn');
            }
            if (s.role === 'ai' && !state['muon-cool']) {
                shake(row);
                sound('glitch', 0.3);
                return say(T('overheat'), 'warn');
            }
        }

        state[s.id] = !on;
        sound('blip', state[s.id] ? 660 : 440);
        say('');
        save();                                     // → muon:progress → update()

        if (s.role === 'reader' && state[s.id] && MuonEvac.state() === 'off') readCard();
        // 無音醒著時關掉主機冷卻 → 開始過熱；在停機前打開冷卻就救回來
        if (s.role === 'cooling') {
            if (!state[s.id] && state.ai && MuonProgress.has('awake')) { MuonHeat.start(); say(T('heatUp'), 'warn'); }
            else if (state[s.id] && MuonHeat.heating()) { MuonHeat.cancel(); say(T('heatOk'), 'ok'); }
        }
        if (s.role === 'ai' && state.ai) wakeMuon();
    }

    // 逃生系統通電 → 讀卡機讀到主管的卡 → 緊急撤離模式
    // 一步一步：讀取中 → 讀到卡、授權標籤出現 → 鎖一個一個打開 → 撤離模式（警報、橫幅、通知）
    async function readCard() {
        const wait = ms => new Promise(r => setTimeout(r, ms));
        reader.classList.add('reading');            // 地圖上港口的讀卡機閃
        say(T('reading'));
        await wait(1400);
        reader.classList.remove('reading');
        sound('beep');

        // 讀到卡之前哪些是鎖著的
        const before = POWER_SWITCHES.filter(s => isLocked(s)).map(s => s.id);
        MuonProgress.setFlag('auth-clementia');     // → 重畫：授權標籤變成 Clementia
        say(T('card'), 'ok');
        authTag.classList.add('flash');
        await wait(900);

        // 解開的鎖：一個一個「喀」
        const opened = before.filter(id => !isLocked(POWER_SWITCHES.find(s => s.id === id)));
        for (const id of opened) {
            const row = list.querySelector(`.pwr-row[data-id="${id}"]`);
            if (row) {
                row.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
                row.classList.add('unlocked');
            }
            if (typeof MuonAudio !== 'undefined' && MuonAudio.blip) MuonAudio.blip(1200, { type: 'square', vol: 0.04, len: 0.05 });
            await wait(450);
        }
        await wait(700);

        MuonProgress.set('evac', 'on');             // 警報（syncEvacAlarm）、橫幅、地圖轉紅
        sound('glitch', 0.5);
        say(T('evacOn'), 'warn');
        // 主控台開著的話，重開，讓它顯示警告
        if (typeof openWindows !== 'undefined' && openWindows.has('MUON-07 主控台') && !MuonProgress.has('awake')) {
            closeWindow('MUON-07 主控台');
            openDeskItem('MUON-07 主控台');
        }
        showEvacNotice();
    }

    // 撤離模式啟動的系統通知（紅框小視窗）
    function showEvacNotice() {
        const label = '系統通知 － 緊急撤離模式';
        openWindow({
            label,
            width: 400,
            render: b => {
                const box = make('div', 'dlg evac-notice');
                const msg = make('div', 'dlg-msg');
                const text = make('div', 'evac-notice-text');
                POWER_TEXT.notice.forEach((line, i) => text.appendChild(make('p', i === 0 ? 'evac-notice-title' : '', line)));
                msg.append(make('span', 'dlg-icon', '!'), text);
                const btns = make('div', 'dlg-btns');
                const ok = make('button', 'dlg-btn primary', '確定');
                ok.type = 'button';
                ok.addEventListener('click', () => closeWindow(label));
                btns.appendChild(ok);
                box.append(msg, btns);
                b.appendChild(box);
                setTimeout(() => ok.focus(), 50);
            },
        });
    }

    // 打開人工智能模式 → 叫醒無音
    async function wakeMuon() {
        say(T('aiStart'), 'ok');
        sound('beep');
        await new Promise(r => setTimeout(r, 1200));
        MuonProgress.reach('awake');                // 電量往下掉（progress.js）
        say(T('aiOn'), 'ok');
        if (typeof openWindows !== 'undefined' && openWindows.has('MUON-07 主控台')) closeWindow('MUON-07 主控台');
        openDeskItem('MUON-07 主控台');
    }

    // 關掉基地管理模式之前確認一次
    function confirmBaseOff() {
        const label = '警告 － 基地管理模式';
        sound('glitch', 0.15);
        openWindow({
            label,
            width: 380,
            render: b => {
                const box = make('div', 'dlg');
                const msg = make('div', 'dlg-msg');
                msg.append(make('span', 'dlg-icon', '!'),
                    make('p', '', '關閉「MUON 基地管理模式」後，\n全站工作站、監視器與通訊將立即中斷，\n包含目前的遠端連線。\n\n確定要關閉嗎？'));
                const btns = make('div', 'dlg-btns');
                const cancel = make('button', 'dlg-btn primary', '取消');
                cancel.type = 'button';
                cancel.addEventListener('click', () => closeWindow(label));
                const ok = make('button', 'dlg-btn', '確認');
                ok.type = 'button';
                ok.addEventListener('click', () => { closeWindow(label); powerBlackout(); });
                btns.append(cancel, ok);
                box.append(msg, btns);
                b.appendChild(box);
                setTimeout(() => cancel.focus(), 50);
            },
        });
    }

    if (evacOn()) say(T('evacOn'), 'warn');
    update();
}

// 小失敗：全站斷電 → 黑畫面 → 重新連線（基地管理模式自動恢復）
async function powerBlackout() {
    const wait = ms => new Promise(r => setTimeout(r, ms));
    const sound = (name, arg) => {
        if (typeof MuonAudio !== 'undefined' && typeof MuonAudio[name] === 'function') MuonAudio[name](arg);
    };
    if (typeof MuonAudio !== 'undefined' && MuonAudio.alarm) MuonAudio.alarm(false);

    const black = document.createElement('div');
    black.className = 'blackout';
    document.body.appendChild(black);
    sound('glitch', 0.6);

    const line = (text, cls = '') => {
        const p = document.createElement('p');
        p.className = cls;
        p.textContent = text;
        black.appendChild(p);
    };

    await wait(1600);
    line('連線中斷。', 'warn-text');
    await wait(1400);
    line('MUON 基地管理模式：異常停止');
    await wait(900);
    line('系統自動恢復程序啟動……');
    await wait(1600);
    line('重新建立連線。', 'dim');
    await wait(1200);
    location.reload();                    // 網址已經是 ?continue=1，會直接回到桌面
}
