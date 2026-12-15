// 可公開部署的非機密設定（GitHub Pages 會載入）
// Gemini 金鑰請放 config.local.js（本機）或瀏覽器本機儲存，勿提交金鑰
window.APP_CONFIG = Object.assign(window.APP_CONFIG || {}, {
  geminiApiKey: "",
  geminiModel: "gemini-3.1-flash-lite",
  geminiViaBackend: true,
  displayName: "",
  /** Google Identity Services 網頁用戶端（僅 Client ID；勿放 Client Secret） */
  googleClientId:
    "354935544437-1vrje0je178afce6nturpghuu5r16qp6.apps.googleusercontent.com",
  /** Android 用戶端（APK 原生登入識別；requestIdToken 仍用上面 Web ID） */
  googleClientIdAndroid:
    "354935544437-2hkjcl5fnsioc3i37i3s98eebe0ggdo5.apps.googleusercontent.com",
  appsScriptAuthUrl:
    "https://script.google.com/macros/s/AKfycbyWft_wINCMGxdTzMMmIcAzSKZKDkssiyt7auex1Zz22EqB34DxLfKpLeS4Pv-wdPEk/exec",
  /** 既有家庭聯絡簿（不重寫；只讀 JSON API） */
  contactBookUrl: "https://vincent1021210.github.io/School-APP/",
  contactBookApiUrl:
    "https://script.google.com/macros/s/AKfycbzDgh4ktlDeGvf8RudOBtroV2QxvP8f0HoLn2xLN9nweESntGMSYfM836LEADbop60KJg/exec",
  /** 既有剪輯 APP（ClipPulse 本機；不重寫） */
  clipPulseUrl: "http://127.0.0.1:8780/",
  /** 既有學習計畫（全能學習助手；不重寫。本機請先在 D:\學習APP 開 http 伺服器） */
  studyPlanUrl: "http://127.0.0.1:8766/",
  /** 獨立免費音樂播放器（沒有歌名時開啟） */
  musicUrl: "https://vincent1021210.github.io/Primary-1-AI/music/",
  /** 內建導航頁（空字串＝相對路徑 ../nav/，APK 一併打包） */
  navUrl: "",
  requireLogin: true,
  autoRestoreLogin: false,
  ollamaUrl: "",
  ollamaModel: "deepseek-r1:1.5b",
});
