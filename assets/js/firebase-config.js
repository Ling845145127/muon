/* =========================================================
   Firebase 連線設定 firebase-config.js
   到 Firebase 主控台 → 專案設定 → 一般 → 你的應用程式 → SDK 設定和配置
   把 firebaseConfig 那一段的內容貼進下面的大括號裡。
   還沒貼（null）的時候，紀錄頁會顯示「無法連線至紀錄伺服器」，遊戲照常可以玩。
   ※ 這組設定本來就會公開在網頁上，安全靠的是 Firestore 的規則，不是藏起來
   ========================================================= */

const MUON_FIREBASE_CONFIG = {
    apiKey: "AIzaSyCjvtLhTCUMtmcF0SxCTeADR_ZPBp5sr1Y",
    authDomain: "muon-2004.firebaseapp.com",
    projectId: "muon-2004",
    storageBucket: "muon-2004.firebasestorage.app",
    messagingSenderId: "820477627841",
    appId: "1:820477627841:web:7bc1daeb31719aaf76b340"
};

/* 貼好之後長這樣：
const MUON_FIREBASE_CONFIG = {
    apiKey: "AIza……",
    authDomain: "xxx.firebaseapp.com",
    projectId: "xxx",
    storageBucket: "xxx.appspot.com",
    messagingSenderId: "……",
    appId: "1:……:web:……"
};
*/
