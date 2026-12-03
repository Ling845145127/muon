/* =========================================================
   聊天軟體「Echo」的內容
   想加、想改對話，直接改這個檔案就好，不用動其他程式。

   每則訊息的格式：
     { from: '名字', time: '14:03', text: '內容' },
   日期分隔線：
     { date: '2009/04/16（四）' },
   被刪除的訊息（畫面上只顯示「此訊息已被刪除」，原本的內容之後可以請無音救回來）：
     { from: '名字', time: '19:16', deleted: '原本的內容' },
   - 內容裡寫 @名字，會自動變成「標記」；標記到 Marks（玩家）的訊息會特別亮起來
   - 同一個人連續發的訊息，只有第一則會顯示名字和頭像
   ========================================================= */

const CHAT_DATA = {

    // 玩家冒用的人（這個人的訊息會顯示在右邊，標記到他的訊息會亮起來）
    me: 'Marks',

    // 群組成員：名字、性別、頭像（之後可以加部門、職稱）
    // 頭像可以選：moon 月亮、star 星星、bolt 閃電、heart 愛心、drop 水滴、
    //            diamond 菱形、circle 圓圈、triangle 三角形、square 方塊、
    //            smile 笑臉、bird 小鳥、plus 十字、wave 波浪、flower 花、key 鑰匙
    people: {
        // 海底總動員
        Marks: { gender: 'M', avatar: 'moon' },    // 整天在睡
        Maine: { gender: 'M', avatar: 'star' },    // 去年拿到獎金
        Wei:   { gender: 'M', avatar: 'bolt' },    // 一有事就衝出去
        Avni:  { gender: 'F', avatar: 'heart' },
        Sully: { gender: 'F', avatar: 'drop' },     // 維生部
        // 維生部
        Edan:   { gender: 'M', avatar: 'smile' },   // 人員 A：愛耍寶、改報告的人
        Suzume: { gender: 'F', avatar: 'bird' },    // 新人 B（Suzume 是日文的麻雀）
        Anwer:  { gender: 'M', avatar: 'plus' },    // 亂講話被罵、刪訊息
        Randi:  { gender: 'M', avatar: 'wave' },
        Nari:   { gender: 'F', avatar: 'flower' },
        Fadia:  { gender: 'F', avatar: 'key' },
        // 管理群
        Acosta:    { gender: 'M', avatar: 'diamond',  role: '站長' },
        Zafer:     { gender: 'M', avatar: 'square',   role: '工程部主管' },
        Chizuko:   { gender: 'F', avatar: 'triangle', role: '研究部主管' },
        Clementia: { gender: 'F', avatar: 'circle',   role: '維生部主管' },
    },

    channels: [
        {
            id: 'friends',
            name: '海底總動員',
            icon: 'fish',
            members: ['Marks', 'Maine', 'Wei', 'Avni', 'Sully'],
            messages: [
                { date: '2009/04/16（四）' },
                // ※ 第一則之後的時間是暫定的，之後可以照劇情調整
                { from: 'Maine', time: '14:03', text: '@Marks 別睡啦懶鬼' },
                { from: 'Maine', time: '14:03', text: '大群發說觀景6號有裂縫' },
                { from: 'Maine', time: '14:04', text: '你的區啦 上次幫你弄過了 這次你自己搞' },
                { from: 'Avni',  time: '14:04', text: '@Marks' },
                { from: 'Sully', time: '14:05', text: '他們說港口也有欸' },
                { from: 'Wei',   time: '14:05', text: '我在港口路上了~' },
                { from: 'Sully', time: '14:05', text: '水喔' },
                { from: 'Maine', time: '14:06', text: '哇賽 速度很快喔' },
                { from: 'Maine', time: '14:06', text: '你是要跟我拚年底獎金嗎' },
                { from: 'Wei',   time: '14:07', text: '那當然 去年被你贏走了 今年是我的' },
                { from: 'Maine', time: '14:07', text: '那可不一定' },
                { from: 'Sully', time: '14:08', text: '@Maine 你拿獎金還沒請我吃飯欸' },
                { from: 'Avni',  time: '14:08', text: '欸我也要被請' },
                { from: 'Maine', time: '14:09', text: '再說啦再說啦 下一季上陸地就請你們吃大餐' },
                { from: 'Sully', time: '14:09', text: '你上次也是這樣講的' },
                { from: 'Avni',  time: '14:10', text: '對啊 結果一上去就說要回家看家人就跑了' },
                { from: 'Maine', time: '14:10', text: '哈哈好啦這次絕不食言' },
                { from: 'Wei',   time: '14:11', text: '也要記得請我喔' },
                { from: 'Maine', time: '14:11', text: '你不是在修東西 怎麼可以回訊息' },
                { from: 'Wei',   time: '14:12', text: '忙裡偷閒哈哈' },
                { from: 'Maine', time: '14:12', text: '你小子 哈哈' },
            ],
        },
        {
            id: 'managers',
            name: 'MUON 管理群',
            icon: 'shield',
            // ※ 之後要改成：取得更高權限（或請無音解密）才看得到。目前先直接顯示
            locked: false,
            members: ['Acosta', 'Chizuko', 'Zafer', 'Clementia'],
            messages: [
                { date: '2009/04/16（四）' },
                // ※ 第一則之後的時間是暫定的
                { from: 'Clementia', time: '20:43', text: '@All 有人員反應機房有異常，有安排人手調查了嗎？' },
                { from: 'Zafer',     time: '20:45', text: '我早些時候已與工程部門溝通，目前結論是無重大異常，正在深度嚴查。' },
                { from: 'Clementia', time: '20:45', text: '了解~ 辛苦囉~' },
                { from: 'Chizuko',   time: '20:47', text: '機房居然傳出異常嗎？好少見' },
                { from: 'Zafer',     time: '20:48', text: '是啊，我收到消息時也疑惑了一下。' },
                { from: 'Clementia', time: '20:48', text: '沒事就好~' },
                { from: 'Acosta',    time: '20:52', text: '@Zafer 煩請確認結果後向我匯報，我再安排人手重點維護。' },
                { from: 'Zafer',     time: '20:53', text: '收到。' },
            ],
        },
        {
            id: 'lifesupport',
            name: '維生部大家庭!',
            icon: 'house',
            members: ['Clementia', 'Anwer', 'Suzume', 'Edan', 'Randi', 'Nari', 'Fadia', 'Sully'],
            messages: [
                { date: '2009/04/03（五）' },
                // ※ 第一則之後的時間是暫定的。這天晚上 23:06 Edan 和 Suzume 去無音區拿報告
                { from: 'Clementia', time: '19:12', text: '@Edan 有給你的工作~' },
                { from: 'Clementia', time: '19:12', text: '等等麻煩來營運辦公室一趟' },
                { from: 'Edan',      time: '19:14', text: '了解老大! 吃完晚餐馬上過去!' },
                { from: 'Clementia', time: '19:14', text: '對了! 順便帶 @Suzume 來好了' },
                { from: 'Clementia', time: '19:14', text: '讓你帶一下新人~' },
                { from: 'Clementia', time: '19:15', text: '不要欺負人家喔 =w=' },
                { from: 'Edan',      time: '19:15', text: '收到! 我怎麼會欺負人家 我是那種人嗎' },
                { from: 'Suzume',    time: '19:16', text: '收..收到!' },
                // ※ 刪掉的內容是暫定的，可以自己改
                { from: 'Anwer',     time: '19:16', deleted: 'Edan有機會交到女朋友囉' },
                { from: 'Edan',      time: '19:17', text: '欸欸什麼意思 不要在這邊亂講話你這傢伙' },
                { from: 'Clementia', time: '19:17', text: '欸新人才剛進來你們不要在這裡亂講話' },
                { from: 'Clementia', time: '19:17', text: '搞得人家很尷尬' },
                { from: 'Anwer',     time: '19:18', text: '抱歉老大! Suzume對不起!' },
                { from: 'Anwer',     time: '19:18', text: '明天請一杯飲料補償你' },
                { from: 'Suzume',    time: '19:19', text: '沒沒沒沒事啦...' },
                { from: 'Edan',      time: '19:19', text: '抱歉了學妹 他老是這樣亂講話' },
                { from: 'Suzume',    time: '19:20', text: '(´・ω・`)' },
            ],
        },
        {
            id: 'all',
            name: 'MUON 全站人員',      // 正式名稱（暫定），同事之間簡稱「大群」
            icon: 'station',
            memberCount: 24,     // 23 人＋站長
            messages: [],      // 內容待補
        },
    ],
};
