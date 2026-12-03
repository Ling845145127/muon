/* =========================================================
   操作方式頁 guide.js
   - 左側目錄的 scrollspy 在 about.js
   - 這裡是三個會自己播放的操作示範：終端機、桌面視窗、Echo
     捲到示範那裡才開始播，捲走就停；循環播放
     系統開啟「減少動態效果」時，直接顯示最後的畫面、不播動畫
   - 示範裡的檔案和對話都是假的，不會爆雷
   ========================================================= */

const DEMO_REDUCE = typeof REDUCE_MOTION !== 'undefined' && REDUCE_MOTION;
const STOP = Symbol('stop');

/* ---------- 小工具 ---------- */

function h(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
}

// 一個示範的播放器：start() 開始循環、stop() 立刻停下
class DemoPlayer {
    constructor(screen, script) {
        this.screen = screen;
        this.script = script;
        this.token = 0;
        this.playing = false;
    }

    start() {
        if (this.playing) return;
        this.playing = true;
        this.loop(++this.token);
    }

    stop() {
        this.playing = false;
        this.token++;
    }

    async loop(t) {
        const self = this;
        const alive = () => t === self.token;
        const ctx = {
            // 等一下；如果示範已經被停掉，就中斷整段腳本
            sleep: ms => new Promise((resolve, reject) => {
                setTimeout(() => (alive() ? resolve() : reject(STOP)), DEMO_REDUCE ? 0 : ms);
            }),
            // 在 ms 毫秒內，每一格畫面呼叫 fn(0→1)
            tween: (ms, fn) => new Promise((resolve, reject) => {
                if (DEMO_REDUCE) { fn(1); return resolve(); }
                const t0 = performance.now();
                const step = now => {
                    if (!alive()) return reject(STOP);
                    const p = Math.min(1, (now - t0) / ms);
                    fn(p < .5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2);   // 先慢、中間快、最後慢
                    p < 1 ? requestAnimationFrame(step) : resolve();
                };
                requestAnimationFrame(step);
            }),
        };
        try {
            do {
                await this.script(ctx);
                if (DEMO_REDUCE) break;
                await ctx.sleep(2200);
            } while (alive());
        } catch (e) {
            if (e !== STOP) throw e;
        }
    }
}

// 畫面右上角短暫亮起按下的鍵，例如 Tab、Enter
function keyFlash(screen, ctx) {
    let badge = screen.querySelector('.demo-key');
    if (!badge) { badge = h('kbd', 'demo-key'); screen.appendChild(badge); }
    badge.classList.remove('show');
    return async (label, ms = 520) => {
        badge.textContent = label;
        badge.classList.add('show');
        await ctx.sleep(ms);
        badge.classList.remove('show');
    };
}

// 示範用的滑鼠游標
function makeCursor(screen, ctx) {
    let el = screen.querySelector('.demo-cursor');
    if (!el) el = makeCursorEl(screen);
    el.classList.remove('down');
    let x = 0, y = 0;
    const place = () => { el.style.transform = `translate(${x}px, ${y}px)`; };
    return makeCursorApi(screen, ctx, el, () => [x, y], (nx, ny) => { x = nx; y = ny; place(); });
}

function makeCursorEl(screen) {
    const el = h('div', 'demo-cursor');
    el.innerHTML = '<svg viewBox="0 0 12 18" width="14" height="21" aria-hidden="true">'
        + '<path d="M1 1 L1 15 L4.5 11.5 L7 17 L9 16 L6.5 10.5 L11 10.5 Z" fill="#c8d0d2" stroke="#0a0d0f" stroke-width="1"/></svg>';
    screen.appendChild(el);
    return el;
}

function makeCursorApi(screen, ctx, el, get, set) {
    return {
        el,
        jump(nx, ny) { set(nx, ny); },
        async move(nx, ny, ms = 700) {
            const [sx, sy] = get();
            await ctx.tween(ms, p => set(sx + (nx - sx) * p, sy + (ny - sy) * p));
        },
        async click() {
            el.classList.add('down');
            await ctx.sleep(140);
            el.classList.remove('down');
        },
        // 某個元素中心（或指定位置）在示範畫面裡的座標
        at(target, fx = .5, fy = .5) {
            const r = target.getBoundingClientRect();
            const s = screen.getBoundingClientRect();
            return [r.left - s.left + r.width * fx, r.top - s.top + r.height * fy];
        },
    };
}

/* ---------- 示範一：終端機 ---------- */

const CMD_DESC = {
    login: '登入帳號',
    ls: '列出資料夾內容',
    cat: '讀取檔案內容',
    cd: '切換資料夾',
    clear: '清空畫面',
};

function demoTerminal(screen) {
    const bar = h('div', 'dt-bar');
    const out = h('div', 'dt-out');
    const entry = h('div', 'dt-entry');
    const suggest = h('ul', 'dt-suggest');
    const line = h('div', 'dt-line');
    const prompt = h('span', 'dt-prompt', '>');
    const text = h('span', 'dt-text');
    const caret = h('span', 'dt-caret');
    line.append(prompt, text, caret);
    entry.append(suggest, line);
    screen.append(bar, out, entry);

    const print = (s, cls = '') => { out.appendChild(h('div', cls, s)); out.scrollTop = out.scrollHeight; };
    const showSuggest = (items, sel = 0) => {
        suggest.innerHTML = '';
        suggest.hidden = !items.length;
        items.forEach(([name, desc], i) => {
            const li = h('li', i === sel ? 'sel' : '');
            li.append(h('span', '', name), h('span', 'desc', desc || ''));
            suggest.appendChild(li);
        });
    };
    const cmdSuggest = word => Object.keys(CMD_DESC)
        .filter(c => word && c.startsWith(word))
        .map(c => [c, CMD_DESC[c]]);

    return async ctx => {
        const key = keyFlash(screen, ctx);
        const type = async (s, { mask = false, suggestCmd = false } = {}) => {
            for (const ch of s) {
                text.textContent += mask ? '*' : ch;
                if (suggestCmd) showSuggest(cmdSuggest(text.textContent));
                await ctx.sleep(130 + Math.random() * 90);
            }
        };

        // 重設
        out.innerHTML = '';
        bar.textContent = 'MUON-07　未登入';
        prompt.textContent = '>';
        text.textContent = '';
        showSuggest([]);
        await ctx.sleep(900);

        // 1. 打 log，上方跳出建議，按 Tab 補完
        await type('log', { suggestCmd: true });
        await ctx.sleep(500);
        await key('Tab');
        text.textContent = 'login ';
        showSuggest([]);
        await ctx.sleep(300);

        // 2. 輸入帳號、按 Enter，再輸入密碼（會變成星號）
        await type('service');
        await ctx.sleep(400);
        await key('Enter', 360);
        print('> login service', 'dim');
        text.textContent = '';
        prompt.textContent = '密碼：';
        await ctx.sleep(500);
        await type('muon2004', { mask: true });
        await ctx.sleep(400);
        await key('Enter', 360);
        print('密碼：********', 'dim');
        text.textContent = '';
        prompt.textContent = '>';
        await ctx.sleep(600);
        print('認證成功。', 'ok');
        print('歡迎，service。', 'ok');
        bar.textContent = 'service@MUON-07:~';
        await ctx.sleep(1200);

        // 3. 打 ca，補完成 cat，再補完檔名
        await type('c', { suggestCmd: true });
        await ctx.sleep(500);
        await type('a', { suggestCmd: true });
        await ctx.sleep(400);
        await key('Tab');
        text.textContent = 'cat ';
        showSuggest([['範例.txt', '']]);
        await ctx.sleep(700);
        await key('Tab');
        text.textContent = 'cat 範例.txt';
        showSuggest([]);
        await ctx.sleep(500);
        await key('Enter', 360);
        print('> cat 範例.txt', 'dim');
        text.textContent = '';
        await ctx.sleep(300);
        print('這是手冊示範用的檔案。', 'file');
        print('實際的檔案內容，請自行連線查看。', 'file');
        await ctx.sleep(2600);
    };
}

/* ---------- 示範二：桌面視窗 ---------- */

function demoDesktop(screen) {
    const icons = h('div', 'dd-icons');
    const mkIcon = (label, glyph) => {
        const ic = h('div', 'dd-icon');
        ic.append(h('span', 'dd-glyph ' + glyph), h('span', '', label));
        icons.appendChild(ic);
        return ic;
    };
    const iconChat = mkIcon('Echo', 'chat');
    const iconSheet = mkIcon('值班表', 'sheet');
    const iconText = mkIcon('記事.txt', 'text');
    const layer = h('div', 'dd-layer');
    const task = h('div', 'dd-task');
    const taskWins = h('div', 'dd-task-wins');
    task.append(h('span', 'dd-start', '▣ MUON'), taskWins);
    screen.append(icons, layer, task);

    let z = 1;
    const wins = [];
    const focus = w => {
        wins.forEach(o => { o.el.classList.toggle('active', o === w); o.btn.classList.toggle('active', o === w); });
        w.el.style.zIndex = ++z;
    };
    const open = (title, fx, fy) => {
        const el = h('div', 'dd-win');
        const barEl = h('div', 'dd-bar');
        barEl.append(h('span', '', title), h('span', 'dd-x', '✕'));
        const body = h('div', 'dd-body');
        for (let i = 0; i < 4; i++) {
            const row = h('i');
            row.style.width = (45 + Math.random() * 45) + '%';
            body.appendChild(row);
        }
        el.append(barEl, body);
        const W = screen.clientWidth, H = screen.clientHeight;
        const w = { el, bar: barEl, x: W * fx, y: H * fy, btn: h('span', 'dd-task-win', title) };
        el.style.left = w.x + 'px';
        el.style.top = w.y + 'px';
        layer.appendChild(el);
        taskWins.appendChild(w.btn);
        wins.push(w);
        focus(w);
        return w;
    };
    const close = w => {
        w.el.remove();
        w.btn.remove();
        wins.splice(wins.indexOf(w), 1);
        if (wins.length) focus(wins[wins.length - 1]);
    };

    return async ctx => {
        const key = keyFlash(screen, ctx);
        const cur = makeCursor(screen, ctx);

        // 重設
        wins.slice().forEach(close);
        [iconChat, iconSheet, iconText].forEach(i => i.classList.remove('sel'));
        cur.jump(screen.clientWidth * .7, screen.clientHeight * .7);
        await ctx.sleep(700);

        // 1. 點開 Echo
        await cur.move(...cur.at(iconChat));
        await cur.click();
        iconChat.classList.add('sel');
        const a = open('Echo', .28, .12);
        await ctx.sleep(800);

        // 2. 點開值班表（疊在上面）
        await cur.move(...cur.at(iconSheet));
        await cur.click();
        iconChat.classList.remove('sel');
        iconSheet.classList.add('sel');
        const b = open('值班表', .42, .32);
        await ctx.sleep(800);

        // 3. 點一下 Echo 露出來的標題列 → 移到最上層
        await cur.move(...cur.at(a.bar, .18, .5));
        await cur.click();
        iconSheet.classList.remove('sel');
        focus(a);
        await ctx.sleep(500);

        // 4. 按住標題列拖曳
        cur.el.classList.add('down');
        a.el.classList.add('dragging');
        const [cx, cy] = cur.at(a.bar, .18, .5);
        const sx = a.x, sy = a.y;
        const dx = -screen.clientWidth * .14, dy = screen.clientHeight * .22;
        await ctx.tween(1000, p => {
            a.el.style.left = (sx + dx * p) + 'px';
            a.el.style.top = (sy + dy * p) + 'px';
            cur.jump(cx + dx * p, cy + dy * p);
        });
        a.x = sx + dx; a.y = sy + dy;
        cur.el.classList.remove('down');
        a.el.classList.remove('dragging');
        await ctx.sleep(700);

        // 5. 點工作列切回值班表
        await cur.move(...cur.at(b.btn));
        await cur.click();
        focus(b);
        await ctx.sleep(900);

        // 6. 按 Esc 關掉最上層的視窗
        await key('Esc', 600);
        close(b);
        await ctx.sleep(2200);
    };
}

/* ---------- 示範三：Echo 聊天紀錄 ---------- */

const DEMO_CHANNELS = [
    {
        name: '示範頻道',
        msgs: [
            ['A', '早安'],
            ['B', '早～今天餐廳有什麼'],
            ['A', '跟昨天一樣'],
            ['C', '跟前天也一樣'],
            ['B', '……'],
            ['A', '誰拿走我的馬克杯'],
            ['C', '藍色那個？在觀景走廊'],
            ['A', '謝啦'],
            ['B', '@你 下午記得交表'],
            ['C', '我先去忙了'],
        ],
    },
    {
        name: '午休閒聊',
        msgs: [
            ['C', '下一班潛艇是哪天'],
            ['A', '還有九天'],
            ['C', '好想吃炸雞'],
            ['B', '我也是'],
        ],
    },
];

function demoChat(screen) {
    const side = h('div', 'dc-side');
    const main = h('div', 'dc-main');
    const head = h('div', 'dc-head');
    const list = h('div', 'dc-list');
    main.append(head, list);
    screen.append(side, main);

    const chBtns = DEMO_CHANNELS.map(ch => {
        const b = h('div', 'dc-ch');
        b.append(h('span', 'dc-av'), h('span', '', ch.name));
        side.appendChild(b);
        return b;
    });

    const show = i => {
        chBtns.forEach((b, j) => b.classList.toggle('active', i === j));
        const ch = DEMO_CHANNELS[i];
        head.textContent = ch.name;
        list.innerHTML = '';
        ch.msgs.forEach(([who, msg]) => {
            const m = h('div', 'dc-msg' + (msg.includes('@你') ? ' me' : ''));
            const body = h('div', 'dc-text');
            body.append(h('span', 'dc-name', '同事 ' + who), h('span', '', msg));
            m.append(h('span', 'dc-av av-' + who), body);
            list.appendChild(m);
        });
        list.scrollTop = list.scrollHeight;
    };

    return async ctx => {
        const key = keyFlash(screen, ctx);
        const cur = makeCursor(screen, ctx);

        show(0);
        cur.jump(screen.clientWidth * .8, screen.clientHeight * .85);
        await ctx.sleep(900);

        // 1. 滑到訊息區，滾輪往上看更早的訊息，再滾回來
        await cur.move(...cur.at(list, .6, .5));
        const bottom = list.scrollHeight - list.clientHeight;
        key('滾輪 ↑', 1300).catch(() => {});
        await ctx.tween(1400, p => { list.scrollTop = bottom * (1 - p); });
        await ctx.sleep(1000);
        key('滾輪 ↓', 1100).catch(() => {});
        await ctx.tween(1200, p => { list.scrollTop = bottom * p; });
        await ctx.sleep(900);

        // 2. 點左邊的另一個頻道
        await cur.move(...cur.at(chBtns[1]));
        await cur.click();
        show(1);
        await ctx.sleep(2200);
    };
}

/* ---------- 啟動：捲到才播 ---------- */

const DEMOS = { terminal: demoTerminal, desktop: demoDesktop, chat: demoChat };

document.querySelectorAll('[data-demo]').forEach(screen => {
    const make = DEMOS[screen.dataset.demo];
    if (!make) return;
    const player = new DemoPlayer(screen, make(screen));
    new IntersectionObserver(([entry]) => {
        entry.isIntersecting ? player.start() : player.stop();
    }, { threshold: .4 }).observe(screen);
});
