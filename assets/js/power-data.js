/* =========================================================
   D 區 配電管理的內容（12/11 v2）
   ※ 數字暫定，想改直接改這個檔案就好

   - POWER_CAPACITY：現在電池能供應的上限（kW）
   - POWER_RATED：基地的額定總電力（長條的全長，灰色的部分＝供電不足）
   - POWER_AREAS：分組（清單的順序）＋地圖上的位置
   - POWER_SWITCHES 每一條：
       id     代號（不要重複）
       area   屬於哪一區（POWER_AREAS 的 id）
       name   名稱（清單上只顯示這個、kW 和開關）
       load   耗電 kW
       on     一開始開著（true）或關著（false）
       light  true＝這區的照明（地圖上亮不亮看它）
       lock   true＝鎖住（拿到主管授權後才能切換）
       role   特殊：'base' 基地管理模式、'ai' 人工智能模式、'life' 維生系統、
              'reader' 逃生系統（讀卡機在這條線上）、'cooling' 無音區主機冷卻
   設計：一開始用 41 kW。E 區照明＋逃生系統用掉剩下的 3 kW。
        人工智能模式要 15 kW：小東西全關也不夠，一定要關維生系統（14）再關一盞燈
   ========================================================= */

const POWER_CAPACITY = 44;
const POWER_RATED = 360;

// 無音醒著時關掉主機冷卻：幾秒後過熱停機（期間打開冷卻就能救回來）
const POWER_HEAT_SECONDS = 8;
const POWER_COOL_SECONDS = 3;   // 打開冷卻後，從最熱降回正常要幾秒（中途的話照比例）

// 地圖座標：x, y, w, h（地圖畫布 300×200）
const POWER_AREAS = [
    { id: 'sys',  name: '系統' },
    { id: 'core', name: '中央核心',   short: '核心',   map: [176, 78, 50, 44] },
    { id: 'A',    name: 'A 居住艙',   short: 'A',      map: [58, 74, 54, 52] },
    { id: 'B',    name: 'B 觀景走廊', short: 'B',      map: [116, 90, 56, 20], sealed: true },
    { id: 'C',    name: 'C 研究艙',   short: 'C',      map: [176, 142, 50, 40] },
    { id: 'D',    name: 'D 機房',     short: 'D',      map: [176, 18, 50, 40] },
    { id: 'E',    name: 'E 補給港',   short: 'E',      map: [12, 84, 40, 32] },
    { id: 'muon', name: '無音區',     short: '無音',   map: [240, 78, 48, 44] },
];

const POWER_SWITCHES = [
    { id: 'base',       area: 'sys',  name: 'MUON 基地管理模式', load: 12, on: true,  role: 'base' },
    { id: 'ai',         area: 'sys',  name: 'MUON 人工智能模式', load: 15, on: false, role: 'ai' },
    { id: 'life',       area: 'core', name: '維生系統',          load: 14, on: true,  role: 'life' },
    { id: 'core-light', area: 'core', name: '營運辦公室照明',    load: 1,  on: true,  light: true },
    { id: 'a-light',    area: 'A',    name: '照明',              load: 2,  on: true,  light: true },
    { id: 'a-air',      area: 'A',    name: '空調',              load: 3,  on: true },
    { id: 'a-fridge',   area: 'A',    name: '餐廳冷藏',          load: 1,  on: true },
    { id: 'a-water',    area: 'A',    name: '熱水',              load: 2,  on: false },
    { id: 'b-light',    area: 'B',    name: '照明',              load: 1,  on: true,  light: true },
    { id: 'b-gate',     area: 'B',    name: '閘門',              load: 1,  on: true,  lock: true },
    { id: 'c-light',    area: 'C',    name: '照明',              load: 1,  on: false, light: true },
    { id: 'c-air',      area: 'C',    name: '空調',              load: 3,  on: false },
    { id: 'c-lab',      area: 'C',    name: '分析設備',          load: 6,  on: false },
    { id: 'd-light',    area: 'D',    name: '照明',              load: 1,  on: true,  light: true },
    { id: 'd-cool',     area: 'D',    name: '冷卻',              load: 2,  on: true,  lock: true },
    { id: 'e-light',    area: 'E',    name: '照明',              load: 1,  on: false, light: true },
    { id: 'e-gate',     area: 'E',    name: '閘門',              load: 2,  on: false },
    { id: 'e-evac',     area: 'E',    name: '逃生系統',          load: 2,  on: false, role: 'reader' },
    { id: 'muon-cool',  area: 'muon', name: '主機冷卻',          load: 3,  on: true,  role: 'cooling' },
];

// 系統訊息（一行就好）
const POWER_TEXT = {
    noPower:   '供電不足：需要 {need} kW，可用 {free} kW。',
    lifeAuth:  '重大設備，需主管感應卡授權。最後讀取：E 補給港（離線）',
    lifeEvac:  '撤離模式中，強制運作。',
    reading:   'E 補給港 讀卡機：讀取中……',
    card:      '偵測到主管感應卡：維生部 Clementia',
    authNone:  '授權：無',
    authCard:  '授權：維生部 Clementia（E 補給港）',
    banner:    '⚠ 緊急撤離模式　解除：MUON-07 主控台',
    taskbar:   '⚠ 撤離模式',
    // 撤離模式啟動時跳出的系統通知（每一行一個字串）
    notice:    ['緊急撤離模式已啟用', '授權：維生部 Clementia　位置：E 補給港', '撤離程序中，維生系統強制運作。'],
    evacOn:    '緊急撤離模式：啟用',
    evacOff:   '緊急撤離模式：解除',
    overheat:  '啟動失敗：主機溫度過高',
    aiStart:   'MUON 人工智能模式：啟動中……',
    aiOn:      'MUON 人工智能模式：已啟動',
    aiLocked:  'MUON 人工智能模式：運算中',
    heatUp:    '警告：無音區主機溫度上升',
    heatOk:    '無音區主機溫度恢復正常',
    halted:    'MUON 人工智能模式：過熱停機',
};
