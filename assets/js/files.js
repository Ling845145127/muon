/* =========================================================
   桌面上的「檔案」程式 files.js
   - 上面：回上一層＋目前路徑；左邊：資料夾；右邊：檔案列表
   - 點兩下（或 Enter）開啟：資料夾在同一個視窗裡進去；
     文字檔另外開一個視窗（像記事本），浮在桌面上
   - 加密檔：先跳出輸入密碼的小視窗，對了才打開文字檔視窗
   - 損毀檔：跳出錯誤小視窗
   - 內容在 files-data.js
   ========================================================= */

const FILE_TYPES = {
    txt: '文字文件', jpg: 'JPEG 影像', png: 'PNG 影像', pdf: 'PDF 文件', zip: '壓縮檔',
    exe: '應用程式', avi: '影片', mp3: '音樂', doc: 'Word 文件', xls: 'Excel 試算表',
};
const fileExt = n => (n.name.match(/\.([a-z0-9]+)$/i) || [])[1]?.toLowerCase() || '';
const fileIsFolder = n => Array.isArray(n.children);
const fileIsOpen = n => !n.locked || MuonProgress.flag('file:' + n.name);   // 解開過就記住

function fileMake(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
}
function fileSound(name, arg) {
    if (typeof MuonAudio !== 'undefined' && typeof MuonAudio[name] === 'function') MuonAudio[name](arg);
}

function renderFiles(container) {
    const make = fileMake;

    const app = make('div', 'files-app');
    const top = make('div', 'files-top');
    const upBtn = make('button', 'files-up', '↑ 上一層');
    upBtn.type = 'button';
    const path = make('div', 'files-path');
    top.append(upBtn, path);

    const body = make('div', 'files-body');
    const side = make('nav', 'files-side');
    side.setAttribute('aria-label', '資料夾');
    const main = make('div', 'files-main');
    body.append(side, main);
    app.append(top, body);
    container.appendChild(app);

    let trail = [FILES_DATA];          // 目前所在的資料夾（從最外層開始）
    const here = () => trail[trail.length - 1];

    // 小圖示：沿用桌面的像素圖示
    function glyph(n) {
        const span = make('span', 'files-glyph');
        span.innerHTML = pixelSVG(PIXEL_ICONS[fileIsFolder(n) ? 'folder' : 'text']);
        return span;
    }

    function typeText(n) {
        if (fileIsFolder(n)) return '資料夾';
        const t = FILE_TYPES[fileExt(n)] || '檔案';
        return n.locked && !fileIsOpen(n) ? t + '（已加密）' : t;
    }

    // 左邊：最外層的資料夾
    function renderSide() {
        side.innerHTML = '';
        const rootBtn = make('button', 'files-folder', FILES_DATA.name);
        rootBtn.type = 'button';
        rootBtn.classList.toggle('active', trail.length === 1);
        rootBtn.addEventListener('click', () => { trail = [FILES_DATA]; showList(); });
        side.appendChild(rootBtn);
        FILES_DATA.children.filter(fileIsFolder).forEach(f => {
            const b = make('button', 'files-folder sub', f.name);
            b.type = 'button';
            b.classList.toggle('active', trail[1] === f);
            b.addEventListener('click', () => { trail = [FILES_DATA, f]; showList(); });
            side.appendChild(b);
        });
    }

    // 右邊：檔案列表
    function showList() {
        renderSide();
        path.textContent = trail.map(f => f.name).join(' › ');
        upBtn.disabled = trail.length === 1;
        main.innerHTML = '';

        const head = make('div', 'files-row files-head');
        head.append(make('span', '', '名稱'), make('span', '', '修改日期'), make('span', '', '類型'));
        main.appendChild(head);

        const list = make('div', 'files-list');
        const items = [...here().children].sort((a, b) => fileIsFolder(b) - fileIsFolder(a));   // 資料夾在前
        if (!items.length) list.appendChild(make('p', 'files-empty', '這個資料夾是空的。'));

        items.forEach(n => {
            const row = make('button', 'files-row');
            row.type = 'button';
            const name = make('span', 'files-name');
            name.append(glyph(n), make('span', '', n.name));
            const locked = n.locked && !fileIsOpen(n);
            row.append(name, make('span', 'files-date', n.date || ''), make('span', 'files-type' + (locked ? ' locked' : ''), typeText(n)));

            // 點一下選取，點兩下（或 Enter）開啟
            row.addEventListener('click', () => {
                list.querySelectorAll('.selected').forEach(r => r.classList.remove('selected'));
                row.classList.add('selected');
            });
            const open = () => {
                if (fileIsFolder(n)) { fileSound('tick'); trail.push(n); showList(); }
                else openFile(n);
            };
            row.addEventListener('dblclick', open);
            row.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); open(); } });
            list.appendChild(row);
        });
        main.appendChild(list);
    }

    upBtn.addEventListener('click', () => {
        if (trail.length > 1) { trail.pop(); showList(); }
    });

    // 解開加密檔之後，類型欄的「已加密」要拿掉
    const refresh = () => { if (app.isConnected) showList(); else document.removeEventListener('muon:progress', refresh); };
    document.addEventListener('muon:progress', refresh);

    showList();
}

/* ---------------------------------------------------------
   開檔：文字檔視窗／密碼視窗／錯誤視窗（都是桌面上的獨立視窗）
   --------------------------------------------------------- */

function openFile(n) {
    if (n.broken) return openFileError(n);
    if (!fileIsOpen(n)) return openPasswordDialog(n);
    if (fileExt(n) !== 'txt') return openFileError(n, '沒有可以開啟這個檔案的程式。');
    fileSound('tick');
    openWindow({
        label: n.name,
        width: 480,
        render: body => {
            const text = fileMake('pre', 'note-text', n.content || '');
            const wrap = fileMake('div', 'note-app');
            wrap.appendChild(text);
            body.appendChild(wrap);
        },
    });
}

// 錯誤小視窗（損毀檔等）
function openFileError(n, message) {
    const label = '錯誤 － ' + n.name;
    fileSound('glitch', 0.2);
    openWindow({
        label,
        width: 360,
        render: body => {
            const box = fileMake('div', 'dlg');
            const msg = fileMake('div', 'dlg-msg');
            msg.append(fileMake('span', 'dlg-icon', '!'),
                fileMake('p', '', message || (typeof n.broken === 'string' ? n.broken : `無法開啟「${n.name}」。\n檔案已損毀。`)));
            const btns = fileMake('div', 'dlg-btns');
            const ok = fileMake('button', 'dlg-btn primary', '確定');
            ok.type = 'button';
            ok.addEventListener('click', () => closeWindow(label));
            btns.appendChild(ok);
            box.append(msg, btns);
            body.appendChild(box);
            setTimeout(() => ok.focus(), 50);
        },
    });
}

// 輸入密碼的小視窗
function openPasswordDialog(n) {
    const label = '解密 － ' + n.name;
    fileSound('tick');
    openWindow({
        label,
        width: 360,
        render: body => {
            const form = fileMake('form', 'dlg');
            form.appendChild(fileMake('p', 'dlg-text', `「${n.name}」已加密。\n請輸入密碼以檢視內容。`));
            if (n.locked.hint) form.appendChild(fileMake('p', 'dlg-hint', '密碼提示：' + n.locked.hint));
            const input = fileMake('input', 'dlg-input');
            input.type = 'password';
            input.autocomplete = 'off';
            input.setAttribute('aria-label', '密碼');
            input.addEventListener('input', () => fileSound('tick'));   // 打字聲
            const msg = fileMake('p', 'dlg-error');
            msg.setAttribute('aria-live', 'polite');
            const btns = fileMake('div', 'dlg-btns');
            const cancel = fileMake('button', 'dlg-btn', '取消');
            cancel.type = 'button';
            cancel.addEventListener('click', () => closeWindow(label));
            const ok = fileMake('button', 'dlg-btn primary', '解密');
            ok.type = 'submit';
            btns.append(cancel, ok);
            form.append(input, msg, btns);
            body.appendChild(form);

            form.addEventListener('submit', e => {
                e.preventDefault();
                if (input.value.trim() === n.locked.password) {
                    fileSound('beep');
                    closeWindow(label);
                    MuonProgress.setFlag('file:' + n.name);
                    openFile(n);                       // 解開了 → 打開文字檔視窗
                } else {
                    msg.textContent = '密碼錯誤。';
                    input.value = '';
                    fileSound('glitch', 0.2);
                    form.classList.remove('shake');
                    void form.offsetWidth;             // 重新觸發晃動
                    form.classList.add('shake');
                    input.focus();
                }
            });
            setTimeout(() => input.focus(), 50);
        },
    });
}

/* ---------------------------------------------------------
   資源回收筒：排版跟「檔案」一樣，內容全部損毀
   - 只列出 TRASH_DATA.items（約 40 個），其他顯示「索引損毀」，不吃效能
   - 點擊事件只綁在列表上一次（不是每一列各綁一個）
   - 右上角「清空資源回收筒」→ 確認 → 刪除進度 → 變成空的（記在進度 flag，重新開始遊戲才會回來）
   --------------------------------------------------------- */
function renderTrash(container) {
    const make = fileMake;
    const emptied = () => MuonProgress.flag('trash-emptied');

    const app = make('div', 'files-app trash-app');
    const top = make('div', 'files-top');
    const path = make('div', 'files-path', '資源回收筒');
    const emptyBtn = make('button', 'files-up trash-empty', '清空資源回收筒');
    emptyBtn.type = 'button';
    top.append(path, emptyBtn);

    const main = make('div', 'files-main');
    const status = make('div', 'trash-status');
    app.append(top, main, status);
    container.appendChild(app);

    const label = '資源回收筒';
    const confirmLabel = '確認 － 清空資源回收筒';

    function showList() {
        main.innerHTML = '';
        if (emptied()) {
            emptyBtn.disabled = true;
            main.appendChild(make('p', 'files-empty', '資源回收筒是空的。'));
            status.textContent = '0 個項目';
            return;
        }
        emptyBtn.disabled = false;
        const head = make('div', 'files-row files-head');
        head.append(make('span', '', '名稱'), make('span', '', '刪除日期'), make('span', '', '類型'));
        main.appendChild(head);

        const list = make('div', 'files-list');
        TRASH_DATA.items.forEach((n, i) => {
            const row = make('button', 'files-row');
            row.type = 'button';
            row.dataset.i = i;
            const name = make('span', 'files-name');
            const glyph = make('span', 'files-glyph');
            glyph.innerHTML = pixelSVG(PIXEL_ICONS[fileExt(n) ? 'text' : 'folder']);
            name.append(glyph, make('span', '', n.name));
            const type = fileExt(n) ? (FILE_TYPES[fileExt(n)] || '檔案') : '資料夾';
            row.append(name, make('span', 'files-date', n.date), make('span', 'files-type', type));
            list.appendChild(row);
        });
        const hidden = TRASH_DATA.total - TRASH_DATA.items.length;
        if (hidden > 0) list.appendChild(make('p', 'files-empty', `另有 ${hidden.toLocaleString()} 個項目無法顯示：索引損毀。`));
        main.appendChild(list);
        status.textContent = `${TRASH_DATA.total.toLocaleString()} 個項目　上次清空：從未清空`;

        // 整個列表只綁一次
        const rowOf = e => e.target.closest('.files-row:not(.files-head)');
        list.addEventListener('click', e => {
            const row = rowOf(e);
            if (!row) return;
            list.querySelectorAll('.selected').forEach(r => r.classList.remove('selected'));
            row.classList.add('selected');
        });
        const open = row => openFileError({ name: TRASH_DATA.items[row.dataset.i].name, broken: true });
        list.addEventListener('dblclick', e => { const row = rowOf(e); if (row) open(row); });
        list.addEventListener('keydown', e => {
            const row = rowOf(e);
            if (row && e.key === 'Enter') { e.preventDefault(); open(row); }
        });
    }

    // 清空：先確認
    emptyBtn.addEventListener('click', () => {
        fileSound('glitch', 0.12);
        openWindow({
            label: confirmLabel,
            width: 380,
            render: body => {
                const box = make('div', 'dlg');
                const msg = make('div', 'dlg-msg');
                msg.append(make('span', 'dlg-icon', '!'),
                    make('p', '', `確定要永久刪除這 ${TRASH_DATA.total.toLocaleString()} 個項目嗎？\n刪除後無法復原。`));
                const btns = make('div', 'dlg-btns');
                const cancel = make('button', 'dlg-btn primary', '取消');
                cancel.type = 'button';
                cancel.addEventListener('click', () => closeWindow(confirmLabel));
                const ok = make('button', 'dlg-btn', '確認');
                ok.type = 'button';
                ok.addEventListener('click', () => { closeWindow(confirmLabel); emptyTrash(); });
                btns.append(cancel, ok);
                box.append(msg, btns);
                body.appendChild(box);
                setTimeout(() => cancel.focus(), 50);
            },
        });
    });

    // 刪除進度（大約 2 秒）
    async function emptyTrash() {
        emptyBtn.disabled = true;
        main.innerHTML = '';
        const p = make('p', 'files-empty trash-progress');
        main.appendChild(p);
        const total = TRASH_DATA.total, BAR = 20;
        for (let k = 0; k <= BAR; k++) {
            if (!app.isConnected) break;
            const n = Math.round(total * k / BAR);
            p.textContent = `正在刪除…　[${'█'.repeat(k)}${'░'.repeat(BAR - k)}]　${n.toLocaleString()} / ${total.toLocaleString()}`;
            fileSound('tick');
            await new Promise(r => setTimeout(r, 90));
        }
        MuonProgress.setFlag('trash-emptied');
        fileSound('beep');
        if (app.isConnected) showList();
    }

    showList();
}
