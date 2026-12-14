/**
 * 接到既有家庭聯絡簿（School-APP），不重寫後端／畫面。
 * API：gas/Code.gs getDailySummary（JSONP，Apps Script 無 CORS）
 */
(function (global) {
  function cfg() {
    return global.APP_CONFIG || {};
  }

  function apiUrl() {
    return String(cfg().contactBookApiUrl || "").trim();
  }

  function pageUrl() {
    const fromCfg = String(cfg().contactBookUrl || "").trim();
    try {
      const packed = new URL("../school/index.html", location.href).href;
      if (packed) return packed;
    } catch (_) {}
    return fromCfg;
  }

  function fetchJsonp(url, timeoutMs) {
    const wait = timeoutMs || 20000;
    return new Promise(function (resolve, reject) {
      const callback = "xiaoYiCb_" + Date.now() + "_" + Math.floor(Math.random() * 1e6);
      const script = document.createElement("script");
      let done = false;
      const timer = window.setTimeout(function () {
        cleanup();
        reject(new Error("聯絡簿同步逾時"));
      }, wait);

      function cleanup() {
        if (done) return;
        done = true;
        window.clearTimeout(timer);
        script.remove();
        try {
          delete global[callback];
        } catch (_) {
          global[callback] = undefined;
        }
      }

      global[callback] = function (data) {
        cleanup();
        resolve(data);
      };
      script.onerror = function () {
        cleanup();
        reject(new Error("無法連線到聯絡簿伺服器"));
      };
      script.src = url + (url.indexOf("?") >= 0 ? "&" : "?") + "callback=" + callback;
      document.head.appendChild(script);
    });
  }

  async function getDailySummary(date) {
    const base = apiUrl();
    if (!base) throw new Error("尚未設定聯絡簿 API");
    let url =
      base +
      (base.indexOf("?") >= 0 ? "&" : "?") +
      "format=json&action=getDailySummary";
    if (date) url += "&date=" + encodeURIComponent(date);
    const raw = await fetchJsonp(url);
    if (!raw || typeof raw !== "object") {
      throw new Error("聯絡簿回傳格式無法辨識");
    }
    if (raw.error) {
      throw new Error(raw.message || raw.error);
    }
    const noticesRaw = Array.isArray(raw.notices) ? raw.notices : [];
    const subjectsRaw = Array.isArray(raw.subjects) ? raw.subjects : [];
    const notices = noticesRaw
      .map(function (item) {
        if (typeof item === "string") return String(item).trim();
        if (item && typeof item === "object") return String(item.content || "").trim();
        return "";
      })
      .filter(Boolean);
    const subjects = subjectsRaw.map(function (s) { return String(s || "").trim(); }).filter(Boolean);
    return {
      notices: notices,
      subjects: subjects,
      dateLabel: String(raw.dateLabel || raw.date || "").trim(),
      updatedAt: String(raw.updatedAt || ""),
    };
  }

  function formatSpeak(summary) {
    const dateLabel = (summary && summary.dateLabel) || "今天";
    const notices = (summary && summary.notices) || [];
    const subjects = (summary && summary.subjects) || [];
    if (!notices.length && !subjects.length) {
      return dateLabel + "的聯絡簿還沒有內容。";
    }
    let speak = dateLabel + "的聯絡簿：";
    if (notices.length) speak += notices.join("。") + "。";
    if (subjects.length) speak += "科目有" + subjects.join("、") + "。";
    return speak;
  }

  function formatPanelText(summary) {
    const lines = [];
    if (summary && summary.dateLabel) lines.push(summary.dateLabel);
    const notices = (summary && summary.notices) || [];
    const subjects = (summary && summary.subjects) || [];
    if (notices.length) {
      lines.push("事項：");
      notices.forEach(function (n, i) {
        lines.push(i + 1 + ". " + n);
      });
    }
    if (subjects.length) lines.push("科目：" + subjects.join("、"));
    return lines.join("\n") || "今天聯絡簿沒有內容。";
  }

  global.XiaoYiContactBook = {
    apiUrl: apiUrl,
    pageUrl: pageUrl,
    getDailySummary: getDailySummary,
    formatSpeak: formatSpeak,
    formatPanelText: formatPanelText,
  };
})(typeof self !== "undefined" ? self : window);
