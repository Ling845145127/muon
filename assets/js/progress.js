/* =========================================================
   進度系統 progress.js（全站共用：首頁、各頁導覽列、遊戲）
   - 記錄玩家走到哪一步，存在 localStorage 的 muon-save
   - 電量跟著進度變少（每個玩家／每台瀏覽器各自一份）
   - 桌面程式照進度解鎖
   ※ 步驟的順序、名稱、電量都可以直接改下面的 MUON_STEPS
   ========================================================= */

// 進度步驟（由前到後）。power＝走到這一步時的電量 %
const MUON_STEPS = [
    { id: 'start',    power: 12, label: '入侵中（還沒登入 maint_03）' },
    { id: 'desktop',  power: 11, label: '登入 maint_03、進入桌面' },
    { id: 'console',  power: 11, label: '已連上 MUON-07 主控台（節能狀態）' },
    { id: 'awake',    power: 10, label: '機房配電：無音醒來' },
    { id: 'verified', power: 9,  label: '身分驗證通過：「歡迎回來，maint_03。」' },
];

// 桌面程式要走到哪一步才出現（沒寫的＝一開始就有）
// 寫 'flag:名稱' ＝ 有那個小旗標才出現（例如第一次連上配電管理）
const MUON_UNLOCKS = {
    'MUON-07 主控台': 'console',
    'D 區 配電管理': 'flag:host-power',
};

const MuonProgress = (() => {
    const KEY = 'muon-save';
    const index = id => MUON_STEPS.findIndex(s => s.id === id);

    function read() {
        try {
            const data = JSON.parse(localStorage.getItem(KEY));
            if (data && index(data.stage) >= 0) return data;
        } catch (e) { /* 資料壞掉或瀏覽器禁止存取 → 當作沒有存檔 */ }
        return null;
    }

    function write(data) {
        try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* 忽略 */ }
        document.dispatchEvent(new CustomEvent('muon:progress', { detail: data }));
    }

    // 目前的步驟 id（沒有存檔＝start）
    function stage() {
        const data = read();
        return data ? data.stage : 'start';
    }

    // 是否已經走到（或超過）某一步
    function has(id) {
        return index(stage()) >= index(id);
    }

    // 走到某一步：只會往前，不會倒退
    function reach(id) {
        if (index(id) < 0 || has(id) && read()) return;
        const data = read() || {};
        data.stage = id;
        data.time = Date.now();
        write(data);
    }

    // 目前電量
    function power() {
        return MUON_STEPS[Math.max(0, index(stage()))].power;
    }

    // 桌面程式是否解鎖
    function unlocked(label) {
        const need = MUON_UNLOCKS[label];
        if (!need) return true;
        if (need.startsWith('flag:')) return flag(need.slice(5));
        return has(need);
    }

    // 小旗標：記錄解開過的東西（例如加密檔），不影響電量。重新開始會清掉
    function flag(name) {
        const data = read();
        return !!(data && data.flags && data.flags[name]);
    }
    function setFlag(name) {
        const data = read() || { stage: 'start', time: Date.now() };
        data.flags = { ...(data.flags || {}), [name]: true };
        write(data);
    }

    // 其他要記住的狀態（例如配電開關），一樣存在進度裡，重新開始會清掉
    function get(key) {
        const data = read();
        return data && data.state ? data.state[key] : undefined;
    }
    function set(key, value) {
        const data = read() || { stage: 'start', time: Date.now() };
        data.state = { ...(data.state || {}), [key]: value };
        write(data);
    }

    // 重新開始：清掉進度（電量回到 12%）
    function reset() {
        try { localStorage.removeItem(KEY); } catch (e) { /* 忽略 */ }
        document.dispatchEvent(new CustomEvent('muon:progress', { detail: null }));
    }

    // 示範模式用：直接跳到某一步（可以往回跳）
    function jump(id) {
        if (index(id) < 0) return false;
        if (id === 'start') { reset(); return true; }
        write({ stage: id, time: Date.now(), demo: true });
        return true;
    }

    return { steps: MUON_STEPS, stage, has, reach, power, unlocked, flag, setFlag, get, set, reset, jump, saved: () => !!read() };
})();

// 頁面上所有標了 data-power 的地方都顯示同一個電量
function updatePowerDisplays() {
    const p = MuonProgress.power();
    document.querySelectorAll('[data-power]').forEach(el => {
        el.textContent = p;
        el.classList.toggle('low', p <= 15);
    });
}
document.addEventListener('muon:progress', updatePowerDisplays);
// 別的分頁改了進度（例如遊戲開在另一個分頁），這邊也跟著更新
window.addEventListener('storage', e => { if (e.key === 'muon-save') updatePowerDisplays(); });
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', updatePowerDisplays);
else updatePowerDisplays();
