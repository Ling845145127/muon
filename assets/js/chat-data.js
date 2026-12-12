/* =========================================================
   聊天軟體「Echo」的內容
   想加、想改對話，直接改這個檔案就好，不用動其他程式。

   每則訊息的格式：
     { from: '名字', time: '14:03', text: '內容' },
   日期分隔線：
     { date: '2009/04/16（四）' },
   未接來電：
     { from: '名字', time: '01:27', call: '未接來電' },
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
        Aqua:   { gender: 'F', avatar: 'key' },     // 12/11 使用者把 Fadia 改成 Aqua
        // 工程部
        Phalen:   { gender: 'F', avatar: 'hex' },
        Eirian:   { gender: 'M', avatar: 'arrow' },
        Jonathon: { gender: 'M', avatar: 'anchor' },
        // 管理群
        Acosta:    { gender: 'M', avatar: 'diamond',  role: '站長' },
        Zafer:     { gender: 'M', avatar: 'square',   role: '工程部主管' },
        Chizuko:   { gender: 'F', avatar: 'triangle', role: '研究部主管' },
        Clementia: { gender: 'F', avatar: 'circle',   role: '維生部主管' },
        // 研究部
        Reika: { gender: 'F', avatar: 'cup' },      // 也很愛喝咖啡，跟 Marks 拿咖啡豆
        Mashiro: { gender: 'F', avatar: 'leaf' },   // Marks 幫她修過機器（第二題答案：水電）
    },

    channels: [
        {
            id: 'friends',
            name: '海底總動員',
            icon: 'fish',
            members: ['Marks', 'Maine', 'Wei', 'Avni', 'Sully'],
            messages: [
                // ※ 第一則之後的時間是暫定的（照 assets/echo/Marks/海底總動員 (5).txt）
                { date: '2009/04/06（一）' },
                { from: 'Wei', time: '11:51', text: '大夥兒們 等等要不要一起來老地方聚聚!' },
                { from: 'Wei', time: '11:51', text: '總感覺最近大家太忙了都沒時間聊天' },
                { from: 'Avni', time: '11:52', text: '真的 最近都好累 @@' },
                { from: 'Wei', time: '11:52', text: '對吧 辛苦了' },
                { from: 'Marks', time: '11:53', text: '好啊 剛好無音區這週不是我去' },
                { from: 'Sully', time: '11:53', text: '我跟蒂亞說一下 應該可以暫離過去' },
                { from: 'Sully', time: '11:54', text: '反正只是點貨 離開一下下應該ok' },
                { from: 'Wei', time: '11:54', text: '蛤 好可惜' },
                { from: 'Maine', time: '11:55', text: '偷揪吃飯?! 馬上到!' },
                { from: 'Wei', time: '11:55', text: '沒啦等一下 我這邊也還沒處理完' },
                { from: 'Wei', time: '11:56', text: '而且我直接在群組問 哪有偷' },
                { from: 'Marks', time: '11:56', text: '應該只是一種說法吧 哈哈' },
                { from: 'Maine', time: '11:57', text: '趁我不在線的時候就是偷揪!' },
                { from: 'Wei', time: '11:57', text: '你不也過10秒就上線了嗎...' },
                { date: '2009/04/14（二）' },
                { from: 'Maine', time: '14:03', text: '@Marks 別睡啦懶鬼' },
                { from: 'Maine', time: '14:03', text: '大群發說觀景6號有裂縫' },
                { from: 'Maine', time: '14:04', text: '你的區啦 上次幫你弄過了 這次你自己搞' },
                { from: 'Avni', time: '14:04', text: '@Marks' },
                { from: 'Sully', time: '14:05', text: '他們說港口也有欸' },
                { from: 'Wei', time: '14:05', text: '我在港口路上了~' },
                { from: 'Sully', time: '14:06', text: '水喔' },
                { from: 'Maine', time: '14:06', text: '哇賽 速度很快喔' },
                { from: 'Maine', time: '14:07', text: '你是要跟我拚年底獎金嗎' },
                { from: 'Wei', time: '14:07', text: '那當然 去年被你贏走了 今年是我的' },
                { from: 'Maine', time: '14:08', text: '那可不一定' },
                { from: 'Sully', time: '14:08', text: '@Maine 你拿獎金還沒請我吃飯欸' },
                { from: 'Avni', time: '14:09', text: '欸我也要被請' },
                { from: 'Maine', time: '14:09', text: '再說啦再說啦 下一季上陸地就請你們吃大餐' },
                { from: 'Sully', time: '14:10', text: '你上次也是這樣講的' },
                { from: 'Avni', time: '14:10', text: '對啊 結果一上去就說要回家看家人就跑了' },
                { from: 'Maine', time: '14:11', text: '哈哈好啦這次絕不食言' },
                { from: 'Wei', time: '14:11', text: '也要記得請我喔' },
                { from: 'Maine', time: '14:12', text: '你不是在修東西 怎麼可以回訊息' },
                { from: 'Wei', time: '14:12', text: '忙裡偷閒哈哈' },
                { from: 'Maine', time: '14:13', text: '你小子 哈哈' },
            ],
        },
        {
            id: 'engineering',
            name: '工程部',
            icon: 'gear',
            // ※ 使用者 12/11 寫的；txt 的日期寫成 26/03/25，當成 2009/03/25。第一則之後的時間暫定
            //   txt 裡拼成 Anvi，這裡先用 Avni（海底總動員也是 Avni）
            members: ['Zafer', 'Marks', 'Maine', 'Wei', 'Avni', 'Phalen', 'Eirian', 'Jonathon'],
            messages: [
                { date: '2009/03/25（三）' },
                { from: 'Zafer', time: '13:38', text: '明天 14:00 維生系統濾網例行更換，需暫停供氧十分鐘。' },
                { from: 'Zafer', time: '13:38', text: '依規定須由維生部主管到場刷卡授權，Marks 請提前跟 Clementia 約時間。' },
                { from: 'Marks', time: '13:39', text: '收到' },
                { from: 'Maine', time: '13:39', text: '上次蒂亞直接把卡丟給 Marks 叫他自己去刷欸' },
                { from: 'Wei', time: '13:40', text: '這樣算違規嗎' },
                { from: 'Zafer', time: '13:40', text: '算。' },
                { from: 'Zafer', time: '13:41', text: '我晚點會跟 Clementia 談談。' },
                { from: 'Marks', time: '13:41', text: '抱歉...明天我會請她親自來' },
            ],
        },
        {
            id: 'gossip',
            name: '新增資料夾',          // 跨部門八卦群（群組名故意取成像電腦預設資料夾的名字）
            icon: 'folder',
            members: ['Marks', 'Mashiro', 'Randi', 'Avni', 'Anwer', 'Sully', 'Nari'],
            messages: [
                // 內容照 assets/echo/Marks/新增資料夾 (7).txt；每段第一則照 txt 的時間，之後每兩則 +1 分鐘（暫定）
                // 圖片：{ from: '名字', time: '10:00', image: '圖片已過期' }
                { date: '2009/02/12（四）' },
                { from: 'Avni',   time: '20:14', text: '哈囉各位 從陸地回來後我一直在打噴嚏@@' },
                { from: 'Avni',   time: '20:14', text: '你們也有類似症狀嗎?' },
                { from: 'Mashiro', time: '20:15', text: '真的喔 我是沒有' },
                { from: 'Mashiro', time: '20:15', text: '該不會溫差太大感冒了吧' },
                { from: 'Avni',   time: '20:16', text: '不是感冒 只是會一直打噴嚏' },
                { from: 'Anwer',  time: '20:16', text: '這我就不清楚了' },
                { from: 'Anwer',  time: '20:17', text: '我剛下意識在想會不會是花粉過敏之類的' },
                { from: 'Anwer',  time: '20:17', text: '才想起來我們在深海 哈哈' },
                { from: 'Avni',   time: '20:18', text: '對喔過敏 但我只有對貓毛過敏' },
                { from: 'Marks',  time: '20:18', text: '貓毛過敏嗎 真的假的' },
                { from: 'Marks',  time: '20:19', text: '會不會是我剛回來穿的衣服的關係' },
                { from: 'Anwer',  time: '20:19', text: '欸有可能喔' },
                { from: 'Anwer',  time: '20:20', text: '@Marks 辦公室座位不就在 @Avni 旁邊嗎' },
                { from: 'Marks',  time: '20:20', text: '我記得我剛準備離開家時' },
                { from: 'Marks',  time: '20:21', text: '我正和我家貓玩得開心呢' },
                { from: 'Avni',   time: '20:21', text: '原來是你 害我擤鼻涕衛生紙抽掉了一大半' },
                { from: 'Marks',  time: '20:22', text: '哈哈 抱歉啦' },
                { from: 'Marks',  time: '20:22', text: '想到要過三個月才能再見到她就捨不得' },
                { from: 'Mashiro', time: '20:23', text: '哈哈 原來是這樣' },
                { from: 'Mashiro', time: '20:23', text: '話說 @Marks 的貓是甚麼品種啊' },
                { from: 'Mashiro', time: '20:24', text: '好難得能在這邊討論貓咪 我愛死了XD' },
                { from: 'Marks',  time: '20:24', text: '老實說我也忘了她甚麼品種' },
                { from: 'Marks',  time: '20:25', text: '是隻黑貓 叫做Niki' },
                { from: 'Mashiro', time: '20:25', text: '好可愛的名字! 他多大啦' },
                { from: 'Marks',  time: '20:26', text: '她今年5歲了' },
                { from: 'Marks',  time: '20:26', text: '我之前在家附近電線杆下的紙箱撿到的' },
                { from: 'Anwer',  time: '20:27', text: '有照片嗎 想看想看' },
                { from: 'Marks',  time: '20:27', text: '給' },
                { from: 'Marks',  time: '20:28', image: '圖片已過期' },
                { from: 'Mashiro', time: '20:28', text: '哇哇哇!!!!! 超可愛!!!!!!!!' },
                { from: 'Anwer',  time: '20:29', text: '哇喔! 好可愛' },
                { from: 'Avni',   time: '20:29', text: '看在她這麼可愛分上原諒你 @Marks' },
                { from: 'Avni',   time: '20:30', text: '下次跟牠玩完記得換衣服 !!' },
                { from: 'Marks',  time: '20:30', text: '知道了 哈哈' },
                { date: '2009/04/01（三）' },
                { from: 'Anwer',  time: '13:43', text: '欸欸各位! 我剛在吃午餐的時候往窗外一瞥' },
                { from: 'Anwer',  time: '13:43', text: '看到不遠處有個超大的黑影欸!' },
                { from: 'Randi',  time: '13:44', text: '難不成... 是 Argus !!' },
                { from: 'Nari',   time: '13:44', text: '哈哈 你下句話要說愚人節快樂對吧?' },
                { from: 'Anwer',  time: '13:45', text: '沒有! 真的不是玩笑 我真的有看到' },
                { from: 'Anwer',  time: '13:45', text: '我還有看到幾個發亮的眼睛往我這看' },
                { from: 'Anwer',  time: '13:46', text: '跟他對視一秒之後 我隨即聽到一陣低鳴聲!!' },
                { from: 'Sully',  time: '13:46', text: '應該是空調吧' },
                { from: 'Marks',  time: '13:47', text: '哈哈哈' },
                { from: 'Anwer',  time: '13:47', text: '吼又@@ 你們相信我啦!!' },
                { from: 'Nari',   time: '13:48', text: '好好好 信你這次' },
                { from: 'Nari',   time: '13:48', text: '@Marks 等等可以幫忙看一下監視器嗎~' },
                { from: 'Marks',  time: '13:49', text: '好啦 等等幫你調閱一下' },
                { date: '2009/04/04（六）' },
                { from: 'Anwer',  time: '23:02', text: '欸欸各位' },
                { from: 'Anwer',  time: '23:02', text: '剛剛我們部門的 Suzume 學妹傳來重大消息!' },
                { from: 'Anwer',  time: '23:03', text: '她昨天跟 Edan 去無音區調資料時' },
                { from: 'Anwer',  time: '23:03', text: '看到無音抓到一個未知生物的聲音!!!' },
                { from: 'Anwer',  time: '23:04', text: '沒在騙 無音上面直接寫著"未知"' },
                { from: 'Nari',   time: '23:04', text: '真的假的?' },
                { from: 'Marks',  time: '23:05', text: '有這種事!? 我昨天還在無音區的' },
                { from: 'Marks',  time: '23:05', text: '我怎麼都沒印象看到這項報告' },
                { from: 'Anwer',  time: '23:06', text: '等等餐廳7號桌集合 跟你們講講詳情' },
                { from: 'Nari',   time: '23:06', text: '我才準備睡覺的說...' },
                { from: 'Avni',   time: '23:07', text: '甚麼!! 有新消息! 我馬上到' },
                { from: 'Avni',   time: '23:07', text: '@Nari 我聽完再私訊給你懶人包' },
                { from: 'Nari',   time: '23:08', text: '好哇好哇 謝謝你' },
                { from: 'Marks',  time: '23:08', text: '我10分鐘後到 泡個咖啡' },
            ],
        },
        {
            id: 'managers',
            hidden: true,        // Marks 不在這個群組，看不到（完整版可能要權限才看得到）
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
            hidden: true,        // Marks 不在這個群組，看不到（完整版可能要權限才看得到）
            name: '維生部大家庭!',
            icon: 'house',
            members: ['Clementia', 'Anwer', 'Suzume', 'Edan', 'Randi', 'Nari', 'Aqua', 'Sully'],
            messages: [
                { date: '2009/04/03（五）' },
                // ※ 第一則之後的時間是暫定的。這天晚上 23:06 Edan 和 Suzume 去無音區拿報告
                { from: 'Clementia', time: '19:12', text: '@Edan 有給你的工作~' },
                { from: 'Clementia', time: '19:12', text: '等等麻煩來營運辦公室一趟' },
                { from: 'Edan',      time: '19:14', text: '了解老大! 吃完晚餐馬上過去!' },
                { from: 'Clementia', time: '19:14', text: '對了! 順便帶 @Suzume 來好了' },
                { from: 'Clementia', time: '19:14', text: '讓你帶一下新人~' },
                { from: 'Clementia', time: '19:15', text: '不要欺負人家喔 =w=' },
                { from: 'Edan',      time: '19:15', text: '收到! 我怎麼會欺負人家 我是那種人嗎 XD' },
                { from: 'Suzume',    time: '19:16', text: '收..收到!' },
                // ※ 刪掉的內容是暫定的，可以自己改
                { from: 'Anwer',     time: '19:16', deleted: 'Edan有機會交到女朋友囉' },
                { from: 'Edan',      time: '19:17', text: '欸欸什麼意思 不要在這邊亂講話你這傢伙' },
                { from: 'Clementia', time: '19:17', text: '欸新人才剛進來你們不要在這裡亂講話' },
                { from: 'Clementia', time: '19:17', text: '搞得人家很尷尬 @@' },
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

        // ===== 私訊（dm: true 的會排在側欄的「私訊」底下）=====
        // 未接來電：{ from: '名字', time: '01:27', call: '未接來電' }
        {
            id: 'dm-maine',
            dm: true,
            name: 'Maine',
            icon: 'star',
            members: ['Marks', 'Maine'],
            messages: [
                // ※ 第一則之後的時間是暫定的（照 assets/echo/Marks/Maine.txt）
                { date: '2009/02/01（日）' },
                { from: 'Maine', time: '23:27', text: '哥們起床啦 別睡啦' },
                { from: 'Maine', time: '23:27', text: '時隔三個月上陸地的日子 你給我睡過頭' },
                { from: 'Maine', time: '23:28', text: '再不起床我們就不等你囉' },
                { from: 'Marks', time: '23:28', text: '起床了起床了' },
                { from: 'Marks', time: '23:29', text: '哎呀昨天一直想著家人 睡不著' },
                { from: 'Maine', time: '23:29', text: '好啦 這不是馬上就能見到了嗎' },
                { from: 'Maine', time: '23:30', text: '快快快 行李帶上走了 該呼吸新鮮空氣了' },
                // 12/12 使用者新增：工程部群組那段之後。※ txt 第一句寫 Maine，照內容應該是 Marks 抱怨，先當成 Marks
                { date: '2009/03/25（三）' },
                { from: 'Marks', time: '13:45', text: '你幹嘛在群組講... 主管也在欸' },
                { from: 'Maine', time: '13:45', text: '啊 我忘了是工作群組 哈哈' },
                { from: 'Maine', time: '13:46', text: '抱歉啦 下次請你喝咖啡' },
                { date: '2009/03/28（六）' },
                { from: 'Maine', time: '23:27', text: '嘿兄弟，你有空嗎' },
                { from: 'Maine', time: '23:27', text: '能來餐廳一趟嗎' },
                { from: 'Maine', time: '23:28', text: '有些事情跟你說說' },
                { from: 'Marks', time: '23:28', text: '這麼突然?' },
                { from: 'Maine', time: '23:29', text: 'Sully也在這' },
                { from: 'Marks', time: '23:29', text: '怎麼樣的事' },
                { from: 'Marks', time: '23:30', text: '我把文件處理到一段落就過去' },
                { from: 'Maine', time: '23:30', text: '也沒什麼重要的啦' },
                { from: 'Maine', time: '23:31', text: '就是維生部那傢伙的小八卦' },
                { from: 'Marks', time: '23:31', text: '我馬上到' },
                { from: 'Maine', time: '23:32', text: '哈哈' },
                { date: '2009/04/17（五）' },
                { from: 'Maine', time: '01:27', text: '@Marks' },
                { from: 'Maine', time: '01:27', text: '兄弟' },
                { from: 'Maine', time: '01:28', call: '未接來電' },
                { from: 'Maine', time: '01:28', text: '快起床' },
                { from: 'Maine', time: '01:29', text: '拜託' },
                { from: 'Maine', time: '01:29', call: '未接來電' },
                { from: 'Maine', time: '01:30', text: '出事了' },
                { from: 'Maine', time: '01:30', text: '出大事了' },
                { from: 'Maine', time: '01:31', text: '@Marks' },
                { from: 'Maine', time: '01:31', text: '該死...' },
            ],
        },
        {
            id: 'dm-mashiro',
            dm: true,
            name: 'Mashiro',
            icon: 'leaf',
            members: ['Marks', 'Mashiro'],
            messages: [
                // ※ 第一則之後的時間是暫定的（照 assets/echo/Marks/Mashiro.txt）
                { date: '2009/03/04（三）' },
                { from: 'Mashiro', time: '10:29', text: '嗨!Marks!' },
                { from: 'Mashiro', time: '10:29', text: '謝謝你昨天凌晨的幫忙' },
                { from: 'Mashiro', time: '10:30', text: '沒有你 我大晚上還真不知道找誰修理機器...' },
                { from: 'Marks', time: '10:30', text: '沒事 我該做的事' },
                { from: 'Mashiro', time: '10:31', text: '話說我在旁邊偷看發現' },
                { from: 'Mashiro', time: '10:31', text: '你的工法特別有匠氣的感覺(?' },
                { from: 'Marks', time: '10:32', text: '真的嗎哈哈 第一次聽到有人這麼說' },
                { from: 'Marks', time: '10:32', text: '我來MUON之前是跟我老爸做水電的' },
                { from: 'Marks', time: '10:33', text: '可能是這個原因吧' },
                { from: 'Mashiro', time: '10:33', text: '哇 聽起來好厲害' },
                { from: 'Marks', time: '10:34', text: '其實也就是當我老爸的助手罷了' },
                { from: 'Marks', time: '10:34', text: '幫他拿拿工具 接一些簡單的電路' },
                { from: 'Marks', time: '10:35', text: '後面幾年才開始自己接案' },
                { from: 'Mashiro', time: '10:35', text: '天啊 真的很厲害' },
                { from: 'Mashiro', time: '10:36', text: '可惜日本跟英國還是差太遠了' },
                { from: 'Mashiro', time: '10:36', text: '不然我好想上陸地後請你來幫我修我家的熱水器' },
                { from: 'Marks', time: '10:37', text: '哈哈 也不至於啦' },
                { from: 'Marks', time: '10:37', text: '我聽說日本的技師也很厲害' },
                { from: 'Marks', time: '10:38', text: '也不一定要找我' },
                { from: 'Mashiro', time: '10:38', text: '好啦可惜了 再連絡!' },
            ],
        },
        {
            id: 'dm-reika',
            dm: true,
            name: 'Reika',
            icon: 'cup',
            members: ['Marks', 'Reika'],
            messages: [
                // ※ 第一則之後的時間是暫定的（照 assets/echo/Marks/Reika.txt）
                { date: '2009/02/20（五）' },
                { from: 'Reika', time: '00:42', text: '哈囉! Marks 抱歉這時間打擾你' },
                { from: 'Reika', time: '00:42', text: '你上次給我的那包咖啡豆還有剩嗎' },
                { from: 'Reika', time: '00:43', text: '想跟你多拿幾包' },
                { from: 'Reika', time: '00:43', text: '那咖啡特別有效又特別好喝' },
                { from: 'Reika', time: '00:44', text: '我的咖啡豆泡完了... 只能喝沖泡的' },
                { from: 'Reika', time: '00:44', text: '啊啊啊他糖加太多啦 根本沒效果' },
                { from: 'Reika', time: '00:45', text: '而且好難喝' },
                { from: 'Marks', time: '00:45', text: '可以啊 你要幾包' },
                { from: 'Reika', time: '00:46', text: '哇賽 這時間你還醒著喔' },
                { from: 'Marks', time: '00:46', text: '你也知道工程部工作也不少' },
                { from: 'Reika', time: '00:47', text: '應該一包就好了 我跟沖泡的交錯喝' },
                { from: 'Reika', time: '00:47', text: '也是 你也辛苦了' },
                { from: 'Reika', time: '00:48', text: '等下季我再上去帶多一點下來' },
                { from: 'Reika', time: '00:48', text: '我要去找你那一家的 嘻嘻' },
                { from: 'Marks', time: '00:49', text: '沒關係啦 我上季的行李幾乎都是咖啡豆' },
                { from: 'Marks', time: '00:49', text: '可以給妳四包' },
                { from: 'Marks', time: '00:50', text: '沖泡的就別喝了吧...' },
                { from: 'Reika', time: '00:50', text: '真的假的? 謝謝你!!' },
                { from: 'Reika', time: '00:51', text: '等等去餐廳跟你碰面!' },
                { from: 'Marks', time: '00:51', text: 'Ok' },
            ],
        },
    ],
};
