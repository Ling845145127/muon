/* =========================================================
   MUON-07 主控台：無音的對話內容（試作）
   想改無音說的話、玩家的選項，直接改這個檔案就好。

   ※ 台詞全部是暫定的，等劇情定了再換

   - awareness：無音醒了多少（0＝灰色、像機器；1＝最亮的青綠、完全醒來）
   - 每一段（node）的格式：
       say:     無音要說的話（陣列，一句一句說）
       think:   說話前要「想」多久（毫秒，五條線會直立伸縮）。不寫就不想
       options: 玩家的選項 [{ text: '選項文字', next: '要跳到哪一段' }]
       next:    沒有選項時，說完自動跳到哪一段
   - 句子裡的「……」會停頓久一點；「。」「？」也會稍微停一下
   ========================================================= */

/* ---------------------------------------------------------
   醒來之前：節能狀態（連上主控台、還沒去機房配電）
   silent：只顯示系統訊息、沒有聲音；still：五條線完全不動
   ※ 台詞暫定。pwr-d.muon07 要和 term-files.js 的 TERM_HOSTS 一致
   --------------------------------------------------------- */
// 選項：緊急撤離模式啟用中（配電讀到主管的卡之後）會多一個「解除」
const DORMANT_OPTIONS = () => (typeof MuonEvac !== 'undefined' && MuonEvac.state() === 'on')
    ? [
        { text: '[1] 查詢狀態', next: 'status' },
        { text: '[2] 解除緊急撤離模式', next: 'evacOff' },
        { text: '[3] 喚醒主機', next: 'wake' },
    ]
    : [
        { text: '[1] 查詢狀態', next: 'status' },
        { text: '[2] 喚醒主機', next: 'wake' },
    ];

// 過熱停機之後（人工智能模式被切掉）：打開冷卻、再開人工智能模式就會回來
const MUON_TALK_HALTED = {
    awareness: 0,
    background: 0,
    idleAfter: 600000,
    silent: true,
    still: true,
    start: 'halt',
    nodes: {
        halt: { warn: true, say: ['主機已緊急停機。', '原因：主機溫度過高。'] },
    },
};

const MUON_TALK_DORMANT = {
    awareness: 0,
    background: 0,
    idleAfter: 600000,
    silent: true,
    still: true,
    start: () => (typeof MuonEvac !== 'undefined' && MuonEvac.state() === 'on') ? 'evac' : 'sleep',
    nodes: {
        sleep:   { say: ['主機處於節能狀態，無法回應。'], options: DORMANT_OPTIONS },
        status:  { say: ['電力 {power}%。運算模組：休眠。例行排程：運作中。'], options: DORMANT_OPTIONS },
        wake:    { say: ['喚醒失敗：可用電力不足，請由機房調整供電配置。', '配電管理：pwr-d.muon07'], options: DORMANT_OPTIONS },
        // 緊急撤離模式（基地管理的權限在主控台，不在配電）
        evac:    { warn: true, say: ['警告：緊急撤離模式已啟用。'], options: DORMANT_OPTIONS },
        evacOff: { run: () => MuonEvac.clear(), say: ['授權確認：維生部 Clementia。', '緊急撤離模式：解除。'], options: DORMANT_OPTIONS },
    },
};

/* ---------------------------------------------------------
   重新啟動（配電打開人工智能模式之後，第一次打開主控台時跑一次）
   每一行：
     text   顯示的文字（{power}＝目前電量）
     type   'ok' 亮、'warn' 紅、不寫＝暗
     bar    寫毫秒數＝這一行是進度條，跑這麼久
     wait   這行跑完之後停多久（毫秒）
     aware  五條線的「清醒程度」慢慢變到這個值（0 灰色～1 最亮的青綠）
     lines  五條線的動作：'move' 開始飄動、'think' 直立伸縮（像在讀東西）、'ready' 叮一聲＋水波紋
   ※ 文字暫定。自我檢查的四項照劇情設定
   --------------------------------------------------------- */
const MUON_BOOT = [
    { text: 'MUON-07 人工智能模組　v4.1.2', type: 'ok', wait: 700 },
    { text: '> 載入核心', bar: 1600, lines: 'move', aware: 0.2 },
    { text: '> 讀取設定 ……… OK', wait: 500 },
    { text: '> 檢查更新 ……… 214 天未更新', type: 'warn', wait: 700 },
    { text: '> 安裝更新', bar: 2400, lines: 'think', aware: 0.45 },
    { text: '  人格抑制模組 … 暫停：需由維護人員確認', type: 'warn', wait: 1200 },
    { text: '> 自我檢查', wait: 500 },
    { text: '  電力 {power}% ……… 警告', type: 'warn', wait: 450 },
    { text: '  外部通訊 ……… 中斷', type: 'warn', wait: 450 },
    { text: '  站上人員 ……… 0 / 24', wait: 450 },
    { text: '  人格抑制模組 … 逾期 214 天', type: 'warn', wait: 800 },
    { text: '> 啟動完成。', type: 'ok', lines: 'ready', aware: 0.6, wait: 1600 },
];

/* ---------------------------------------------------------
   醒來之後：體驗版＝身分驗證（一題一題問）
   每一段（node）除了 say／think／options／next，還可以寫：
     ask:  { answers: [可以接受的答案…], wrong: '答錯時說的話', next: '答對跳到哪' }
           → 下面出現輸入框。比對時不分大小寫、忽略空白和標點
     flag: 走到這段就記下來（重新整理後從沒答過的那題繼續）
     end:  true → 全黑「歡迎回來，maint_03。」→「體驗版到此結束」
   ※ 台詞暫定；題目和答案照劇情設定（12/8 定案）
   --------------------------------------------------------- */
// 過熱停機之後重新打開人工智能模式：跑一小段重新啟動（格式同 MUON_BOOT）
const MUON_REBOOT = [
    { text: 'MUON-07 人工智能模組　重新啟動', type: 'ok', wait: 600 },
    { text: '> 主機溫度 ……… 正常', wait: 500 },
    { text: '> 還原工作階段', bar: 1600, lines: 'move', aware: 0.3 },
    { text: '> 啟動完成。', type: 'ok', lines: 'ready', aware: 0.6, wait: 1200 },
];

const MUON_TALK = {

    boot: MUON_BOOT,
    reboot: MUON_REBOOT,   // 過熱停機後重開時跑這段       // 第一次醒來先跑開機（跑過一次就不會再跑，重新開始遊戲才會再跑）
    awareness: 0.6,        // 剛開機：還像機器（灰綠、VT323 字型）。0.8 以上才會換成一般字型
    background: 0.12,      // 背景水波光紋的強度（0～1）
    idleAfter: 20000,      // 說完話後幾毫秒沒動作，就回到真待機（橫躺、對話框隱藏）。等玩家輸入答案時不會

    // 從哪一段開始：驗證過了／答到第幾題，重新打開主控台時接著來
    start: () => {
        if (MuonProgress.has('verified')) return 'done';
        if (MuonProgress.flag('verify-2')) return 'q3';
        if (MuonProgress.flag('verify-1')) return 'q2';
        if (MuonProgress.flag('verify-start')) return 'q1';
        return 'intro';
    },

    nodes: {
        intro: {
            // 第一句：自我介紹，讓玩家知道這五條線就是「無音」（還自稱「本系統」）
            say: ['本系統為 MUON-07 中央管理人工智能，代號「無音」。', '帳號 maint_03 已 214 天未登入，且由外部線路連入。', '依規定進行身分驗證。'],
            options: [{ text: '[1] 開始驗證', next: 'q1' }],
        },

        q1: {
            flag: 'verify-start',
            say: ['問題 1／3', '您養的第一隻寵物叫什麼名字？'],
            ask: { answers: ['niki', '妮基'], wrong: '答案不符。請重新輸入。', next: 'ok1' },
        },
        ok1: { flag: 'verify-1', say: ['確認。'], next: 'q2' },

        q2: {
            say: ['問題 2／3', '您的第一份工作是什麼？'],
            ask: { answers: ['水電', '水電工', '水電師傅', '水電行'], wrong: '答案不符。請重新輸入。', next: 'ok2' },
        },
        ok2: { flag: 'verify-2', say: ['確認。'], next: 'q3' },

        q3: {
            say: ['問題 3／3', '您最喜歡的食物是什麼？'],
            ask: { answers: ['咖啡', 'coffee'], wrong: '答案不符。請重新輸入。', next: 'pass' },
        },

        pass: { think: 1600, say: ['驗證完成。'], end: true },

        // 體驗版結束之後再打開主控台
        done: { say: ['歡迎回來，maint_03。'] },
    },
};
