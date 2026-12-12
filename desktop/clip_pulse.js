/**
 * 接到既有剪輯 APP（ClipPulse / D:\剪輯APP），不重寫後端／畫面。
 * 本機預設 http://127.0.0.1:8780/ ；請先啟動 ClipPulse.bat
 */
(function (global) {
  function cfg() {
    return global.APP_CONFIG || {};
  }

  function apiUrl() {
    const raw = String(cfg().clipPulseUrl || "http://127.0.0.1:8780/").trim();
    if (!raw) return "";
    return raw.replace(/\/?$/, "/");
  }

  function pageUrl() {
    return apiUrl();
  }

  async function fetchJson(path, timeoutMs) {
    const base = apiUrl();
    if (!base) throw new Error("尚未設定剪輯 APP 網址");
    const ctrl = new AbortController();
    const timer = setTimeout(function () {
      ctrl.abort();
    }, timeoutMs || 8000);
    try {
      const res = await fetch(base.replace(/\/?$/, "") + path, {
        signal: ctrl.signal,
      });
      if (!res.ok) throw new Error("剪輯 APP 回傳 " + res.status);
      return await res.json();
    } catch (err) {
      if (err && err.name === "AbortError") {
        throw new Error("剪輯 APP 連線逾時，請確認本機已開啟 ClipPulse");
      }
      throw new Error("無法連線到剪輯 APP，請先在這台電腦開啟 ClipPulse");
    } finally {
      clearTimeout(timer);
    }
  }

  async function getHealth() {
    return fetchJson("/api/health");
  }

  async function listProjects() {
    const raw = await fetchJson("/api/projects");
    return Array.isArray(raw) ? raw : [];
  }

  async function getSnapshot() {
    const health = await getHealth();
    let projects = [];
    try {
      projects = await listProjects();
    } catch (_) {
      projects = [];
    }
    const roots = projects.filter(function (p) {
      return !p.parent;
    });
    return { health: health || {}, projects: roots };
  }

  function formatSpeak(snapshot) {
    const health = (snapshot && snapshot.health) || {};
    const projects = (snapshot && snapshot.projects) || [];
    let speak = "已連上剪輯 APP。";
    if (health.xiaoyiAccount) {
      speak += "目前用小一帳號" + health.xiaoyiAccount + "精簡字幕。";
    }
    if (!projects.length) {
      speak += "還沒有專案，請到剪輯 APP 新增。";
      return speak;
    }
    const names = projects.slice(0, 5).map(function (p) {
      return p.name || p.filename || p.id;
    });
    speak += "專案有" + names.join("、");
    if (projects.length > 5) speak += "等" + projects.length + "個";
    speak += "。已幫你打開剪輯畫面。";
    return speak;
  }

  function formatPanelText(snapshot) {
    const lines = ["ClipPulse 剪輯 APP"];
    const health = (snapshot && snapshot.health) || {};
    const projects = (snapshot && snapshot.projects) || [];
    lines.push("位址：" + apiUrl());
    if (health.xiaoyiAccount) lines.push("小一帳號：" + health.xiaoyiAccount);
    if (health.llm) lines.push("字幕精簡：" + health.llm);
    if (!projects.length) {
      lines.push("尚無專案");
      return lines.join("\n");
    }
    lines.push("專案：");
    projects.forEach(function (p, i) {
      lines.push(i + 1 + ". " + (p.name || p.id) + (p.busy ? "（進行中）" : ""));
    });
    return lines.join("\n");
  }

  global.XiaoYiClipPulse = {
    apiUrl: apiUrl,
    pageUrl: pageUrl,
    getHealth: getHealth,
    listProjects: listProjects,
    getSnapshot: getSnapshot,
    formatSpeak: formatSpeak,
    formatPanelText: formatPanelText,
  };
})(typeof self !== "undefined" ? self : window);
