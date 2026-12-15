(() => {
  /** 手機／TWA／APK 專用入口（與 desktop/ 網頁版分開） */
  const PLATFORM = "mobile";

  const els = {
    text: document.getElementById("text"),
    interim: document.getElementById("interim"),
    lang: document.getElementById("lang"),
    voice: document.getElementById("voice"),
    rate: document.getElementById("rate"),
    rateValue: document.getElementById("rateValue"),
    btnListen: document.getElementById("btnListen"),
    btnWake: document.getElementById("btnWake"),
    btnHandsfree: document.getElementById("btnHandsfree"),
    btnSpeak: document.getElementById("btnSpeak"),
    btnStop: document.getElementById("btnStop"),
    btnStopSpeak: document.getElementById("btnStopSpeak"),
    btnClear: document.getElementById("btnClear"),
    btnCopy: document.getElementById("btnCopy"),
    btnLoadAi: document.getElementById("btnLoadAi"),
    btnTestGemini: document.getElementById("btnTestGemini"),
    btnCloseSearch: document.getElementById("btnCloseSearch"),
    aiStatus: document.getElementById("aiStatus"),
    aiProgress: document.getElementById("aiProgress"),
    wakeStatus: document.getElementById("wakeStatus"),
    corePreview: document.getElementById("corePreview"),
    micLevelFill: document.getElementById("micLevelFill"),
    micMeterHint: document.getElementById("micMeterHint"),
    searchPanel: document.getElementById("searchPanel"),
    searchTitle: document.getElementById("searchTitle"),
    searchText: document.getElementById("searchText"),
    searchFrame: document.getElementById("searchFrame"),
    navOverlay: document.getElementById("navOverlay"),
    navFrame: document.getElementById("navFrame"),
    btnCloseNavOverlay: document.getElementById("btnCloseNavOverlay"),
    contactOverlay: document.getElementById("contactOverlay"),
    contactFrame: document.getElementById("contactFrame"),
    btnCloseContactOverlay: document.getElementById("btnCloseContactOverlay"),
    navConfirmPanel: document.getElementById("navConfirmPanel"),
    navConfirmInput: document.getElementById("navConfirmInput"),
    navConfirmHint: document.getElementById("navConfirmHint"),
    navConfirmCountdown: document.getElementById("navConfirmCountdown"),
    navConfirmProgress: document.getElementById("navConfirmProgress"),
    btnNavConfirm: document.getElementById("btnNavConfirm"),
    btnNavCancel: document.getElementById("btnNavCancel"),
    status: document.getElementById("status"),
    badge: document.getElementById("badge"),
    aiThinking: document.getElementById("aiThinking"),
    aiThinkingImg: document.getElementById("aiThinkingImg"),
    sidebar: document.getElementById("sidebar"),
    sidebarBackdrop: document.getElementById("sidebarBackdrop"),
    btnToggleSidebar: document.getElementById("btnToggleSidebar"),
    btnOpenSidebar: document.getElementById("btnOpenSidebar"),
    btnNewChat: document.getElementById("btnNewChat"),
    btnFocusPrompt: document.getElementById("btnFocusPrompt"),
    btnToggleTools: document.getElementById("btnToggleTools"),
    btnContactBook: document.getElementById("btnContactBook"),
    btnClipPulse: document.getElementById("btnClipPulse"),
    btnStudyPlan: document.getElementById("btnStudyPlan"),
    btnOpenSettings: document.getElementById("btnOpenSettings"),
    btnOpenSettingsMobile: document.getElementById("btnOpenSettingsMobile"),
    btnCloseTools: document.getElementById("btnCloseTools"),
    btnCloseSettings: document.getElementById("btnCloseSettings"),
    toolsDrawer: document.getElementById("toolsDrawer"),
    settingsDrawer: document.getElementById("settingsDrawer"),
    voiceAssistantToggle: document.getElementById("voiceAssistantToggle"),
    btnWatchConnect: document.getElementById("btnWatchConnect"),
    watchBleHint: document.getElementById("watchBleHint"),
    promptForm: document.getElementById("promptForm"),
    promptInput: document.getElementById("promptInput"),
    btnSend: document.getElementById("btnSend"),
    modelChip: document.getElementById("modelChip"),
    hero: document.getElementById("hero"),
    heroGreeting: document.getElementById("heroGreeting"),
    chatWrap: document.querySelector(".chat-wrap"),
    chatThread: document.getElementById("chatThread"),
    recentList: document.getElementById("recentList"),
    btnClearRecent: document.getElementById("btnClearRecent"),
    userName: document.getElementById("userName"),
    userAvatar: document.getElementById("userAvatar"),
    authGate: document.getElementById("authGate"),
    authTitle: document.getElementById("authTitle"),
    authAccount: document.getElementById("authAccount"),
    authDisplayName: document.getElementById("authDisplayName"),
    authPassword: document.getElementById("authPassword"),
    authTogglePassword: document.getElementById("authTogglePassword"),
    authSubmitBtn: document.getElementById("authSubmitBtn"),
    authToggleLink: document.getElementById("authToggleLink"),
    forgotPasswordLink: document.getElementById("forgotPasswordLink"),
    registerSecurityZone: document.getElementById("registerSecurityZone"),
    forgotPasswordZone: document.getElementById("forgotPasswordZone"),
    regQuestion: document.getElementById("regQuestion"),
    regAnswer: document.getElementById("regAnswer"),
    securityQuestionLabel: document.getElementById("securityQuestionLabel"),
    securityAnswer: document.getElementById("securityAnswer"),
    newPassword: document.getElementById("newPassword"),
    authSendCodeBtn: document.getElementById("authSendCodeBtn"),
    authCode: document.getElementById("authCode"),
    authError: document.getElementById("authError"),
    authOk: document.getElementById("authOk"),
    authHint: document.getElementById("authHint"),
    authAccountLabel: document.getElementById("authAccountLabel"),
    authGoogleZone: document.getElementById("authGoogleZone"),
    googleSignInBtn: document.getElementById("googleSignInBtn"),
    btnLogout: document.getElementById("btnLogout"),
    imageInput: document.getElementById("imageInput"),
    uploadImgBtn: document.getElementById("uploadImgBtn"),
    imagePreviewZone: document.getElementById("imagePreviewZone"),
    previewImg: document.getElementById("previewImg"),
    clearImgBtn: document.getElementById("clearImgBtn"),
  };

  /** @type {{ mimeType: string, data: string } | null} */
  let pendingVisionImage = null;

  /** @type {'login' | 'register' | 'forgot'} */
  let authMode = "login";
  let authCodeCooldownTimer = null;

  const RECENT_KEY = "xiao_yi_recent_chats";
  /** 後台語音助理（與畫面內麥克風／聽寫分開） */
  const VOICE_ASSISTANT_KEY = "xiaoYiBackgroundAssistant";

  const SpeechRecognition =
    window.SpeechRecognition || window.webkitSpeechRecognition;
  const synth = window.speechSynthesis;
  const tagState = AutoTag.createTaggerState();

  let recognition = null;
  let listening = false;
  let wantListen = false;
  /** Screen Wake Lock：App 開著時防休眠，才能持續喊「小一小一」 */
  let screenWakeLock = null;
  /** 打字對話：只顯示文字、不朗讀 */
  let silentChat = false;
  /** @type {'dictation' | 'wake' | 'handsfree'} */
  let listenMode = "dictation";
  let tagQueue = Promise.resolve();
  const wakeSession = WakeWord.createSession({
    timeoutMs: WakeWord.AWAKE_TIMEOUT_MS || 20000,
  });
  /** 防止 stop()/onend 互相觸發造成 aborted 重啟迴圈 */
  let listenGeneration = 0;
  /** 取消進行中的 startListen（await 麥克風時按停止） */
  let listenStartSeq = 0;
  let ignoreEndOnce = false;
  let ttsPausedListen = false;
  /** 手機 Web Speech 切段拼圖：最終句快取 + 靜音計時 */
  let finalTranscriptCache = "";
  let lastInterimTranscript = "";
  let silenceTimer = null;
  let mimoPlayer = null;
  /** 取消過期的 MiMo／系統朗讀，避免上一句晚到蓋過下一句 */
  let speakGen = 0;
  /** action＝做事，只播預錄短句；answer＝回答問題 */
  let turnKind = "answer";
  let ackPlayer = null;
  let pendingWokeWaitTimer = null;
  /** 小一說完後可直接續說的時間 */
  const FOLLOW_UP_MS_DESKTOP = 8000;
  const FOLLOW_UP_MS_MOBILE = 15000;
  /** 完全安靜多久才認定講完（手機 isFinal 過敏感，需拼圖） */
  const SILENCE_MS_DESKTOP = 1200;
  const SILENCE_MS_MOBILE = 1500;
  /** 對話模式：辨識安靜滿額才自動送出（手機無音量條時走此後備） */
  const HANDSFREE_SILENCE_MS = 3000;
  const HANDSFREE_SILENCE_SEC = Math.round(HANDSFREE_SILENCE_MS / 1000);
  const MIC_QUIET_LEVEL = 0.08;
  const MIC_LOUD_LEVEL = 0.42;
  const BARGE_LOUD_MS = 700;
  const BARGE_AFTER_PLAY_MS = 700;
  let handsfreeQuietSince = 0;
  let bargeLoudSince = 0;
  let lastHandsfreeCountdown = -1;
  let handsfreeSending = false;
  /** quiet=安靜 noise=雜訊 speech=要聽的聲音 */
  let lastMicClass = "quiet";
  let ttsActive = false;
  /** 結果面板顯示 5 秒後自動消失 */
  const SEARCH_PANEL_AUTO_HIDE_MS = 0; // 0 = 不自動隱藏
  let searchPanelHideTimer = null;

  /** 降噪麥克風串流 + 音量視覺化 */
  let micStream = null;
  let micAudioCtx = null;
  let micAnalyser = null;
  let micMeterRaf = null;

  /** 導航二階段確認（語音 + 可編輯 + 倒數） */
  const navConfirm = {
    active: false,
    destination: "",
    travelMode: "driving",
    paused: false,
    secondsLeft: 3,
    tickTimer: null,
    totalMs: 3000,
  };

  function setStatus(msg) {
    els.status.textContent = msg || "";
  }

  function isNativeAndroidShell() {
    return Boolean(window.XiaoYiAndroid?.setVoiceGuardEnabled);
  }

  function readVoiceAssistantPref() {
    try {
      const v = localStorage.getItem(VOICE_ASSISTANT_KEY);
      if (v === "0" || v === "false") return false;
      if (v === "1" || v === "true") return true;
    } catch (_) {}
    try {
      const v2 = sessionStorage.getItem(VOICE_ASSISTANT_KEY);
      if (v2 === "0" || v2 === "false") return false;
      if (v2 === "1" || v2 === "true") return true;
    } catch (_) {}
    try {
      if (window.XiaoYiAndroid?.isVoiceGuardEnabled) {
        return Boolean(window.XiaoYiAndroid.isVoiceGuardEnabled());
      }
    } catch (_) {}
    // App：預設不開後台助理；網頁：預設開喚醒聽寫
    return !isNativeAndroidShell();
  }

  function isVoiceAssistantEnabled() {
    return readVoiceAssistantPref();
  }

  function syncVoiceAssistantToggles(enabled) {
    const el = els.voiceAssistantToggle;
    if (!el) return;
    el.setAttribute("aria-checked", enabled ? "true" : "false");
    if ("checked" in el) el.checked = enabled;
  }

  function notifyNativeVoiceGuard(enabled) {
    try {
      if (window.XiaoYiAndroid?.setVoiceGuardEnabled) {
        window.XiaoYiAndroid.setVoiceGuardEnabled(Boolean(enabled));
      }
    } catch (_) {}
  }

  /** 喚醒／朗讀時暫停其他 App 影音；說完後還焦點 */
  function notifyNativeAudioFocus(hold) {
    try {
      if (hold) {
        window.XiaoYiAndroid?.requestAudioFocus?.();
      } else {
        window.XiaoYiAndroid?.releaseAudioFocus?.();
      }
    } catch (_) {}
  }

  function setVoiceAssistantEnabled(on) {
    const enabled = Boolean(on);
    try {
      localStorage.setItem(VOICE_ASSISTANT_KEY, enabled ? "1" : "0");
    } catch (_) {}
    try {
      sessionStorage.setItem(VOICE_ASSISTANT_KEY, enabled ? "1" : "0");
    } catch (_) {}
    syncVoiceAssistantToggles(enabled);
    notifyNativeVoiceGuard(enabled);
    if (!enabled) {
      setStatus("語音助理已關閉（後台不再聆聽）。畫面麥克風仍可說話");
    } else {
      setStatus("語音助理已開啟：後台聆聽「小一小一」。點麥克風仍是一般語音功能");
    }
    document.body.classList.toggle("voice-assistant-off", !enabled);
  }

  function applyVoiceAssistantUi() {
    const on = isVoiceAssistantEnabled();
    syncVoiceAssistantToggles(on);
    document.body.classList.toggle("voice-assistant-off", !on);
    if (els.btnWake) els.btnWake.disabled = false;
    if (els.btnListen) els.btnListen.disabled = false;
  }

  function setBadge(mode, label) {
    els.badge.className = "badge" + (mode ? ` ${mode}` : "");
    els.badge.textContent = label;
  }

  function showAiThinking() {
    /* 不再顯示「小一思考中」全畫面圖 */
  }

  function hideAiThinking() {
    if (!els.aiThinking) return;
    els.aiThinking.hidden = true;
    els.aiThinking.setAttribute("aria-hidden", "true");
  }

  function setWakeUi(state, preview = "") {
    if (els.wakeStatus) {
      const geminiVoice = Boolean(window.GeminiTagger?.apiKeyPresent?.());
      const map = geminiVoice
        ? {
            idle: "待命：點麥克風開始錄音，說完再點一次送出給小一",
            listening: "錄音中… 說完請再點麥克風送出",
            awake: "小一聽取中（Gemini）…",
            done: "已處理語音",
          }
        : {
            idle: "待命：點麥克風啟動常亮守護後，說「小一小一」",
            listening: "常亮守護中：隨時可說「小一小一」或「你好」…",
            awake: "已喚醒：正在聽取核心命令…",
            done: "已擷取命令",
          };
      els.wakeStatus.textContent = map[state] || map.idle;
    }
    if (els.corePreview) {
      els.corePreview.textContent = preview
        ? `核心命令：${preview}`
        : "";
    }
  }

  function formatRate(v) {
    const n = Number(v);
    return `${Number.isInteger(n) ? n : n.toFixed(2).replace(/0+$/, "").replace(/\.$/, "")}x`;
  }

  function refreshAiStatus() {
    const gemini = window.GeminiTagger?.getState?.();
    const webllm = window.WebLLMTagger?.getState?.();

    if (gemini?.ready) {
      els.aiStatus.textContent = gemini.ollamaUrl
        ? `家裡電腦 ${gemini.ollamaModel || "Ollama"}（失敗改雲端 DeepSeek，再不行才 Gemini）`
        : gemini.viaBackend
          ? "打字 DeepSeek，Gemini 備用（需登入）"
          : "小一 AI 已連線";
      if (els.modelChip) {
        const mid = String(gemini.modelId || "gemini-3.1-flash-lite");
        els.modelChip.textContent = gemini.ollamaUrl
          ? "家裡電腦"
          : "DeepSeek";
        els.modelChip.title = gemini.ollamaUrl || "DeepSeek 主、Gemini 備";
      }
      if (els.btnLoadAi) {
        els.btnLoadAi.textContent = "載入 WebLLM 備援（可選）";
        els.btnLoadAi.disabled =
          webllm?.status === "loading" || webllm?.status === "ready";
      }
      return;
    }

    if (webllm?.status === "ready") {
      els.aiStatus.textContent = `本地 WebLLM 就緒（${webllm.modelId}）`;
      if (els.btnLoadAi) {
        els.btnLoadAi.textContent = "AI 標籤已啟用";
        els.btnLoadAi.disabled = true;
      }
      return;
    }

    if (webllm?.status === "loading") {
      els.aiStatus.textContent = webllm.progressText || "正在載入 WebLLM…";
      if (els.aiProgress) els.aiProgress.textContent = webllm.progressText || "";
      if (els.btnLoadAi) {
        els.btnLoadAi.textContent = "載入中…";
        els.btnLoadAi.disabled = true;
      }
      return;
    }

    els.aiStatus.textContent = "標籤備援：規則引擎／可測 Gemini 或載入 WebLLM";
    if (els.btnLoadAi) {
      els.btnLoadAi.textContent = "載入 WebLLM 智慧標籤";
      els.btnLoadAi.disabled = false;
    }
  }

  function bindAi() {
    window.GeminiTagger?.onChange?.(refreshAiStatus);
    window.WebLLMTagger?.onChange?.(refreshAiStatus);
    refreshAiStatus();
  }

  async function loadWebllm() {
    if (!window.WebLLMTagger) {
      setStatus("WebLLM 模組尚未就緒");
      return;
    }
    try {
      setStatus("開始下載本地模型…");
      await window.WebLLMTagger.ensureEngine();
      setStatus("本地 AI 標籤已就緒");
      refreshAiStatus();
    } catch (err) {
      setStatus(err?.message || "WebLLM 載入失敗");
    }
  }

  async function testGemini() {
    if (!window.GeminiTagger?.apiKeyPresent?.()) {
      setStatus("AI 後端未就緒，請確認已登入");
      return;
    }
    setStatus("正在測試 Gemini 小一大腦…");
    showAiThinking();
    try {
      const loc = await resolveLocationTextForGemini();
      const result = await window.GeminiTagger.assist(
        "小一小一，算一百二十五乘以八是多少",
        loc
      );
      const preview = (result.speak || result.raw || "").slice(0, 80);
      setStatus(
        `Gemini 測試成功：${result.actions?.[0]?.type || "對話"}｜${preview}`
      );
      if (result.speak) speakText(result.speak);
    } catch (err) {
      const msg = err?.message || String(err);
      if (/prepayment|credits|402|depleted|not found|404/i.test(msg)) {
        setStatus(
          `Gemini 失敗：${msg}（請確認模型名／額度；可改用本機備援）`
        );
      } else {
        setStatus(`Gemini 測試失敗：${msg}`);
      }
    } finally {
      hideAiThinking();
    }
  }

  function refreshHeroVisibility() {
    const hasLog = Boolean(
      els.chatThread?.children?.length || els.text?.value?.trim()
    );
    els.hero?.classList.toggle("dimmed", hasLog);
    els.chatWrap?.classList.toggle("has-log", hasLog);
  }

  /** 對話氣泡：user（右灰泡）｜assistant（左文字）｜system */
  function appendChatBubble(role, text) {
    const body = String(text || "").trim();
    if (!body || !els.chatThread) return;
    // 避免與上一則小一訊息完全重複
    const last = els.chatThread.lastElementChild;
    if (
      role === "assistant" &&
      last?.classList.contains("msg-assistant") &&
      last.querySelector(".msg-bubble")?.textContent === body
    ) {
      return;
    }
    const row = document.createElement("div");
    row.className = `msg msg-${role}`;
    if (role === "assistant") {
      const avatar = document.createElement("span");
      avatar.className = "msg-avatar";
      avatar.setAttribute("aria-label", "小一");
      row.appendChild(avatar);
    }
    const bubble = document.createElement("div");
    bubble.className = "msg-bubble";
    bubble.textContent = body;
    row.appendChild(bubble);
    els.chatThread.appendChild(row);
    els.chatThread.scrollTop = els.chatThread.scrollHeight;
    refreshHeroVisibility();
  }

  function loadRecent() {
    try {
      return JSON.parse(localStorage.getItem(RECENT_KEY) || "[]");
    } catch (_) {
      return [];
    }
  }

  function saveRecent(items) {
    localStorage.setItem(RECENT_KEY, JSON.stringify(items.slice(0, 20)));
  }

  function deleteRecent(title) {
    const next = loadRecent().filter((x) => x !== title);
    saveRecent(next);
    renderRecent();
    setStatus("已刪除一筆近期對話");
  }

  function clearAllRecent() {
    saveRecent([]);
    renderRecent();
    setStatus("已清除全部近期對話");
  }

  function renderRecent() {
    if (!els.recentList) return;
    const items = loadRecent();
    els.recentList.innerHTML = "";
    if (!items.length) {
      const empty = document.createElement("li");
      empty.className = "recent-empty";
      empty.textContent = "尚無近期對話";
      empty.style.cursor = "default";
      els.recentList.appendChild(empty);
      return;
    }
    items.forEach((title) => {
      const li = document.createElement("li");
      li.title = title;

      const label = document.createElement("span");
      label.className = "recent-title";
      label.textContent = title;

      const del = document.createElement("button");
      del.type = "button";
      del.className = "recent-del";
      del.title = "刪除";
      del.setAttribute("aria-label", `刪除：${title}`);
      del.textContent = "×";
      del.addEventListener("click", (e) => {
        e.stopPropagation();
        deleteRecent(title);
      });

      li.appendChild(label);
      li.appendChild(del);
      li.addEventListener("click", () => {
        if (els.promptInput) {
          els.promptInput.value = title;
          els.promptInput.focus();
        }
      });
      els.recentList.appendChild(li);
    });
  }

  function pushRecent(title) {
    const t = String(title || "")
      .replace(/\[[^\]]*\]/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 36);
    if (!t) return;
    const next = [t, ...loadRecent().filter((x) => x !== t)];
    saveRecent(next);
    renderRecent();
  }

  function writeTagged(tagged) {
    if (!tagged) return;
    els.text.value += (els.text.value ? "\n" : "") + tagged;
    pushRecent(tagged);
    refreshHeroVisibility();
    window.XiaoYiAuth?.appendHistory?.(tagged);
  }

  function currentUserLabel() {
    return (
      window.XiaoYiAuth?.displayName?.() ||
      String(window.APP_CONFIG?.displayName || "").trim() ||
      "你好"
    );
  }

  function applyUserChrome() {
    const name = currentUserLabel();
    if (els.heroGreeting) {
      els.heroGreeting.textContent =
        name && name !== "你好" ? `${name}，你今天在想什麼？` : "你今天在想什麼？";
    }
    if (els.userName) els.userName.textContent = name;
    if (els.userAvatar) els.userAvatar.textContent = name.slice(0, 1) || "一";
  }

  function setAuthError(msg) {
    if (!els.authError) return;
    if (msg) {
      els.authError.hidden = false;
      els.authError.textContent = msg;
    } else {
      els.authError.hidden = true;
      els.authError.textContent = "";
    }
  }

  function setAuthOk(msg) {
    if (!els.authOk) return;
    if (msg) {
      els.authOk.hidden = false;
      els.authOk.textContent = msg;
    } else {
      els.authOk.hidden = true;
      els.authOk.textContent = "";
    }
  }

  function setAuthLocked(locked) {
    document.body.classList.toggle("auth-locked", Boolean(locked));
    if (els.authGate) {
      els.authGate.setAttribute("aria-hidden", locked ? "false" : "true");
    }
  }

  function setAuthLoginMode() {
    authMode = "login";
    syncAuthUiMode();
  }

  function syncAuthUiMode() {
    const isReg = authMode === "register";
    const isForgot = authMode === "forgot";

    if (els.authTitle) {
      els.authTitle.textContent = isForgot
        ? "重設密碼"
        : isReg
          ? "Gmail 註冊"
          : "帳號登入";
    }
    if (els.authSubmitBtn) {
      els.authSubmitBtn.textContent = isForgot
        ? "驗證並修改密碼"
        : isReg
          ? "驗證並註冊"
          : "登入";
    }
    if (els.authToggleLink) {
      els.authToggleLink.textContent =
        isReg || isForgot
          ? "已有帳號？返回登入"
          : "沒有帳號？立即註冊";
    }
    if (els.forgotPasswordLink) {
      els.forgotPasswordLink.hidden = isForgot || isReg;
      if (isForgot || isReg) {
        els.forgotPasswordLink.setAttribute("hidden", "");
      } else {
        els.forgotPasswordLink.removeAttribute("hidden");
      }
    }
    if (els.authAccountLabel) {
      els.authAccountLabel.textContent = isReg ? "Gmail" : "帳號（Gmail）";
    }
    if (els.authAccount) {
      els.authAccount.placeholder = "name@gmail.com";
      els.authAccount.type = "email";
    }
    if (els.authPassword) {
      els.authPassword.placeholder = "至少 8 個字";
      els.authPassword.minLength = 8;
      els.authPassword.autocomplete = isReg
        ? "new-password"
        : "current-password";
    }

    // 密碼欄：忘記密碼模式隱藏
    document.querySelectorAll(".auth-password-field").forEach((el) => {
      if (isForgot) {
        el.hidden = true;
        el.setAttribute("hidden", "");
      } else {
        el.hidden = false;
        el.removeAttribute("hidden");
      }
    });

    document.querySelectorAll(".auth-register-only").forEach((el) => {
      if (isReg) {
        el.hidden = false;
        el.removeAttribute("hidden");
      } else {
        el.hidden = true;
        el.setAttribute("hidden", "");
      }
    });

    document.querySelectorAll(".auth-forgot-only").forEach((el) => {
      if (isForgot) {
        el.hidden = false;
        el.removeAttribute("hidden");
      } else {
        el.hidden = true;
        el.setAttribute("hidden", "");
      }
    });

    document.querySelectorAll(".auth-login-only").forEach((el) => {
      if (!isReg && !isForgot) {
        el.hidden = false;
        el.removeAttribute("hidden");
      } else {
        el.hidden = true;
        el.setAttribute("hidden", "");
      }
    });

    els.authGate?.classList.toggle("is-register", isReg);
    els.authGate?.classList.toggle("is-forgot", isForgot);

    if (!isReg) {
      if (els.authCode) els.authCode.value = "";
      if (els.authDisplayName) els.authDisplayName.value = "";
      if (els.regAnswer) els.regAnswer.value = "";
    }
    if (!isForgot) {
      if (els.securityAnswer) els.securityAnswer.value = "";
      if (els.newPassword) els.newPassword.value = "";
      if (els.securityQuestionLabel) els.securityQuestionLabel.textContent = "";
    }

    if (!isReg && !isForgot) {
      mountGoogleSignInUi();
    }

    if (els.authHint) {
      els.authHint.textContent = isForgot
        ? "答對安全問題即可在本機重設密碼（無需寄信）"
        : isReg
          ? "註冊需 Gmail 驗證碼與安全問題；密碼至少 8 碼"
          : "可用 Google 一鍵登入；登入後關閉 App 仍保持";
    }
    setAuthError("");
    setAuthOk("");
  }

  function startSendCodeCooldown(sec = 60) {
    if (!els.authSendCodeBtn) return;
    let left = sec;
    els.authSendCodeBtn.disabled = true;
    els.authSendCodeBtn.textContent = `${left}s 後可重寄`;
    if (authCodeCooldownTimer) clearInterval(authCodeCooldownTimer);
    authCodeCooldownTimer = setInterval(() => {
      left -= 1;
      if (left <= 0) {
        clearInterval(authCodeCooldownTimer);
        authCodeCooldownTimer = null;
        els.authSendCodeBtn.disabled = false;
        els.authSendCodeBtn.textContent = "發送驗證碼";
        return;
      }
      els.authSendCodeBtn.textContent = `${left}s 後可重寄`;
    }, 1000);
  }

  async function requestScreenWakeLock() {
    if (!navigator.wakeLock?.request) return false;
    try {
      if (screenWakeLock) {
        try {
          await screenWakeLock.release();
        } catch (_) {}
        screenWakeLock = null;
      }
      screenWakeLock = await navigator.wakeLock.request("screen");
      screenWakeLock.addEventListener("release", () => {
        screenWakeLock = null;
      });
      return true;
    } catch (_) {
      screenWakeLock = null;
      return false;
    }
  }

  async function releaseScreenWakeLock() {
    if (!screenWakeLock) return;
    try {
      await screenWakeLock.release();
    } catch (_) {}
    screenWakeLock = null;
  }

  function forceRelogin(reason) {
    try {
      window.XiaoYiAuth?.clearSession?.();
    } catch (_) {}
    setAuthLocked(true);
    if (typeof authMode !== "undefined") authMode = "login";
    syncAuthUiMode();
    setAuthError(reason || "登入已失效，請重新登入後再試");
    setAuthOk("");
    setStatus("請重新登入後再使用小一");
  }

  function isSessionExpiredMsg(msg) {
    return /重新登入|登入已失效|未登入|工作階段/i.test(String(msg || ""));
  }

  async function unlockAppAfterLogin() {
    setAuthLocked(false);
    applyUserChrome();
    setStatus(`${currentUserLabel()}，已登入`);
    try {
      const items = await window.XiaoYiAuth?.listHistory?.(12);
      if (Array.isArray(items) && items.length) {
        const lines = items
          .map((it) => String(it.line || "").trim())
          .filter(Boolean)
          .reverse();
        if (lines.length && !els.text.value.trim()) {
          els.text.value = lines.join("\n");
          renderRecent();
          refreshHeroVisibility();
        }
      }
    } catch (_) {}
    if (pendingNativeCmd) {
      const cmd = pendingNativeCmd;
      pendingNativeCmd = "";
      try {
        await runNativeWakeCommand(cmd);
      } catch (_) {}
    }
  }

  let googleSignInCleanup = null;
  function mountGoogleSignInUi() {
    const auth = window.XiaoYiAuth;
    if (!auth?.mountGoogleSignIn || !els.googleSignInBtn) return;
    if (!auth.googleClientId?.() && !auth.hasNativeGoogleSignIn?.()) {
      if (els.authGoogleZone) els.authGoogleZone.hidden = true;
      return;
    }
    if (els.authGoogleZone) els.authGoogleZone.hidden = false;
    if (typeof googleSignInCleanup === "function") {
      try {
        googleSignInCleanup();
      } catch (_) {}
    }
    googleSignInCleanup = auth.mountGoogleSignIn(els.googleSignInBtn, {
      onSuccess: async () => {
        setAuthOk("Google 登入成功");
        setAuthError("");
        await unlockAppAfterLogin();
      },
      onError: (err) => {
        setAuthOk("");
        setAuthError(err?.message || String(err) || "Google 登入失敗");
      },
    });
  }

  async function initAuthGate() {
    const auth = window.XiaoYiAuth;
    if (!auth) {
      setAuthLocked(false);
      return;
    }
    // 僅明確 requireLogin: false 時跳過登入畫面
    if (!auth.requireLogin?.()) {
      setAuthLocked(false);
      applyUserChrome();
      return;
    }
    syncAuthUiMode();
    // 手機版：有本機 session 就立刻進主畫面（不要先閃登入再等網路）
    const session =
      (await auth.loadSessionAsync?.()) || auth.loadSession?.() || null;
    const allowRestore = Boolean(session?.token);
    if (allowRestore && session?.token) {
      await unlockAppAfterLogin();
      // 背景刷新；只有明確未授權才退回登入
      try {
        const me = await auth.refreshMe?.();
        if (!me && !auth.loadSession?.()?.token) {
          setAuthLocked(true);
          syncAuthUiMode();
          return;
        }
        applyUserChrome();
      } catch (_) {
        /* 網路異常：維持已解鎖 */
      }
      return;
    }
    setAuthLocked(true);
    syncAuthUiMode();
  }

  function initChromeUi() {
    applyUserChrome();
    const model = String(
      window.APP_CONFIG?.geminiModel ||
        window.GeminiTagger?.getState?.()?.modelId ||
        "Flash"
    );
    if (els.modelChip) {
      els.modelChip.textContent = /flash/i.test(model) ? "Flash" : model;
      els.modelChip.title = model;
    }
    renderRecent();
    refreshHeroVisibility();
  }

  async function tagRawSentence(raw, meta) {
    let body = "";
    if (window.GeminiTagger?.apiKeyPresent?.()) {
      try {
        body = await window.GeminiTagger.tag(raw);
      } catch (_) {}
    }
    if (!body && window.WebLLMTagger?.getState?.()?.ready) {
      try {
        body = await window.WebLLMTagger.tag(raw);
      } catch (_) {}
    }
    if (!body) body = AutoTag.tagByRules(raw);
    return AutoTag.withTimeline(body, meta);
  }

  function onFlushRaw(raw, meta) {
    tagQueue = tagQueue
      .then(async () => {
        const tagged = await tagRawSentence(raw, meta);
        writeTagged(tagged);
        setStatus(`已加標籤：${tagged.trim().slice(0, 48)}…`);
      })
      .catch(() => {
        writeTagged(AutoTag.withTimeline(AutoTag.tagByRules(raw), meta));
      });
    return tagQueue;
  }

  function appendFinal(text) {
    // 手機停頓較長，加長累積避免句子被提早切斷
    AutoTag.pushChunk(tagState, text, onFlushRaw, isMobileOrTwa() ? 1600 : 900);
  }

  function followUpMs() {
    return isMobileOrTwa() ? FOLLOW_UP_MS_MOBILE : FOLLOW_UP_MS_DESKTOP;
  }

  function silenceMs() {
    return isMobileOrTwa() ? SILENCE_MS_MOBILE : SILENCE_MS_DESKTOP;
  }

  function isHandsfree() {
    return listenMode === "handsfree";
  }

  function classifyMicLevel(level) {
    const n = Number(level) || 0;
    if (n < MIC_QUIET_LEVEL) return "quiet";
    if (n < MIC_LOUD_LEVEL) return "noise";
    return "speech";
  }

  function micClassLabel(kind) {
    if (kind === "speech") return "要聽的聲音";
    if (kind === "noise") return "雜訊";
    return "安靜";
  }

  function isAssistantSpeaking() {
    return ttsActive || Boolean(synth?.speaking) || isMimoPlaying();
  }

  function puzzleHasText() {
    return Boolean(
      String(finalTranscriptCache || "").trim() ||
        String(lastInterimTranscript || "").trim()
    );
  }

  function resetHandsfreeQuietClock() {
    handsfreeQuietSince = 0;
    lastHandsfreeCountdown = -1;
  }

  function stopMimoAudio() {
    if (!mimoPlayer) return;
    try {
      mimoPlayer.onended = null;
      mimoPlayer.onerror = null;
      mimoPlayer.onplay = null;
      mimoPlayer.pause();
      const src = mimoPlayer.getAttribute("src") || "";
      if (src.indexOf("blob:") === 0) {
        try {
          URL.revokeObjectURL(src);
        } catch (_) {}
      }
      mimoPlayer.removeAttribute("src");
      try {
        mimoPlayer.load();
      } catch (_) {}
      if (mimoPlayer.parentNode) mimoPlayer.remove();
    } catch (_) {}
    mimoPlayer = null;
  }

  function stopAckAudio() {
    if (!ackPlayer) return;
    try {
      ackPlayer.onended = null;
      ackPlayer.onerror = null;
      ackPlayer.onplay = null;
      ackPlayer.pause();
      ackPlayer.removeAttribute("src");
      ackPlayer.src = "";
    } catch (_) {}
    ackPlayer = null;
  }

  function clipUrl(file) {
    try {
      return new URL(`assets/${file}`, location.href).href;
    } catch (_) {
      return `assets/${file}`;
    }
  }

  /** 做事時的確認句才改播預錄的「是的／好的」，問句維持原文 */
  function pickTaskAck(text) {
    if (turnKind !== "action") return null;
    const t = String(text || "").trim();
    if (!t || /[?？]/.test(t)) return null;
    if (!/^(好的|是的|收到)([，,！!]|$)/.test(t)) return null;
    const word = Math.random() < 0.5 ? "是的" : "好的";
    const file = word === "是的" ? "ack-yes.mp3" : "ack-ok.mp3";
    return { word, url: clipUrl(file) };
  }

  /** 回「你好」也播預錄，不現唸 */
  function pickSpokenClip(text) {
    const ack = pickTaskAck(text);
    if (ack) return ack;
    const t = String(text || "").trim();
    if (t === "你好" || /^.{1,16}[，,]你好$/.test(t)) {
      return { word: t, url: clipUrl("ack-hello.mp3") };
    }
    return null;
  }

  function playLocalClip_(url, onEnded, onFail, onStart) {
    stopAckAudio();
    const player = new Audio(url);
    ackPlayer = player;
    player.preload = "auto";
    player.onplay = () => {
      if (ackPlayer === player && onStart) onStart();
    };
    player.onended = () => {
      if (ackPlayer !== player) return;
      ackPlayer = null;
      if (onEnded) onEnded();
    };
    player.onerror = () => {
      if (ackPlayer !== player) return;
      ackPlayer = null;
      if (onFail) onFail();
    };
    const started = player.play();
    if (started && typeof started.catch === "function") {
      started.catch(() => {
        if (ackPlayer !== player) return;
        ackPlayer = null;
        if (onFail) onFail();
      });
    }
  }

  function playMimoB64_(b64, mime, onEnded, onFail, onStart) {
    stopMimoAudio();
    let url = "";
    try {
      const binary = atob(String(b64 || ""));
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      const blob = new Blob([bytes], { type: mime || "audio/mpeg" });
      url = URL.createObjectURL(blob);
    } catch (e) {
      onFail(e);
      return Promise.resolve();
    }
    const player = document.createElement("audio");
    player.setAttribute("playsinline", "true");
    player.playsInline = true;
    player.preload = "auto";
    player.controls = false;
    player.style.cssText =
      "position:fixed;left:-99px;top:-99px;width:1px;height:1px;opacity:0";
    document.body.appendChild(player);
    mimoPlayer = player;
    player.src = url;
    player.onplay = () => {
      if (mimoPlayer === player && onStart) onStart();
    };
    player.onended = () => {
      try {
        URL.revokeObjectURL(url);
      } catch (_) {}
      if (mimoPlayer !== player) return;
      if (player.parentNode) player.remove();
      mimoPlayer = null;
      onEnded();
    };
    player.onerror = () => {
      try {
        URL.revokeObjectURL(url);
      } catch (_) {}
      if (mimoPlayer !== player) return;
      stopMimoAudio();
      onFail(new Error("音訊播放失敗"));
    };
    const tryPlay = () =>
      player.play().catch((err) => {
        if (mimoPlayer !== player) return;
        if (err && /AbortError|interrupted/i.test(String(err.name || err))) {
          return;
        }
        return new Promise((resolve) => setTimeout(resolve, 180)).then(() => {
          if (mimoPlayer !== player) return;
          return player.play();
        });
      });
    return tryPlay().catch((err) => {
      if (mimoPlayer !== player) return;
      onFail(err);
    });
  }

  function isMimoPlaying() {
    return Boolean(mimoPlayer && !mimoPlayer.paused && !mimoPlayer.ended);
  }

  async function startBargeVad_() {
    ttsActive = true;
    lastMicClass = "noise";
    bargeLoudSince = 0;
    if (!navigator.mediaDevices?.getUserMedia) return;
    try {
      if (micStream && micStream.active) {
        startVolumeMeter(micStream);
        return;
      }
      releaseOptimizedMic();
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      if (!ttsActive) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      micStream = stream;
      startVolumeMeter(micStream);
      if (els.micMeterHint) {
        els.micMeterHint.textContent = micClassLabel(lastMicClass);
      }
    } catch (_) {
      lastMicClass = "noise";
    }
  }

  function stopBargeVad_() {
    ttsActive = false;
    bargeLoudSince = 0;
    lastMicClass = "quiet";
    releaseOptimizedMic();
  }

  function bargeInTts() {
    if (!isHandsfree()) return false;
    const webSpeaking = Boolean(synth?.speaking);
    const mimo = isMimoPlaying();
    const was = ttsActive || webSpeaking || mimo;
    speakGen += 1;
    window.__onNativeTtsDone = null;
    try {
      window.XiaoYiAndroid?.stopSpeaking?.();
    } catch (_) {}
    stopMimoAudio();
    try {
      synth.cancel();
    } catch (_) {}
    stopBargeVad_();
    ttsPausedListen = false;
    resetHandsfreeQuietClock();
    bargeLoudSince = 0;
    if (was && wantListen) {
      startListen("handsfree", true);
    }
    return was;
  }

  function showHandsfreeCountdown(remainSec) {
    if (remainSec === lastHandsfreeCountdown) return;
    lastHandsfreeCountdown = remainSec;
    if (remainSec <= 0) return;
    setStatus(`安靜 ${remainSec}／${HANDSFREE_SILENCE_SEC} 秒後送出`);
    setBadge("awake", `安靜 ${remainSec}／${HANDSFREE_SILENCE_SEC}`);
  }

  function tickHandsfreeVad(level) {
    lastMicClass = classifyMicLevel(level);
    if (!isHandsfree() || !wantListen) {
      resetHandsfreeQuietClock();
      bargeLoudSince = 0;
      return;
    }
    if (isAssistantSpeaking()) {
      resetHandsfreeQuietClock();
      if (lastMicClass === "speech") {
        if (!bargeLoudSince) bargeLoudSince = Date.now();
        else if (Date.now() - bargeLoudSince >= BARGE_LOUD_MS) bargeInTts();
      } else {
        bargeLoudSince = 0;
      }
      return;
    }
    bargeLoudSince = 0;
    if (!puzzleHasText() || handsfreeSending) {
      resetHandsfreeQuietClock();
      return;
    }
    if (level >= MIC_QUIET_LEVEL) {
      resetHandsfreeQuietClock();
      return;
    }
    if (!handsfreeQuietSince) handsfreeQuietSince = Date.now();
    const elapsed = Date.now() - handsfreeQuietSince;
    const remain = Math.ceil((HANDSFREE_SILENCE_MS - elapsed) / 1000);
    if (remain > 0) showHandsfreeCountdown(remain);
    if (elapsed >= HANDSFREE_SILENCE_MS) {
      resetHandsfreeQuietClock();
      flushSpeechPuzzle();
    }
  }

  function armHandsfreeSttSilence() {
    clearTimeout(silenceTimer);
    const started = Date.now();
    const tick = () => {
      if (!isHandsfree() || !puzzleHasText() || handsfreeSending) {
        silenceTimer = null;
        return;
      }
      if (isAssistantSpeaking()) {
        silenceTimer = setTimeout(tick, 250);
        return;
      }
      const elapsed = Date.now() - started;
      const remain = Math.ceil((HANDSFREE_SILENCE_MS - elapsed) / 1000);
      if (remain > 0) {
        showHandsfreeCountdown(remain);
        silenceTimer = setTimeout(tick, 250);
        return;
      }
      silenceTimer = null;
      flushSpeechPuzzle();
    };
    silenceTimer = setTimeout(tick, 250);
  }

  function processHandsfreeSpeech(full) {
    const cmd = String(full || "").trim();
    els.interim.textContent = "";
    if (!cmd || handsfreeSending) return;
    if (isUnclearCommand(cmd)) {
      setStatus("沒聽清楚，請再說一次");
      return;
    }
    handsfreeSending = true;
    resetHandsfreeQuietClock();
    setStatus(`對話送出：『${cmd}』`);
    Promise.resolve(executeCommand(cmd)).finally(() => {
      handsfreeSending = false;
      resetHandsfreeQuietClock();
    });
  }

  function clearSpeechPuzzle() {
    if (silenceTimer) {
      clearTimeout(silenceTimer);
      silenceTimer = null;
    }
    finalTranscriptCache = "";
    lastInterimTranscript = "";
  }

  function clearPendingWokeWait() {
    if (pendingWokeWaitTimer) {
      clearTimeout(pendingWokeWaitTimer);
      pendingWokeWaitTimer = null;
    }
  }

  /** 拼圖完成：把湊齊的完整句子一次送進喚醒／指令流程 */
  function processAssembledWakeSpeech(fullText) {
    const full = String(fullText || "").trim();
    if (!full) return;

    if (navConfirm.active) {
      els.interim.textContent = `導航確認中：${full}`;
      if (handleNavConfirmSpeech(full, true)) return;
    }

    const out = WakeWord.processResult(
      wakeSession,
      full,
      true,
      onWakeTimeout
    );

    switch (out.kind) {
      case "listening":
        els.interim.textContent = `監聽中：${full}`;
        break;

      case "woke":
      case "woke_wait":
        setBadge("awake", "已喚醒");
        setWakeUi("awake", "");
        els.interim.textContent = "已喚醒，請繼續說指令…";
        setStatus("🎤 已喚醒，請說指令…");
        try {
          if (navigator.vibrate) navigator.vibrate([100, 50, 100]);
        } catch (_) {}
        clearPendingWokeWait();
        {
          const wake = String(out.wakeWord || wakeSession.wakeWord || "");
          const wakeKey = `wake:${wake}`;
          if (shouldSkipDuplicateCommand(wakeKey)) break;
          pendingWokeWaitTimer = setTimeout(() => {
            pendingWokeWaitTimer = null;
            if (!wakeSession.isAwake || finalTranscriptCache) return;
            if (navConfirm.active) return;
            const name = currentUserLabel();
            const prefix =
              name && name !== "你好" ? `${name}，` : "";
            if (/^你好$|^您好$/.test(wake)) {
              speakText(`${prefix}你好`);
            } else {
              speakText(`${prefix}在！請說指令。`);
            }
          }, silenceMs() + 300);
        }
        break;

      case "command_partial":
      case "command_final": {
        const cmd = String(out.coreCommand || "").trim();
        clearPendingWokeWait();
        WakeWord.sleep(wakeSession);
        els.interim.textContent = "";
        if (isUnclearCommand(cmd)) {
          askPleaseRepeat();
        } else {
          setStatus(`完整指令：『${cmd}』`);
          executeCommand(cmd);
        }
        setTimeout(() => {
          if (navConfirm.active) return;
          if (wakeSession.isAwake) return;
          if (wantListen && listenMode === "wake") {
            setWakeUi("listening");
            setBadge("listening", "喚醒監聽");
          }
        }, 800);
        break;
      }

      default:
        els.interim.textContent = "";
        break;
    }
  }

  function flushSpeechPuzzle() {
    silenceTimer = null;
    let full = String(finalTranscriptCache || "").trim();
    const interim = String(lastInterimTranscript || "").trim();
    // 若最後只剩 interim（尚未變 final），一併併入，避免長句尾端被吃掉
    if (interim) {
      full = WakeWord.mergeSpeechFragments
        ? WakeWord.mergeSpeechFragments(full, interim)
        : `${full}${interim}`;
    }
    finalTranscriptCache = "";
    lastInterimTranscript = "";
    full = String(full || "").trim();
    if (!full) return;
    if (listenMode === "wake") {
      processAssembledWakeSpeech(full);
    } else if (listenMode === "handsfree") {
      processHandsfreeSpeech(full);
    } else {
      appendFinal(full);
      els.interim.textContent = "";
    }
  }

  /** 動態拼圖：isFinal 只累積，靜音滿額才送出 */
  function onSpeechPuzzleResult(event) {
    if (isHandsfree() && isAssistantSpeaking()) {
      return;
    }

    let interimTranscript = "";
    let gotVoice = false;

    for (let i = event.resultIndex; i < event.results.length; i++) {
      const result = event.results[i];
      const piece = result[0]?.transcript || "";
      if (!piece) continue;
      gotVoice = true;
      if (result.isFinal) {
        finalTranscriptCache = WakeWord.mergeSpeechFragments
          ? WakeWord.mergeSpeechFragments(finalTranscriptCache, piece)
          : `${finalTranscriptCache}${piece}`;
        lastInterimTranscript = "";
      } else {
        interimTranscript += piece;
      }
    }
    if (interimTranscript) lastInterimTranscript = interimTranscript;

    if (gotVoice) {
      if (isHandsfree()) {
        ttsPausedListen = false;
        resetHandsfreeQuietClock();
      } else if (synth?.speaking) {
        try {
          synth.cancel();
        } catch (_) {}
        ttsPausedListen = false;
      }
    }

    const showing = `${finalTranscriptCache || ""}${interimTranscript || lastInterimTranscript || ""}`.trim();
    if (showing) {
      els.interim.textContent = `聽取中：${showing}`;
      setStatus(`聽取中：${showing}`);
      if (listenMode === "wake" && wakeSession.isAwake) {
        setBadge("awake", "聽取中");
        setWakeUi("awake", showing);
      } else if (listenMode === "wake") {
        setBadge("listening", "聽取中");
      } else if (listenMode === "handsfree") {
        setBadge("listening", "對話中");
      } else {
        setBadge("listening", "聽寫中");
      }
    }

    if (!finalTranscriptCache && !interimTranscript && !lastInterimTranscript) {
      return;
    }

    if (isHandsfree()) {
      resetHandsfreeQuietClock();
      if (micAnalyser || micMeterRaf) {
        clearTimeout(silenceTimer);
        silenceTimer = null;
        return;
      }
      armHandsfreeSttSilence();
      return;
    }

    clearTimeout(silenceTimer);
    silenceTimer = setTimeout(() => {
      if (
        String(finalTranscriptCache || "").trim() ||
        String(lastInterimTranscript || "").trim()
      ) {
        flushSpeechPuzzle();
      } else {
        silenceTimer = null;
      }
    }, silenceMs());
  }

  /** 說完／打斷後開啟續聽，使用者說話小一就回話 */
  function armFollowUpAfterSpeak() {
    if (!(wantListen && listenMode === "wake")) return;
    if (typeof WakeWord.openFollowUp !== "function") return;
    const ms = followUpMs();
    const sec = Math.round(ms / 1000);
    WakeWord.openFollowUp(
      wakeSession,
      ms,
      () => {
        setWakeUi("listening");
        setBadge("listening", "喚醒監聽");
        setStatus("續聽結束，請再說「小一小一」或「你好」");
        els.interim.textContent = "";
      },
      wakeSession.wakeWord || "小一小一"
    );
    setWakeUi("awake", "");
    setBadge("awake", `續聽 ${sec} 秒`);
    setStatus(`請在 ${sec} 秒內繼續說指令，小一會回話`);
    els.interim.textContent = `續聽中（${sec} 秒）…`;
  }

  /** 手動停止朗讀（按鈕）；已取消語音打斷 */
  function stopSpeaking(reason = "已停止朗讀") {
    speakGen += 1;
    window.__onNativeTtsDone = null;
    ttsPausedListen = false;
    ttsActive = false;
    stopMimoAudio();
    stopAckAudio();
    try {
      window.XiaoYiAndroid?.stopSpeaking?.();
    } catch (_) {}
    try {
      synth?.cancel?.();
    } catch (_) {}
    stopBargeVad_();
    notifyNativeAudioFocus(false);
    if (wantListen) {
      ttsPausedListen = false;
      startListen(listenMode, true);
    }
    if (wantListen && listenMode === "wake") {
      armFollowUpAfterSpeak();
      setStatus(`${reason}；請在 5 秒內繼續說`);
    } else if (wantListen && isHandsfree()) {
      setBadge("listening", "對話中");
      setStatus(`${reason}；說完安靜 ${HANDSFREE_SILENCE_SEC} 秒會自動送出`);
    } else if (wantListen) {
      setBadge("listening", "聽寫中");
      setStatus(reason);
    } else {
      setBadge("", "就緒");
      setStatus(reason);
    }
  }

  function speakText(text, onDone, options = {}) {
    let content = String(text || "").trim();
    if (!content) return;
    const voiceAck =
      !(silentChat || options.silent) ? pickSpokenClip(content) : null;
    if (voiceAck) content = voiceAck.word;
    if (!options.skipChat) appendChatBubble("assistant", content);

    // 打字對話：不念出，只顯示氣泡
    if (silentChat || options.silent) {
      if (onDone) onDone();
      setBadge("", "就緒");
      return;
    }

    const myGen = ++speakGen;
    stopMimoAudio();
    stopAckAudio();
    try {
      window.XiaoYiAndroid?.stopSpeaking?.();
    } catch (_) {}
    try {
      synth?.cancel?.();
    } catch (_) {}

    const shouldResume = wantListen;
    if (isHandsfree() && wantListen) {
      clearSpeechPuzzle();
      resetHandsfreeQuietClock();
    }
    if (shouldResume && recognition && listening) {
      ttsPausedListen = true;
      ignoreEndOnce = true;
      try {
        recognition.stop();
      } catch (_) {}
    }

    ttsActive = true;
    lastMicClass = "noise";

    const armBargeAfterPlay = () => {
      if (!(isHandsfree() && wantListen)) return;
      setTimeout(() => {
        if (myGen !== speakGen || !ttsActive) return;
        startBargeVad_();
      }, BARGE_AFTER_PLAY_MS);
    };

    let settled = false;
    const finish = () => {
      if (myGen !== speakGen) return;
      if (settled) return;
      settled = true;
      ttsActive = false;
      window.__onNativeTtsDone = null;
      notifyNativeAudioFocus(false);
      stopBargeVad_();
      if (shouldResume && wantListen) {
        ttsPausedListen = false;
        startListen(listenMode, true);
      }
      if (onDone) onDone();
      if (wantListen && listenMode === "wake") {
        armFollowUpAfterSpeak();
      } else if (wantListen && isHandsfree()) {
        setBadge("listening", "對話中");
        setStatus(`說完後請保持安靜約 ${HANDSFREE_SILENCE_SEC} 秒會自動送出`);
        resetHandsfreeQuietClock();
      } else if (wantListen) {
        setBadge("listening", "聽寫中");
      } else {
        setBadge("", "就緒");
      }
    };

    const startNativeOrSystemTts = () => {
      if (myGen !== speakGen || settled) return;
      const useNativeTts = Boolean(window.XiaoYiAndroid?.speak);
      if (useNativeTts) {
        setBadge("speaking", "朗讀中");
        window.__onNativeTtsDone = finish;
        notifyNativeAudioFocus(true);
        try {
          window.XiaoYiAndroid.speak(content);
        } catch (_) {
          finish();
          return;
        }
        armBargeAfterPlay();
        setTimeout(() => {
          if (myGen === speakGen && !settled) finish();
        }, Math.min(60000, 2500 + content.length * 420));
        return;
      }
      if (!synth) {
        setStatus(content);
        finish();
        return;
      }
      const startUtter = () => {
        try {
          synth.cancel();
        } catch (_) {}
        try {
          synth.resume();
        } catch (_) {}
        try {
          const utter = new SpeechSynthesisUtterance(content);
          utter.lang = els.lang.value || "zh-TW";
          utter.rate = Math.min(2, Math.max(0.5, Number(els.rate.value) || 1));
          const voice = pickVoice(utter.lang);
          if (voice) {
            utter.voice = voice;
            if (voice.lang) utter.lang = voice.lang;
          }
          utter.onstart = () => {
            setBadge("speaking", "朗讀中");
            notifyNativeAudioFocus(true);
          };
          utter.onend = finish;
          utter.onerror = finish;
          // cancel 後立刻 speak，Chrome 會丟掉指定聲音，改走系統預設
          setTimeout(() => {
            if (myGen !== speakGen || settled) return;
            try {
              synth.speak(utter);
            } catch (_) {
              finish();
            }
          }, 50);
        } catch (_) {
          finish();
        }
        if (isMobileOrTwa()) {
          setTimeout(() => {
            if (!settled && !synth?.speaking) finish();
          }, 12000);
        }
      };
      if (!synth.getVoices?.()?.length) {
        const onVoices = () => {
          synth.removeEventListener?.("voiceschanged", onVoices);
          startUtter();
        };
        synth.addEventListener?.("voiceschanged", onVoices);
        setTimeout(startUtter, 350);
      } else {
        startUtter();
      }
    };

    if (voiceAck) {
      setBadge("speaking", "朗讀中");
      setStatus(content);
      playLocalClip_(
        voiceAck.url,
        finish,
        () => {
          if (myGen !== speakGen || settled) return;
          startNativeOrSystemTts();
        },
        armBargeAfterPlay
      );
      return;
    }

    (async () => {
      try {
        const auth = window.XiaoYiAuth;
        const session = auth?.loadSession?.();
        if (auth?.api && session?.token && session.backend !== "local") {
          setBadge("speaking", "MiMo 朗讀中");
          setStatus("正在用 MiMo 冰糖朗讀…");
          const data = await auth.api("mimoTts", {
            token: session.token,
            text: content,
          });
          if (myGen !== speakGen) return;
          const b64 = String(data?.data || "");
          if (b64) {
            await playMimoB64_(
              b64,
              String(data.mimeType || "audio/mpeg"),
              finish,
              (err) => {
                if (myGen !== speakGen || settled) return;
                setStatus(
                  `MiMo 播放失敗，改用系統語音：${err?.message || err}`
                );
                startNativeOrSystemTts();
              },
              armBargeAfterPlay
            );
            return;
          }
        } else {
          setStatus("尚未登入雲端帳號，改用系統語音");
        }
      } catch (err) {
        const msg = err?.message || String(err);
        if (myGen !== speakGen) return;
        if (isSessionExpiredMsg(msg)) {
          forceRelogin(msg);
          finish();
          return;
        }
        setStatus(`MiMo 朗讀未成功，改用系統語音：${msg}`);
      }
      if (myGen === speakGen && !settled && !isMimoPlaying()) {
        startNativeOrSystemTts();
      }
    })();
  }

  function closeSearchPanel() {
    if (searchPanelHideTimer) {
      clearTimeout(searchPanelHideTimer);
      searchPanelHideTimer = null;
    }
    if (!els.searchPanel) return;
    els.searchPanel.classList.add("hidden");
    if (els.searchFrame) els.searchFrame.src = "about:blank";
    if (els.searchText) {
      els.searchText.textContent = "";
      els.searchText.classList.add("hidden");
    }
  }

  function showSearchPanel(title, { text = "", url = "" } = {}) {
    if (!els.searchPanel) return;
    els.searchPanel.classList.remove("hidden");
    if (els.searchTitle) els.searchTitle.textContent = title;
    if (els.searchText) {
      if (text) {
        els.searchText.textContent = text;
        els.searchText.classList.remove("hidden");
      } else {
        els.searchText.textContent = "";
        els.searchText.classList.add("hidden");
      }
    }
    if (els.searchFrame) {
      if (url) {
        els.searchFrame.classList.remove("hidden");
        els.searchFrame.src = url;
      } else {
        els.searchFrame.src = "about:blank";
        els.searchFrame.classList.add("hidden");
      }
    }
    els.searchPanel.scrollIntoView({ behavior: "smooth", block: "nearest" });
    // 結果面板不自動消失，僅由「關閉結果」手動關閉
    if (searchPanelHideTimer) {
      clearTimeout(searchPanelHideTimer);
      searchPanelHideTimer = null;
    }
  }

  function isWeatherQuery(q) {
    return /天氣|氣溫|下雨|weather|forecast/i.test(q);
  }

  function extractWeatherPlace(q) {
    let place = String(q || "")
      .replace(
        /天氣|氣溫|氣象|預報|搜尋|尋找|查詢一下|查一下|幫我查|查詢|幫我|請問|今天|明天|這裡|這邊|附近|目前|當地|本地|定位|如何|怎樣|怎麼樣|什麼|狀況|呢|嗎|啊|呀|喔|哦|的|查/g,
        " "
      )
      .replace(/\s+/g, " ")
      .trim();
    // 殘留字串中優先取出已知城市名（避免「新竹 如何」整段拿去 geocode）
    const cityKeys = Object.keys(CITY_ALIASES).sort((a, b) => b.length - a.length);
    for (const city of cityKeys) {
      if (place.includes(city)) {
        place = city;
        break;
      }
    }
    // 只剩動詞／虛詞 → 視為未指定地名，改走 GPS
    if (/^(一下|看看|一下下)$/.test(place)) {
      place = "";
    }
    // 空字串 = 用 GPS 查目前位置（不再預設台北）
    return place;
  }

  function parseLatLngPlace(text) {
    const m = String(text || "").trim().match(
      /^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/
    );
    if (!m) return null;
    const latitude = Number(m[1]);
    const longitude = Number(m[2]);
    if (
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude) ||
      latitude < -90 ||
      latitude > 90 ||
      longitude < -180 ||
      longitude > 180
    ) {
      return null;
    }
    return { latitude, longitude };
  }

  function wantsGpsWeather(q, place) {
    const text = String(q || "");
    const forceGps = /這裡|這邊|附近|目前|當地|本地|定位/.test(text);
    const placeIsCoords = Boolean(parseLatLngPlace(place));
    const useGps = forceGps || !place || placeIsCoords;
    return useGps;
  }

  // Open-Meteo 對部分中文地名回傳空結果，需別名／座標備援
  const CITY_ALIASES = {
    台北: "Taipei",
    臺北: "Taipei",
    台北市: "Taipei",
    臺北市: "Taipei",
    新北: "New Taipei",
    新北市: "New Taipei",
    桃園: "Taoyuan",
    桃園市: "Taoyuan",
    新竹: "Hsinchu",
    新竹市: "Hsinchu",
    台中: "Taichung",
    臺中: "Taichung",
    台中市: "Taichung",
    臺中市: "Taichung",
    台南: "Tainan",
    臺南: "Tainan",
    台南市: "Tainan",
    臺南市: "Tainan",
    高雄: "Kaohsiung",
    高雄市: "Kaohsiung",
    基隆: "Keelung",
    嘉義: "Chiayi",
    宜蘭: "Yilan",
    花蓮: "Hualien",
    台東: "Taitung",
    臺東: "Taitung",
    澎湖: "Penghu",
    金門: "Kinmen",
  };

  const CITY_COORDS = {
    Taipei: { name: "台北", latitude: 25.033, longitude: 121.5654 },
    Hsinchu: { name: "新竹", latitude: 24.8138, longitude: 120.9675 },
    Taichung: { name: "台中", latitude: 24.1477, longitude: 120.6736 },
    Tainan: { name: "台南", latitude: 22.9997, longitude: 120.227 },
    Kaohsiung: { name: "高雄", latitude: 22.6273, longitude: 120.3014 },
  };

  const WEATHER_CODE_ZH = {
    0: "晴朗",
    1: "大致晴朗",
    2: "多雲",
    3: "陰天",
    45: "有霧",
    48: "霧淞",
    51: "毛毛雨",
    61: "小雨",
    63: "中雨",
    65: "大雨",
    71: "小雪",
    80: "陣雨",
    95: "雷雨",
  };

  async function resolveLocation(place) {
    const raw = String(place || "").trim();
    if (!raw) {
      throw new Error("未指定地點");
    }
    // Gemini／上游若直接給 lat,lng，勿走地名 geocode
    const parsed = parseLatLngPlace(raw);
    if (parsed) {
      return {
        name: "GPS",
        displayName: "目前位置",
        admin1: "",
        latitude: parsed.latitude,
        longitude: parsed.longitude,
        fromGps: true,
      };
    }
    // 從殘留字串對應已知城市（新竹／台北…）
    let matchedCity = "";
    for (const city of Object.keys(CITY_ALIASES).sort((a, b) => b.length - a.length)) {
      if (raw === city || raw.includes(city)) {
        matchedCity = city;
        break;
      }
    }
    const lookup = matchedCity || raw;
    const alias =
      CITY_ALIASES[lookup] || CITY_ALIASES[lookup.replace(/市$/, "")] || "";
    // 不再把 Taipei 無條件塞進候選（避免「新竹如何」失敗就變台北）
    const candidates = [...new Set([lookup, alias].filter(Boolean))];

    for (const name of candidates) {
      const geoRes = await fetch(
        `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
          name
        )}&count=1&language=en&format=json`
      );
      const geo = await geoRes.json();
      const loc = geo?.results?.[0];
      if (loc) {
        return {
          name: lookup,
          displayName: loc.name || lookup,
          admin1: loc.admin1 || "",
          latitude: loc.latitude,
          longitude: loc.longitude,
        };
      }
    }

    // 僅在有對應城市座標時用硬編碼備援（不再默認台北）
    const fallbackKey = alias || CITY_ALIASES[matchedCity] || "";
    const fb = fallbackKey ? CITY_COORDS[fallbackKey] : null;
    if (fb) {
      return {
        name: lookup,
        displayName: fb.name,
        admin1: "Taiwan",
        latitude: fb.latitude,
        longitude: fb.longitude,
      };
    }
    throw new Error(`找不到地點：${raw}`);
  }

  /** GPS → 經緯度，並用免費 Nominatim 反查地名 */
  async function resolveLocationFromGps() {
    const pos = await getDevicePosition();
    const latitude = pos.coords.latitude;
    const longitude = pos.coords.longitude;
    let displayName = "目前位置";
    let admin1 = "";
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?lat=${latitude}&lon=${longitude}&format=json&accept-language=zh-TW`,
        { headers: { Accept: "application/json" } }
      );
      const data = await res.json();
      const addr = data?.address || {};
      displayName =
        addr.city ||
        addr.town ||
        addr.village ||
        addr.suburb ||
        addr.municipality ||
        data?.name ||
        displayName;
      admin1 = addr.state || addr.county || "";
    } catch (_) {
      /* 反查失敗仍可用座標查天氣 */
    }
    return {
      name: "GPS",
      displayName,
      admin1,
      latitude,
      longitude,
      fromGps: true,
    };
  }

  async function fetchWeatherByLocation(loc, { dayOffset = 0 } = {}) {
    const wantsDaily = dayOffset > 0;
    const apiUrl = wantsDaily
      ? `https://api.open-meteo.com/v1/forecast?latitude=${loc.latitude}&longitude=${loc.longitude}&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&forecast_days=${Math.min(dayOffset + 1, 7)}&timezone=auto`
      : `https://api.open-meteo.com/v1/forecast?latitude=${loc.latitude}&longitude=${loc.longitude}&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m&timezone=auto`;
    const wxRes = await fetch(apiUrl);
    const wx = await wxRes.json();
    const admin = loc.admin1 ? `（${loc.admin1}）` : "";
    const gpsNote = loc.fromGps
      ? `\nGPS：${Number(loc.latitude).toFixed(5)}, ${Number(loc.longitude).toFixed(5)}`
      : "";
    if (wantsDaily) {
      const daily = wx?.daily || {};
      const idx = Math.min(dayOffset, Math.max(0, (daily.time || []).length - 1));
      const code = daily.weather_code?.[idx];
      const desc = WEATHER_CODE_ZH[code] || `天氣代碼 ${code}`;
      const tmax = daily.temperature_2m_max?.[idx] ?? "—";
      const tmin = daily.temperature_2m_min?.[idx] ?? "—";
      const pop = daily.precipitation_probability_max?.[idx] ?? "—";
      const date = daily.time?.[idx] || "";
      const dayLabel = dayOffset === 1 ? "明天" : dayOffset === 2 ? "後天" : `${dayOffset}天後`;
      const display = [
        `${loc.displayName}${admin}｜${dayLabel}`,
        `日期：${date}`,
        `狀況：${desc}`,
        `最高溫：${tmax}°C`,
        `最低溫：${tmin}°C`,
        `降雨機率：${pop}%`,
      ].join("\n") + gpsNote;
      const spoken = `${loc.displayName}${dayLabel}${desc}，最高溫攝氏${tmax}度，最低溫攝氏${tmin}度，降雨機率百分之${pop}。`;
      return { display, spoken, loc, dayOffset };
    }
    const cur = wx?.current || {};
    const desc = WEATHER_CODE_ZH[cur.weather_code] || `天氣代碼 ${cur.weather_code}`;
    const temp = cur.temperature_2m ?? "—";
    const humidity = cur.relative_humidity_2m ?? "—";
    const wind = cur.wind_speed_10m ?? "—";
    const display = [
      `${loc.displayName}${admin}`,
      `狀況：${desc}`,
      `氣溫：${temp}°C`,
      `濕度：${humidity}%`,
      `風速：${wind} km/h`,
      `更新：${cur.time || ""}`,
    ].join("\n") + gpsNote;
    const spoken = `${loc.displayName}目前${desc}，氣溫攝氏${temp}度，濕度百分之${humidity}，風速每小時${wind}公里。`;
    return { display, spoken, loc, dayOffset: 0 };
  }

  async function fetchWeatherText(place, { useGps = false, dayOffset = 0 } = {}) {
    const placeLooksLikeCoords = Boolean(parseLatLngPlace(place));
    const branch = useGps || !place ? "gps" : "geocode";
    const loc = useGps || !place
      ? await resolveLocationFromGps()
      : await resolveLocation(place);
    return fetchWeatherByLocation(loc, { dayOffset });
  }

  function hideSearchFrame() {
    if (els.searchFrame) {
      els.searchFrame.src = "about:blank";
      els.searchFrame.classList.add("hidden");
    }
  }

  function openUrlInNewTab(url) {
    return window.open(url, "_blank", "noopener,noreferrer");
  }

  /**
   * 方案 A：零 API。精準擷取關鍵字後開 Google 搜尋新分頁。
   * 正確：https://www.google.com/search?q=...
   */
  function musicPlayerUrl() {
    const fromCfg = window.APP_CONFIG?.musicUrl;
    if (fromCfg) return String(fromCfg);
    try {
      return new URL("../music/", location.href).href;
    } catch (_) {
      return "https://vincent1021210.github.io/Primary-1-AI/music/";
    }
  }

  function openMusicPlayer(options = {}) {
    const speak = options.speak !== false;
    const url = musicPlayerUrl();
    const win = openUrlInNewTab(url);
    showSearchPanel("免費音樂", {
      text: `已開啟音樂播放器\n${url}\n可搜尋歌名，或直接播熱門清單。`,
      url: "",
    });
    hideSearchFrame();
    if (speak) speakText("好的，幫你打開音樂播放器，可以直接搜尋歌名。");
    setStatus("已開啟音樂播放器");
    return win;
  }

  function openYoutubeLuckyPlay(keyword, options = {}) {
    const speak = options.speak !== false;
    let q = String(keyword || "").trim();
    if (typeof WakeWord.extractYoutubeKeyword === "function") {
      const cleaned = WakeWord.extractYoutubeKeyword(q);
      if (cleaned) q = cleaned;
    }
    if (WakeWord.isBareMusicKeyword?.(q) || !q) {
      return openMusicPlayer(options);
    }
    const luckyQuery = /site:\s*youtube\.com/i.test(q)
      ? q
      : `${q} site:youtube.com`;
    const playUrl = `https://www.google.com/search?btnI=1&q=${encodeURIComponent(
      luckyQuery
    )}`;
    const win = openUrlInNewTab(playUrl);
    showSearchPanel(`YouTube｜${q}`, {
      text: `關鍵字：${q}\n已開啟直達播放（I'm Feeling Lucky）\n${playUrl}`,
      url: "",
    });
    hideSearchFrame();
    if (speak) speakText(`好的，幫您在 YouTube 上播放${q}`);
    setStatus(`已開啟 YouTube 播放：${q}`);
    return win;
  }

  function contactPageUrl() {
    const fromCfg = String(window.APP_CONFIG?.contactBookUrl || "").trim();
    let base;
    try {
      base = new URL("../school/index.html", location.href).href;
    } catch (_) {
      base = fromCfg || "https://vincent1021210.github.io/School-APP/";
    }
    const u = new URL(base, location.href);
    u.searchParams.set("embed", "1");
    return u.href;
  }

  function closeContactOverlay() {
    if (els.contactOverlay) {
      els.contactOverlay.classList.add("hidden");
      els.contactOverlay.hidden = true;
    }
    if (els.contactFrame) els.contactFrame.src = "about:blank";
  }

  function openContactOverlay() {
    const url = contactPageUrl();
    if (els.contactFrame) els.contactFrame.src = url;
    if (els.contactOverlay) {
      els.contactOverlay.hidden = false;
      els.contactOverlay.classList.remove("hidden");
    }
    return url;
  }

  async function runContactBook(options = {}) {
    const speak = options.speak !== false;
    const book = window.XiaoYiContactBook;
    const url = openContactOverlay();
    showSearchPanel("今日聯絡簿", {
      text: `已開啟聯絡簿頁面\n${url}`,
      url: "",
    });
    hideSearchFrame();
    if (!book?.getDailySummary) {
      if (speak) speakText("好的，已打開聯絡簿");
      setStatus("已開啟聯絡簿");
      return;
    }
    try {
      setStatus("正在讀取今日聯絡簿…");
      const summary = await book.getDailySummary();
      const spoken = book.formatSpeak(summary);
      showSearchPanel("今日聯絡簿", {
        text: book.formatPanelText(summary) + "\n\n" + url,
        url: "",
      });
      if (speak) speakText(spoken);
      setStatus("已開啟聯絡簿");
    } catch (err) {
      const msg = err?.message || String(err);
      if (speak) speakText("已打開聯絡簿，摘要讀取失敗");
      setStatus(`聯絡簿頁面已開：${msg}`);
    }
  }

  async function runClipPulse(options = {}) {
    const speak = options.speak !== false;
    const clip = window.XiaoYiClipPulse;
    if (!clip?.getSnapshot) {
      if (speak) speakText("剪輯模組尚未載入");
      setStatus("剪輯 APP 未載入");
      return;
    }
    try {
      setStatus("正在連接剪輯 APP…");
      const snapshot = await clip.getSnapshot();
      const spoken = clip.formatSpeak(snapshot);
      const page = clip.pageUrl?.() || "";
      if (page) openUrlInNewTab(page);
      showSearchPanel("剪輯 APP", {
        text: clip.formatPanelText(snapshot),
        url: "",
      });
      hideSearchFrame();
      if (speak) speakText(spoken);
      setStatus("已連接剪輯 APP");
    } catch (err) {
      const msg = err?.message || String(err);
      if (speak) speakText(msg);
      setStatus(`剪輯 APP：${msg}`);
    }
  }

  async function runStudyPlan(options = {}) {
    const speak = options.speak !== false;
    const plan = window.XiaoYiStudyPlan;
    if (!plan?.getTodaySummary) {
      if (speak) speakText("學習計畫模組尚未載入");
      setStatus("學習計畫未載入");
      return;
    }
    try {
      setStatus("正在讀取今日學習計畫…");
      const summary = await plan.getTodaySummary();
      const spoken = plan.formatSpeak(summary);
      const page = plan.pageUrl?.() || "";
      if (page) openUrlInNewTab(page);
      showSearchPanel("今日學習計畫", {
        text: plan.formatPanelText(summary),
        url: "",
      });
      hideSearchFrame();
      if (speak) speakText(spoken);
      setStatus("已讀取學習計畫");
    } catch (err) {
      const msg = err?.message || String(err);
      if (speak) speakText(msg);
      setStatus(`學習計畫：${msg}`);
    }
  }

  function openGoogleSearch(keyword, options = {}) {
    const q = String(keyword || "").trim();
    const speak = options.speak !== false;
    if (!q) {
      if (speak) speakText("沒有擷取到搜尋關鍵字");
      setStatus("搜尋關鍵字為空");
      return null;
    }
    const searchUrl = `https://www.google.com/search?q=${encodeURIComponent(q)}`;
    const win = openUrlInNewTab(searchUrl);
    showSearchPanel(`Google｜${q}`, {
      text: `關鍵字：${q}\n已開啟 Google 搜尋新分頁\n${searchUrl}`,
      url: "",
    });
    hideSearchFrame();
    if (!win) {
      if (speak) speakText(`已準備搜尋${q}，請允許彈出視窗`);
      setStatus(`瀏覽器擋住彈窗，請允許後再開：${q}`);
    } else if (speak) {
      speakText(`好的，正在 Google 搜尋${q}`);
      setStatus(`已開啟 Google 搜尋：${q}`);
    } else {
      setStatus(`已開啟 Google 搜尋：${q}`);
    }
    return searchUrl;
  }

  /** 免費 Geolocation：取目前經緯度（需使用者允許位置權限） */
  function getDevicePosition() {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(new Error("此瀏覽器不支援定位"));
        return;
      }
      navigator.geolocation.getCurrentPosition(resolve, reject, {
        enableHighAccuracy: true,
        timeout: 8000,
        maximumAge: 0,
      });
    });
  }

  /**
   * 以 GPS 為中心開 Google 地圖搜尋附近目標。
   * 正確：https://www.google.com/maps/search/目標/@緯度,經度,15z
   */
  function openGoogleMapSearch(target, lat, lng, options = {}) {
    const q = String(target || "").trim() || "美食";
    const speak = options.speak !== false;
    const mapsUrl = `https://www.google.com/maps/search/${encodeURIComponent(q)}/@${lat},${lng},15z`;
    const win = openUrlInNewTab(mapsUrl);
    showSearchPanel(`附近｜${q}`, {
      text: [
        `目標：${q}`,
        `GPS：${lat.toFixed(5)}, ${lng.toFixed(5)}`,
        `已開啟 Google 地圖（以目前位置為中心）`,
        mapsUrl,
      ].join("\n"),
      url: "",
    });
    hideSearchFrame();
    if (!win) {
      if (speak) speakText(`已定位完成，請允許彈出視窗後查看附近的${q}`);
      setStatus(`定位成功但彈窗被擋：${q}`);
    } else {
      if (speak) speakText(`好的，正在幫您尋找附近的${q}`);
      setStatus(`已開啟附近搜尋：${q} @ ${lat.toFixed(4)},${lng.toFixed(4)}`);
    }
    return mapsUrl;
  }

  const TRAVEL_MODE_ZH = {
    driving: "開車",
    walking: "走路",
    bicycling: "騎車",
    transit: "大眾運輸",
  };

  function clearNavCountdown() {
    if (navConfirm.tickTimer) {
      clearInterval(navConfirm.tickTimer);
      navConfirm.tickTimer = null;
    }
  }

  function hideNavConfirmPanel() {
    clearNavCountdown();
    navConfirm.active = false;
    navConfirm.paused = false;
    navConfirm.destination = "";
    if (els.navConfirmPanel) els.navConfirmPanel.classList.add("hidden");
    if (els.navConfirmProgress) {
      els.navConfirmProgress.style.transform = "scaleX(1)";
    }
  }

  function updateNavCountdownUi() {
    if (els.navConfirmCountdown) {
      els.navConfirmCountdown.textContent = String(
        Math.max(0, navConfirm.secondsLeft)
      );
    }
    if (els.navConfirmProgress) {
      const ratio = Math.max(0, navConfirm.secondsLeft) / 3;
      els.navConfirmProgress.style.transform = `scaleX(${ratio})`;
    }
  }

  function pauseNavCountdown() {
    if (!navConfirm.active) return;
    navConfirm.paused = true;
    clearNavCountdown();
    if (els.navConfirmHint) {
      els.navConfirmHint.textContent =
        "已暫停倒數：請改字後按「確認導航」，或說「對／確定」";
    }
    setStatus("倒數已暫停，可編輯目的地後再確認");
  }

  function startNavCountdown() {
    clearNavCountdown();
    if (!navConfirm.active || navConfirm.paused) return;
    navConfirm.secondsLeft = 3;
    updateNavCountdownUi();
    setStatus(
      `導航確認「${navConfirm.destination}」：3 秒內說「不對」取消，說「對」立刻出發`
    );
    navConfirm.tickTimer = setInterval(() => {
      if (!navConfirm.active || navConfirm.paused) return;
      navConfirm.secondsLeft -= 1;
      updateNavCountdownUi();
      setStatus(
        `導航確認「${navConfirm.destination}」：${navConfirm.secondsLeft} 秒後自動出發（說「不對」可取消）`
      );
      if (navConfirm.secondsLeft <= 0) {
        clearNavCountdown();
        confirmNavigateNow();
      }
    }, 1000);
  }

  /** 語音確認語意：先判否定，再判肯定 */
  function classifyConfirmReply(transcript) {
    const t = String(transcript || "").replace(/\s+/g, "");
    if (!t) return null;
    if (/不對|不是|取消|錯了|不要|ううん|算了|重說|重新/.test(t)) {
      return "no";
    }
    if (
      /沒錯|確定|可以|出發|好的|是的|對啊|對呀|對啦|沒問題|開導航|開始導航/.test(
        t
      ) ||
      /^(對|好|是|行)([啊呀啦喔哦的]?)$/.test(t)
    ) {
      return "yes";
    }
    return null;
  }

  function handleNavConfirmSpeech(transcript, isFinal) {
    if (!navConfirm.active) return false;
    const reply = classifyConfirmReply(transcript);
    if (reply === "no") {
      cancelNavigateConfirm();
      return true;
    }
    if (reply === "yes" && isFinal) {
      confirmNavigateNow();
      return true;
    }
    // 確認中再說一次地名 → 更新輸入框並暫停倒數
    if (isFinal) {
      const maybePlace = String(transcript || "")
        .replace(/導航到|導航去|導航|到/g, " ")
        .trim();
      if (
        maybePlace &&
        maybePlace.length >= 2 &&
        !classifyConfirmReply(maybePlace)
      ) {
        navConfirm.destination = maybePlace;
        if (els.navConfirmInput) els.navConfirmInput.value = maybePlace;
        pauseNavCountdown();
        speakText(`已改為${maybePlace}，確認請說對`);
        return true;
      }
    }
    return Boolean(reply);
  }

  function showNavConfirmUi(destination) {
    // 確認面板改為隱藏：僅用語音＋狀態列提示，不佔畫面
    if (els.navConfirmPanel) els.navConfirmPanel.classList.add("hidden");
    if (els.navConfirmInput) {
      els.navConfirmInput.value = destination;
    }
    navConfirm.secondsLeft = 3;
    updateNavCountdownUi();
  }

  /**
   * 階段一：語音＋UI 二次確認（不立刻跳轉）
   * 說「對」／按確認／3 秒無「不對」→ 出發
   */
  function beginNavigateConfirm(destination, travelMode = "driving") {
    const dest = String(destination || "").trim() || "目的地";
    clearNavCountdown();
    navConfirm.active = true;
    navConfirm.paused = false;
    navConfirm.destination = dest;
    navConfirm.travelMode = travelMode || "driving";
    showNavConfirmUi(dest);
    if (els.corePreview) els.corePreview.textContent = `待確認目的地：${dest}`;
    setWakeUi("done", `導航確認｜${dest}`);
    setStatus(`請確認目的地：${dest}（說「對」出發／「不對」取消）`);
    speakText(`收到，請問是幫您導航到${dest}嗎？`, () => {
      if (navConfirm.active && !navConfirm.paused) startNavCountdown();
    });
  }

  function cancelNavigateConfirm() {
    if (!navConfirm.active && els.navConfirmPanel?.classList.contains("hidden")) {
      return;
    }
    hideNavConfirmPanel();
    speakText("好的，已取消導航");
    setStatus("已取消導航，請再說「小一小一」後重新下指令");
    setWakeUi("listening");
  }

  async function confirmNavigateNow() {
    if (!navConfirm.active) return;
    const dest = String(
      els.navConfirmInput?.value || navConfirm.destination || ""
    ).trim();
    const mode = navConfirm.travelMode || "driving";
    if (!dest) {
      speakText("請先輸入或說出目的地");
      pauseNavCountdown();
      return;
    }
    hideNavConfirmPanel();
    await runNavigate(dest, mode);
  }

  /** 導航後朗讀目的地店名／地名，例：目的地是129飯麵館 */
  function speakNavigationDestination(dest) {
    const name = String(dest || "").trim();
    if (!name) return;
    if (els.corePreview) els.corePreview.textContent = `目的地：${name}`;
    setTimeout(() => {
      speakText(`目的地是${name}`);
    }, 350);
  }

  function navPageUrl(destination, travelMode = "driving") {
    const fromCfg = String(window.APP_CONFIG?.navUrl || "").trim();
    let base;
    if (fromCfg) {
      base = fromCfg;
    } else {
      try {
        base = new URL("../nav/index.html", location.href).href;
      } catch (_) {
        base = "https://vincent1021210.github.io/Primary-1-AI/nav/index.html";
      }
    }
    const u = new URL(base, location.href);
    u.searchParams.set("embed", "1");
    u.searchParams.set("go", "1");
    const dest = String(destination || "").trim();
    if (dest) u.searchParams.set("dest", dest);
    if (travelMode === "walking" || travelMode === "foot") {
      u.searchParams.set("mode", "walk");
    }
    return u.href;
  }

  function closeNavOverlay() {
    if (els.navOverlay) {
      els.navOverlay.classList.add("hidden");
      els.navOverlay.hidden = true;
    }
    if (els.navFrame) els.navFrame.src = "about:blank";
  }

  function openNavOverlay(destination, travelMode = "driving") {
    const dest = String(destination || "").trim() || "目的地";
    const url = navPageUrl(dest, travelMode);
    if (els.navFrame) els.navFrame.src = url;
    if (els.navOverlay) {
      els.navOverlay.hidden = false;
      els.navOverlay.classList.remove("hidden");
    }
    return url;
  }

  /** 確認後：跳出內建導航頁（打包在 APK／網站 nav/） */
  async function runNavigate(destination, travelMode = "driving") {
    const dest = String(destination || "").trim() || "目的地";
    const url = openNavOverlay(dest, travelMode);
    showSearchPanel(`導航｜${dest}`, {
      text: `已開啟導航頁面\n${url}`,
      url: "",
    });
    hideSearchFrame();
    speakNavigationDestination(dest);
    setStatus(`已開啟導航：${dest}`);
  }

  /** 「小一小一，搜尋附近的美食」→ GPS → Google 地圖；失敗則一般搜尋備援 */
  async function runNearbySearch(target) {
    const q = String(target || "").trim() || "美食";
    setStatus(`正在取得 GPS 定位以搜尋附近的${q}…`);
    speakText(`好的，正在定位並尋找附近的${q}`);
    showSearchPanel(`附近｜${q}`, { text: "正在取得裝置 GPS 定位…", url: "" });
    hideSearchFrame();
    try {
      const pos = await getDevicePosition();
      const lat = pos.coords.latitude;
      const lng = pos.coords.longitude;
      // 開頭已朗讀過，成功時不再重複念
      openGoogleMapSearch(q, lat, lng, { speak: false });
    } catch (err) {
      const reason = err?.message || String(err);
      showSearchPanel(`附近｜${q}`, {
        text: `定位失敗：${reason}\n改以一般 Google 搜尋「附近${q}」`,
        url: "",
      });
      speakText(`無法取得定位，改為一般搜尋附近的${q}`);
      openGoogleSearch(`附近${q}`, { speak: false });
      setStatus(`GPS 失敗，已備援搜尋：附近${q}（${reason}）`);
    }
  }

  function detectWeatherDayOffset(text) {
    const t = String(text || "");
    if (/後天/.test(t)) return 2;
    if (/明天|明日/.test(t)) return 1;
    if (/今天|今日|現在|目前/.test(t)) return 0;
    return 0;
  }

  async function runWeatherQuery(query) {
    const q = String(query || "").trim() || "天氣";
    const place = extractWeatherPlace(q);
    const placeLooksLikeCoords = Boolean(parseLatLngPlace(place));
    const useGps = wantsGpsWeather(q, place);
    const dayOffset = detectWeatherDayOffset(q);
    const dayLabel =
      dayOffset === 1 ? "明天" : dayOffset === 2 ? "後天" : "";
    const label = useGps
      ? dayLabel
        ? `${dayLabel}｜目前位置（GPS）`
        : "目前位置（GPS）"
      : dayLabel
        ? `${dayLabel}｜${place}`
        : place;
    setStatus(
      useGps
        ? `正在以 GPS 定位並查詢${dayLabel || ""}天氣…`
        : `查詢天氣中：${place}`
    );
    showSearchPanel(`天氣｜${label}`, {
      text: useGps ? "正在取得 GPS 定位…" : "正在查詢天氣…",
    });
    if (useGps) {
      speakText(
        dayLabel
          ? `好的，正在用定位查詢${dayLabel}天氣`
          : "好的，正在用定位查詢天氣"
      );
    }
    try {
      const weather = await fetchWeatherText(place, { useGps, dayOffset });
      const title = weather.loc?.displayName || label;
      const panelTitle = dayLabel ? `天氣｜${dayLabel}｜${title}` : `天氣｜${title}`;
      showSearchPanel(panelTitle, { text: weather.display, url: "" });
      hideSearchFrame();
      speakText(weather.spoken);
      setStatus(`已朗讀天氣：${title}`);
    } catch (err) {
      const reason = err?.message || String(err);
      // GPS 失敗且有指定地名以外的備援：改查地名；純 GPS 失敗則提示
      if (useGps && place) {
        try {
          const weather = await fetchWeatherText(place, {
            useGps: false,
            dayOffset,
          });
          showSearchPanel(`天氣｜${place}`, { text: weather.display, url: "" });
          hideSearchFrame();
          speakText(weather.spoken);
          setStatus(`GPS 失敗，已改查${place}`);
          return;
        } catch (_) {}
      }
      showSearchPanel(`天氣｜${label}`, {
        text: `查詢失敗：${reason}`,
        url: "",
      });
      speakText(
        useGps ? "無法取得定位，天氣查詢失敗" : "天氣查詢失敗"
      );
      setStatus(`天氣查詢失敗：${reason}`);
    }
  }

  /** 國字數字 → 阿拉伯數字（語音常辨成「二十三」） */
  function chineseNumeralsToDigits(text) {
    const DIGIT = {
      零: 0,
      〇: 0,
      一: 1,
      二: 2,
      兩: 2,
      三: 3,
      四: 4,
      五: 5,
      六: 6,
      七: 7,
      八: 8,
      九: 9,
    };
    const UNIT = { 十: 10, 百: 100, 千: 1000, 萬: 10000 };

    return String(text || "").replace(
      /[零〇一二兩三四五六七八九十百千萬點]+/g,
      (chunk) => {
        if (/點/.test(chunk)) {
          const [a, b = ""] = chunk.split("點");
          const intPart = chineseNumeralsToDigits(a || "零");
          const frac = [...b].map((ch) => DIGIT[ch] ?? "").join("");
          return frac ? `${intPart}.${frac}` : intPart;
        }
        let total = 0;
        let current = 0;
        let hasDigit = false;
        for (const ch of chunk) {
          if (ch in DIGIT) {
            current = DIGIT[ch];
            hasDigit = true;
          } else if (ch in UNIT) {
            const u = UNIT[ch];
            if (u === 10000) {
              total = (total + (hasDigit ? current : 1)) * u;
              current = 0;
              hasDigit = false;
            } else {
              total += (hasDigit ? current : 1) * u;
              current = 0;
              hasDigit = false;
            }
          }
        }
        total += current;
        return String(total);
      }
    );
  }

  /** 語音算式 → 安全公式（僅允許數字與 + - * / ( ) .） */
  function parseSpokenMath(command) {
    let raw = chineseNumeralsToDigits(String(command || ""));
    const spoken = raw
      .replace(/算一下|幫我算|計算一下|計算|算一算|算|是多少|等於多少|等於|多少|請問|幫我/g, " ")
      .replace(/加上|加/g, "+")
      .replace(/減去|減掉|減/g, "-")
      .replace(/乘以|乘上|乘|×|x|X/g, "*")
      .replace(/除以|除去|除|÷/g, "/")
      .replace(/點/g, ".")
      .replace(/（/g, "(")
      .replace(/）/g, ")");
    const formula = spoken.replace(/[^0-9+\-*/().]/g, "");
    const display = spoken
      .replace(/\*/g, "乘")
      .replace(/\//g, "除")
      .replace(/\+/g, "加")
      .replace(/-/g, "減")
      .replace(/[^0-9加减乘除().\s]/g, "")
      .replace(/\s+/g, "")
      .trim();
    return { formula, display: display || formula };
  }

  function safeEvaluateMath(formula) {
    const f = String(formula || "").trim();
    if (!f || !/^[0-9+\-*/().]+$/.test(f)) {
      throw new Error("無效算式");
    }
    if (!/\d/.test(f)) throw new Error("缺少數字");
    // 禁止連續運算子等明顯異常以外，用 Function 隔離作用域（非任意程式碼）
    const result = Function(`"use strict"; return (${f});`)();
    if (typeof result !== "number" || !Number.isFinite(result)) {
      throw new Error("無法計算");
    }
    return result;
  }

  function formatMathResult(n) {
    if (Number.isInteger(n)) return String(n);
    const s = String(Math.round(n * 1e8) / 1e8);
    return s;
  }

  function runMathCommand(command) {
    try {
      const { formula, display } = parseSpokenMath(command);
      if (!formula) {
        speakText("沒有聽清楚算式，請再說一次，例如算二十三乘四十五");
        setStatus("計算失敗：算式為空");
        return;
      }
      const result = safeEvaluateMath(formula);
      const shown = formatMathResult(result);
      const reply = `計算結果：${display || formula}等於${shown}`;
      showSearchPanel(`計算｜${display || formula}`, {
        text: `${reply}\n公式：${formula}`,
        url: "",
      });
      hideSearchFrame();
      speakText(reply);
      setStatus(reply);
      if (els.corePreview) els.corePreview.textContent = reply;
    } catch (err) {
      speakText("算式解析失敗，請換個說法再試一次");
      setStatus(`計算失敗：${err?.message || err}`);
    }
  }

  async function resolveLocationTextForGemini() {
    try {
      const pos = await getDevicePosition();
      const lat = pos.coords.latitude;
      const lng = pos.coords.longitude;
      return `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
    } catch (_) {
      return "未知";
    }
  }

  function clearPendingVisionImage() {
    pendingVisionImage = null;
    if (els.imageInput) els.imageInput.value = "";
    if (els.previewImg) els.previewImg.removeAttribute("src");
    if (els.imagePreviewZone) {
      els.imagePreviewZone.hidden = true;
      els.imagePreviewZone.setAttribute("hidden", "");
    }
    els.uploadImgBtn?.classList.remove("has-image");
  }

  /** 壓縮圖片後轉成 Gemini inlineData（上限約 1280px） */
  function fileToVisionImage(file) {
    return new Promise((resolve, reject) => {
      if (!file || !String(file.type || "").startsWith("image/")) {
        reject(new Error("請選擇圖片檔"));
        return;
      }
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("讀取圖片失敗"));
      reader.onload = () => {
        const dataUrl = String(reader.result || "");
        const img = new Image();
        img.onerror = () => reject(new Error("圖片無法預覽"));
        img.onload = () => {
          const maxSide = 1280;
          let { width, height } = img;
          if (width > maxSide || height > maxSide) {
            const scale = maxSide / Math.max(width, height);
            width = Math.round(width * scale);
            height = Math.round(height * scale);
          }
          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext("2d");
          if (!ctx) {
            reject(new Error("無法處理圖片"));
            return;
          }
          ctx.drawImage(img, 0, 0, width, height);
          const out = canvas.toDataURL("image/jpeg", 0.85);
          const parts = out.split(",");
          const data = parts[1] || "";
          if (!data) {
            reject(new Error("圖片轉換失敗"));
            return;
          }
          resolve({
            mimeType: "image/jpeg",
            data,
            previewUrl: out,
          });
        };
        img.src = dataUrl;
      };
      reader.readAsDataURL(file);
    });
  }

  function bindVisionImageUi() {
    els.uploadImgBtn?.addEventListener("click", () => {
      els.imageInput?.click();
    });
    els.clearImgBtn?.addEventListener("click", () => {
      clearPendingVisionImage();
      setStatus("已清除圖片");
    });
    els.imageInput?.addEventListener("change", async () => {
      const file = els.imageInput?.files?.[0];
      if (!file) return;
      try {
        setStatus("圖片處理中…");
        const vision = await fileToVisionImage(file);
        pendingVisionImage = {
          mimeType: vision.mimeType,
          data: vision.data,
        };
        if (els.previewImg) els.previewImg.src = vision.previewUrl;
        if (els.imagePreviewZone) {
          els.imagePreviewZone.hidden = false;
          els.imagePreviewZone.removeAttribute("hidden");
        }
        els.uploadImgBtn?.classList.add("has-image");
        setStatus("圖片已就緒，請語音或打字提問");
      } catch (err) {
        clearPendingVisionImage();
        setStatus(`圖片失敗：${err?.message || err}`);
      }
    });
  }

  /** @type {MediaRecorder|null} */
  let geminiRecorder = null;
  /** @type {MediaStream|null} */
  let geminiRecStream = null;
  let geminiRecChunks = [];
  let geminiRecording = false;

  function blobToBase64(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const s = String(reader.result || "");
        const i = s.indexOf(",");
        resolve(i >= 0 ? s.slice(i + 1) : s);
      };
      reader.onerror = () => reject(new Error("讀取錄音失敗"));
      reader.readAsDataURL(blob);
    });
  }

  function arrayBufferToBase64(buffer) {
    const bytes = new Uint8Array(buffer);
    let binary = "";
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return btoa(binary);
  }

  /** 將任意錄音解碼後編碼成 WAV（Gemini 官方支援 audio/wav） */
  async function blobToGeminiAudio(blob, mimeHint) {
    const mime = String(mimeHint || blob.type || "").split(";")[0].toLowerCase();
    const geminiNative = [
      "audio/wav",
      "audio/mp3",
      "audio/mpeg",
      "audio/aiff",
      "audio/aac",
      "audio/ogg",
      "audio/flac",
      "audio/mp4",
    ];
    if (geminiNative.includes(mime) && mime !== "audio/webm") {
      return { mimeType: mime === "audio/mpeg" ? "audio/mp3" : mime, data: await blobToBase64(blob) };
    }
    const ab = await blob.arrayBuffer();
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) {
      return { mimeType: mime || "audio/webm", data: await blobToBase64(blob) };
    }
    const ctx = new Ctx();
    try {
      const decoded = await ctx.decodeAudioData(ab.slice(0));
      const wavBuf = encodeWavFromAudioBuffer(decoded);
      return { mimeType: "audio/wav", data: arrayBufferToBase64(wavBuf) };
    } finally {
      try {
        await ctx.close();
      } catch (_) {}
    }
  }

  function encodeWavFromAudioBuffer(audioBuffer) {
    const numChannels = 1;
    const sampleRate = audioBuffer.sampleRate;
    const length = audioBuffer.length;
    const srcChannels = audioBuffer.numberOfChannels;
    const samples = new Float32Array(length);
    for (let i = 0; i < length; i++) {
      let sum = 0;
      for (let c = 0; c < srcChannels; c++) {
        sum += audioBuffer.getChannelData(c)[i];
      }
      samples[i] = sum / srcChannels;
    }
    const dataSize = length * 2;
    const buffer = new ArrayBuffer(44 + dataSize);
    const view = new DataView(buffer);
    const writeStr = (offset, str) => {
      for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
    };
    writeStr(0, "RIFF");
    view.setUint32(4, 36 + dataSize, true);
    writeStr(8, "WAVE");
    writeStr(12, "fmt ");
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, numChannels, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * numChannels * 2, true);
    view.setUint16(32, numChannels * 2, true);
    view.setUint16(34, 16, true);
    writeStr(36, "data");
    view.setUint32(40, dataSize, true);
    let offset = 44;
    for (let i = 0; i < length; i++) {
      const s = Math.max(-1, Math.min(1, samples[i]));
      view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
      offset += 2;
    }
    return buffer;
  }

  function pickRecorderMime() {
    const candidates = [
      "audio/mp4",
      "audio/aac",
      "audio/ogg;codecs=opus",
      "audio/webm;codecs=opus",
      "audio/webm",
    ];
    for (const m of candidates) {
      if (window.MediaRecorder?.isTypeSupported?.(m)) return m;
    }
    return "";
  }

  async function startGeminiVoiceRecord() {
    if (!window.GeminiTagger?.apiKeyPresent?.()) {
      throw new Error("AI 後端未就緒，請先登入");
    }
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      throw new Error("此裝置不支援錄音");
    }
    if (wantListen) stopListen();
    await releaseScreenWakeLock();
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });
    geminiRecStream = stream;
    geminiRecChunks = [];
    const mime = pickRecorderMime();
    geminiRecorder = mime
      ? new MediaRecorder(stream, { mimeType: mime })
      : new MediaRecorder(stream);
    geminiRecorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) geminiRecChunks.push(e.data);
    };
    geminiRecorder.onstop = () => {
      const type = geminiRecorder?.mimeType || mime || "audio/webm";
      const blob = new Blob(geminiRecChunks, { type });
      geminiRecChunks = [];
      if (geminiRecStream) {
        geminiRecStream.getTracks().forEach((t) => t.stop());
        geminiRecStream = null;
      }
      geminiRecorder = null;
      geminiRecording = false;
      updateListenButtons();
      sendRecordingToGemini(blob, type).catch((err) => {
        setStatus(`語音送出失敗：${err?.message || err}`);
      });
    };
    geminiRecorder.start();
    geminiRecording = true;
    await requestScreenWakeLock();
    try {
      if (navigator.vibrate) navigator.vibrate(40);
    } catch (_) {}
    setStatus("錄音中… 說完再點一次麥克風送出給 Gemini");
    setBadge("listening", "錄音中");
    setWakeUi("listening");
    updateListenButtons();
  }

  function stopGeminiVoiceRecord() {
    if (geminiRecorder && geminiRecorder.state !== "inactive") {
      setStatus("小一聽取中（Gemini）…");
      setWakeUi("awake");
      geminiRecorder.stop();
    }
  }

  async function sendRecordingToGemini(blob, mimeType) {
    if (!blob || blob.size < 200) {
      setStatus("錄音太短，請再說一次");
      setWakeUi("idle");
      setBadge("", "就緒");
      return;
    }
    setStatus("錄音上傳後端中…");
    setBadge("listening", "上傳中");
    setWakeUi("awake");
    try {
      const mime = String(mimeType || "audio/webm").split(";")[0] || "audio/webm";
      const locText = await resolveLocationTextForGemini();
      const vision = pendingVisionImage
        ? { mimeType: pendingVisionImage.mimeType, data: pendingVisionImage.data }
        : null;
      const audioPayload = await blobToGeminiAudio(blob, mime);

      // 1. Gemini 翻譯成文字
      setStatus("Gemini 翻譯成文字…");
      setBadge("listening", "轉寫中");
      let transcript = "";
      try {
        transcript = await window.GeminiTagger.transcribe(audioPayload);
      } catch (err) {
        setStatus(`轉寫失敗，改送完整音訊：${err?.message || err}`);
      }
      if (transcript && WakeWord.stripWakePrefix) {
        const core = WakeWord.stripWakePrefix(transcript);
        if (core) transcript = core;
      }

      // 2. 詞庫擴充：命中則直接回答，不進思考包裝
      if (transcript && !vision) {
        const intent = WakeWord.classifyCommand(transcript);
        if (WakeWord.isLexiconDirectIntent?.(intent) || intent.type === "contact_book") {
          await executeCommand(transcript, { force: true });
          setWakeUi("done", transcript);
          return;
        }
      }

      // 3. 未命中：思考包裝 + 附上音訊後送出
      setStatus("後端詢問 Gemini 中…");
      setBadge("listening", "思考中");
      showAiThinking();
      let result;
      try {
        const prompt = transcript
          ? `【語音轉寫｜請依音訊核對後回答】\n${transcript}`
          : "請仔細聆聽這段語音，自動忽略雜音、糾正錯字，依系統指令輸出 ACTION 與口語回覆。";
        result = await window.GeminiTagger.assist(prompt, locText, {
          audio: audioPayload,
          image: vision,
        });
      } finally {
        hideAiThinking();
      }
      if (vision) clearPendingVisionImage();
      await applyGeminiAssistResult(
        result,
        transcript || result.speak || "語音指令",
        {
          hadVision: Boolean(vision),
          fromAudio: true,
        }
      );
      setWakeUi("done", result.speak || transcript || "");
    } catch (err) {
      setStatus(`語音理解失敗：${err?.message || err}`);
      setBadge("", "就緒");
      setWakeUi("idle");
      notifyNativeAudioFocus(false);
      appendChatBubble(
        "assistant",
        `抱歉，小一大腦連線失敗：${err?.message || "請檢查網路後再說一次"}`
      );
    }
  }

  /** 套用 Gemini ACTION／口語回覆（文字或語音共用） */
  async function applyGeminiAssistResult(result, commandLabel, meta = {}) {
    const actions = result.actions || [];
    turnKind =
      WakeWord.judgeFromActions?.(actions, commandLabel) || "answer";
    let speak = String(result.speak || "").trim();
    // 前端兜底：禁止「收到＋覆讀問題」
    if (/^收到[，,!！]/.test(speak)) {
      const stripped = speak.replace(/^收到[，,!！]\s*/, "").trim();
      const cmdFlat = String(commandLabel || "").replace(/\s+/g, "");
      const stripFlat = stripped.replace(/\s+/g, "");
      if (
        stripped &&
        (cmdFlat.includes(stripFlat.slice(0, 12)) ||
          stripFlat.includes(cmdFlat.slice(0, 12)))
      ) {
        speak = meta.fromText
          ? "好的，我正在組織內容，請再傳送一次或換個說法。"
          : "好的，我來想想…請稍等，或再說一次你的問題。";
      } else if (stripped.length > 8) {
        speak = stripped;
      } else {
        speak = "好的，請再說一次你的問題。";
      }
    }
    const command = String(commandLabel || speak || "").trim();

    writeTagged(
      AutoTag.withTimeline(
        `[🧠 Gemini｜${actions.map((a) => a.type).join(",") || "對話"}${
          meta.hadVision ? "｜看圖" : ""
        }${meta.fromAudio ? "｜語音" : ""}] ${command}`,
        {
          sessionStartAt: tagState.sessionStartAt,
          lineIndex: tagState.lineIndex++,
        }
      )
    );
    if (meta.fromAudio) {
      const heard = String(commandLabel || "").trim();
      appendChatBubble(
        "user",
        heard && heard !== "語音指令" ? `🎙 ${heard}` : "🎙 （語音訊息）"
      );
    }

    let handled = false;
    for (const action of actions) {
      const value = String(action.value || "").trim();
      if (!value) continue;
      if (action.type === "NAV") {
        handled = true;
        await runNavigate(value, "driving");
      } else if (action.type === "SEARCH") {
        handled = true;
        if (/附近|周邊|在地/.test(command) || /附近|周邊/.test(value)) {
          const target = value
            .replace(/附近|周邊|在地/g, " ")
            .replace(/\s+/g, " ")
            .trim();
          await runNearbySearch(target || value);
        } else {
          openGoogleSearch(value, { speak: false });
        }
      } else if (action.type === "MATH") {
        handled = true;
        showSearchPanel(`計算｜Gemini`, {
          text: `${value}\n${speak}`,
          url: "",
        });
        hideSearchFrame();
      } else if (action.type === "WEATHER") {
        handled = true;
        const looksLikeCoords = Boolean(parseLatLngPlace(value));
        const dayHint = /後天/.test(String(command || ""))
          ? "後天"
          : /明天|明日/.test(String(command || ""))
            ? "明天"
            : "";
        const route =
          looksLikeCoords ||
          /^gps$/i.test(value) ||
          /目前|這裡|定位/.test(value)
            ? "gps"
            : "place";
        const weatherQuery =
          route === "gps"
            ? dayHint
              ? `${dayHint}天氣`
              : "查天氣"
            : `${value}${dayHint}天氣`;
        await runWeatherQuery(weatherQuery);
      } else if (action.type === "YOUTUBE") {
        handled = true;
        openYoutubeLuckyPlay(value, { speak: false });
      } else if (action.type === "CONTACTBOOK") {
        handled = true;
        await runContactBook({ speak: true });
      } else if (action.type === "CLIPPULSE") {
        handled = true;
        await runClipPulse({ speak: true });
      } else if (action.type === "STUDYPLAN") {
        handled = true;
        await runStudyPlan({ speak: true });
      }
    }

    if (speak) {
      const skipSpeak = actions.some(
        (a) =>
          a.type === "NAV" ||
          a.type === "WEATHER" ||
          (a.type === "SEARCH" &&
            (/附近|周邊|在地/.test(command) || /附近|周邊/.test(a.value || ""))) ||
          a.type === "CONTACTBOOK" ||
          a.type === "CLIPPULSE" ||
          a.type === "STUDYPLAN"
      );
      // 有走語音（含錄音／喚醒聽寫）就念出；純打字不念
      const shouldSpeak = !meta.fromText;
      if (!skipSpeak && shouldSpeak) {
        speakText(speak);
      } else {
        speakText(speak, null, { silent: true });
        setTimeout(() => notifyNativeAudioFocus(false), 1200);
      }
      setStatus(speak);
    } else if (!handled) {
      speakText("好的");
      setStatus("已處理");
    } else {
      setStatus("已執行");
      setTimeout(() => notifyNativeAudioFocus(false), 1200);
    }
    setBadge("", "就緒");
    refreshHeroVisibility();
  }

  /** Gemini 小一大腦：糾錯＋ACTION＋語音回覆；失敗時拋錯改走本機 */
  async function executeViaGemini(command, meta = {}) {
    const fromText = Boolean(meta.fromText);
    setStatus(
      pendingVisionImage
        ? "小一看圖思考中…"
        : fromText
          ? "小一思考中…"
          : "小一思考中（Gemini）…"
    );
    showAiThinking();
    try {
      const locText = await resolveLocationTextForGemini();
      const vision = pendingVisionImage
        ? { mimeType: pendingVisionImage.mimeType, data: pendingVisionImage.data }
        : null;
      // 打字：明示無需喚醒詞，直接答
      const prompt = fromText
        ? `【文字對話｜無需喚醒詞｜請直接回答】\n${command}`
        : command;
      const audio = meta.audio || null;
      const result = await window.GeminiTagger.assist(prompt, locText, {
        image: vision,
        audio,
      });
      if (vision) clearPendingVisionImage();
      await applyGeminiAssistResult(result, command, {
        hadVision: Boolean(vision),
        fromText,
        fromAudio: Boolean(audio?.data) || (!fromText && Boolean(meta.fromAudio)),
      });
    } finally {
      hideAiThinking();
    }
  }

  function selfIntroReply() {
    return (
      "我叫小一，是你的好朋友。我可以幫你查天氣、導航到想去的地方、算數學，" +
      "也可以播放音樂和影片，還能用語音或打字跟你聊天喔！"
    );
  }

  async function executeCommandLocal(command) {
    const intent = WakeWord.classifyCommand(command);

    if (intent.type === "self_intro") {
      const reply = selfIntroReply();
      speakText(reply);
      setStatus("已自我介紹");
      return;
    }

    // ②「小一小一，你好」或喚醒後再說「你好」→ 也回「你好」
    if (intent.type === "greeting") {
      const raw = WakeWord.stripWakePrefix
        ? WakeWord.stripWakePrefix(intent.detail || command)
        : String(intent.detail || command || "").replace(/\s+/g, "");
      const name = currentUserLabel();
      const withName = (plain) =>
        name && name !== "你好" ? `${name}，${plain}` : plain;
      let reply = withName("在！有何吩咐？");
      if (/早安/i.test(raw)) reply = withName("早安");
      else if (/午安/i.test(raw)) reply = withName("午安");
      else if (/晚安/i.test(raw)) reply = withName("晚安");
      else if (/您好/.test(raw)) reply = withName("您好");
      else if (/哈囉/i.test(raw)) reply = withName("哈囉");
      else if (/嗨|hello|hi/i.test(raw)) reply = withName("嗨");
      else if (/你好/.test(raw)) reply = withName("你好");
      speakText(reply);
      setStatus(`已回覆：${reply}`);
      return;
    }

    if (intent.type === "math") {
      runMathCommand(intent.detail || command);
      return;
    }

    if (intent.type === "navigate") {
      beginNavigateConfirm(intent.detail, intent.travelMode || "driving");
      return;
    }

    if (intent.type === "nearby_search") {
      await runNearbySearch(intent.detail);
      return;
    }

    if (intent.type === "contact_book") {
      await runContactBook();
      return;
    }

    if (intent.type === "clip_pulse") {
      await runClipPulse();
      return;
    }

    if (intent.type === "study_plan") {
      await runStudyPlan();
      return;
    }

    if (intent.type === "youtube") {
      openYoutubeLuckyPlay(intent.detail);
      return;
    }

    if (intent.type === "google_search") {
      openGoogleSearch(intent.detail);
      return;
    }

    if (intent.type === "search") {
      if (isWeatherQuery(intent.detail)) {
        await runWeatherQuery(intent.detail);
      } else {
        openGoogleSearch(intent.detail);
      }
      return;
    }

    if (intent.type === "message") {
      speakText("好的，請在畫面確認要傳送的訊息內容");
      return;
    }

    if (intent.type === "clear") {
      clearChat();
      speakText("已清空");
      return;
    }

    if (intent.type === "speak") {
      const body = AutoTag.stripTagsForSpeech(els.text.value);
      speakText(body || "目前沒有可朗讀的內容");
      return;
    }

    // 禁止鸚鵡學舌「收到，…」；一般問答應走 Gemini
    speakText("好的，讓我想想…");
  }

  /** 防重複：同一指令短時間只執行一次（喚醒／原生／拼圖雙觸發） */
  let lastCommandKey = "";
  let lastCommandAt = 0;
  let commandInFlight = false;
  function shouldSkipDuplicateCommand(command) {
    const key = String(command || "")
      .replace(/\s+/g, "")
      .slice(0, 100);
    const now = Date.now();
    if (!key) return true;
    if (commandInFlight && key === lastCommandKey && now - lastCommandAt < 4000) {
      return true;
    }
    if (key === lastCommandKey && now - lastCommandAt < 2200) {
      return true;
    }
    lastCommandKey = key;
    lastCommandAt = now;
    return false;
  }

  async function executeCommand(command, options = {}) {
    const prevSilent = silentChat;
    if (options.silent) silentChat = true;
    try {
      if (shouldSkipDuplicateCommand(command) && !options.force) {
        setStatus("已忽略重複指令");
        return;
      }
      commandInFlight = true;
      const hasVision = Boolean(pendingVisionImage?.data);
      const intent = WakeWord.classifyCommand(command);
      turnKind = WakeWord.judgeUtteranceKind?.(command, intent) || "answer";
      const line = `[🎯 指令｜${intent.label}${hasVision ? "｜看圖" : ""}] ${command}`;
      const tagged = AutoTag.withTimeline(line, {
        sessionStartAt: tagState.sessionStartAt,
        lineIndex: tagState.lineIndex++,
      });
      writeTagged(tagged);
      appendChatBubble(
        "user",
        hasVision ? `🖼 ${command}` : command
      );
      setWakeUi("done", command);
      setStatus(
        options.silent
          ? `文字對話：『${command}』`
          : `已擷取核心命令：『${command}』`
      );

      const fromText = Boolean(options.silent || options.fromText);

      // 有附圖時一律走 Gemini 看圖（自我介紹等也不擋）
      if (hasVision && window.GeminiTagger?.apiKeyPresent?.()) {
        try {
          await executeViaGemini(command, { fromText });
          return;
        } catch (err) {
          setStatus(`看圖失敗：${err?.message || err}`);
          return;
        }
      }

      // 打字對話：一般問答直接送 Gemini（不必先說小一小一／你好）
      // 僅清空／純打招呼走本機；其餘（含寫小說、問答、搜尋意圖）優先 Gemini
      if (fromText) {
        if (intent.type === "clear") {
          await executeCommandLocal(command);
          return;
        }
        if (intent.type === "greeting") {
          await executeCommandLocal(command);
          return;
        }
        if (intent.type === "contact_book") {
          await executeCommandLocal(command);
          return;
        }
        if (intent.type === "clip_pulse") {
          await executeCommandLocal(command);
          return;
        }
        if (intent.type === "study_plan") {
          await executeCommandLocal(command);
          return;
        }
        if (intent.type === "speak") {
          appendChatBubble("assistant", "文字模式中可直接輸入問題，我會用文字回覆。");
          setStatus("文字模式不朗讀");
          return;
        }
        if (window.GeminiTagger?.apiKeyPresent?.()) {
          try {
            await executeViaGemini(command, { fromText: true });
            return;
          } catch (err) {
            const msg = String(err?.message || err);
            setStatus(`小一失敗：${msg}`);
            appendChatBubble("assistant", `抱歉：${msg}`);
            if (isSessionExpiredMsg(msg)) forceRelogin(msg);
            return;
          }
        }
        await executeCommandLocal(command);
        return;
      }

      // 語音：詞庫命中 → 直接回答；未命中才思考包裝（無錄音則不附音訊，仍朗讀）
      if (WakeWord.isLexiconDirectIntent?.(intent) || intent.type === "contact_book") {
        await executeCommandLocal(command);
        return;
      }

      // 其餘語音：思考包裝送 Gemini（有音訊則附上）
      if (window.GeminiTagger?.apiKeyPresent?.()) {
        try {
          await executeViaGemini(command, {
            fromText: false,
            fromAudio: Boolean(options.audio?.data),
            audio: options.audio || null,
          });
          return;
        } catch (err) {
          const msg = String(err?.message || err);
          setStatus(`Gemini 失敗：${msg}`);
          if (isSessionExpiredMsg(msg)) {
            speakText("登入已失效，請重新登入後再試。");
            forceRelogin(msg);
          } else {
            speakText("抱歉，我剛剛沒想好，請再說一次。");
          }
          return;
        }
      }

      await executeCommandLocal(command);
    } finally {
      commandInFlight = false;
      silentChat = prevSilent;
    }
  }

  function onWakeTimeout() {
    setWakeUi("listening");
    setBadge("listening", "喚醒監聽");
    setStatus("等待逾時，已回到待命。請再說「小一小一」。");
    els.interim.textContent = "";
  }

  /** 舊路徑相容：片段已改由 onSpeechPuzzleResult 拼圖後再處理 */
  function handleWakeResult(result) {
    if (!result?.[0]?.transcript) return;
    if (!result.isFinal) {
      els.interim.textContent = `聽取中：${result[0].transcript}`;
      return;
    }
    processAssembledWakeSpeech(result[0].transcript);
  }

  function waitVoices() {
    if (!synth?.getVoices) return Promise.resolve([]);
    const list = synth.getVoices() || [];
    if (list.length) return Promise.resolve(list);
    return new Promise((resolve) => {
      const done = () => resolve(synth.getVoices() || []);
      try {
        synth.addEventListener("voiceschanged", done, { once: true });
      } catch (_) {}
      setTimeout(done, 1200);
    });
  }

  const VOICE_PREF_KEY = "voice_studio_preferred_voice_uri";
  const VOICE_USER_PICK_KEY = "voice_studio_voice_user_picked";

  function isTaiwanMandarinVoice(voice) {
    const lang = String(voice?.lang || "")
      .toLowerCase()
      .replace("_", "-");
    if (lang === "zh-tw") return true;
    const name = voice?.name || "";
    return /國語/.test(name) && /台灣|臺灣|Taiwan/i.test(name);
  }

  function userLockedTaiwanVoice(voices) {
    if (localStorage.getItem(VOICE_USER_PICK_KEY) !== "1") return null;
    const saved = localStorage.getItem(VOICE_PREF_KEY) || "";
    const voice = voices.find((v) => v.voiceURI === saved);
    return voice && isTaiwanMandarinVoice(voice) ? voice : null;
  }

  /** 優先：Google 國語（台灣）zh-TW */
  function isGoogleTaiwanMandarin(voice) {
    const name = voice?.name || "";
    const lang = (voice?.lang || "").toLowerCase();
    const isZhTw = lang === "zh-tw" || lang === "zh_tw";
    const isGoogle = /Google/i.test(name);
    const isGuoyuTw =
      /國語/.test(name) && /台灣|臺灣|Taiwan/i.test(name);
    const isGoogleZhTwName = isGoogle && (/國語/.test(name) || isZhTw);
    return (isGoogle && isGuoyuTw) || (isGoogleZhTwName && isZhTw);
  }

  function findDefaultTaiwanVoice(voices) {
    return (
      voices.find((v) => isGoogleTaiwanMandarin(v)) ||
      voices.find(
        (v) =>
          /Google/i.test(v.name || "") &&
          /zh-TW|zh_TW/i.test(v.lang || "")
      ) ||
      voices.find((v) => /zh-TW|zh_TW/i.test(v.lang || "")) ||
      null
    );
  }

  function scoreVoiceForLang(v, lang) {
    let score = 0;
    const name = v.name || "";
    const vLang = v.lang || "";
    if (isGoogleTaiwanMandarin(v) && (lang === "zh-TW" || !lang)) score += 120;
    if (vLang === lang) score += 40;
    else if (vLang.toLowerCase().startsWith(String(lang || "").split("-")[0]))
      score += 20;
    if (/Google/i.test(name)) score += 25;
    if (/國語/.test(name) && /台灣|臺灣|Taiwan/i.test(name)) score += 40;
    if (/Microsoft|Natural|Neural/i.test(name)) score += 10;
    if (/Hanhan|Mei-Jia|HsiaoChen|YunJhe|HsiaoYu/i.test(name)) score += 12;
    return score;
  }

  async function loadVoices() {
    const voices = await waitVoices();
    const saved = localStorage.getItem(VOICE_PREF_KEY) || "";
    const current = els.voice.value || saved;
    els.voice.innerHTML = '<option value="">自動挑選（偏好 Google 國語台灣）</option>';
    voices
      .slice()
      .sort((a, b) => {
        const da = isGoogleTaiwanMandarin(a) ? 0 : 1;
        const db = isGoogleTaiwanMandarin(b) ? 0 : 1;
        if (da !== db) return da - db;
        return a.lang.localeCompare(b.lang) || a.name.localeCompare(b.name);
      })
      .forEach((v) => {
        const opt = document.createElement("option");
        opt.value = v.voiceURI;
        const mark = isGoogleTaiwanMandarin(v) ? " ★預設" : "";
        opt.textContent = `${v.name} (${v.lang})${mark}`;
        els.voice.appendChild(opt);
      });

    const preferred = findDefaultTaiwanVoice(voices);
    const wantTaiwan = (els.lang.value || "zh-TW") === "zh-TW";
    const locked = userLockedTaiwanVoice(voices);
    if (wantTaiwan && locked) {
      els.voice.value = locked.voiceURI;
    } else if (wantTaiwan && preferred) {
      els.voice.value = preferred.voiceURI;
      localStorage.setItem(VOICE_PREF_KEY, preferred.voiceURI);
      localStorage.removeItem(VOICE_USER_PICK_KEY);
    } else if (current && [...els.voice.options].some((o) => o.value === current)) {
      els.voice.value = current;
    } else if (preferred) {
      els.voice.value = preferred.voiceURI;
      localStorage.setItem(VOICE_PREF_KEY, preferred.voiceURI);
    }
  }

  function pickVoice(lang) {
    const voices = synth?.getVoices?.() || [];
    if (!voices.length) return null;
    const wantTaiwan = !lang || lang === "zh-TW";
    if (wantTaiwan) {
      const locked = userLockedTaiwanVoice(voices);
      if (locked) return locked;
      const preferred = findDefaultTaiwanVoice(voices);
      if (preferred) return preferred;
    }
    if (els.voice.value) {
      const exact = voices.find((v) => v.voiceURI === els.voice.value);
      if (exact) return exact;
    }
    const preferred = findDefaultTaiwanVoice(voices);
    if (preferred && wantTaiwan) return preferred;
    const scored = voices
      .map((v) => ({ v, score: scoreVoiceForLang(v, lang) }))
      .sort((a, b) => b.score - a.score);
    return scored[0]?.v || null;
  }

  function updateListenButtons() {
    const wakeOn =
      geminiRecording ||
      (listenMode === "wake" && (wantListen || listening));
    const dictOn = listenMode === "dictation" && (wantListen || listening);
    const handsOn = listenMode === "handsfree" && (wantListen || listening);
    if (els.btnWake) {
      els.btnWake.classList.toggle("active", wakeOn);
      if (window.GeminiTagger?.apiKeyPresent?.()) {
        els.btnWake.title = geminiRecording
          ? "停止錄音並送出給 Gemini"
          : "按一下開始錄音，再說完按一下送出";
      } else {
        els.btnWake.title = wakeOn ? "停止喚醒監聽" : "啟動喚醒監聽";
      }
    }
    if (els.btnHandsfree) {
      els.btnHandsfree.classList.toggle("active", handsOn);
      els.btnHandsfree.title = handsOn
        ? "停止對話模式"
        : `對話：說完安靜 ${HANDSFREE_SILENCE_SEC} 秒自動送出，可打斷小一`;
    }
    if (els.btnListen) {
      els.btnListen.textContent = dictOn ? "停止聽寫" : "一般聽寫";
      els.btnListen.classList.toggle("active", dictOn);
    }
  }

  function createRecognition(generation) {
    if (!SpeechRecognition) return null;
    const rec = new SpeechRecognition();
    rec.lang = els.lang.value || "zh-TW";
    rec.continuous = true;
    rec.interimResults = true;
    rec._generation = generation;

    rec.onstart = () => {
      if (generation !== listenGeneration) return;
      listening = true;
      if (listenMode === "wake") {
        setBadge("listening", "喚醒監聽");
        setWakeUi(wakeSession.isAwake ? "awake" : "listening");
        setStatus(
          screenWakeLock
            ? "常亮守護中：隨時喊「小一小一」或「你好」（請保持畫面開啟）"
            : "喚醒監聽中：請說「小一小一」或「你好」"
        );
      } else if (listenMode === "handsfree") {
        setBadge("listening", "對話中");
        setStatus(`對話模式：直接說話，安靜約 ${HANDSFREE_SILENCE_SEC} 秒後自動送出。可打斷小一。`);
      } else {
        setBadge("listening", "聽寫中");
        setStatus("一般聽寫中；停頓約 1 秒後自動加標籤");
      }
      updateListenButtons();
    };

    rec.onresult = (event) => {
      if (generation !== listenGeneration) return;
      // 手機 isFinal 過敏感：一律走拼圖快取，靜音後再執行
      onSpeechPuzzleResult(event);
    };

    rec.onerror = (event) => {
      if (generation !== listenGeneration) return;
      const err = event.error || "unknown";
      if (err === "not-allowed") {
        setStatus(
          isMobileOrTwa()
            ? "無法使用麥克風：請到系統設定開啟此 App 的麥克風權限，並允許網站使用麥克風"
            : "無法使用麥克風，請允許權限後重試"
        );
        wantListen = false;
      } else if (err === "audio-capture") {
        setStatus("找不到可用麥克風，或麥克風正被其他 App 占用");
        wantListen = false;
      } else if (err === "network") {
        setStatus("語音辨識需要網路連線（使用 Google 語音服務），請確認已連上網");
      } else if (err === "no-speech") {
        setStatus(
          listenMode === "wake"
            ? "尚未聽到語音，持續等待「小一小一」…"
            : listenMode === "handsfree"
              ? `還沒聽到話，繼續聽；說完請安靜約 ${HANDSFREE_SILENCE_SEC} 秒`
              : "沒有偵測到語音，繼續聆聽中…"
        );
      } else if (err !== "aborted") {
        setStatus(`語音辨識錯誤：${err}`);
      }
    };

    rec.onend = () => {
      if (generation !== listenGeneration) {
        return;
      }
      listening = false;
      const skipRestart = ignoreEndOnce || ttsPausedListen;
      if (ignoreEndOnce) ignoreEndOnce = false;
      updateListenButtons();
      if (listenMode === "dictation" && !finalTranscriptCache) {
        AutoTag.flushBuffer(tagState, onFlushRaw);
      }
      // 辨識重啟時若拼圖尚有內容，保留給靜音計時器送出；勿立刻清空
      if (!finalTranscriptCache) {
        els.interim.textContent = "";
      }
      if (wantListen && !skipRestart) {
        const restartDelay = isMobileOrTwa() ? 120 : 350;
        setTimeout(() => {
          if (wantListen && generation === listenGeneration) {
            startListen(listenMode, true);
          }
        }, restartDelay);
      } else if (!wantListen) {
        refreshAiStatus();
        setBadge("", "就緒");
        setWakeUi("idle");
        setStatus(
          listenMode === "wake"
            ? "喚醒監聽已結束"
            : listenMode === "handsfree"
              ? "對話模式已結束"
              : "聽寫已結束"
        );
      }
    };

    return rec;
  }

  function stopVolumeMeter() {
    if (micMeterRaf) {
      cancelAnimationFrame(micMeterRaf);
      micMeterRaf = null;
    }
    if (els.micLevelFill) els.micLevelFill.style.transform = "scaleX(0)";
    if (els.micMeterHint) els.micMeterHint.textContent = "安靜";
  }

  function startVolumeMeter(stream) {
    stopVolumeMeter();
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      if (!micAudioCtx || micAudioCtx.state === "closed") {
        micAudioCtx = new Ctx();
      }
      if (micAudioCtx.state === "suspended") micAudioCtx.resume().catch(() => {});
      const source = micAudioCtx.createMediaStreamSource(stream);
      micAnalyser = micAudioCtx.createAnalyser();
      micAnalyser.fftSize = 256;
      source.connect(micAnalyser);
      const data = new Uint8Array(micAnalyser.frequencyBinCount);
      const tick = () => {
        if (!micAnalyser || !wantListen) {
          stopVolumeMeter();
          return;
        }
        micAnalyser.getByteFrequencyData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) sum += data[i];
        const level = Math.min(1, (sum / data.length / 255) * 2.4);
        if (els.micLevelFill) {
          els.micLevelFill.style.transform = `scaleX(${level})`;
        }
        if (els.micMeterHint) {
          els.micMeterHint.textContent = micClassLabel(classifyMicLevel(level));
        }
        tickHandsfreeVad(level);
        micMeterRaf = requestAnimationFrame(tick);
      };
      micMeterRaf = requestAnimationFrame(tick);
    } catch (_) {
      /* 音量條失敗不影響辨識 */
    }
  }

  /** 本檔為手機版：一律走手機麥克風／靜音策略 */
  function isMobileOrTwa() {
    return PLATFORM === "mobile";
  }

  /**
   * 聽寫／喚醒：手機短暫授權後釋放麥克風給 SpeechRecognition。
   * 對話模式：保持音量條，才能判斷安靜／雜訊／要聽的聲音，避免錄到自己的喇叭。
   */
  async function ensureOptimizedMic() {
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error("瀏覽器不支援麥克風，請用 Chrome 開啟");
    }

    if (isMobileOrTwa()) {
      releaseOptimizedMic();
      const probe = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      probe.getTracks().forEach((t) => t.stop());
      if (els.micMeterHint) {
        els.micMeterHint.textContent = "麥克風已授權（語音辨識專用）";
      }
      if (els.micLevelFill) {
        els.micLevelFill.style.transform = "scaleX(0)";
      }
      setStatus("麥克風已就緒，可開始說話");
      return null;
    }

    if (micStream && micStream.active) {
      startVolumeMeter(micStream);
      return micStream;
    }
    micStream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });
    startVolumeMeter(micStream);
    setStatus("降噪麥克風已就緒");
    return micStream;
  }

  function releaseOptimizedMic() {
    stopVolumeMeter();
    if (micStream) {
      micStream.getTracks().forEach((t) => t.stop());
      micStream = null;
    }
    if (micAudioCtx && micAudioCtx.state !== "closed") {
      micAudioCtx.close().catch(() => {});
      micAudioCtx = null;
    }
    micAnalyser = null;
  }

  /** 指令太短／像雜音 → 請使用者重講 */
  function isUnclearCommand(command) {
    const c = String(command || "").trim();
    if (!c) return true;
    if (c.length < 2) return true;
    if (/^[啊嗯呃喔哦欸誒呵]+$/.test(c)) return true;
    return false;
  }

  function askPleaseRepeat() {
    const name = currentUserLabel();
    const prefix = name && name !== "你好" ? `${name}，` : "";
    speakText(`${prefix}在！請問您說什麼？我剛剛沒有聽清楚。`);
    setStatus("沒聽清楚，請再說一次指令");
  }

  async function startListen(mode = "dictation", isRestart = false) {
    if (
      document.body.classList.contains("auth-locked") &&
      window.XiaoYiAuth?.requireLogin?.()
    ) {
      setStatus("請先登入以啟用語音助理");
      return;
    }
    if (!SpeechRecognition) {
      setStatus("此瀏覽器不支援 SpeechRecognition，請用 Chrome 或 Edge");
      return;
    }
    listenMode = mode;
    wantListen = true;
    const startSeq = ++listenStartSeq;
    if (!isRestart) AutoTag.resetSession(tagState);

    try {
      await ensureOptimizedMic();
    } catch (err) {
      if (startSeq === listenStartSeq) wantListen = false;
      setStatus(`無法優化／開啟麥克風：${err?.message || err}`);
      updateListenButtons();
      return;
    }
    if (startSeq !== listenStartSeq || !wantListen) {
      updateListenButtons();
      return;
    }

    // 喚醒／對話：鎖定螢幕常亮，避免 Android 休眠切斷麥克風
    if (mode === "wake" || mode === "handsfree") {
      const locked = await requestScreenWakeLock();
      if (startSeq !== listenStartSeq || !wantListen) {
        updateListenButtons();
        return;
      }
      if (!isRestart && !locked) {
        setStatus("無法鎖定螢幕常亮，請保持畫面開啟並勿鎖屏");
      }
    } else {
      await releaseScreenWakeLock();
      if (startSeq !== listenStartSeq || !wantListen) {
        updateListenButtons();
        return;
      }
    }

    // 先清除再綁定：銷毀舊辨識器，避免後台重進造成雙重監聽
    if (recognition) {
      ignoreEndOnce = true;
      listenGeneration += 1;
      try {
        recognition.onstart = null;
        recognition.onend = null;
        recognition.onresult = null;
        recognition.onerror = null;
        recognition.stop();
      } catch (_) {}
      try {
        recognition.abort?.();
      } catch (_) {}
      recognition = null;
    }

    const generation = ++listenGeneration;
    recognition = createRecognition(generation);
    try {
      recognition.start();
      if (!isRestart) {
        setStatus(
          mode === "wake"
            ? screenWakeLock
              ? "常亮守護中：隨時喊「小一小一」或「你好」（請保持 App 畫面開啟）"
              : "監聽中：請說「小一小一」或「你好」（建議保持畫面開啟）"
            : mode === "handsfree"
              ? `對話模式已開：直接說話，安靜約 ${HANDSFREE_SILENCE_SEC} 秒後自動送出`
              : "降噪聽寫中…"
        );
        if (mode === "wake" || mode === "handsfree") setWakeUi("listening");
      }
    } catch (err) {
      setStatus(`無法啟動：${err.message || err}`);
      wantListen = false;
      releaseScreenWakeLock();
      updateListenButtons();
    }
  }

  function endedListenStatus_(mode) {
    if (mode === "wake") return "喚醒監聽已結束";
    if (mode === "handsfree") return "對話模式已結束";
    return "聽寫已結束";
  }

  function isListenActive(mode) {
    return listenMode === mode && (wantListen || listening);
  }

  function toggleListen(mode) {
    if (isListenActive(mode)) {
      stopListen();
      return;
    }
    startListen(mode);
  }

  function stopListen() {
    const wasMode = listenMode;
    const wasOn = wantListen || listening;
    wantListen = false;
    listening = false;
    handsfreeSending = false;
    listenStartSeq += 1;
    ttsPausedListen = false;
    stopBargeVad_();
    clearSpeechPuzzle();
    clearPendingWokeWait();
    WakeWord.sleep(wakeSession);
    releaseScreenWakeLock();
    if (geminiRecording && geminiRecorder) {
      try {
        geminiRecorder.onstop = null;
        if (geminiRecorder.state !== "inactive") geminiRecorder.stop();
      } catch (_) {}
      geminiRecorder = null;
      geminiRecording = false;
      if (geminiRecStream) {
        geminiRecStream.getTracks().forEach((t) => t.stop());
        geminiRecStream = null;
      }
      geminiRecChunks = [];
    }
    if (recognition) {
      ignoreEndOnce = true;
      listenGeneration += 1;
      try {
        recognition.stop();
      } catch (_) {}
      recognition = null;
    }
    if (listenMode === "dictation") {
      AutoTag.flushBuffer(tagState, onFlushRaw);
    }
    releaseOptimizedMic();
    updateListenButtons();
    setWakeUi("idle");
    setBadge("", "就緒");
    if (wasOn) setStatus(endedListenStatus_(wasMode));
  }

  /** 打字對話時停止喚醒監聽，避免搶麥／誤觸 */
  function pauseWakeForTyping(reason = "打字對話中，已暫停喚醒監聽") {
    if (wantListen || listening || recognition) {
      stopListen();
      setStatus(reason);
    } else {
      setWakeUi("idle");
    }
  }

  function speak() {
    const raw = els.text.value.trim();
    if (!raw) {
      setStatus("請先聽寫或貼上文字再朗讀");
      return;
    }
    const text = AutoTag.stripTagsForSpeech(raw);
    if (!text) {
      setStatus("沒有可朗讀的正文");
      return;
    }
    stopListen();
    setBadge("speaking", "朗讀中");
    speakText(text, () => {
      setBadge("", "就緒");
      setStatus("朗讀完成");
    });
  }

  function stopAll() {
    wantListen = false;
    stopListen();
    stopSpeaking("已全部停止");
  }

  els.rate.addEventListener("input", () => {
    els.rateValue.textContent = formatRate(els.rate.value);
  });

  els.lang.addEventListener("change", () => {
    if (els.lang.value === "zh-TW") {
      const preferred = findDefaultTaiwanVoice(synth.getVoices());
      if (preferred) {
        els.voice.value = preferred.voiceURI;
        localStorage.setItem(VOICE_PREF_KEY, preferred.voiceURI);
      }
    }
    if (listening) {
      const mode = listenMode;
      stopListen();
      startListen(mode, true);
    }
  });

  els.voice.addEventListener("change", () => {
    if (!els.voice.value) {
      localStorage.removeItem(VOICE_PREF_KEY);
      localStorage.removeItem(VOICE_USER_PICK_KEY);
      return;
    }
    localStorage.setItem(VOICE_PREF_KEY, els.voice.value);
    const chosen = (synth?.getVoices?.() || []).find(
      (v) => v.voiceURI === els.voice.value
    );
    if (chosen && isGoogleTaiwanMandarin(chosen)) {
      localStorage.removeItem(VOICE_USER_PICK_KEY);
    } else if (chosen && isTaiwanMandarinVoice(chosen)) {
      localStorage.setItem(VOICE_USER_PICK_KEY, "1");
    } else {
      localStorage.removeItem(VOICE_USER_PICK_KEY);
    }
  });

  els.btnHandsfree?.addEventListener("click", () => {
    if (geminiRecording) {
      stopGeminiVoiceRecord();
    }
    toggleListen("handsfree");
  });

  els.btnWake.addEventListener("click", () => {
    // 畫面麥克風＝語音功能，不依賴「語音助理」後台權限
    if (window.GeminiTagger?.apiKeyPresent?.()) {
      if (geminiRecording) {
        stopGeminiVoiceRecord();
        return;
      }
      startGeminiVoiceRecord().catch((err) => {
        setStatus(`無法錄音：${err?.message || err}`);
        setBadge("", "就緒");
      });
      return;
    }
    toggleListen("wake");
  });

  // 回到前景時：若仍在喚醒監聽，重新申請螢幕常亮（系統可能已釋放）
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible") return;
    if (wantListen && (listenMode === "wake" || listenMode === "handsfree")) {
      requestScreenWakeLock();
    }
  });

  els.btnListen.addEventListener("click", () => {
    toggleListen("dictation");
  });

  els.voiceAssistantToggle?.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopPropagation();
    const el = els.voiceAssistantToggle;
    const nowOn = el?.getAttribute("aria-checked") === "true";
    setVoiceAssistantEnabled(!nowOn);
  });

  function paintWatchBle(state) {
    const on = !!(state && state.connected);
    if (els.btnWatchConnect) {
      els.btnWatchConnect.textContent = on ? "中斷" : "連接";
    }
    if (els.watchBleHint) {
      els.watchBleHint.textContent = on
        ? `已連上 ${state.name || "手錶"}。語音串流之後再接。`
        : window.XiaoYiWatch && !window.XiaoYiWatch.supported()
          ? "此環境還沒有網頁藍牙。之後用 Android 安裝小一再連。"
          : "之後用這支手機連 T-Watch。請先在錶上打開藍牙，再按連接。";
    }
  }
  if (window.XiaoYiWatch) {
    window.XiaoYiWatch.onChange(paintWatchBle);
    paintWatchBle({ connected: window.XiaoYiWatch.isConnected() });
  }
  els.btnWatchConnect?.addEventListener("click", async () => {
    if (!window.XiaoYiWatch) return;
    try {
      if (window.XiaoYiWatch.isConnected()) await window.XiaoYiWatch.disconnect();
      else await window.XiaoYiWatch.connect();
    } catch (err) {
      setStatus(err && err.message ? err.message : "手錶連線取消");
    }
  });

  els.btnSpeak.addEventListener("click", speak);
  els.btnStop.addEventListener("click", stopAll);
  els.btnStopSpeak?.addEventListener("click", () => {
    stopSpeaking("已手動停止朗讀");
  });
  function clearChat() {
    AutoTag.resetSession(tagState);
    els.text.value = "";
    if (els.chatThread) els.chatThread.innerHTML = "";
    els.interim.textContent = "";
    if (els.promptInput) els.promptInput.value = "";
    closeSearchPanel();
    setWakeUi(
      wantListen && (listenMode === "wake" || listenMode === "handsfree")
        ? "listening"
        : "idle"
    );
    refreshHeroVisibility();
    setStatus("已開啟新對話");
  }

  els.btnClear?.addEventListener("click", clearChat);
  els.btnNewChat?.addEventListener("click", clearChat);
  els.btnClearRecent?.addEventListener("click", () => {
    if (!loadRecent().length) {
      setStatus("沒有可清除的近期對話");
      return;
    }
    if (window.confirm("確定清除全部近期對話？")) {
      clearAllRecent();
    }
  });
  els.btnCopy?.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(els.text.value);
      setStatus("已複製到剪貼簿");
    } catch {
      setStatus("複製失敗，請手動選取複製");
    }
  });
  els.btnLoadAi?.addEventListener("click", loadWebllm);
  els.btnTestGemini?.addEventListener("click", testGemini);
  els.btnCloseSearch?.addEventListener("click", closeSearchPanel);
  els.btnCloseNavOverlay?.addEventListener("click", closeNavOverlay);
  els.btnCloseContactOverlay?.addEventListener("click", closeContactOverlay);
  window.addEventListener("message", (ev) => {
    if (ev?.data?.type === "pats-nav-close") closeNavOverlay();
    if (ev?.data?.type === "school-app-close") closeContactOverlay();
  });

  const MOBILE_MQ = window.matchMedia("(max-width: 860px)");
  const isMobileLayout = () => MOBILE_MQ.matches;

  function syncSidebarBackdrop() {
    const open =
      isMobileLayout() && els.sidebar && !els.sidebar.classList.contains("collapsed");
    document.body.classList.toggle("sidebar-open", Boolean(open));
    if (els.sidebarBackdrop) {
      els.sidebarBackdrop.hidden = !open;
      els.sidebarBackdrop.setAttribute("aria-hidden", open ? "false" : "true");
    }
  }

  function openSidebar() {
    els.sidebar?.classList.remove("collapsed");
    syncSidebarBackdrop();
  }

  function closeSidebar() {
    els.sidebar?.classList.add("collapsed");
    syncSidebarBackdrop();
  }

  function toggleSidebar() {
    if (!els.sidebar) return;
    if (els.sidebar.classList.contains("collapsed")) openSidebar();
    else closeSidebar();
  }

  function applyLayoutMode() {
    if (isMobileLayout()) {
      // 手機預設收合側欄，避免佔滿畫面
      closeSidebar();
    } else {
      els.sidebar?.classList.remove("collapsed");
      document.body.classList.remove("sidebar-open");
      if (els.sidebarBackdrop) {
        els.sidebarBackdrop.hidden = true;
        els.sidebarBackdrop.setAttribute("aria-hidden", "true");
      }
    }
  }

  applyLayoutMode();
  if (MOBILE_MQ.addEventListener) {
    MOBILE_MQ.addEventListener("change", applyLayoutMode);
  } else if (MOBILE_MQ.addListener) {
    MOBILE_MQ.addListener(applyLayoutMode);
  }

  els.btnToggleSidebar?.addEventListener("click", () => {
    if (isMobileLayout()) closeSidebar();
    else toggleSidebar();
  });
  els.btnOpenSidebar?.addEventListener("click", openSidebar);
  els.sidebarBackdrop?.addEventListener("click", closeSidebar);
  els.sidebar?.querySelectorAll(".nav-item").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (isMobileLayout()) closeSidebar();
    });
  });

  els.btnFocusPrompt?.addEventListener("click", () => {
    els.promptInput?.focus();
  });
  const openDrawer = (el) => el?.classList.remove("hidden");
  const closeDrawer = (el) => el?.classList.add("hidden");
  els.btnToggleTools?.addEventListener("click", () => openDrawer(els.toolsDrawer));
  els.btnContactBook?.addEventListener("click", () => {
    runContactBook();
  });
  els.btnClipPulse?.addEventListener("click", () => {
    runClipPulse();
  });
  els.btnStudyPlan?.addEventListener("click", () => {
    runStudyPlan();
  });
  els.btnCloseTools?.addEventListener("click", () => closeDrawer(els.toolsDrawer));
  els.btnOpenSettings?.addEventListener("click", () =>
    openDrawer(els.settingsDrawer)
  );
  els.btnOpenSettingsMobile?.addEventListener("click", () =>
    openDrawer(els.settingsDrawer)
  );
  els.btnCloseSettings?.addEventListener("click", () =>
    closeDrawer(els.settingsDrawer)
  );
  els.toolsDrawer?.addEventListener("click", (e) => {
    if (e.target === els.toolsDrawer) closeDrawer(els.toolsDrawer);
  });
  els.settingsDrawer?.addEventListener("click", (e) => {
    if (e.target === els.settingsDrawer) closeDrawer(els.settingsDrawer);
  });

  // 清除舊版本機金鑰殘留（金鑰只存在後端）
  try {
    localStorage.removeItem("xiaoYiGeminiApiKey");
    if (window.APP_CONFIG) window.APP_CONFIG.geminiApiKey = "";
  } catch (_) {}

  els.modelChip?.addEventListener("click", () => openDrawer(els.toolsDrawer));

  els.promptInput?.addEventListener("focus", () => {
    if (wantListen || listening) {
      pauseWakeForTyping("輸入框已聚焦，已停止喚醒監聽");
    }
  });
  els.promptInput?.addEventListener("input", () => {
    if (
      String(els.promptInput.value || "").trim() &&
      (wantListen || listening)
    ) {
      pauseWakeForTyping("打字中，已停止喚醒監聽");
    }
  });

  els.promptForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    let q = String(els.promptInput?.value || "").trim();
    if (!q && pendingVisionImage) {
      q = "請看這張圖，告訴我重點";
    }
    if (!q) {
      setStatus("請輸入內容、傳照片，或按麥克風用語音");
      return;
    }
    // 打字不必喚醒；若使用者仍打了「小一小一／你好」前綴則自動去掉
    if (typeof WakeWord?.stripWakePrefix === "function") {
      const stripped = String(WakeWord.stripWakePrefix(q) || "").trim();
      if (stripped) q = stripped;
    }
    pauseWakeForTyping("文字對話中，已停止喚醒監聽");
    if (els.btnSend) els.btnSend.disabled = true;
    els.promptInput.value = "";
    try {
      // 打字：直接回答（不念出、不需先說喚醒詞）
      await executeCommand(q, { silent: true, fromText: true });
    } finally {
      if (els.btnSend) els.btnSend.disabled = false;
      els.promptInput?.focus();
    }
  });

  els.btnNavConfirm?.addEventListener("click", () => {
    confirmNavigateNow();
  });
  els.btnNavCancel?.addEventListener("click", () => {
    cancelNavigateConfirm();
  });
  els.navConfirmInput?.addEventListener("focus", () => {
    pauseNavCountdown();
  });
  els.navConfirmInput?.addEventListener("input", () => {
    pauseNavCountdown();
    navConfirm.destination = els.navConfirmInput.value.trim();
  });
  els.navConfirmInput?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      confirmNavigateNow();
    } else if (e.key === "Escape") {
      e.preventDefault();
      cancelNavigateConfirm();
    }
  });

  els.authToggleLink?.addEventListener("click", () => {
    if (authMode === "login") {
      authMode = "register";
      syncAuthUiMode();
    } else {
      setAuthLoginMode();
    }
  });

  els.forgotPasswordLink?.addEventListener("click", async () => {
    const account = String(els.authAccount?.value || "").trim();
    setAuthError("");
    setAuthOk("");
    if (!account) {
      setAuthError("請先在帳號欄輸入 Gmail，才能查詢安全問題");
      els.authAccount?.focus();
      return;
    }
    if (!window.XiaoYiAuth?.isGmail?.(account)) {
      setAuthError("請輸入有效的 Gmail");
      return;
    }
    els.forgotPasswordLink.disabled = true;
    try {
      const res = await window.XiaoYiAuth.getSecurityQuestion(account);
      authMode = "forgot";
      syncAuthUiMode();
      if (els.securityQuestionLabel) {
        els.securityQuestionLabel.textContent = `安全問題：${res.question || ""}`;
      }
      setAuthOk("請回答安全問題並設定新密碼");
      els.securityAnswer?.focus();
    } catch (err) {
      setAuthError(err?.message || String(err));
    } finally {
      els.forgotPasswordLink.disabled = false;
    }
  });

  els.authTogglePassword?.addEventListener("click", () => {
    const input = els.authPassword;
    const btn = els.authTogglePassword;
    if (!input || !btn) return;
    const show = input.type === "password";
    input.type = show ? "text" : "password";
    btn.textContent = show ? "隱藏" : "顯示";
    btn.setAttribute("aria-pressed", show ? "true" : "false");
    btn.setAttribute("aria-label", show ? "隱藏密碼" : "顯示密碼");
    btn.title = show ? "隱藏密碼" : "顯示密碼";
  });

  els.authSendCodeBtn?.addEventListener("click", async () => {
    const account = String(els.authAccount?.value || "").trim();
    const password = String(els.authPassword?.value || "");
    const displayName = String(els.authDisplayName?.value || "").trim();
    const question = String(els.regQuestion?.value || "").trim();
    const answer = String(els.regAnswer?.value || "").trim();
    setAuthError("");
    setAuthOk("");
    if (!window.XiaoYiAuth?.isGmail?.(account)) {
      setAuthError("請輸入有效的 Gmail（例：name@gmail.com）");
      return;
    }
    if (password.length < (window.XiaoYiAuth?.MIN_PASSWORD_LEN || 8)) {
      setAuthError("密碼至少 8 個字");
      return;
    }
    if (!answer) {
      setAuthError("請填寫安全問題答案（忘記密碼時要用）");
      els.regAnswer?.focus();
      return;
    }
    els.authSendCodeBtn.disabled = true;
    try {
      const res = await window.XiaoYiAuth.sendRegisterCode(
        account,
        password,
        displayName,
        question,
        answer
      );
      if (res?.demoCode) {
        setAuthOk(
          `${res.message || "已產生驗證碼"}：${res.demoCode}（本機測試用，部署 Apps Script 後會寄到 Gmail）`
        );
      } else {
        setAuthOk(res?.message || "驗證碼已寄到你的 Gmail，請至收件匣查看");
      }
      startSendCodeCooldown(60);
      els.authCode?.focus();
    } catch (err) {
      setAuthError(err?.message || String(err));
      els.authSendCodeBtn.disabled = false;
      els.authSendCodeBtn.textContent = "發送驗證碼";
    }
  });

  els.authSubmitBtn?.addEventListener("click", async () => {
    const account = String(els.authAccount?.value || "").trim();
    const password = String(els.authPassword?.value || "");
    const displayName = String(els.authDisplayName?.value || "").trim();
    const code = String(els.authCode?.value || "").trim();

    if (!account) {
      setAuthError("請輸入帳號（Gmail）");
      return;
    }

    // ─── 忘記密碼／重設 ───
    if (authMode === "forgot") {
      const ans = String(els.securityAnswer?.value || "").trim();
      const newPass = String(els.newPassword?.value || "");
      if (!ans || !newPass) {
        setAuthError("請輸入安全問題答案與新密碼");
        return;
      }
      if (newPass.length < (window.XiaoYiAuth?.MIN_PASSWORD_LEN || 8)) {
        setAuthError("新密碼至少 8 個字");
        return;
      }
      els.authSubmitBtn.disabled = true;
      setAuthError("");
      setAuthOk("");
      try {
        const res = await window.XiaoYiAuth.resetPassword(
          account,
          ans,
          newPass
        );
        setAuthOk(res?.message || "密碼重設成功！請使用新密碼登入。");
        if (els.securityAnswer) els.securityAnswer.value = "";
        if (els.newPassword) els.newPassword.value = "";
        setAuthLoginMode();
        setAuthOk("密碼已更新，請用新密碼登入");
      } catch (err) {
        setAuthError(err?.message || String(err));
      } finally {
        els.authSubmitBtn.disabled = false;
      }
      return;
    }

    if (!password) {
      setAuthError("請完整輸入帳號與密碼");
      return;
    }
    if (password.length < (window.XiaoYiAuth?.MIN_PASSWORD_LEN || 8)) {
      setAuthError("密碼至少 8 個字");
      return;
    }
    if (authMode === "register") {
      if (!window.XiaoYiAuth?.isGmail?.(account)) {
        setAuthError("註冊帳號必須是 Gmail");
        return;
      }
      if (!String(els.regAnswer?.value || "").trim()) {
        setAuthError("請填寫安全問題答案");
        return;
      }
      if (!/^\d{6}$/.test(code)) {
        setAuthError("請先發送並輸入 6 位數郵件驗證碼");
        return;
      }
    }
    els.authSubmitBtn.disabled = true;
    setAuthError("");
    setAuthOk("");
    try {
      if (authMode === "register") {
        await window.XiaoYiAuth.register(account, password, displayName, code);
      } else {
        await window.XiaoYiAuth.login(account, password);
      }
      els.authPassword.value = "";
      if (els.authCode) els.authCode.value = "";
      await unlockAppAfterLogin();
      setStatus(
        SpeechRecognition
          ? "已登入。需要語音時再按麥克風啟動監聽"
          : "已登入（此瀏覽器不支援語音辨識）"
      );
    } catch (err) {
      setAuthError(err?.message || String(err));
    } finally {
      els.authSubmitBtn.disabled = false;
    }
  });

  els.authPassword?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      if (authMode === "register") els.authSendCodeBtn?.click();
      else els.authSubmitBtn?.click();
    }
  });
  els.authCode?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") els.authSubmitBtn?.click();
  });
  els.securityAnswer?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") els.newPassword?.focus();
  });
  els.newPassword?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") els.authSubmitBtn?.click();
  });

  els.btnLogout?.addEventListener("click", async () => {
    try {
      stopAll();
    } catch (_) {}
    await window.XiaoYiAuth?.logout?.();
    applyUserChrome();
    setAuthLocked(true);
    setAuthLoginMode();
    setStatus("已登出，請重新登入");
  });

  /** Android 前台服務喚醒：?nativeWake=1&nativeCmd=... */
  let pendingNativeCmd = "";
  function readNativeWakeFromUrl() {
    try {
      const q = new URLSearchParams(location.search || "");
      if (q.get("nativeWake") !== "1") return "";
      const raw = q.get("nativeCmd") || "";
      let cmd = raw;
      try {
        cmd = decodeURIComponent(raw);
      } catch (_) {}
      // 清掉 query，避免重新整理重複執行
      if (history.replaceState) {
        const u = new URL(location.href);
        u.searchParams.delete("nativeWake");
        u.searchParams.delete("nativeCmd");
        history.replaceState({}, "", u.pathname + u.search + u.hash);
      }
      return String(cmd || "").trim();
    } catch (_) {
      return "";
    }
  }

  async function runNativeWakeCommand(cmd) {
    const text = String(cmd || "").trim();
    if (!text) return;
    if (!isVoiceAssistantEnabled()) {
      setStatus("語音助理已關閉，已忽略原生喚醒");
      return;
    }
    setStatus(`原生喚醒：${text}`);
    const stripped =
      typeof WakeWord?.stripWakePrefix === "function"
        ? WakeWord.stripWakePrefix(text)
        : text;
    const core = String(stripped || text).trim();
    if (!core || isUnclearCommand(core)) {
      const out = WakeWord.processResult(
        wakeSession,
        text,
        true,
        onWakeTimeout
      );
      if (out.kind === "woke" || out.kind === "woke_wait") {
        const name = currentUserLabel();
        const prefix = name && name !== "你好" ? `${name}，` : "";
        speakText(`${prefix}在！請說指令。`);
      } else if (out.kind === "command_partial" || out.kind === "command_final") {
        await sendAudioToGeminiViaText(out.coreCommand || core);
      } else {
        speakText("在！請說指令。");
      }
      return;
    }
    await sendAudioToGeminiViaText(core);
  }

  /**
   * Android 原生前台服務喚醒專用：純文字指令 → Gemini 理解 → 回覆／執行動作
   * （導航／天氣／搜尋／YouTube 等）
   */
  async function sendAudioToGeminiViaText(rawText) {
    const command = String(rawText || "").trim();
    if (!command) return;
    setWakeUi("done", command);
    setStatus(`小一思考中（Gemini）：${command}`);
    if (window.GeminiTagger?.apiKeyPresent?.()) {
      try {
        await executeCommand(command);
        return;
      } catch (err) {
        setStatus(`Gemini 失敗，改本機處理：${err?.message || err}`);
      }
    }
    await executeCommand(command);
  }

  /** 供 Android WebView evaluateJavascript 呼叫 */
  window.executeCommandFromAndroid = function (rawText) {
    const text = String(rawText || "").trim();
    if (!text) return;
    console.log("[Android native wake]", text.slice(0, 80));
    // 原生喚醒時再保險搶一次焦點（暫停背景影音）
    notifyNativeAudioFocus(true);
    const clean = text.replace(/[\s，。？、！!]/g, "");
    let command = text;
    const wakes = ["小一小一", "小一小醫", "小一小依", "小一小伊", "你好", "您好"];
    for (const w of wakes) {
      const cw = w.replace(/\s/g, "");
      const idx = clean.indexOf(cw);
      if (idx >= 0) {
        command = clean.slice(idx + cw.length) || text;
        break;
      }
    }
    if (typeof WakeWord?.stripWakePrefix === "function") {
      command = WakeWord.stripWakePrefix(text) || command;
    }
    command = String(command || "").trim();
    const run = () => {
      if (!command || isUnclearCommand(command)) {
        speakText("在！請說指令。");
        setStatus("已喚醒，請說指令");
        return;
      }
      sendAudioToGeminiViaText(command).catch((err) => {
        setStatus(`原生指令失敗：${err?.message || err}`);
      });
    };
    if (document.body?.classList?.contains("auth-locked")) {
      setStatus("您好像沒有登入，請先登入後再使用語音助理");
      try {
        speakText("您好像沒有登入，請先登入後再使用語音助理。");
      } catch (_) {}
      return;
    }
    run();
  };
  if (window.__pendingAndroidCmd) {
    const pending = window.__pendingAndroidCmd;
    window.__pendingAndroidCmd = "";
    setTimeout(() => window.executeCommandFromAndroid(pending), 400);
  }

  if (window.WebLLMTagger) bindAi();
  else window.addEventListener("webllm-tagger-ready", bindAi, { once: true });
  bindAi();
  function bindHomeQuickActions() {
    document.querySelectorAll("[data-prompt]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const prompt = String(btn.getAttribute("data-prompt") || "");
        if (!els.promptInput) return;
        els.promptInput.value = prompt;
        els.promptInput.focus();
        setStatus("已帶入提示，可繼續輸入或傳送");
      });
    });
  }

  window.__onNativeVoiceGuard = function (on) {
    const enabled = Boolean(on);
    try {
      localStorage.setItem(VOICE_ASSISTANT_KEY, enabled ? "1" : "0");
    } catch (_) {}
    syncVoiceAssistantToggles(enabled);
    document.body.classList.toggle("voice-assistant-off", !enabled);
    setStatus(
      enabled
        ? "語音助理已開啟（後台聆聽）"
        : "語音助理未開啟。點麥克風仍可使用畫面語音功能"
    );
  };

  initChromeUi();
  bindVisionImageUi();
  bindHomeQuickActions();
  applyVoiceAssistantUi();
  setWakeUi("idle");
  if (synth) {
    synth.addEventListener("voiceschanged", () => {
      loadVoices();
    });
  }
  loadVoices();
  syncAuthUiMode();
  pendingNativeCmd = readNativeWakeFromUrl();

  (async () => {
    await initAuthGate();
    const locked = document.body.classList.contains("auth-locked");
    if (locked) {
      if (pendingNativeCmd) {
        setStatus("您好像沒有登入，請先登入後再使用語音助理");
        try {
          speakText("您好像沒有登入，請先登入後再使用語音助理。", null, {
            skipChat: false,
            silent: false,
          });
        } catch (_) {}
      } else {
        setStatus("請先登入以啟用小一語音助理");
      }
      return;
    }
    setWakeUi("idle");
    if (pendingNativeCmd) {
      const cmd = pendingNativeCmd;
      pendingNativeCmd = "";
      await runNativeWakeCommand(cmd);
      return;
    }
    setStatus(
      window.GeminiTagger?.apiKeyPresent?.()
        ? "就緒：可打字傳送，或點麥克風錄音送給小一（Gemini）"
        : SpeechRecognition
          ? "就緒：可打字傳送，或按麥克風啟動喚醒監聽"
          : "此瀏覽器不支援語音辨識，請用打字傳送"
    );
  })();
})();
