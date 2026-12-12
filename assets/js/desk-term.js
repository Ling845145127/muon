/* =========================================================
   桌面上的「終端機」小視窗 desk-term.js
   - 用 terminal.js 的 MuonShell，一打開就是 maint_03（Marks 自己的工作站）
   - 多了 connect 指令：連到站內其他主機（主機清單在 term-files.js 的 TERM_HOSTS）
       主控台 → 進度走到 console，桌面出現「MUON-07 主控台」並打開
       配電管理 → 打開「D 區 配電管理」視窗
   ========================================================= */

function renderTerminal(container) {
    const el = (tag, cls) => { const e = document.createElement(tag); if (cls) e.className = cls; return e; };

    // 跟開場的終端機同一套結構（最上面位址、中間回應、最下面輸入框）
    const app = el('div', 'mini-term');
    const bar = el('header', 'term-bar');
    const scroll = el('div', 'term-scroll');
    const output = el('div', 'term-output');
    output.setAttribute('aria-live', 'polite');
    scroll.appendChild(output);

    const entry = el('div', 'term-entry');
    const suggest = el('ul', 'term-suggest');
    suggest.hidden = true;
    const line = el('label', 'term-input-line');
    const prompt = el('span', 'term-prompt');
    prompt.textContent = '>';
    const input = el('input', 'term-input');
    input.type = 'text';
    input.autocomplete = 'off';
    input.spellcheck = false;
    input.setAttribute('aria-label', '輸入指令');
    line.append(prompt, input);
    entry.append(suggest, line);

    app.append(bar, scroll, entry);
    container.appendChild(app);

    const shell = new MuonShell({
        output, scrollEl: scroll, input, promptEl: prompt, suggestEl: suggest, barEl: bar,
        files: TERM_FILES,
        accounts: TERM_ACCOUNTS,
        hints: TERM_HINTS,
        extraCommands: {
            connect: { desc: '連線到站內主機（connect 位址）', run: (args, sh) => deskConnect(args, sh) },
        },
    });

    // 這是 Marks 自己的電腦：已經登入 maint_03
    shell.user = 'maint_03';
    shell.updateBar();
    shell.print('MUON-LINK 本機終端　WS-D03', 'ok');
    shell.print('使用者：maint_03　　權限：設備維護', 'dim');
    shell.print('輸入 help 查看指令。', 'dim');
    shell.print('');

    // 點視窗任何地方都回到輸入框（選取文字時不搶）
    app.addEventListener('click', () => { if (!getSelection().toString()) shell.focus(); });
    setTimeout(() => shell.focus(), 50);
}

// connect 指令
async function deskConnect(args, sh) {
    const wait = ms => new Promise(r => setTimeout(r, ms));
    const target = (args[0] || '').toLowerCase();
    const recent = MuonProgress.get('hosts') || [];
    if (!target) {
        // 沒打位址：列出連過的主機（沒連過就只給範例，不爆雷）
        if (recent.length) return sh.print('最近的連線：' + recent.join('、'), 'dim');
        return sh.print('要連到哪裡？例如：connect 位址', 'warn');
    }

    sh.print(`正在連線至 ${target} ……`, 'dim');
    await wait(700);

    const host = TERM_HOSTS[target];
    if (!host) {
        sh.print(`無法連線：找不到主機「${target}」。請確認位址。`, 'warn');
        if (typeof MuonAudio !== 'undefined') MuonAudio.glitch(0.15);
        return;
    }
    if (host.off) {
        sh.print(`無法連線：${host.name} 已關機。`, 'warn');
        if (typeof MuonAudio !== 'undefined') MuonAudio.glitch(0.15);
        return;
    }

    await wait(500);
    if (typeof MuonAudio !== 'undefined') MuonAudio.beep();
    sh.print(`已連線：${host.name}`, 'ok');
    if (!recent.includes(target)) MuonProgress.set('hosts', [...recent, target]);   // 記住連過的主機

    if (host.open === 'console') {
        const first = !MuonProgress.has('console');
        MuonProgress.reach('console');               // 桌面出現「MUON-07 主控台」
        if (first) sh.print('已在桌面建立捷徑「MUON-07 主控台」。', 'dim');
        openDeskItem('MUON-07 主控台');
    } else if (host.open === 'power') {
        if (!MuonProgress.flag('host-power')) {
            MuonProgress.setFlag('host-power');      // 桌面出現「D 區 配電管理」捷徑（progress.js 的 MUON_UNLOCKS）
            sh.print('已在桌面建立捷徑「D 區 配電管理」。', 'dim');
        }
        openWindow(POWER_ITEM);
    }
}

// 用名稱打開桌面上的程式（game.js 的 DESKTOP_ITEMS）
function openDeskItem(label) {
    const item = DESKTOP_ITEMS.find(i => i.label === label);
    if (item) openWindow(item);
}

// D 區配電管理：power.js。第一次用終端機 connect 之後，桌面才出現捷徑
const POWER_ITEM = {
    label: 'D 區 配電管理',
    icon: 'power',
    render: renderPower,
    width: 860,
    wide: true,          // 視窗放高一點（比較長）
};
