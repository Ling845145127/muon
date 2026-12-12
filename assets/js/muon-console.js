/* =========================================================
   MUON-07 主控台：無音的五條線＋選項式對話
   對話內容在 muon-talk.js。

   五條線（＝五線譜）的狀態：
     idle   真待機：五條線橫躺，左右飄動；頭尾漸層淡出（對話框也會隱藏）
   背景是深海粒子＋水波光紋（強度在 muon-talk.js 的 background 調）。
     think  思考：五條線直立、間隔拉開、變半透明，一起伸長／縮短（像等化器）
     ready  想好了：「叮」＋水波紋，線變回不透明，停一下
     talk   說話：間隔回到原本，每條線跟著「啵」各自跳動
     rest   假待機：說完話後線保持直立，像波浪一樣一條接一條上下浮動
   玩家一段時間沒動作、或切到別的視窗，才從假待機變回真待機。

   每個狀態只是一組「目標數值」，畫面上的數值每一格都慢慢靠近目標，
   所以狀態之間的切換不會跳，是滑過去的。
   ========================================================= */

class MuonLines {
    // 各狀態的目標：mix 直立程度、spread 間隔倍數、alpha 不透明度、
    //              eq 一起伸縮的幅度、wave 上下浮動的幅度
    static STATES = {
        idle:  { mix: 0, spread: 1,   alpha: 1,    eq: 0, wave: 0 },
        think: { mix: 1, spread: 1.9, alpha: 0.38, eq: 1, wave: 0 },
        ready: { mix: 1, spread: 1.9, alpha: 1,    eq: 0, wave: 0.25 },
        talk:  { mix: 1, spread: 1,   alpha: 1,    eq: 0, wave: 0 },
        rest:  { mix: 1, spread: 1,   alpha: 1,    eq: 0, wave: 1 },
    };
    // 每個數值靠近目標的速度（越大越快）
    static SPEED = { mix: 3.2, spread: 3, alpha: 3.5, eq: 4, wave: 2.4 };

    constructor(canvas, { awareness = 1, background = 0.2, still = false, dust = true, scale = 1 } = {}) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.state = 'idle';
        this.v = { ...MuonLines.STATES.idle };   // 目前畫面上的數值
        this.bumps = [0, 0, 0, 0, 0];            // 說話時每條線的跳動量
        this.ripples = [];                       // 水波紋
        this.glow = 0;                           // 「叮」的瞬間發光
        this.glitch = 0;                         // 過熱（0～1）：線抖動、閃掉、偏紅
        this.awareness = awareness;
        this.scale = scale;                      // 整體大小（首頁的小五條線用 0.42）
        this.still = still;                      // true＝五條線完全不動（節能狀態）
        // 背景：深海粒子＋水波光紋（background＝光紋強度，0～1；0 就只有粒子）
        this.bgStrength = background;
        this.dust = Array.from({ length: dust ? 70 : 0 }, () => ({
            x: Math.random(), y: Math.random(),
            size: Math.random() * 1.4 + 0.4, speed: Math.random() * 0.02 + 0.006, phase: Math.random() * 6,
        }));
        // 光紋先畫在一張很小的圖上（160×75），再放大貼上去：省效能，放大後也剛好變柔和
        this.lightCanvas = document.createElement('canvas');
        this.lightCanvas.width = 160;
        this.lightCanvas.height = 75;
        this.lightCtx = this.lightCanvas.getContext('2d');
        this.lightImage = this.lightCtx.createImageData(160, 75);
        this.running = true;
        this.last = 0;
        this.frame = this.frame.bind(this);

        this.resize();
        this.observer = new ResizeObserver(() => this.resize());
        this.observer.observe(canvas);
        requestAnimationFrame(this.frame);
    }

    resize() {
        const r = window.devicePixelRatio || 1;
        const box = this.canvas.getBoundingClientRect();
        this.canvas.width = Math.round(box.width * r);
        this.canvas.height = Math.round(box.height * r);
        // 用實際的像素數反推寬高：螢幕縮放是 125%、150% 時才不會差一兩個像素
        this.w = this.canvas.width / r;
        this.h = this.canvas.height / r;
        this.ctx.setTransform(r, 0, 0, r, 0, 0);
    }

    setState(state) { this.state = state; }

    // 每說一個字，就讓一條線彈起來
    bump(strength = 1) {
        const k = Math.floor(Math.random() * 5);
        this.bumps[k] = Math.min(1.2, this.bumps[k] + 0.6 * strength + Math.random() * 0.4);
    }

    // 思考完成：水波紋＋發光
    ding() {
        const now = performance.now() / 1000;
        this.ripples.push({ t0: now }, { t0: now + 0.22 }, { t0: now + 0.48 });
        this.glow = 1;
    }

    // 灰 → 青綠 → 最亮的淺青綠
    color() {
        const a = this.awareness;
        const gray = [111, 122, 125], teal = [63, 191, 174], bright = [127, 224, 214];
        const [from, to, t] = a < 0.6 ? [gray, teal, a / 0.6] : [teal, bright, (a - 0.6) / 0.4];
        const c = from.map((v, i) => v + (to[i] - v) * t);
        const red = [208, 96, 90], g = this.glitch * 0.75;      // 過熱：慢慢偏紅
        return c.map((v, i) => Math.round(v + (red[i] - v) * g));
    }

    stop() {
        this.running = false;
        this.observer.disconnect();
    }

    frame(now) {
        // 視窗被關掉（canvas 不在畫面上了）就停止
        if (!this.running || !this.canvas.isConnected) { this.stop(); return; }
        const t = now / 1000;
        const dt = Math.min(0.05, this.last ? t - this.last : 0.016);
        this.last = t;

        // 每個數值往目標靠近（用時間算，螢幕更新率不同也一樣快）
        const target = MuonLines.STATES[this.state];
        for (const key in this.v) {
            const k = 1 - Math.exp(-MuonLines.SPEED[key] * dt);
            this.v[key] += (target[key] - this.v[key]) * k;
        }
        const decay = Math.exp(-7.5 * dt);
        this.bumps = this.bumps.map(b => b * decay);
        this.glow *= Math.exp(-2.5 * dt);

        const { ctx, w, h } = this;
        const { mix, spread, alpha, eq, wave } = this.v;
        const cx = w / 2, cy = h / 2;
        // 用原始像素整張清掉（不受縮放影響），不然最下面一排像素清不到，粒子經過會留下殘影
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        ctx.restore();

        const [r, g, b] = this.color();
        const rgba = a => `rgba(${r},${g},${b},${a})`;
        const life = this.still ? 0 : 0.35 + 0.65 * this.awareness;   // 越醒，動作越大；節能狀態＝0，五條線拉直不動
        const lt = this.still ? 0 : t;                   // 節能狀態：線的時間停住

        this.drawBackground(t, r, g, b, rgba);
        this.drawRipples(t, cx, cy, rgba);

        const N = 41;
        const S = this.scale;
        for (let k = 0; k < 5; k++) {
            // 過熱：偶爾整條線閃掉、位置亂抖
            if (this.glitch > 0 && Math.random() < this.glitch * 0.2) continue;
            const jx = this.glitch ? (Math.random() - 0.5) * this.glitch * 14 * S : 0;
            const jy = this.glitch ? (Math.random() - 0.5) * this.glitch * 8 * S : 0;
            // 直立時：長度（半長）和上下位置
            const half = S * (11
                + eq * 28 * (0.5 + 0.5 * Math.sin(lt * 5 + k * 0.35))     // 思考：一起伸縮
                + this.bumps[k] * 38                                     // 說話：各自跳動
                + wave * 3 * Math.sin(lt * 1.4 + k * 1.1));               // 假待機：微微呼吸
            const lift = S * wave * 9 * Math.sin(lt * 1.8 - k * 0.75);    // 假待機：像波浪一樣上下

            const pts = [];
            for (let i = 0; i < N; i++) {
                const u = i / (N - 1);
                // 橫躺：一組五線譜，左右飄動
                const hx = cx + (u - 0.5) * w * 0.62 + Math.sin(lt * 0.6 + k) * 6 * S * life;
                const hy = cy + (k - 2) * 14 * S
                    + Math.sin(u * Math.PI * 2.4 + lt * 1.3 + k * 0.6) * 5 * S * life;
                // 直立：五條並排的線段
                const vx = cx + (k - 2) * 18 * S * spread;
                const vy = cy + lift + (u - 0.5) * 2 * half;
                pts.push([hx + (vx - hx) * mix + jx, hy + (vy - hy) * mix + jy]);
            }

            // 頭尾漸層：只有橫躺時明顯，直立時慢慢消失
            const edge = 0.3 * (1 - mix);
            const [x0, y0] = pts[0], [x1, y1] = pts[N - 1];
            const grad = ctx.createLinearGradient(x0, y0, x1, y1);
            grad.addColorStop(0, rgba(mix));
            grad.addColorStop(edge, rgba(1));
            grad.addColorStop(1 - edge, rgba(1));
            grad.addColorStop(1, rgba(mix));

            ctx.globalAlpha = alpha;
            ctx.beginPath();
            pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
            ctx.strokeStyle = grad;
            ctx.lineWidth = Math.max(1.5, 3 * S);
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.shadowColor = rgba(0.4 + 0.4 * this.awareness + 0.2 * this.glow);
            ctx.shadowBlur = (8 + 14 * this.glow) * S;
            ctx.stroke();
        }
        ctx.globalAlpha = 1;
        ctx.shadowBlur = 0;
        requestAnimationFrame(this.frame);
    }

    // 背景：水波折射的光紋（從上面照下來，越往下越淡）＋慢慢往上飄的粒子
    drawBackground(t, r, g, b, rgba) {
        const { ctx, w, h } = this;
        if (this.bgStrength > 0) {
            const cw = 160, chh = 75, d = this.lightImage.data;
            const alphaMax = 240 * this.bgStrength;
            for (let j = 0; j < chh; j++) {
                const fade = Math.pow(1 - j / chh, 1.6);
                for (let i = 0; i < cw; i++) {
                    const u = i * 0.09, v = j * 0.12;
                    const s = Math.sin(u + t * 0.7)
                        + Math.sin(v * 1.3 - t * 0.5 + Math.sin(u * 0.5 + t * 0.3) * 2)
                        + Math.sin((u + v) * 0.7 + t * 0.9)
                        + Math.sin(Math.hypot(u - 7, v - 3) * 0.9 - t * 1.1);
                    let c = 1 - Math.abs(s) / 1.2;
                    c = c < 0 ? 0 : c * c * c;
                    const k = (j * cw + i) * 4;
                    d[k] = r; d[k + 1] = g; d[k + 2] = b;
                    d[k + 3] = Math.min(255, c * fade * alphaMax);
                }
            }
            this.lightCtx.putImageData(this.lightImage, 0, 0);
            ctx.imageSmoothingEnabled = true;
            ctx.drawImage(this.lightCanvas, 0, 0, w, h);
        }
        for (const p of this.dust) {
            p.y -= p.speed * 0.05;
            if (p.y < 0) { p.y = 1; p.x = Math.random(); }
            ctx.fillStyle = rgba(0.12 + 0.12 * Math.sin(t + p.phase));
            ctx.beginPath();
            ctx.arc(p.x * w + Math.sin(t * 0.4 + p.phase) * 6, p.y * h, p.size, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    // 水波紋：從中間往外擴散的扁橢圓，像水面上的漣漪
    drawRipples(t, cx, cy, rgba) {
        const LIFE = 1.6;
        this.ripples = this.ripples.filter(rp => t - rp.t0 < LIFE);
        const { ctx } = this;
        for (const rp of this.ripples) {
            const age = t - rp.t0;
            if (age < 0) continue;
            const p = age / LIFE;
            const ease = 1 - Math.pow(1 - p, 3);
            const rx = 24 + ease * Math.min(this.w * 0.42, 220);
            ctx.beginPath();
            ctx.ellipse(cx, cy, rx, rx * 0.38, 0, 0, Math.PI * 2);
            ctx.strokeStyle = rgba(0.55 * Math.pow(1 - p, 2));
            ctx.lineWidth = 1.5 * (1 - p) + 0.5;
            ctx.stroke();
        }
    }
}

/* ---------------------------------------------------------
   主控台視窗
   --------------------------------------------------------- */

// talk：對話資料（muon-talk.js）。醒來前用 MUON_TALK_DORMANT（節能狀態），醒來後用 MUON_TALK
function renderMuonConsole(container, talk = MUON_TALK) {
    const aware = talk.awareness;
    const IDLE_AFTER = talk.idleAfter || 15000;    // 多久沒動作就回到真待機（毫秒）

    const app = document.createElement('div');
    app.className = 'muon-console' + (aware >= 0.8 ? ' awake' : '');

    const stage = document.createElement('div');
    stage.className = 'mc-stage';
    const canvas = document.createElement('canvas');
    canvas.className = 'mc-lines';
    canvas.setAttribute('aria-hidden', 'true');
    stage.appendChild(canvas);

    const speech = document.createElement('div');
    speech.className = 'mc-speech';
    speech.setAttribute('aria-live', 'polite');

    const options = document.createElement('div');
    options.className = 'mc-options';

    app.append(stage, speech, options);
    container.appendChild(app);

    // 第一次醒來：先跑開機（五條線從灰色拉直慢慢亮起來、動起來）
    const needReboot = !!talk.reboot && !!MuonProgress.get('halted') && MuonProgress.flag('muon-booted');
    const needBoot = (!!talk.boot && !MuonProgress.flag('muon-booted')) || needReboot;
    const lines = new MuonLines(canvas, {
        awareness: needBoot ? 0 : aware,
        background: needBoot ? 0 : talk.background ?? 0.2,
        still: !!talk.still || needBoot,
    });
    const sleep = ms => new Promise(res => setTimeout(res, ms));
    const alive = () => app.isConnected;
    const audio = name => typeof MuonAudio !== 'undefined' && typeof MuonAudio[name] === 'function';

    let busy = false;          // 正在想／說話
    let asleep = true;         // 真待機（一開始是）
    let windowActive = true;
    let idleTimer = null;

    // 說話的音高：越醒越接近旋律（小調音階），沒醒時是隨機的音高
    const scale = [440, 494, 523, 587, 659, 698, 784, 880];
    function voiceFreq() {
        if (Math.random() < aware) return scale[Math.floor(Math.random() * scale.length)];
        return 440 + Math.random() * 440;
    }

    /* ---------- 真待機／假待機 ---------- */

    function goIdle() {
        clearTimeout(idleTimer);
        if (busy || asleep || !alive()) return;
        asleep = true;
        lines.setState('idle');
        speech.classList.add('asleep');
    }

    function armIdleTimer() {
        clearTimeout(idleTimer);
        idleTimer = setTimeout(goIdle, IDLE_AFTER);
    }

    // 從真待機醒來：線站起來、對話框出現
    async function wake() {
        if (!asleep) return;
        asleep = false;
        speech.classList.remove('asleep');
        if (talk.silent) return;           // 節能狀態：線不會站起來
        lines.setState('rest');
        await sleep(650);
    }

    // 切到別的視窗 → 真待機；切回來 → 線站起來看著你
    setTimeout(() => {
        const win = app.closest('.window');
        if (!win) return;
        new MutationObserver(() => {
            const active = win.classList.contains('active');
            if (active === windowActive) return;
            windowActive = active;
            if (!active) goIdle();
            else if (!busy && asleep) { wake(); armIdleTimer(); }
        }).observe(win, { attributes: true, attributeFilter: ['class'] });
    }, 0);

    /* ---------- 說話 ---------- */

    // 只留最近的兩句話，舊的變暗
    function newSentence() {
        const p = document.createElement('p');
        p.className = 'mc-line';
        speech.appendChild(p);
        while (speech.children.length > 2) speech.firstElementChild.remove();
        [...speech.children].forEach(c => c.classList.toggle('old', c !== p));
        return p;
    }

    let sayWarn = false;
    async function say(text) {
        const p = newSentence();
        if (sayWarn) p.classList.add('warn');
        // 節能狀態（silent）：不是無音在說話，只是系統訊息，一次整行出現、沒有聲音
        if (talk.silent) {
            p.textContent = text;
            if (audio('tick')) MuonAudio.tick();
            await sleep(500);
            return;
        }
        const chars = [...text];
        let started = false;
        for (let i = 0; i < chars.length; i++) {
            if (!alive()) return;
            const ch = chars[i];
            p.textContent += ch;
            if (ch === '…') { await sleep(chars[i + 1] === '…' ? 0 : 420); continue; }
            if ('。？！'.includes(ch)) { await sleep(260); continue; }
            if ('，、～ '.includes(ch)) { await sleep(120); continue; }
            // 第一個字出現時，間隔才回到原本、開始跳動
            if (!started) { lines.setState('talk'); started = true; }
            lines.bump(1);
            if (audio('voice')) MuonAudio.voice(voiceFreq());
            await sleep(70 + Math.random() * 40);
        }
        lines.setState('rest');            // 說完：線保持直立，假待機
        await sleep(650);
    }

    async function play(id) {
        const node = talk.nodes[id];
        if (!node || !alive()) return;
        clearTimeout(idleTimer);
        busy = true;
        options.innerHTML = '';
        if (node.run) node.run();                  // 走到這段時要做的事（例如解除撤離模式）
        await wake();

        if (node.think) {
            lines.setState('think');
            await sleep(node.think);
            if (!alive()) return;
            // 想好了：「叮」＋水波紋，線變回不透明，停一下再開口
            lines.setState('ready');
            lines.ding();
            if (audio('ding')) MuonAudio.ding();
            await sleep(700);
        }
        for (const s of node.say || []) {
            sayWarn = !!node.warn;                  // warn: true → 紅字
            await say(s.replace(/\{power\}/g, MuonProgress.power()));   // {power}＝目前電量
            if (!alive()) return;
        }
        busy = false;
        if (node.flag) MuonProgress.setFlag(node.flag);

        if (node.end) { muonTrialEnd(); return; }
        if (node.ask) { showAsk(node.ask); return; }

        const opts = typeof node.options === 'function' ? node.options() : node.options;
        if (opts) {
            opts.forEach((o, i) => {
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'mc-option';
                btn.textContent = o.text;
                btn.style.animationDelay = (i * 60) + 'ms';
                btn.addEventListener('click', () => {
                    if (busy) return;
                    if (audio('tick')) MuonAudio.tick();
                    play(o.next);
                });
                options.appendChild(btn);
            });
            // 說完了：使用者已經切走 → 直接真待機；否則開始計時
            if (!windowActive) goIdle();
            else armIdleTimer();
        } else if (node.next) {
            play(node.next);
        }
    }

    /* ---------- 輸入答案（身分驗證） ---------- */

    // 比對答案：不分大小寫，忽略空白和標點
    const normalize = t => t.toLowerCase().replace(/[\s。．.，,、！!？?「」"'：:]/g, '');

    function showAsk(ask) {
        clearTimeout(idleTimer);                   // 等玩家作答時不回到待機
        options.innerHTML = '';
        const form = document.createElement('form');
        form.className = 'mc-ask';
        const input = document.createElement('input');
        input.type = 'text';
        input.className = 'mc-input';
        input.autocomplete = 'off';
        input.spellcheck = false;
        input.setAttribute('aria-label', '輸入答案');
        input.placeholder = '輸入答案';
        input.addEventListener('input', () => { if (audio('tick')) MuonAudio.tick(); });
        const btn = document.createElement('button');
        btn.type = 'submit';
        btn.className = 'mc-option';
        btn.textContent = '送出';
        form.append(input, btn);
        const wrong = document.createElement('p');
        wrong.className = 'mc-wrong';
        wrong.setAttribute('aria-live', 'polite');
        options.append(wrong, form);

        form.addEventListener('submit', async e => {
            e.preventDefault();
            if (busy) return;
            const value = normalize(input.value);
            if (!value) return input.focus();
            if (ask.answers.some(a => normalize(a) === value)) {
                if (audio('tick')) MuonAudio.tick();
                play(ask.next);
            } else {
                // 答錯：題目留在畫面上，錯誤訊息出現在輸入框上方，輸入框晃一下
                if (audio('glitch')) MuonAudio.glitch(0.12);
                wrong.textContent = ask.wrong || '答案不符。';
                input.value = '';
                form.classList.remove('shake');
                void form.offsetWidth;
                form.classList.add('shake');
                lines.bump(0.6);
                input.focus();
            }
        });
        setTimeout(() => input.focus(), 50);
    }

    /* ---------- 開機（只有第一次醒來） ---------- */

    // awareness／背景亮度慢慢變到目標
    function tweenAware(target, ms = 1200) {
        const from = lines.awareness, bgFrom = lines.bgStrength;
        const bgTo = (talk.background ?? 0.2) * target;
        const t0 = performance.now();
        const step = now => {
            if (!alive()) return;
            const k = Math.min(1, (now - t0) / ms);
            lines.awareness = from + (target - from) * k;
            lines.bgStrength = bgFrom + (bgTo - bgFrom) * k;
            if (k < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
    }

    async function boot() {
        busy = true;
        const log = document.createElement('div');
        log.className = 'mc-boot';
        log.setAttribute('aria-live', 'polite');
        app.insertBefore(log, options);            // 放在下面，靠近選項
        const BAR = 14;

        for (const step of (needReboot ? talk.reboot : talk.boot)) {
            if (!alive()) return;
            const text = step.text.replace(/\{power\}/g, MuonProgress.power());
            const row = document.createElement('div');
            row.className = 'mc-boot-line ' + (step.type || '');
            log.appendChild(row);
            while (log.children.length > 4) log.firstElementChild.remove();   // 一次最多留 4 行

            // 五條線的動作
            if (step.lines === 'move') lines.still = false;
            if (step.lines === 'think') { lines.still = false; lines.setState('think'); }
            if (step.lines === 'ready') {
                lines.setState('ready');
                lines.ding();
                if (audio('ding')) MuonAudio.ding();
            }
            if (step.aware !== undefined) tweenAware(step.aware, step.bar || 1200);

            if (step.bar) {
                // 進度條
                row.classList.add('bar');
                const t0 = performance.now();
                while (alive()) {
                    const k = Math.min(1, (performance.now() - t0) / step.bar);
                    const n = Math.round(BAR * k);
                    row.textContent = `${text} [${'█'.repeat(n)}${'░'.repeat(BAR - n)}] ${String(Math.floor(k * 100)).padStart(3)}%`;
                    log.scrollTop = log.scrollHeight;
                    if (k >= 1) break;
                    await sleep(90);
                }
                row.classList.remove('bar');
                row.classList.add('ok');
            } else {
                row.textContent = text;
                if (step.type === 'warn') { if (audio('glitch')) MuonAudio.glitch(0.08); }
                else if (audio('tick')) MuonAudio.tick();
            }
            log.scrollTop = log.scrollHeight;
            await sleep(step.wait ?? 260);
        }

        log.classList.add('done');
        await sleep(1600);                         // 等高度收完（CSS transition）
        log.remove();
        MuonProgress.setFlag('muon-booted');
        lines.awareness = aware;
        busy = false;
    }

    /* ---------- 過熱（配電關掉無音區主機冷卻，power.js 的 MuonHeat） ---------- */
    if (!talk.silent) {
        const BLOCKS = '█▓▒░';
        const onHeat = e => {
            if (!alive()) { document.removeEventListener('muon:heat', onHeat); return; }
            const h = e.detail;
            lines.glitch = h;
            // 對話框的字慢慢被亂碼吃掉（恢復時還原）
            speech.querySelectorAll('.mc-line').forEach(p => {
                if (h && !p.dataset.orig) p.dataset.orig = p.textContent;
                const o = p.dataset.orig;
                if (o === undefined) return;
                p.textContent = h ? [...o].map(c => Math.random() < h * 0.6 ? BLOCKS[Math.random() * 4 | 0] : c).join('') : o;
                if (!h) delete p.dataset.orig;
            });
            if (h && Math.random() < 0.25 + h * 0.6 && audio('glitch')) MuonAudio.glitch(0.04 + h * 0.2);
        };
        const onHalt = async () => {
            document.removeEventListener('muon:heat', onHeat);
            document.removeEventListener('muon:halt', onHalt);
            if (!alive()) return;
            busy = true;
            clearTimeout(idleTimer);
            options.innerHTML = '';
            // 最後猛烈閃一下 → 線變灰、拉直、暗掉
            lines.glitch = 1;
            if (audio('glitch')) MuonAudio.glitch(0.9);
            await sleep(700);
            lines.glitch = 0;
            lines.setState('idle');
            tweenAware(0, 1400);
            const p = newSentence();
            p.classList.add('warn');
            p.textContent = '緊急停機。';
            await sleep(900);
            lines.still = true;
            app.classList.add('halting');
            await sleep(1500);
            // 換成停機的畫面（muon-talk.js 的 MUON_TALK_HALTED）
            if (typeof openWindows !== 'undefined' && openWindows.has('MUON-07 主控台')) {
                closeWindow('MUON-07 主控台');
                openDeskItem('MUON-07 主控台');
            }
        };
        document.addEventListener('muon:heat', onHeat);
        document.addEventListener('muon:halt', onHalt);
    }

    // 視窗打開後稍等一下：第一次醒來先開機，然後才開口
    setTimeout(async () => {
        if (needBoot) await boot();
        if (needReboot) MuonProgress.set('halted', false);
        if (alive()) play(typeof talk.start === 'function' ? talk.start() : talk.start);
    }, 600);
}

/* ---------------------------------------------------------
   體驗版結束：畫面全黑，只剩「歡迎回來，maint_03。」→ 淡出 →「體驗版到此結束」
   --------------------------------------------------------- */
async function muonTrialEnd() {
    const wait = ms => new Promise(r => setTimeout(r, ms));
    const sound = (name, arg) => {
        if (typeof MuonAudio !== 'undefined' && typeof MuonAudio[name] === 'function') MuonAudio[name](arg);
    };
    const demo = !!(typeof MuonPlayTime === 'undefined' || !MuonPlayTime.elapsed());
    const playMs = demo ? 0 : MuonPlayTime.elapsed();
    if (!demo) {                                   // 記下這台瀏覽器最快的通關時間（紀錄頁顯示）
        try {
            const best = Number(localStorage.getItem('muon-clear-time')) || 0;
            if (!best || playMs < best) localStorage.setItem('muon-clear-time', String(playMs));
        } catch (e) { /* 忽略 */ }
    }
    MuonProgress.reach('verified');                // 電量 10% → 9%

    const ov = document.createElement('div');
    ov.className = 'trial-end';
    document.body.appendChild(ov);
    await wait(50);
    ov.classList.add('show');                      // 慢慢變黑
    await wait(2200);

    // 只剩這一行：逐字出現，每個字都是無音的聲音
    const line = document.createElement('p');
    line.className = 'trial-line';
    ov.appendChild(line);
    const scale = [440, 494, 523, 587, 659, 698, 784, 880];
    for (const ch of '歡迎回來，maint_03。') {
        line.textContent += ch;
        if (!'，。'.includes(ch)) sound('voice', scale[Math.floor(Math.random() * scale.length)]);
        await wait(ch === '，' ? 420 : 140);
    }
    await wait(3600);
    line.classList.add('fade');
    await wait(1800);
    line.remove();

    const end = document.createElement('div');
    end.className = 'trial-final';
    const h = document.createElement('p');
    h.className = 'trial-title';
    h.textContent = '體驗版到此結束';
    const sub = document.createElement('p');
    sub.className = 'trial-sub';
    sub.textContent = '感謝遊玩。完整版製作中。';
    const btns = document.createElement('div');
    btns.className = 'trial-btns';
    const home = document.createElement('a');
    home.className = 'btn btn-primary';
    home.href = 'index.html';
    home.textContent = '回到首頁';
    const stay = document.createElement('button');
    stay.type = 'button';
    stay.className = 'btn btn-secondary';
    stay.textContent = '留在桌面';
    stay.addEventListener('click', () => ov.remove());
    btns.append(home, stay);
    end.append(h, sub, trialRecordForm(playMs, demo, sound), btns);
    ov.appendChild(end);
}

// 留下連線紀錄（Firebase）：代號、留下一句話、試玩心得（只有製作者看得到）
function trialRecordForm(playMs, demo, sound) {
    const form = document.createElement('form');
    form.className = 'trial-form';
    form.noValidate = true;

    const field = (label, el, note) => {
        const wrap = document.createElement('label');
        wrap.className = 'trial-field';
        const t = document.createElement('span');
        t.className = 'trial-label';
        t.textContent = label;
        if (note) {
            const n = document.createElement('em');
            n.textContent = note;
            t.appendChild(n);
        }
        wrap.append(t, el);
        return wrap;
    };
    const input = (max, ph) => {
        const el = document.createElement('input');
        el.type = 'text';
        el.maxLength = max;
        el.placeholder = ph;
        el.autocomplete = 'off';
        el.spellcheck = false;
        return el;
    };
    const name = input(12, '不填就顯示「匿名」');
    const msg = input(60, '最多 60 字');
    const fb = document.createElement('textarea');
    fb.maxLength = 500;
    fb.rows = 3;
    fb.placeholder = '最多 500 字';

    const time = document.createElement('p');
    time.className = 'trial-time mono';
    time.textContent = demo ? 'DEMO' : '用時 ' + MuonPlayTime.format(playMs);

    const send = document.createElement('button');
    send.type = 'submit';
    send.className = 'btn btn-secondary';
    send.textContent = '送出紀錄';
    const state = document.createElement('p');
    state.className = 'trial-state';

    form.append(time, field('代號', name), field('留下一句話', msg, '公開'), field('試玩心得', fb, '只有製作者看得到'), send, state);

    // 打字聲；也不要讓桌面的快捷鍵（Esc 等）吃掉按鍵
    form.addEventListener('keydown', e => {
        e.stopPropagation();
        if (e.key.length === 1 || e.key === 'Backspace') sound('tick');
    });

    let busy = false;
    form.addEventListener('submit', async e => {
        e.preventDefault();
        if (busy) return;
        const n = name.value.trim() || '匿名';     // 三欄都是選填：沒填代號就當匿名
        if (typeof MuonRecords === 'undefined' || !MuonRecords.configured()) {
            state.textContent = '無法連線至紀錄伺服器。';
            state.className = 'trial-state warn';
            return;
        }
        busy = true;
        send.disabled = true;
        state.className = 'trial-state';
        state.textContent = '傳送中……';
        try {
            await MuonRecords.submit({ name: n, message: msg.value.trim(), feedback: fb.value.trim(), playMs, demo });
            sound('ding');
            const ok = document.createElement('div');
            ok.className = 'trial-sent';
            const p = document.createElement('p');
            p.textContent = '紀錄已送出。';
            const link = document.createElement('a');
            link.className = 'btn btn-secondary';
            link.href = 'records.html';
            link.textContent = '查看紀錄';
            ok.append(p, link);
            form.replaceWith(ok);
        } catch (err) {
            busy = false;
            send.disabled = false;
            state.textContent = '傳送失敗，請稍後再試。';
            state.className = 'trial-state warn';
        }
    });
    return form;
}
