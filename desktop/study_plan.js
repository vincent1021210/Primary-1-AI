/**
 * 接到既有學習計畫（D:\學習APP 全能學習助手），不重寫畫面。
 * 讀 ?xiaoyi=json 唯讀摘要；資料仍存在學習 APP 的 ola.v1.plans。
 */
(function (global) {
  function cfg() {
    return global.APP_CONFIG || {};
  }

  function baseUrl() {
    const raw = String(cfg().studyPlanUrl || "").trim();
    return raw;
  }

  function pageUrl() {
    const base = baseUrl();
    if (!base) return "";
    const u = base.replace(/[?#].*$/, "");
    return u + (u.indexOf("#") >= 0 ? "" : "#plan");
  }

  function jsonUrl() {
    const base = baseUrl();
    if (!base) return "";
    const noHash = base.replace(/#.*$/, "");
    return noHash + (noHash.indexOf("?") >= 0 ? "&" : "?") + "xiaoyi=json";
  }

  function normalizeSummary(data) {
    if (!data || data.ok === false) {
      throw new Error("學習計畫沒有今日資料");
    }
    return {
      dateLabel: String(data.dateLabel || "").trim(),
      plans: Array.isArray(data.plans) ? data.plans : [],
      todayMin: Number(data.todayMin) || 0,
      todayCount: Number(data.todayCount) || 0,
    };
  }

  function getTodaySummary() {
    const page = baseUrl();
    if (!page) return Promise.reject(new Error("尚未設定學習計畫網址"));
    const noHash = page.replace(/#.*$/, "");
    const bridge =
      noHash + (noHash.indexOf("?") >= 0 ? "&" : "?") + "xiaoyi=1#plan";
    return new Promise(function (resolve, reject) {
      const iframe = document.createElement("iframe");
      iframe.setAttribute("title", "學習計畫橋接");
      iframe.style.cssText =
        "position:absolute;width:0;height:0;border:0;opacity:0;left:-9999px";
      let settled = false;
      const timer = setTimeout(function () {
        cleanup();
        reject(new Error("學習計畫連線逾時，請先開啟全能學習助手（本機 8766）"));
      }, 10000);
      function cleanup() {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        window.removeEventListener("message", onMsg);
        iframe.remove();
      }
      function onMsg(ev) {
        const data = ev && ev.data;
        if (!data || data.source !== "ola-study-plan") return;
        cleanup();
        try {
          resolve(normalizeSummary(data));
        } catch (err) {
          reject(err);
        }
      }
      window.addEventListener("message", onMsg);
      iframe.onerror = function () {
        cleanup();
        reject(new Error("無法連到學習計畫，請先啟動學習 APP 網頁"));
      };
      iframe.src = bridge;
      document.body.appendChild(iframe);
    });
  }

  function formatSpeak(summary) {
    const dateLabel = (summary && summary.dateLabel) || "今天";
    const plans = (summary && summary.plans) || [];
    if (!plans.length) {
      return dateLabel + "的學習計畫還沒有排行程。";
    }
    let speak = dateLabel + "的學習計畫：";
    plans.forEach(function (p) {
      const bit = [];
      if (p.time && !p.allDay) bit.push(p.time);
      if (p.subject) bit.push(p.subject);
      if (p.pages) bit.push("頁數" + p.pages);
      if (p.done) bit.push("已完成");
      if (bit.length) speak += bit.join(" ") + "。";
    });
    if (summary.todayMin) {
      speak += "今天已專注" + summary.todayMin + "分鐘。";
    }
    return speak;
  }

  function formatPanelText(summary) {
    const lines = [];
    if (summary && summary.dateLabel) lines.push(summary.dateLabel);
    const plans = (summary && summary.plans) || [];
    if (!plans.length) {
      lines.push("今天還沒有學習計畫。");
      return lines.join("\n");
    }
    lines.push("今日計畫：");
    plans.forEach(function (p, i) {
      const bit = [p.time || "", p.subject || "", p.pages ? "頁數 " + p.pages : ""]
        .filter(Boolean)
        .join(" ");
      lines.push(i + 1 + ". " + bit + (p.done ? "（完成）" : ""));
    });
    if (summary.todayMin) {
      lines.push("專注：" + summary.todayMin + " 分／" + summary.todayCount + " 輪");
    }
    return lines.join("\n");
  }

  global.XiaoYiStudyPlan = {
    pageUrl: pageUrl,
    jsonUrl: jsonUrl,
    getTodaySummary: getTodaySummary,
    formatSpeak: formatSpeak,
    formatPanelText: formatPanelText,
  };
})(typeof self !== "undefined" ? self : window);
