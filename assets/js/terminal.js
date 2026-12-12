/* =========================================================
   終端機（可以重複使用）
   - 最上面一列顯示位址，中間是系統回應，最下面是輸入框
   - 打字時上方跳出相似的指令或檔名（像 Minecraft 1.13 以後的聊天輸入）
   - Tab 補完、↑↓ 選建議或叫回之前打過的指令、Esc 取消
   - 檔案和帳號在 term-files.js
   之後桌面上的「終端機」小視窗也會用這一套，只要多加指令
   ========================================================= */

class MuonShell {
    /**
     * @param {object} o
     *   output, scrollEl, input, promptEl, suggestEl, barEl：畫面上的元素
     *   files, accounts, hints：內容（term-files.js）
     *   onLogin(account)：登入成功時呼叫；回傳 true 表示交給外面處理（例如換成桌面）
     *   extraCommands：額外的指令 { 名稱: { desc, login, run(args, shell) } }（例如桌面終端機的 connect）
     */
    constructor(o) {
        Object.assign(this, o);
        this.user = null;          // 目前登入的帳號
        this.cwd = [];             // 目前所在的資料夾（路徑陣列）
        this.history = [];
        this.histPos = 0;
        this.pending = null;       // 正在等密碼時：{ account }
        this.items = [];           // 目前的建議
        this.sel = 0;
        this.hintLevel = {};
        this.busy = false;

        this.input.addEventListener('keydown', e => this.onKey(e));
        this.input.addEventListener('input', () => {
            if (typeof MuonAudio !== 'undefined') MuonAudio.tick();
            this.updateSuggest();
        });
        this.updateBar();
    }

    /* ---------- 畫面 ---------- */

    // 印一行（或好幾行）文字。cls：dim 暗、warn 紅、ok 亮
    print(text = '', cls = '') {
        const line = document.createElement('div');
        if (cls) line.className = cls;
        line.textContent = text === '' ? ' ' : text;
        this.output.appendChild(line);
        this.scroll();
        return line;
    }

    scroll() { this.scrollEl.scrollTop = this.scrollEl.scrollHeight; }

    updateBar() {
        this.barEl.textContent = this.user
            ? `${this.user}@MUON-07:${this.pathText(this.cwd)}`
            : 'MUON-07　未登入';
    }

    pathText(parts) { return '~' + parts.map(p => '/' + p).join(''); }

    focus() { this.input.focus(); }

    /* ---------- 檔案 ---------- */

    root() { return (this.user && this.files[this.user]) || {}; }

    // 把「公告/../工單」這種文字變成路徑陣列
    resolve(text = '') {
        const parts = text.startsWith('~') ? [] : [...this.cwd];
        text.replace(/^~\/?/, '').split('/').forEach(seg => {
            if (!seg || seg === '.') return;
            if (seg === '..') parts.pop();
            else parts.push(seg);
        });
        return parts;
    }

    node(parts) {
        let n = this.root();
        for (const p of parts) {
            if (!n || typeof n !== 'object' || !(p in n)) return undefined;
            n = n[p];
        }
        return n;
    }

    isDir(n) { return n !== null && typeof n === 'object'; }

    /* ---------- 指令 ---------- */

    get commands() {
        return {
            help:  { desc: '列出所有指令',                       run: () => this.cmdHelp() },
            ls:    { desc: '列出資料夾內容（ls -a 含隱藏檔）', login: true, run: a => this.cmdLs(a) },
            cd:    { desc: '切換資料夾（cd .. 回上一層）',      login: true, run: a => this.cmdCd(a) },
            cat:   { desc: '讀取檔案內容',                       login: true, run: a => this.cmdCat(a) },
            login: { desc: '登入帳號（login 帳號）',             run: a => this.cmdLogin(a) },
            hint:  { desc: '提示（每次多給一點）',               run: () => this.cmdHint() },
            clear: { desc: '清空畫面',                           run: () => { this.output.innerHTML = ''; } },
            ...(this.extraCommands || {}),
        };
    }

    async run(raw) {
        const line = raw.trim();
        if (!line) return;
        this.history.push(line);
        this.histPos = this.history.length;
        this.print('> ' + line, 'dim');

        const [name, ...args] = line.split(/\s+/);
        const cmd = this.commands[name.toLowerCase()];
        if (!cmd) {
            this.print(`找不到指令「${name}」。輸入 help 查看可用的指令。`, 'warn');
            if (typeof MuonAudio !== 'undefined') MuonAudio.glitch(0.12);
            return;
        }
        if (cmd.login && !this.user) {
            this.print('請先登入。輸入 login 帳號。', 'warn');
            return;
        }
        await cmd.run(args, this);
    }

    cmdHelp() {
        this.print('可用的指令：');
        Object.entries(this.commands).forEach(([name, c]) => {
            const row = this.print('', 'help-row');
            row.textContent = '';
            const n = document.createElement('span');
            n.className = 'help-name';
            n.textContent = name;
            row.append(n, c.desc);
        });
    }

    cmdLs(args) {
        const showHidden = args.includes('-a');
        const target = args.find(a => a !== '-a');
        const dir = this.node(this.resolve(target));
        if (dir === undefined) return this.print(`找不到「${target}」。`, 'warn');
        if (!this.isDir(dir)) return this.print(target, '');
        const names = Object.keys(dir).filter(n => showHidden || !n.startsWith('.'));
        if (!names.length) return this.print('（這個資料夾是空的）', 'dim');
        const row = this.print('', 'ls-row');
        row.textContent = '';
        names.forEach(n => {
            const s = document.createElement('span');
            const folder = this.isDir(dir[n]);
            s.className = folder ? 'ls-dir' : 'ls-file';
            s.textContent = n + (folder ? '/' : '');
            row.appendChild(s);
        });
    }

    cmdCd(args) {
        const target = args[0] || '~';
        const parts = this.resolve(target);
        const n = this.node(parts);
        if (n === undefined) return this.print(`找不到「${target}」。`, 'warn');
        if (!this.isDir(n)) return this.print(`「${target}」不是資料夾。用 cat 讀取檔案。`, 'warn');
        this.cwd = parts;
        this.updateBar();
    }

    cmdCat(args) {
        const target = args.join(' ');
        if (!target) return this.print('要讀哪個檔案？例如：cat readme.txt', 'warn');
        const n = this.node(this.resolve(target));
        if (n === undefined) return this.print(`找不到「${target}」。`, 'warn');
        if (this.isDir(n)) return this.print(`「${target}」是資料夾。用 cd 進入，或用 ls 看裡面有什麼。`, 'warn');
        this.print('');
        this.print(n, 'file-text');
        this.print('');
    }

    cmdLogin(args) {
        const account = args[0];
        if (!account) return this.print('要登入哪個帳號？例如：login 帳號', 'warn');
        // 帳號不存在就直接說，玩家打錯字才知道錯在哪
        if (!this.accounts[account]) {
            this.print(`此帳號不存在：「${account}」。請確認帳號名稱。`, 'warn');
            if (typeof MuonAudio !== 'undefined') MuonAudio.glitch(0.15);
            return;
        }
        // 工作站關機中：直接說，不問密碼（玩家才知道不是密碼錯）
        const acc = this.accounts[account];
        if (acc.off) {
            this.print(`工作站 ${acc.workstation || ''} 已關機，無法登入。`.replace('  ', ' '), 'warn');
            if (typeof MuonAudio !== 'undefined') MuonAudio.glitch(0.15);
            return;
        }
        this.pending = { account };
        this.input.type = 'password';
        this.promptEl.textContent = '密碼：';
        this.hideSuggest();
    }

    async checkPassword(value) {
        const { account } = this.pending;
        this.pending = null;
        this.input.type = 'text';
        this.promptEl.textContent = '>';
        this.print('密碼：' + '*'.repeat(value.length), 'dim');

        const acc = this.accounts[account];
        if (!acc || !acc.password || acc.password !== value) {
            this.print('認證失敗。', 'warn');
            if (typeof MuonAudio !== 'undefined') MuonAudio.glitch(0.25);
            return;
        }
        if (this.onLogin && await this.onLogin(account)) return;
        this.user = account;
        this.cwd = [];
        this.updateBar();
        if (typeof MuonAudio !== 'undefined') MuonAudio.beep();
        this.print('認證成功。', 'ok');
        this.print(`歡迎，${account}。本帳號權限：唯讀維護。`, 'ok');
        this.print('輸入 ls 查看檔案，或輸入 help 查看指令。', 'dim');
    }

    cmdHint() {
        const stage = this.user || 'guest';
        const h = this.hints[stage];
        const list = (typeof h === 'function' ? h() : h) || [];   // 函式＝跟著進度換提示
        if (!list.length) return this.print('目前沒有提示。', 'dim');
        const key = stage + '|' + list[0];                       // 提示換了就從第一段重新開始
        const lv = Math.min(this.hintLevel[key] || 0, list.length - 1);
        this.print(`提示 ${lv + 1}／${list.length}：${list[lv]}`, 'hint');
        this.hintLevel[key] = lv + 1;
    }

    /* ---------- 自動建議 ---------- */

    updateSuggest() {
        if (this.pending) return this.hideSuggest();
        const v = this.input.value;
        let items = [];

        if (!/\s/.test(v)) {
            // 還在打指令名稱
            if (v) {
                items = Object.entries(this.commands)
                    .filter(([name]) => name.startsWith(v.toLowerCase()) && name !== v.toLowerCase())
                    .map(([name, c]) => ({ label: name, desc: c.desc, fill: name + ' ' }));
            }
        } else {
            // 打完指令、在打檔名：cd 只建議資料夾，cat 和 ls 都建議
            const [, name, arg] = v.match(/^(\S+)\s+(.*)$/);
            const cmd = name.toLowerCase();
            if (this.user && ['cd', 'cat', 'ls'].includes(cmd)) {
                const cut = arg.lastIndexOf('/') + 1;
                const dirText = arg.slice(0, cut);
                const typed = arg.slice(cut);
                const dir = this.node(this.resolve(dirText));
                if (this.isDir(dir)) {
                    items = Object.keys(dir)
                        .filter(n => !n.startsWith('.') && n.startsWith(typed) && n !== typed)
                        .filter(n => cmd !== 'cd' || this.isDir(dir[n]))
                        .map(n => {
                            const folder = this.isDir(dir[n]);
                            return {
                                label: n + (folder ? '/' : ''),
                                desc: folder ? '資料夾' : '檔案',
                                fill: `${name} ${dirText}${n}${folder ? '/' : ''}`,
                            };
                        });
                }
            }
        }

        this.items = items.slice(0, 6);
        this.sel = 0;
        this.renderSuggest();
    }

    renderSuggest() {
        const box = this.suggestEl;
        box.innerHTML = '';
        if (!this.items.length) { box.hidden = true; return; }
        this.items.forEach((it, i) => {
            const li = document.createElement('li');
            if (i === this.sel) li.className = 'sel';
            const label = document.createElement('span');
            label.textContent = it.label;
            const desc = document.createElement('span');
            desc.className = 'desc';
            desc.textContent = it.desc;
            li.append(label, desc);
            // 用 mousedown，才不會先讓輸入框失去焦點
            li.addEventListener('mousedown', e => { e.preventDefault(); this.applySuggest(i); });
            box.appendChild(li);
        });
        box.hidden = false;
    }

    hideSuggest() {
        this.items = [];
        this.suggestEl.hidden = true;
    }

    applySuggest(i = this.sel) {
        const it = this.items[i];
        if (!it) return;
        this.input.value = it.fill;
        this.updateSuggest();
        this.focus();
    }

    /* ---------- 鍵盤 ---------- */

    async onKey(e) {
        if (e.key === 'Tab') {
            e.preventDefault();
            this.applySuggest();
            return;
        }
        if (e.key === 'Escape') {
            // 有東西可以取消時，Esc 只取消、不要關掉視窗（桌面的 Esc 會關最上層視窗）
            if (this.pending || this.items.length) e.stopPropagation();
            if (this.pending) {
                this.pending = null;
                this.input.type = 'text';
                this.input.value = '';
                this.promptEl.textContent = '>';
                this.print('（已取消登入）', 'dim');
            }
            this.hideSuggest();
            return;
        }
        if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
            e.preventDefault();
            const step = e.key === 'ArrowUp' ? -1 : 1;
            if (this.items.length) {
                // 有建議時：上下選建議
                this.sel = (this.sel + step + this.items.length) % this.items.length;
                this.renderSuggest();
            } else if (!this.pending && this.history.length) {
                // 沒有建議時：叫回之前打過的指令
                this.histPos = Math.max(0, Math.min(this.history.length, this.histPos + step));
                this.input.value = this.history[this.histPos] || '';
            }
            return;
        }
        if (e.key === 'Enter') {
            e.preventDefault();
            if (this.busy) return;
            const value = this.input.value;
            this.input.value = '';
            this.hideSuggest();
            this.busy = true;
            if (this.pending) await this.checkPassword(value);
            else await this.run(value);
            this.busy = false;
            this.scroll();
        }
    }
}
