// 複製成 config.local.js（本機開發用；APK 不打包此檔）
window.APP_CONFIG = {
  /** App 不使用前端金鑰；請只放 Apps Script 指令碼屬性 GEMINI_API_KEY */
  geminiApiKey: "",
  geminiModel: "gemini-3.1-flash-lite",
  /** true：錄音／文字上傳後端，由伺服器呼叫 Gemini */
  geminiViaBackend: true,
  /** Google 快速登入 Web Client ID（公開）；Client Secret 勿放前端 */
  googleClientId: "",
  /** Android Client ID（僅 APK 原生登入；瀏覽器不用） */
  googleClientIdAndroid: "",
  /** 未登入時的預設稱呼（登入後改用帳號顯示名稱） */
  displayName: "",
  /**
   * Google Apps Script 網頁應用程式網址（…/exec）
   * 部署步驟見 desktop/apps_script/README.md
   */
  appsScriptAuthUrl: "",
  /** 既有家庭聯絡簿前端與 JSON API（可留空） */
  contactBookUrl: "",
  contactBookApiUrl: "",
  /** 既有剪輯 APP（ClipPulse）本機網址 */
  clipPulseUrl: "http://127.0.0.1:8780/",
  /** 既有學習計畫（全能學習助手）網址 */
  studyPlanUrl: "http://127.0.0.1:8766/",
  musicUrl: "https://vincent1021210.github.io/Primary-1-AI/music/",
  navUrl: "",
  /** 有設定 appsScriptAuthUrl 時，是否強制登入才可用助理（預設 true） */
  requireLogin: true,
  /** true 才會記住登入、重新整理自動進去；預設請保持 false */
  autoRestoreLogin: false,
  /** 家裡電腦 Ollama（例 http://192.168.1.23:11434）；也可在 App 設定填，不必寫死 */
  ollamaUrl: "",
  ollamaModel: "deepseek-r1:1.5b",
};
