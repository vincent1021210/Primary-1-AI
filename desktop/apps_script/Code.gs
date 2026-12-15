/**
 * 小一 AI 語音助理 — Apps Script 帳號資料庫
 * 帳號讀寫 PATS「users」工作表（HMAC-SHA256 × 1200）；工作階段仍用小一 Sessions。
 *
 * 部署步驟見同資料夾 README.md
 */

/** 帳號庫固定用這份試算表，不讀以前自動建立的「小一助理帳號庫」。 */
var SPREADSHEET_ID = "1cHhqvKvKqCor-6u_gN4f9GHcZGQYK5tIMtQLr_qFgQw";
var TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 天
var CODE_TTL_MS = 10 * 60 * 1000; // 驗證碼 10 分鐘
var CODE_COOLDOWN_MS = 60 * 1000; // 重寄間隔 60 秒
var MIN_PASSWORD_LEN = 8;
var PASSWORD_ITERATIONS = 1200; // 與 PATS Auth.gs 相同
var PATS_USERS_SHEET = "users";

function readGeminiApiKey_() {
  var props = PropertiesService.getScriptProperties();
  var names = ["GEMINI_API_KEY", "GEMINIAPI_KEY", "Gemini_API_KEY"];
  for (var i = 0; i < names.length; i++) {
    var raw = String(props.getProperty(names[i]) || "").trim();
    if (raw) {
      return raw.replace(/^["']+|["']+$/g, "").trim();
    }
  }
  return "";
}

function readDeepseekApiKey_() {
  var props = PropertiesService.getScriptProperties();
  var names = ["DEEPSEEK_API_KEY", "DEEPSEEKAPI_KEY"];
  for (var i = 0; i < names.length; i++) {
    var raw = String(props.getProperty(names[i]) || "").trim();
    if (raw) {
      return raw.replace(/^["']+|["']+$/g, "").trim();
    }
  }
  return "";
}

function readMimoApiKey_() {
  var props = PropertiesService.getScriptProperties();
  var names = ["MIMO_API_KEY", "MIMOAPI_KEY"];
  for (var i = 0; i < names.length; i++) {
    var raw = String(props.getProperty(names[i]) || "").trim();
    if (raw) {
      return raw.replace(/^["']+|["']+$/g, "").trim();
    }
  }
  return "";
}

function llmBackend_() {
  return String(
    PropertiesService.getScriptProperties().getProperty("LLM_BACKEND") || ""
  )
    .trim()
    .toLowerCase();
}

function randomAccountPassword_() {
  var chars = "abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  var out = "";
  for (var i = 0; i < 12; i++) {
    out += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return out;
}

/** 一次性：為指定 Gmail 寫入 PATS 雜湊密碼（明文只回傳、不寫進表）。 */
function provisionPasswordAccount_(email) {
  email = normalizeAccount_(email);
  if (!isGmail_(email)) {
    return { ok: false, error: "帳號必須是 Gmail" };
  }
  var password = randomAccountPassword_();
  var salt = newSalt_();
  var hash = hashPassword_(password, salt);
  var user = findUserRow_(email);
  var created = false;
  if (user) {
    var sheet = usersSheet_();
    sheet.getRange(user.row, user.cols.passwordHash).setValue(hash);
    sheet.getRange(user.row, user.cols.passwordSalt).setValue(salt);
    if (String(user.status || "").toLowerCase() === "disabled") {
      return { ok: false, error: "此帳號已停用" };
    }
  } else {
    appendPatsUser_({
      email: email,
      username: uniqueUsername_(email.split("@")[0]),
      displayName: email.split("@")[0],
      passwordHash: hash,
      passwordSalt: salt,
      provider: "password",
    });
    created = true;
  }
  return {
    ok: true,
    created: created,
    email: email,
    password: password,
    hasPassword: true,
    note: "請立刻存進密碼管理器。試算表只有雜湊。",
  };
}

function doGet(e) {
  return jsonOut_({
    ok: true,
    service: "xiao-yi-auth",
    hasGeminiKey: Boolean(readGeminiApiKey_()),
    hasDeepseekKey: Boolean(readDeepseekApiKey_()),
    hasMimoKey: Boolean(readMimoApiKey_()),
    llmBackend: llmBackend_() || "gemini",
    hint:
      "POST：sendRegisterCode|register|login|googleLogin|getSecurityQuestion|resetPassword|logout|me|appendHistory|listHistory|geminiAssist|youtubeSearch|mimoTts",
  });
}

/** Google 一鍵登入帳號的安全問題標記（禁止用忘記密碼重設） */
var GOOGLE_ONLY_SECURITY_QUESTION = "（Google 登入｜無法用安全問題重設）";

function isGoogleOnlyAccount_(user) {
  if (!user) return false;
  return !String(user.passwordHash || "").trim();
}

function doPost(e) {
  try {
    var raw = (e && e.postData && e.postData.contents) || "{}";
    var body = JSON.parse(raw);
    var action = String(body.action || "").toLowerCase();

    if (action === "sendregistercode" || action === "send_register_code") {
      return jsonOut_(sendRegisterCode_(body));
    }
    if (action === "register") return jsonOut_(register_(body));
    if (action === "login") return jsonOut_(login_(body));
    if (action === "googlelogin" || action === "google_login") {
      return jsonOut_(googleLogin_(body));
    }
    if (
      action === "getsecurityquestion" ||
      action === "get_security_question"
    ) {
      return jsonOut_(getSecurityQuestion_(body));
    }
    if (action === "resetpassword" || action === "reset_password") {
      return jsonOut_(resetPassword_(body));
    }
    if (action === "logout") return jsonOut_(logout_(body));
    if (action === "me") return jsonOut_(me_(body));
    if (action === "appendhistory" || action === "append_history") {
      return jsonOut_(appendHistory_(body));
    }
    if (action === "listhistory" || action === "list_history") {
      return jsonOut_(listHistory_(body));
    }
    if (action === "geminiassist" || action === "gemini_assist") {
      return jsonOut_(geminiAssist_(body));
    }
    if (action === "youtubesearch" || action === "youtube_search") {
      return jsonOut_(youtubeSearch_(body));
    }
    if (action === "mimotts" || action === "mimo_tts") {
      return jsonOut_(mimoTts_(body));
    }

    return jsonOut_({ ok: false, error: "未知 action" });
  } catch (err) {
    return jsonOut_({
      ok: false,
      error: String(err && err.message ? err.message : err),
    });
  }
}

function jsonOut_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON
  );
}

function getSpreadsheet_() {
  var ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  ensureSheets_(ss);
  return ss;
}

function ensureSheets_(ss) {
  if (!ss.getSheetByName(PATS_USERS_SHEET)) {
    throw new Error("找不到 PATS users 工作表，請確認試算表 ID 與分頁名稱");
  }
  var sessions = ss.getSheetByName("Sessions") || ss.insertSheet("Sessions");
  if (sessions.getLastRow() === 0) {
    sessions.appendRow(["token", "account", "expiresAt", "createdAt"]);
  }
  var history = ss.getSheetByName("History") || ss.insertSheet("History");
  if (history.getLastRow() === 0) {
    history.appendRow(["account", "line", "createdAt"]);
  }
  var pending = ss.getSheetByName("Pending") || ss.insertSheet("Pending");
  if (pending.getLastRow() === 0) {
    pending.appendRow([
      "account",
      "displayName",
      "salt",
      "passwordHash",
      "codeHash",
      "expiresAt",
      "sentAt",
      "securityQuestion",
      "answerHash",
    ]);
  } else {
    var ph = pending.getRange(1, 1, 1, Math.max(9, pending.getLastColumn())).getValues()[0];
    if (String(ph[7] || "") !== "securityQuestion") {
      pending.getRange(1, 8).setValue("securityQuestion");
    }
    if (String(ph[8] || "") !== "answerHash") {
      pending.getRange(1, 9).setValue("answerHash");
    }
  }
}

function usersSheet_() {
  var ss = getSpreadsheet_();
  ensureSheets_(ss);
  var sheet = ss.getSheetByName(PATS_USERS_SHEET);
  if (!sheet) {
    throw new Error("找不到 PATS users 工作表");
  }
  return sheet;
}

function sessionsSheet_() {
  var ss = getSpreadsheet_();
  ensureSheets_(ss);
  return ss.getSheetByName("Sessions");
}

function historySheet_() {
  var ss = getSpreadsheet_();
  ensureSheets_(ss);
  return ss.getSheetByName("History");
}

function pendingSheet_() {
  var ss = getSpreadsheet_();
  ensureSheets_(ss);
  return ss.getSheetByName("Pending");
}

function normalizeAccount_(account) {
  return String(account || "")
    .trim()
    .toLowerCase();
}

function isGmail_(account) {
  return /^[a-z0-9._%+-]+@gmail\.com$/i.test(String(account || "").trim());
}

function hashPassword_(password, salt) {
  var digest = String(password) + "::" + salt;
  for (var i = 0; i < PASSWORD_ITERATIONS; i++) {
    digest = Utilities.base64Encode(
      Utilities.computeHmacSha256Signature(digest, salt)
    );
  }
  return digest;
}

function newSalt_() {
  return Utilities.base64Encode(Utilities.getUuid() + Utilities.getUuid());
}

function newPatsId_() {
  return Utilities.getUuid().replace(/-/g, "").slice(0, 20);
}

function safeEqual_(a, b) {
  a = String(a);
  b = String(b);
  if (a.length !== b.length) return false;
  var diff = 0;
  for (var i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function headerIndexMap_(headers) {
  var map = {};
  for (var i = 0; i < headers.length; i++) {
    var key = String(headers[i] || "").trim();
    if (key) map[key] = i;
  }
  return map;
}

function parseUserSettings_(raw) {
  if (!raw) return {};
  if (typeof raw === "object") return raw;
  try {
    return JSON.parse(String(raw)) || {};
  } catch (e) {
    return {};
  }
}

function usernameTaken_(name) {
  name = String(name || "")
    .trim()
    .toLowerCase();
  if (!name) return false;
  var sheet = usersSheet_();
  var data = sheet.getDataRange().getValues();
  if (data.length < 2) return false;
  var h = headerIndexMap_(data[0]);
  var iUser = h.username != null ? h.username : 2;
  for (var i = 1; i < data.length; i++) {
    if (String(data[i][iUser] || "").toLowerCase() === name) return true;
  }
  return false;
}

function uniqueUsername_(base) {
  var seed =
    String(base || "user")
      .replace(/[^a-zA-Z0-9._-]/g, "")
      .toLowerCase() || "user";
  var candidate = seed;
  var suffix = 1;
  while (usernameTaken_(candidate)) {
    suffix++;
    candidate = seed + suffix;
  }
  return candidate;
}

function appendPatsUser_(fields) {
  var sheet = usersSheet_();
  var lastCol = Math.max(sheet.getLastColumn(), 14);
  var headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
  var now = new Date().toISOString();
  var settingsObj = Object.assign(
    { archiveDays: 0, notifications: true },
    fields.settings && typeof fields.settings === "object" ? fields.settings : {}
  );
  var valuesByName = {
    id: fields.id || newPatsId_(),
    email: fields.email,
    username: fields.username,
    displayName: fields.displayName || "",
    avatarUrl: fields.avatarUrl || "",
    passwordHash: fields.passwordHash || "",
    passwordSalt: fields.passwordSalt || "",
    provider: fields.provider || "password",
    status: "active",
    settings: JSON.stringify(settingsObj),
    createdAt: now,
    lastSeenAt: now,
    role: fields.role || "member",
    linkedStudentId: fields.linkedStudentId || "",
  };
  var row = [];
  for (var i = 0; i < headers.length; i++) {
    var key = String(headers[i] || "").trim();
    row.push(key && valuesByName.hasOwnProperty(key) ? valuesByName[key] : "");
  }
  sheet.appendRow(row);
}

function normalizeAnswer_(answer) {
  return String(answer || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "");
}

function bytesToHex_(bytes) {
  return bytes
    .map(function (b) {
      var v = (b < 0 ? b + 256 : b).toString(16);
      return v.length === 1 ? "0" + v : v;
    })
    .join("");
}

function randomToken_() {
  return (
    Utilities.getUuid() +
    "-" +
    Utilities.base64EncodeWebSafe(
      Utilities.computeDigest(
        Utilities.DigestAlgorithm.SHA_256,
        String(Date.now()) + Math.random()
      )
    ).slice(0, 16)
  );
}

function randomCode6_() {
  var n = Math.floor(Math.random() * 1000000);
  return ("000000" + n).slice(-6);
}

function findUserRow_(account) {
  account = normalizeAccount_(account);
  if (!account) return null;
  var sheet = usersSheet_();
  var data = sheet.getDataRange().getValues();
  if (!data.length) return null;
  var h = headerIndexMap_(data[0]);
  var iEmail = h.email != null ? h.email : 1;
  var iUser = h.username != null ? h.username : 2;
  var iName = h.displayName != null ? h.displayName : 3;
  var iHash = h.passwordHash != null ? h.passwordHash : 5;
  var iSalt = h.passwordSalt != null ? h.passwordSalt : 6;
  var iProv = h.provider != null ? h.provider : 7;
  var iStat = h.status != null ? h.status : 8;
  var iSet = h.settings != null ? h.settings : 9;
  for (var i = 1; i < data.length; i++) {
    var email = String(data[i][iEmail] || "").trim().toLowerCase();
    var uname = String(data[i][iUser] || "").trim().toLowerCase();
    if (email === account || uname === account) {
      var settings = parseUserSettings_(data[i][iSet]);
      return {
        row: i + 1,
        account: email || account,
        email: email,
        username: uname,
        displayName: data[i][iName],
        salt: data[i][iSalt],
        passwordHash: data[i][iHash],
        provider: String(data[i][iProv] || ""),
        status: String(data[i][iStat] || ""),
        securityQuestion: settings.xiaoYiSecurityQuestion || "",
        answerHash: settings.xiaoYiAnswerHash || "",
        settings: settings,
        cols: {
          displayName: iName + 1,
          passwordHash: iHash + 1,
          passwordSalt: iSalt + 1,
          provider: iProv + 1,
          settings: iSet + 1,
        },
      };
    }
  }
  return null;
}

function findPendingRow_(account) {
  var sheet = pendingSheet_();
  var data = sheet.getDataRange().getValues();
  for (var i = 1; i < data.length; i++) {
    if (String(data[i][0]).toLowerCase() === account) {
      return {
        row: i + 1,
        account: data[i][0],
        displayName: data[i][1],
        salt: data[i][2],
        passwordHash: data[i][3],
        codeHash: data[i][4],
        expiresAt: data[i][5],
        sentAt: data[i][6],
        securityQuestion: data[i][7] || "",
        answerHash: data[i][8] || "",
      };
    }
  }
  return null;
}

function deletePending_(account) {
  var sheet = pendingSheet_();
  var data = sheet.getDataRange().getValues();
  for (var i = data.length - 1; i >= 1; i--) {
    if (String(data[i][0]).toLowerCase() === account) {
      sheet.deleteRow(i + 1);
    }
  }
}

function createSession_(account) {
  var token = randomToken_();
  var now = new Date();
  var expires = new Date(now.getTime() + TOKEN_TTL_MS);
  sessionsSheet_().appendRow([
    token,
    account,
    expires.toISOString(),
    now.toISOString(),
  ]);
  return { token: token, expiresAt: expires.toISOString() };
}

function resolveSession_(token) {
  token = String(token || "").trim();
  if (!token) return null;
  var sheet = sessionsSheet_();
  var data = sheet.getDataRange().getValues();
  var now = Date.now();
  for (var i = 1; i < data.length; i++) {
    if (String(data[i][0]) === token) {
      var exp = new Date(data[i][2]).getTime();
      if (!exp || exp < now) {
        sheet.deleteRow(i + 1);
        return null;
      }
      return { token: token, account: String(data[i][1]).toLowerCase() };
    }
  }
  return null;
}

/** 寄出 Gmail 驗證碼，並暫存待註冊資料 */
function sendRegisterCode_(body) {
  var account = normalizeAccount_(body.account);
  var password = String(body.password || "");
  var displayName = String(body.displayName || "").trim();
  var securityQuestion = String(body.securityQuestion || "").trim();
  var securityAnswer = normalizeAnswer_(body.securityAnswer);

  if (!isGmail_(account)) {
    return { ok: false, error: "註冊帳號必須是 Gmail（例：name@gmail.com）" };
  }
  if (password.length < MIN_PASSWORD_LEN) {
    return { ok: false, error: "密碼至少 " + MIN_PASSWORD_LEN + " 個字" };
  }
  if (!securityQuestion || !securityAnswer) {
    return { ok: false, error: "請設定安全問題與答案（忘記密碼用）" };
  }
  if (findUserRow_(account)) {
    return { ok: false, error: "此 Gmail 已被註冊，請直接登入" };
  }

  var existing = findPendingRow_(account);
  if (existing && existing.sentAt) {
    var last = new Date(existing.sentAt).getTime();
    if (Date.now() - last < CODE_COOLDOWN_MS) {
      return {
        ok: false,
        error: "請稍候再寄驗證碼（約 60 秒）",
      };
    }
  }

  var code = randomCode6_();
  var salt = newSalt_();
  var passwordHash = hashPassword_(password, salt);
  var codeHash = hashPassword_(code, salt);
  var answerHash = hashPassword_(securityAnswer, salt);
  var now = new Date();
  var expires = new Date(now.getTime() + CODE_TTL_MS);

  deletePending_(account);
  pendingSheet_().appendRow([
    account,
    displayName || account.split("@")[0],
    salt,
    passwordHash,
    codeHash,
    expires.toISOString(),
    now.toISOString(),
    securityQuestion,
    answerHash,
  ]);

  try {
    MailApp.sendEmail({
      to: account,
      subject: "【小一語音助理】註冊驗證碼",
      body:
        "您好，\n\n您的註冊驗證碼是：" +
        code +
        "\n\n驗證碼 10 分鐘內有效。若非本人操作，請忽略此信。\n\n— 小一 AI 語音助理",
    });
  } catch (mailErr) {
    deletePending_(account);
    return {
      ok: false,
      error:
        "無法寄送驗證信：" +
        String(mailErr && mailErr.message ? mailErr.message : mailErr),
    };
  }

  return {
    ok: true,
    account: account,
    message: "驗證碼已寄到 " + account + "，請於 10 分鐘內輸入",
  };
}

/** 以驗證碼完成註冊 */
function register_(body) {
  var account = normalizeAccount_(body.account);
  var code = String(body.code || "").trim();

  if (!isGmail_(account)) {
    return { ok: false, error: "註冊帳號必須是 Gmail" };
  }
  if (!/^\d{6}$/.test(code)) {
    return { ok: false, error: "請輸入 6 位數驗證碼" };
  }
  if (findUserRow_(account)) {
    return { ok: false, error: "此 Gmail 已被註冊，請直接登入" };
  }

  var pending = findPendingRow_(account);
  if (!pending) {
    return { ok: false, error: "請先取得驗證碼" };
  }
  var exp = new Date(pending.expiresAt).getTime();
  if (!exp || exp < Date.now()) {
    deletePending_(account);
    return { ok: false, error: "驗證碼已過期，請重新寄送" };
  }
  var expect = hashPassword_(code, pending.salt);
  if (expect !== String(pending.codeHash)) {
    return { ok: false, error: "驗證碼錯誤" };
  }

  appendPatsUser_({
    email: account,
    username: uniqueUsername_(account.split("@")[0]),
    displayName: pending.displayName || account,
    passwordHash: pending.passwordHash,
    passwordSalt: pending.salt,
    provider: "password",
    settings: {
      xiaoYiSecurityQuestion: pending.securityQuestion || "",
      xiaoYiAnswerHash: pending.answerHash || "",
    },
  });
  deletePending_(account);

  var session = createSession_(account);
  return {
    ok: true,
    account: account,
    displayName: pending.displayName || account,
    token: session.token,
    expiresAt: session.expiresAt,
  };
}

function getSecurityQuestion_(body) {
  var account = normalizeAccount_(body.account);
  if (!account) {
    return { ok: false, error: "請先輸入帳號（Gmail）" };
  }
  var user = findUserRow_(account);
  if (!user) {
    return { ok: false, error: "找不到此帳號，請確認是否輸入正確" };
  }
  if (!user.securityQuestion || !user.answerHash) {
    return {
      ok: false,
      error:
        "此帳號尚未設定安全問題（舊帳號）。請用原密碼登入，或重新註冊新帳號。",
    };
  }
  if (isGoogleOnlyAccount_(user)) {
    return {
      ok: false,
      error: "此帳號以 Google 登入建立，請改用「使用 Google 登入」，無法用安全問題重設密碼。",
    };
  }
  return {
    ok: true,
    account: account,
    question: String(user.securityQuestion),
  };
}

function resetPassword_(body) {
  var account = normalizeAccount_(body.account);
  var answer = normalizeAnswer_(body.securityAnswer);
  var newPassword = String(body.newPassword || "");
  if (!account) return { ok: false, error: "請輸入帳號" };
  if (!answer) return { ok: false, error: "請輸入安全問題答案" };
  if (newPassword.length < MIN_PASSWORD_LEN) {
    return { ok: false, error: "新密碼至少 " + MIN_PASSWORD_LEN + " 個字" };
  }
  var user = findUserRow_(account);
  if (!user) return { ok: false, error: "找不到此帳號" };
  if (isGoogleOnlyAccount_(user)) {
    return {
      ok: false,
      error: "此帳號以 Google 登入建立，請改用「使用 Google 登入」，無法用安全問題重設密碼。",
    };
  }
  if (!user.answerHash || !user.salt) {
    return { ok: false, error: "此帳號未設定安全問題，無法重設" };
  }
  var expect = hashPassword_(answer, user.salt);
  if (!safeEqual_(expect, String(user.answerHash))) {
    return { ok: false, error: "安全問題答案不正確" };
  }
  var newSalt = newSalt_();
  var newHash = hashPassword_(newPassword, newSalt);
  var newAnswerHash = hashPassword_(answer, newSalt);
  var users = usersSheet_();
  users.getRange(user.row, user.cols.passwordHash).setValue(newHash);
  users.getRange(user.row, user.cols.passwordSalt).setValue(newSalt);
  var nextSettings = Object.assign({}, user.settings || {}, {
    xiaoYiSecurityQuestion: user.securityQuestion || "",
    xiaoYiAnswerHash: newAnswerHash,
  });
  if (user.cols.settings) {
    users.getRange(user.row, user.cols.settings).setValue(JSON.stringify(nextSettings));
  }
  // 清除該帳號既有工作階段，強制用新密碼重登
  var sheet = sessionsSheet_();
  var data = sheet.getDataRange().getValues();
  for (var i = data.length - 1; i >= 1; i--) {
    if (String(data[i][1]).toLowerCase() === account) {
      sheet.deleteRow(i + 1);
    }
  }
  return {
    ok: true,
    account: account,
    message: "密碼重設成功，請用新密碼登入",
  };
}

function login_(body) {
  var account = normalizeAccount_(body.account);
  var password = String(body.password || "");
  if (!account) {
    return { ok: false, error: "請輸入帳號（Gmail）" };
  }
  if (password.length < MIN_PASSWORD_LEN) {
    return { ok: false, error: "密碼至少 " + MIN_PASSWORD_LEN + " 個字" };
  }
  var user = findUserRow_(account);
  if (!user) {
    return { ok: false, error: "帳號或密碼錯誤" };
  }
  if (String(user.status || "").toLowerCase() === "disabled") {
    return { ok: false, error: "此帳號已停用" };
  }
  if (isGoogleOnlyAccount_(user)) {
    return {
      ok: false,
      error: "此帳號請改用「使用 Google 登入」",
    };
  }
  var hash = hashPassword_(password, user.salt);
  if (!safeEqual_(hash, String(user.passwordHash))) {
    return { ok: false, error: "帳號或密碼錯誤" };
  }
  var session = createSession_(account);
  return {
    ok: true,
    account: account,
    displayName: user.displayName || account,
    token: session.token,
    expiresAt: session.expiresAt,
  };
}

/**
 * Google 一鍵登入：驗證 ID Token → 找不到帳號則自動建立 → 發 session
 * body: { idToken, displayName? }
 * 指令碼屬性可設 GOOGLE_CLIENT_ID（與前端一致）
 */
function googleLogin_(body) {
  var idToken = String(body.idToken || body.credential || "").trim();
  if (!idToken) return { ok: false, error: "缺少 Google 登入憑證" };

  var props = PropertiesService.getScriptProperties();
  var androidDefault =
    "354935544437-2hkjcl5fnsioc3i37i3s98eebe0ggdo5.apps.googleusercontent.com";
  var allowed = [
    String(
      props.getProperty("GOOGLE_CLIENT_ID") ||
        "354935544437-1vrje0je178afce6nturpghuu5r16qp6.apps.googleusercontent.com"
    ).trim(),
    androidDefault,
    String(props.getProperty("GOOGLE_CLIENT_ID_ANDROID") || "").trim(),
  ].filter(function (id, idx, arr) {
    return id && arr.indexOf(id) === idx;
  });

  var res = UrlFetchApp.fetch(
    "https://oauth2.googleapis.com/tokeninfo?id_token=" +
      encodeURIComponent(idToken),
    { muteHttpExceptions: true }
  );
  var code = res.getResponseCode();
  var raw = res.getContentText() || "{}";
  var info;
  try {
    info = JSON.parse(raw);
  } catch (e) {
    return { ok: false, error: "無法解析 Google 憑證" };
  }
  if (code < 200 || code >= 300) {
    return {
      ok: false,
      error: (info && info.error_description) || "Google 憑證無效或已過期",
    };
  }
  var aud = String(info.aud || "").trim();
  var audOk = false;
  for (var i = 0; i < allowed.length; i++) {
    if (aud && aud === allowed[i]) {
      audOk = true;
      break;
    }
  }
  if (!audOk) {
    return { ok: false, error: "Google Client ID 不符" };
  }
  if (String(info.email_verified) !== "true" && info.email_verified !== true) {
    return { ok: false, error: "Google 信箱尚未驗證" };
  }

  var account = normalizeAccount_(info.email);
  if (!isGmail_(account)) {
    return { ok: false, error: "請使用 Gmail 帳號登入" };
  }

  var displayName = String(
    body.displayName || info.name || account.split("@")[0] || ""
  ).trim();
  var user = findUserRow_(account);
  if (!user) {
    appendPatsUser_({
      email: account,
      username: uniqueUsername_(account.split("@")[0]),
      displayName: displayName.slice(0, 40),
      passwordHash: "",
      passwordSalt: "",
      provider: "google",
    });
    user = findUserRow_(account);
  } else if (displayName && (!user.displayName || user.displayName === account)) {
    usersSheet_().getRange(user.row, user.cols.displayName).setValue(displayName.slice(0, 40));
    user.displayName = displayName.slice(0, 40);
  }

  var session = createSession_(account);
  return {
    ok: true,
    account: account,
    displayName: (user && user.displayName) || displayName || account,
    token: session.token,
    expiresAt: session.expiresAt,
    via: "google",
  };
}

function logout_(body) {
  var token = String(body.token || "").trim();
  if (!token) return { ok: true };
  var sheet = sessionsSheet_();
  var data = sheet.getDataRange().getValues();
  for (var i = data.length - 1; i >= 1; i--) {
    if (String(data[i][0]) === token) {
      sheet.deleteRow(i + 1);
    }
  }
  return { ok: true };
}

function me_(body) {
  var session = resolveSession_(body.token);
  if (!session) return { ok: false, error: "未登入或工作階段已過期" };
  var user = findUserRow_(session.account);
  if (!user) return { ok: false, error: "帳號不存在" };
  return {
    ok: true,
    account: session.account,
    displayName: user.displayName || session.account,
  };
}

function appendHistory_(body) {
  var session = resolveSession_(body.token);
  if (!session) return { ok: false, error: "未登入或工作階段已過期" };
  var line = String(body.line || "").trim();
  if (!line) return { ok: false, error: "缺少紀錄內容" };
  historySheet_().appendRow([
    session.account,
    line.slice(0, 2000),
    new Date().toISOString(),
  ]);
  return { ok: true };
}

function listHistory_(body) {
  var session = resolveSession_(body.token);
  if (!session) return { ok: false, error: "未登入或工作階段已過期" };
  var limit = Math.min(50, Math.max(1, Number(body.limit) || 20));
  var sheet = historySheet_();
  var data = sheet.getDataRange().getValues();
  var rows = [];
  for (var i = data.length - 1; i >= 1 && rows.length < limit; i--) {
    if (String(data[i][0]).toLowerCase() === session.account) {
      rows.push({ line: data[i][1], createdAt: data[i][2] });
    }
  }
  return { ok: true, items: rows };
}

function readYoutubeApiKey_() {
  var props = PropertiesService.getScriptProperties();
  return String(props.getProperty("YOUTUBE_API_KEY") || "").trim();
}

/**
 * YouTube Data API v3 搜尋（金鑰放指令碼屬性 YOUTUBE_API_KEY，勿放前端）
 */
function youtubeSearch_(body) {
  var session = resolveSession_(body.token);
  if (!session) return { ok: false, error: "未登入或工作階段已過期" };
  var key = readYoutubeApiKey_();
  if (!key) {
    return {
      ok: false,
      error:
        "後端尚未設定 YOUTUBE_API_KEY。請在 Apps Script「專案設定 → 指令碼屬性」新增此名稱並貼上 YouTube Data API v3 金鑰。",
    };
  }
  var q = String(body.q || body.query || "").trim();
  if (!q) return { ok: false, error: "請輸入歌名或歌手" };
  var maxResults = Number(body.maxResults);
  if (isNaN(maxResults) || maxResults < 1) maxResults = 10;
  if (maxResults > 15) maxResults = 15;
  var url =
    "https://www.googleapis.com/youtube/v3/search?part=snippet&type=video" +
    "&videoCategoryId=10&maxResults=" +
    encodeURIComponent(String(maxResults)) +
    "&q=" +
    encodeURIComponent(q) +
    "&key=" +
    encodeURIComponent(key);
  var res = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
  var code = res.getResponseCode();
  var raw = res.getContentText() || "{}";
  var data;
  try {
    data = JSON.parse(raw);
  } catch (e) {
    return { ok: false, error: "YouTube 回應不是 JSON（HTTP " + code + "）" };
  }
  if (code < 200 || code >= 300) {
    var msg = (data.error && data.error.message) || "YouTube HTTP " + code;
    if (code === 403 || /quota/i.test(String(msg))) {
      msg = "YouTube 搜尋配額已用完，請改播熱門清單或明日再搜。";
    }
    return { ok: false, error: msg, status: code };
  }
  var items = data.items || [];
  var tracks = [];
  for (var i = 0; i < items.length; i++) {
    var it = items[i];
    var vid = it && it.id && it.id.videoId ? String(it.id.videoId) : "";
    if (!vid) continue;
    var sn = it.snippet || {};
    var thumbs = sn.thumbnails || {};
    var thumb =
      (thumbs.medium && thumbs.medium.url) ||
      (thumbs.default && thumbs.default.url) ||
      "";
    tracks.push({
      id: vid,
      title: String(sn.title || vid),
      thumb: thumb,
    });
  }
  return { ok: true, tracks: tracks };
}

/**
 * 語音／文字／圖片 → 後端持金鑰呼叫 Gemini 3.1 Flash-Lite
 * 金鑰請放「專案設定 → 指令碼屬性」：GEMINI_API_KEY（必要）、GEMINI_MODEL（可選）
 *
 * body: {
 *   token, userText?, systemInstruction?, temperature?, maxOutputTokens?,
 *   audio?: { mimeType, data }, image?: { mimeType, data }, model?
 * }
 */
function deepseekAssist_(body, session) {
  var key = readDeepseekApiKey_();
  if (!key) {
    return {
      ok: false,
      error:
        "後端尚未設定 DEEPSEEK_API_KEY。請在指令碼屬性新增 DEEPSEEK_API_KEY，並設 LLM_BACKEND=deepseek。",
    };
  }
  var userText = String(body.userText || "").trim();
  if (!userText) {
    return {
      ok: false,
      error:
        "DeepSeek-R1 只接受文字。請打字，或先用語音辨識成字再送出。",
    };
  }
  var props = PropertiesService.getScriptProperties();
  var model = String(
    props.getProperty("DEEPSEEK_MODEL") || "deepseek-reasoner"
  ).trim();
  if (!model) model = "deepseek-reasoner";

  var temperature = Number(body.temperature);
  if (isNaN(temperature)) temperature = 0.3;
  var maxOutputTokens = Number(body.maxOutputTokens);
  if (isNaN(maxOutputTokens) || maxOutputTokens < 16) maxOutputTokens = 800;

  var messages = [];
  var sys = String(body.systemInstruction || "").trim();
  if (sys) messages.push({ role: "system", content: sys });
  messages.push({ role: "user", content: userText });

  var payload = {
    model: model,
    messages: messages,
    temperature: temperature,
    max_tokens: maxOutputTokens,
  };

  var res = UrlFetchApp.fetch("https://api.deepseek.com/v1/chat/completions", {
    method: "post",
    contentType: "application/json",
    headers: { Authorization: "Bearer " + key },
    payload: JSON.stringify(payload),
    muteHttpExceptions: true,
  });
  var code = res.getResponseCode();
  var raw = res.getContentText() || "{}";
  var data;
  try {
    data = JSON.parse(raw);
  } catch (e) {
    return { ok: false, error: "DeepSeek 回應不是 JSON（HTTP " + code + "）" };
  }
  if (code < 200 || code >= 300) {
    var msg = (data.error && data.error.message) || "DeepSeek HTTP " + code;
    if (code === 401 || /api.?key|unauth/i.test(String(msg))) {
      msg = "後端 DeepSeek 金鑰無效。請更新指令碼屬性 DEEPSEEK_API_KEY。";
    }
    return { ok: false, error: msg, status: code };
  }
  var text = "";
  if (
    data.choices &&
    data.choices[0] &&
    data.choices[0].message &&
    data.choices[0].message.content
  ) {
    text = String(data.choices[0].message.content);
  }
  text = String(text || "").trim();
  return {
    ok: true,
    text: text,
    model: model,
    account: session.account,
  };
}

function geminiAssist_(body) {
  var session = resolveSession_(body.token);
  if (!session) return { ok: false, error: "未登入或工作階段已過期" };

  var audio = body.audio && typeof body.audio === "object" ? body.audio : null;
  var image = body.image && typeof body.image === "object" ? body.image : null;
  var audioData = audio && audio.data ? String(audio.data) : "";
  var imageData = image && image.data ? String(image.data) : "";
  var wantDeepseek = llmBackend_() === "deepseek";
  if (wantDeepseek && !audioData && !imageData) {
    var ds = deepseekAssist_(body, session);
    if (ds && ds.ok) return ds;
    if (!readGeminiApiKey_()) return ds;
    // DeepSeek 失敗時改走 Gemini 備用
  }
  if (wantDeepseek && (audioData || imageData) && !readGeminiApiKey_()) {
    return {
      ok: false,
      error:
        "DeepSeek-R1 不接受錄音／圖片。請改打字，或同時設定 GEMINI_API_KEY 當備用處理語音／圖片。",
    };
  }

  var key = readGeminiApiKey_();
  if (!key) {
    return {
      ok: false,
      error:
        "後端尚未設定 GEMINI_API_KEY。請在這份專案「專案設定 → 指令碼屬性」新增名稱 GEMINI_API_KEY（含底線）並按儲存。不必重新部署。",
    };
  }

  var props = PropertiesService.getScriptProperties();
  var model = String(
    props.getProperty("GEMINI_MODEL") ||
      body.model ||
      "gemini-3.1-flash-lite"
  ).trim();
  if (!model) model = "gemini-3.1-flash-lite";

  var userText = String(body.userText || "").trim();

  if (!userText && !audioData && !imageData) {
    return { ok: false, error: "缺少文字、語音或圖片" };
  }
  // Apps Script 請求體有限：過長 base64 會失敗
  if (audioData.length > 2500000) {
    return { ok: false, error: "錄音太長，請縮短到約 20 秒內再試" };
  }
  if (imageData.length > 2500000) {
    return { ok: false, error: "圖片太大，請換較小的照片再試" };
  }

  var parts = [];
  if (audioData) {
    parts.push({
      inlineData: {
        mimeType: String(audio.mimeType || "audio/wav"),
        data: audioData,
      },
    });
  }
  if (imageData) {
    parts.push({
      inlineData: {
        mimeType: String(image.mimeType || "image/jpeg"),
        data: imageData,
      },
    });
  }
  if (userText) parts.push({ text: userText });

  var temperature = Number(body.temperature);
  if (isNaN(temperature)) temperature = 0.3;
  var maxOutputTokens = Number(body.maxOutputTokens);
  if (isNaN(maxOutputTokens) || maxOutputTokens < 16) maxOutputTokens = 400;

  var payload = {
    contents: [{ role: "user", parts: parts }],
    generationConfig: {
      temperature: temperature,
      maxOutputTokens: maxOutputTokens,
    },
  };
  var sys = String(body.systemInstruction || "").trim();
  if (sys) {
    payload.systemInstruction = { parts: [{ text: sys }] };
  }

  var url =
    "https://generativelanguage.googleapis.com/v1beta/models/" +
    encodeURIComponent(model) +
    ":generateContent";

  var res = UrlFetchApp.fetch(url, {
    method: "post",
    contentType: "application/json",
    headers: { "x-goog-api-key": key },
    payload: JSON.stringify(payload),
    muteHttpExceptions: true,
  });

  var code = res.getResponseCode();
  var raw = res.getContentText() || "{}";
  var data;
  try {
    data = JSON.parse(raw);
  } catch (e) {
    return { ok: false, error: "Gemini 回應不是 JSON（HTTP " + code + "）" };
  }

  if (code < 200 || code >= 300) {
    var msg =
      (data.error && data.error.message) || "Gemini HTTP " + code;
    if (
      code === 401 ||
      /OAuth|ACCESS_TOKEN|UNAUTHENTICATED|API_KEY/i.test(String(msg))
    ) {
      msg =
        "後端 Gemini 金鑰無效或已撤銷。請在 Apps Script 指令碼屬性更新 GEMINI_API_KEY。";
    }
    return { ok: false, error: msg, status: code };
  }

  var outParts =
    data.candidates &&
    data.candidates[0] &&
    data.candidates[0].content &&
    data.candidates[0].content.parts
      ? data.candidates[0].content.parts
      : [];
  var text = "";
  for (var i = 0; i < outParts.length; i++) {
    if (outParts[i] && outParts[i].text) text += outParts[i].text;
  }
  text = String(text || "").trim();

  return {
    ok: true,
    text: text,
    model: model,
    account: session.account,
  };
}

function mimoTts_(body) {
  var session = resolveSession_(body.token);
  if (!session) return { ok: false, error: "未登入或工作階段已過期" };

  var key = readMimoApiKey_();
  if (!key) {
    return {
      ok: false,
      error:
        "後端尚未設定 MIMO_API_KEY。請到 Xiaomi MiMo 開放平台申請金鑰，並在指令碼屬性新增 MIMO_API_KEY。",
    };
  }

  var text = String(body.text || body.userText || "")
    .replace(/<\/?[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!text) return { ok: false, error: "沒有要朗讀的文字" };
  if (text.length > 400) text = text.slice(0, 400);

  var props = PropertiesService.getScriptProperties();
  var model = String(
    props.getProperty("MIMO_TTS_MODEL") || "mimo-v2.5-tts"
  ).trim();
  if (!model) model = "mimo-v2.5-tts";
  var voice = String(props.getProperty("MIMO_TTS_VOICE") || "冰糖").trim();
  if (!voice) voice = "冰糖";
  var style = String(
    props.getProperty("MIMO_TTS_STYLE") ||
      "用自然溫柔的台灣國語，語速中等，像朋友說話。"
  ).trim();

  var payload = {
    model: model,
    messages: [
      { role: "user", content: style },
      { role: "assistant", content: text },
    ],
    audio: { format: "mp3", voice: voice },
  };

  var res = UrlFetchApp.fetch(
    "https://api.xiaomimimo.com/v1/chat/completions",
    {
      method: "post",
      contentType: "application/json",
      headers: { Authorization: "Bearer " + key },
      payload: JSON.stringify(payload),
      muteHttpExceptions: true,
    }
  );
  var code = res.getResponseCode();
  var raw = res.getContentText() || "{}";
  var data;
  try {
    data = JSON.parse(raw);
  } catch (e) {
    return { ok: false, error: "MiMo TTS 回應不是 JSON（HTTP " + code + "）" };
  }
  if (code < 200 || code >= 300) {
    var msg = (data.error && data.error.message) || "MiMo TTS HTTP " + code;
    if (code === 401 || /api.?key|unauth/i.test(String(msg))) {
      msg = "後端 MiMo 金鑰無效。請更新指令碼屬性 MIMO_API_KEY。";
    }
    return { ok: false, error: msg, status: code };
  }
  var audioB64 = "";
  var mime = "audio/mpeg";
  try {
    var msgObj =
      data.choices && data.choices[0] && data.choices[0].message
        ? data.choices[0].message
        : {};
    if (msgObj.audio && msgObj.audio.data) {
      audioB64 = String(msgObj.audio.data);
      if (msgObj.audio.format === "wav") mime = "audio/wav";
    }
  } catch (e2) {}
  if (!audioB64) {
    return { ok: false, error: "MiMo 沒有回傳音訊資料" };
  }
  return {
    ok: true,
    mimeType: mime,
    data: audioB64,
    voice: voice,
    model: model,
    account: session.account,
  };
}

/**
 * 在編輯器執行一次：設定後端 Gemini 金鑰（不會出現在前端）。
 * 用法：選取函式 setupGeminiKey → 執行，或 clasp run（勿把金鑰提交 git）
 */
function setupGeminiKey() {
  var uiKey = ""; // 若用編輯器執行，請先把金鑰貼在下一行再執行，跑完請清空
  // 例：uiKey = "AQ.xxxx";
  var props = PropertiesService.getScriptProperties();
  if (!uiKey) {
    var existing = props.getProperty("GEMINI_API_KEY");
    return existing
      ? "已有 GEMINI_API_KEY（長度 " + String(existing).length + "），模型=" +
          (props.getProperty("GEMINI_MODEL") || "gemini-3.1-flash-lite")
      : "尚未設定：請在函式內填 uiKey 後再執行，或到「專案設定 → 指令碼屬性」新增 GEMINI_API_KEY";
  }
  props.setProperty("GEMINI_API_KEY", String(uiKey).trim());
  props.setProperty("GEMINI_MODEL", "gemini-3.1-flash-lite");
  return "已寫入 GEMINI_API_KEY / GEMINI_MODEL";
}

/**
 * 在編輯器執行：查看或寫入 MIMO_API_KEY（TTS）。
 * 請把金鑰貼在 uiKey 再執行，跑完請把 uiKey 清空。
 * 部署網頁應用程式時仍選 doGet／任何人即可，不必執行 mimoTts（由小一前端 POST）。
 */
function setupMimoKey() {
  var uiKey = ""; // 貼上 Xiaomi MiMo API Key 後執行，跑完請清空
  var props = PropertiesService.getScriptProperties();
  if (!uiKey) {
    var existing = props.getProperty("MIMO_API_KEY");
    return existing
      ? "已有 MIMO_API_KEY（長度 " +
          String(existing).length +
          "），音色=" +
          (props.getProperty("MIMO_TTS_VOICE") || "冰糖")
      : "尚未設定：請在函式內填 uiKey 後再執行，或到「專案設定 → 指令碼屬性」新增 MIMO_API_KEY";
  }
  props.setProperty("MIMO_API_KEY", String(uiKey).trim());
  if (!props.getProperty("MIMO_TTS_VOICE")) {
    props.setProperty("MIMO_TTS_VOICE", "冰糖");
  }
  if (!props.getProperty("MIMO_TTS_MODEL")) {
    props.setProperty("MIMO_TTS_MODEL", "mimo-v2.5-tts");
  }
  return "已寫入 MIMO_API_KEY／mimo-v2.5-tts／冰糖";
}

/**
 * 在編輯器／clasp 執行：寫入 DEEPSEEK_API_KEY，並把文字思考改走雲端 R1。
 * 錄音／圖片仍用 GEMINI_API_KEY。跑完請把參數清空，勿把金鑰提交 git。
 */
function setupDeepseekKey(uiKey) {
  uiKey = String(uiKey || "").trim();
  var props = PropertiesService.getScriptProperties();
  if (!uiKey) {
    var existing = props.getProperty("DEEPSEEK_API_KEY");
    return existing
      ? "已有 DEEPSEEK_API_KEY（長度 " +
          String(existing).length +
          "），後端=" +
          (llmBackend_() || "gemini")
      : "尚未設定：請用 clasp run 傳入金鑰，或到指令碼屬性新增 DEEPSEEK_API_KEY";
  }
  props.setProperty("DEEPSEEK_API_KEY", uiKey);
  props.setProperty("LLM_BACKEND", "deepseek");
  props.setProperty("DEEPSEEK_MODEL", "deepseek-reasoner");
  return "已寫入 DEEPSEEK_API_KEY，文字思考改走 deepseek-reasoner";
}

/**
 * 編輯器／clasp 探測：思考走 Gemini，朗讀走 MiMo。不可從網頁 doPost 呼叫。
 */
function testPipelineOnce() {
  var out = {
    llmBackend: llmBackend_() || "gemini",
    hasGeminiKey: Boolean(readGeminiApiKey_()),
    hasMimoKey: Boolean(readMimoApiKey_()),
    gemini: null,
    mimo: null,
  };

  var gem = geminiAssist_({
    token: "",
    userText: "用十個字以內自我介紹，你叫小一。",
    maxOutputTokens: 64,
    temperature: 0.2,
  });
  if (gem && gem.error === "未登入或工作階段已過期") {
    var key = readGeminiApiKey_();
    var model = "gemini-3.1-flash-lite";
    var res = UrlFetchApp.fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/" +
        encodeURIComponent(model) +
        ":generateContent",
      {
        method: "post",
        contentType: "application/json",
        headers: { "x-goog-api-key": key },
        payload: JSON.stringify({
          contents: [
            {
              role: "user",
              parts: [{ text: "用十個字以內自我介紹，你叫小一。" }],
            },
          ],
          generationConfig: { temperature: 0.2, maxOutputTokens: 64 },
        }),
        muteHttpExceptions: true,
      }
    );
    var code = res.getResponseCode();
    var data = {};
    try {
      data = JSON.parse(res.getContentText() || "{}");
    } catch (e) {}
    var text = "";
    try {
      var parts =
        data.candidates[0].content.parts || [];
      for (var i = 0; i < parts.length; i++) {
        if (parts[i].text) text += parts[i].text;
      }
    } catch (e2) {}
    out.gemini = {
      ok: code >= 200 && code < 300 && Boolean(text),
      status: code,
      text: String(text).trim(),
      model: model,
      error: code >= 200 && code < 300 ? "" : ((data.error && data.error.message) || ("HTTP " + code)),
    };
  } else {
    out.gemini = {
      ok: Boolean(gem && gem.ok),
      text: gem && gem.text,
      model: gem && gem.model,
      error: gem && gem.error,
    };
  }

  var speak = (out.gemini && out.gemini.text) || "你好，我是小一。";
  var mimo = mimoTts_({ token: "", text: speak });
  if (mimo && mimo.error === "未登入或工作階段已過期") {
    var mkey = readMimoApiKey_();
    var voice = "冰糖";
    var mmodel = "mimo-v2.5-tts";
    var mres = UrlFetchApp.fetch(
      "https://api.xiaomimimo.com/v1/chat/completions",
      {
        method: "post",
        contentType: "application/json",
        headers: { Authorization: "Bearer " + mkey },
        payload: JSON.stringify({
          model: mmodel,
          messages: [
            {
              role: "user",
              content: "用自然溫柔的台灣國語，語速中等，像朋友說話。",
            },
            { role: "assistant", content: String(speak).slice(0, 400) },
          ],
          audio: { format: "mp3", voice: voice },
        }),
        muteHttpExceptions: true,
      }
    );
    var mcode = mres.getResponseCode();
    var mdata = {};
    try {
      mdata = JSON.parse(mres.getContentText() || "{}");
    } catch (e3) {}
    var audioLen = 0;
    try {
      audioLen = String(mdata.choices[0].message.audio.data || "").length;
    } catch (e4) {}
    out.mimo = {
      ok: mcode >= 200 && mcode < 300 && audioLen > 0,
      status: mcode,
      audioChars: audioLen,
      voice: voice,
      model: mmodel,
      error:
        mcode >= 200 && mcode < 300
          ? audioLen
            ? ""
            : "MiMo 沒有回傳音訊資料"
          : ((mdata.error && mdata.error.message) || ("HTTP " + mcode)),
    };
  } else {
    out.mimo = {
      ok: Boolean(mimo && mimo.ok),
      error: mimo && mimo.error,
      mimeType: mimo && mimo.mimeType,
    };
  }
  return out;
}

/**
 * 在 Apps Script 編輯器手動執行此函式，可清空小一工作階段／歷史／待驗證。
 * 不會刪除試算表，也不會清空 PATS users。
 */
function clearAllAccountData() {
  var ss = getSpreadsheet_();
  ensureSheets_(ss);
  ["Sessions", "History", "Pending"].forEach(function (name) {
    var sheet = ss.getSheetByName(name);
    if (!sheet) return;
    var last = sheet.getLastRow();
    if (last > 1) sheet.deleteRows(2, last - 1);
  });
  return "已清空 Sessions / History / Pending（未動 PATS users）";
}
