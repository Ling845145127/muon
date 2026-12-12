/* =========================================================
   郵件程式
   內容在 mail-data.js。左邊是信箱和資料夾，中間是信件列表，右邊是內文。
   最上面的搜尋框會搜尋所有資料夾（寄件者、收件者、主旨、內文）。
   ========================================================= */

function renderMail(container) {
    const make = (tag, className, text) => {
        const e = document.createElement(tag);
        if (className) e.className = className;
        if (text !== undefined) e.textContent = text;
        return e;
    };

    // 把所有資料夾攤平，方便搜尋
    const folders = [];
    MAIL_DATA.accounts.forEach(acc => acc.folders.forEach(f => folders.push({ ...f, account: acc })));

    const app = make('div', 'mail-app');

    // ---- 最上面：搜尋 ----
    const top = make('div', 'mail-top');
    const search = make('input', 'mail-search');
    search.type = 'search';
    search.placeholder = '搜尋郵件（寄件者、收件者、主旨、內文）';
    search.setAttribute('aria-label', '搜尋郵件');
    top.appendChild(search);

    // ---- 左：信箱與資料夾 ----
    const side = make('nav', 'mail-side');
    const folderBtns = new Map();
    MAIL_DATA.accounts.forEach(acc => {
        const group = make('div', 'mail-account');
        group.append(make('p', 'mail-account-name', acc.label), make('p', 'mail-account-addr', acc.address));
        acc.folders.forEach(f => {
            const btn = make('button', 'mail-folder');
            btn.type = 'button';
            btn.append(make('span', '', f.name), make('span', 'mail-count', String(f.mails.length)));
            btn.addEventListener('click', () => { search.value = ''; showFolder(f.id); });
            folderBtns.set(f.id, btn);
            group.appendChild(btn);
        });
        side.appendChild(group);
    });

    // ---- 中：信件列表 ----
    const listWrap = make('div', 'mail-list-wrap');
    const listHead = make('p', 'mail-list-head');
    const list = make('div', 'mail-list');
    listWrap.append(listHead, list);

    // ---- 右：內文 ----
    const reader = make('article', 'mail-reader');

    const body = make('div', 'mail-body');
    body.append(side, listWrap, reader);
    app.append(top, body);
    container.appendChild(app);

    let currentFolder = folders[0].id;
    let selectedRow = null;

    const subjectOf = m => m.subject || '（無主旨）';
    const preview = m => m.body.replace(/\s+/g, ' ').slice(0, 40);

    // 搜尋到的字加上底色
    function highlight(text, query) {
        const frag = document.createDocumentFragment();
        if (!query) { frag.append(text); return frag; }
        const lower = text.toLowerCase(), q = query.toLowerCase();
        let i = 0, hit;
        while ((hit = lower.indexOf(q, i)) !== -1) {
            frag.append(text.slice(i, hit), make('mark', 'mail-hit', text.slice(hit, hit + q.length)));
            i = hit + q.length;
        }
        frag.append(text.slice(i));
        return frag;
    }

    function openMail(m, folder, row, query) {
        if (selectedRow) selectedRow.classList.remove('selected');
        selectedRow = row;
        row.classList.add('selected');
        if (typeof MuonAudio !== 'undefined') MuonAudio.tick();

        reader.innerHTML = '';
        reader.appendChild(make('h3', 'mail-subject')).append(highlight(subjectOf(m), query));
        const meta = make('dl', 'mail-meta');
        [['寄件者', m.from], ['收件者', m.to], ['日期', (m.date + ' ' + (m.time || '')).trim()], ['資料夾', folder.account.label + '／' + folder.name]]
            .forEach(([k, v]) => {
                meta.append(make('dt', '', k));
                meta.appendChild(make('dd')).append(highlight(v, query));
            });
        const text = make('div', 'mail-text');
        text.append(highlight(m.body, query));
        reader.append(meta, text);
        if (m.attachments && m.attachments.length) reader.appendChild(renderAttachments(m.attachments, query));
        reader.scrollTop = 0;
    }

    // 附件：縮圖＋檔名，點了開看圖視窗
    function renderAttachments(files, query) {
        const box = make('div', 'mail-attach');
        box.appendChild(make('p', 'mail-attach-head', `附件（${files.length}）`));
        const row = make('div', 'mail-attach-list');
        files.forEach(f => {
            const btn = make('button', 'mail-file');
            btn.type = 'button';
            const img = typeof ArgusImages !== 'undefined' ? ArgusImages.get(f.image) : null;
            const thumb = make('span', 'mail-file-thumb');
            if (img) thumb.style.backgroundImage = `url(${img.src})`;
            const name = make('span', 'mail-file-name');
            name.append(highlight(f.name, query));
            btn.append(thumb, name, make('span', 'mail-file-size', f.size || ''));
            btn.addEventListener('click', () => { if (img) openImageViewer(f.name, img); });
            row.appendChild(btn);
        });
        box.appendChild(row);
        return box;
    }

    function renderRows(items, query) {
        list.innerHTML = '';
        selectedRow = null;
        reader.innerHTML = '';
        reader.appendChild(make('p', 'mail-empty', items.length ? '選擇一封郵件來閱讀。' : ''));
        if (!items.length) {
            list.appendChild(make('p', 'mail-empty', query ? `找不到符合「${query}」的郵件。` : '這個資料夾是空的。'));
            return;
        }
        items.forEach(({ m, folder }) => {
            const row = make('button', 'mail-row');
            row.type = 'button';
            const who = folder.id.endsWith('sent') ? '寄給 ' + m.to : m.from;
            const line1 = make('span', 'mail-row-top');
            line1.appendChild(make('span', 'mail-row-from')).append(highlight(who, query));
            line1.append(make('span', 'mail-row-date', m.date));
            const line2 = make('span', 'mail-row-subject');
            line2.append(highlight(subjectOf(m), query));
            const line3 = make('span', 'mail-row-preview');
            line3.append(highlight(preview(m), query));
            row.append(line1, line2, line3);
            if (query) row.append(make('span', 'mail-row-folder', folder.account.label + '／' + folder.name));
            row.addEventListener('click', () => openMail(m, folder, row, query));
            list.appendChild(row);
        });
    }

    function showFolder(id) {
        currentFolder = id;
        folderBtns.forEach((b, fid) => b.classList.toggle('active', fid === id));
        const f = folders.find(x => x.id === id);
        listHead.textContent = f.account.label + '／' + f.name;
        renderRows(f.mails.map(m => ({ m, folder: f })), '');
    }

    function runSearch() {
        const q = search.value.trim();
        if (!q) { showFolder(currentFolder); return; }
        folderBtns.forEach(b => b.classList.remove('active'));
        const ql = q.toLowerCase();
        const hits = [];
        folders.forEach(f => f.mails.forEach(m => {
            const files = (m.attachments || []).map(a => a.name);
            const hay = [m.from, m.to, subjectOf(m), m.body, m.date, ...files].join('\n').toLowerCase();
            if (hay.includes(ql)) hits.push({ m, folder: f });
        }));
        listHead.textContent = `搜尋「${q}」：${hits.length} 封`;
        renderRows(hits, q);
    }

    search.addEventListener('input', runSearch);
    showFolder(currentFolder);
}
