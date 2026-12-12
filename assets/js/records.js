/* =========================================================
   紀錄頁 records.js
   - 你的連線：這台瀏覽器的進度（localStorage）
   - 連線紀錄：所有玩家留下的紀錄（Firebase）
   ========================================================= */

(() => {
    const $ = id => document.getElementById(id);

    // 你的連線
    const steps = MuonProgress.steps;
    const cur = steps.find(s => s.id === MuonProgress.stage());
    $('my-stage').textContent = MuonProgress.saved() ? cur.label : '尚未連線';
    $('my-power').textContent = MuonProgress.power() + '%';
    const done = MuonProgress.has('verified');
    $('my-time-row').hidden = !done;
    if (done) {
        let best = 0;
        try { best = Number(localStorage.getItem('muon-clear-time')) || 0; } catch (e) { /* 忽略 */ }
        $('my-time').textContent = MuonPlayTime.format(best);
    }

    // 連線紀錄
    const status = $('rec-status');
    const listEl = $('rec-list');
    const pad = n => String(n).padStart(2, '0');
    const fmtDate = d => `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;

    function row(r) {
        const li = document.createElement('li');
        li.className = 'rec-item' + (r.own ? ' own' : '');
        const head = document.createElement('div');
        head.className = 'rec-head';
        const name = document.createElement('span');
        name.className = 'rec-name';
        name.textContent = r.name;
        head.appendChild(name);
        if (r.own) {
            const tag = document.createElement('span');
            tag.className = 'rec-tag mono';
            tag.textContent = 'YOU';
            head.appendChild(tag);
        }
        const meta = document.createElement('span');
        meta.className = 'rec-meta mono';
        meta.textContent = (r.demo ? 'DEMO' : '用時 ' + MuonPlayTime.format(r.playMs)) + '　' + fmtDate(r.date);
        head.appendChild(meta);
        li.appendChild(head);
        if (r.message) {
            const msg = document.createElement('p');
            msg.className = 'rec-msg';
            msg.textContent = r.message;
            li.appendChild(msg);
        }
        return li;
    }

    async function load() {
        status.hidden = false;
        status.classList.remove('warn');
        status.textContent = '正在連線至紀錄伺服器……';
        try {
            const recs = await MuonRecords.list();
            const real = recs.filter(r => !r.demo && r.playMs > 0);
            $('stat-count').textContent = recs.length;
            if (real.length) {
                const sorted = real.map(r => r.playMs).sort((a, b) => a - b);
                $('stat-median').textContent = MuonPlayTime.format(sorted[Math.floor(sorted.length / 2)]);
                $('stat-best').textContent = MuonPlayTime.format(sorted[0]);
            }
            listEl.innerHTML = '';
            recs.forEach(r => listEl.appendChild(row(r)));
            if (recs.length) status.hidden = true;
            else status.textContent = '還沒有人留下紀錄。';
        } catch (e) {
            status.textContent = '無法連線至紀錄伺服器。';
            status.classList.add('warn');
        }
    }

    load();
})();
