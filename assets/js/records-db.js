/* =========================================================
   紀錄伺服器 records-db.js（Firebase Firestore）
   - records：公開的連線紀錄（代號、留下一句話、用時），紀錄頁會顯示
   - feedback：試玩心得，只能寫入、不能讀（只有製作者在 Firebase 主控台看得到）
   - Firebase 的程式用到的時候才載入，不會拖慢遊戲
   ========================================================= */

const MuonRecords = (() => {
    const SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';
    const OWN_KEY = 'muon-record-ids';             // 這台瀏覽器送出過的紀錄（紀錄頁標「你」）
    let dbPromise = null;

    function loadScript(src) {
        return new Promise((resolve, reject) => {
            const s = document.createElement('script');
            s.src = src;
            s.onload = resolve;
            s.onerror = () => reject(new Error('load ' + src));
            document.head.appendChild(s);
        });
    }

    function db() {
        if (dbPromise) return dbPromise;
        dbPromise = (async () => {
            if (typeof MUON_FIREBASE_CONFIG === 'undefined' || !MUON_FIREBASE_CONFIG) throw new Error('no config');
            if (typeof firebase === 'undefined') {
                await loadScript(SDK + 'firebase-app-compat.js');
                await loadScript(SDK + 'firebase-firestore-compat.js');
            }
            if (!firebase.apps.length) firebase.initializeApp(MUON_FIREBASE_CONFIG);
            return firebase.firestore();
        })();
        dbPromise.catch(() => { dbPromise = null; });   // 失敗了下次可以再試
        return dbPromise;
    }

    // 有時候網路卡住不會報錯，超過時間就當作連不上
    const timeout = (p, ms = 8000) => Promise.race([
        p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms)),
    ]);

    function ownIds() {
        try { return JSON.parse(localStorage.getItem(OWN_KEY)) || []; } catch (e) { return []; }
    }

    // 送出紀錄：{ name, message, feedback, playMs, demo }
    async function submit(r) {
        const store = await timeout(db());
        const now = firebase.firestore.FieldValue.serverTimestamp();
        const doc = await timeout(store.collection('records').add({
            name: r.name.slice(0, 12),
            message: (r.message || '').slice(0, 60),
            playMs: Math.max(0, Math.round(r.playMs || 0)),
            demo: !!r.demo,
            createdAt: now,
        }));
        try { localStorage.setItem(OWN_KEY, JSON.stringify([...ownIds(), doc.id].slice(-20))); } catch (e) { /* 忽略 */ }
        if (r.feedback) {
            await timeout(store.collection('feedback').add({
                name: r.name.slice(0, 12),
                text: r.feedback.slice(0, 500),
                playMs: Math.max(0, Math.round(r.playMs || 0)),
                createdAt: now,
            }));
        }
        return doc.id;
    }

    // 讀最新的紀錄
    async function list(limit = 100) {
        const store = await timeout(db());
        const snap = await timeout(store.collection('records').orderBy('createdAt', 'desc').limit(limit).get());
        const own = ownIds();
        return snap.docs.map(d => {
            const v = d.data();
            return {
                id: d.id,
                name: v.name,
                message: v.message,
                playMs: v.playMs,
                demo: v.demo,
                date: v.createdAt && v.createdAt.toDate ? v.createdAt.toDate() : new Date(),
                own: own.includes(d.id),
            };
        });
    }

    return { submit, list, configured: () => typeof MUON_FIREBASE_CONFIG !== 'undefined' && !!MUON_FIREBASE_CONFIG };
})();

// 遊玩時間：從開始連線（終端機開機）算到身分驗證通過
const MuonPlayTime = {
    KEY: 'muon-play-start',
    start() { try { localStorage.setItem(this.KEY, String(Date.now())); } catch (e) { /* 忽略 */ } },
    clear() { try { localStorage.removeItem(this.KEY); } catch (e) { /* 忽略 */ } },
    elapsed() {
        let t = 0;
        try { t = Number(localStorage.getItem(this.KEY)) || 0; } catch (e) { /* 忽略 */ }
        return t ? Date.now() - t : 0;
    },
    format(ms) {
        if (!ms) return '—';
        const s = Math.round(ms / 1000);
        const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), sec = s % 60;
        const pad = n => String(n).padStart(2, '0');
        return h ? `${h}:${pad(m)}:${pad(sec)}` : `${pad(m)}:${pad(sec)}`;
    },
};
