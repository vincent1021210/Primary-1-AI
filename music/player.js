(function () {
  const els = {
    keyword: document.getElementById("keyword"),
    btnSearch: document.getElementById("btnSearch"),
    btnPlay: document.getElementById("btnPlay"),
    btnPause: document.getElementById("btnPause"),
    btnNext: document.getElementById("btnNext"),
    btnHot: document.getElementById("btnHot"),
    results: document.getElementById("results"),
    status: document.getElementById("status"),
    authStatus: document.getElementById("authStatus"),
    googleBtn: document.getElementById("googleBtn"),
  };

  let player = null;
  let playlist = [];
  let currentIndex = 0;
  let hotTracks = [];

  function setStatus(msg) {
    if (els.status) els.status.textContent = msg || "";
  }

  function isLoggedIn() {
    return Boolean(window.XiaoYiAuth?.isLoggedIn?.());
  }

  function refreshAuthUi() {
    const on = isLoggedIn();
    const name = window.XiaoYiAuth?.displayName?.() || "";
    if (els.authStatus) {
      els.authStatus.textContent = on
        ? "已登入" + (name ? "：" + name : "") + "，可搜尋歌曲。"
        : "尚未登入小一：只能播熱門清單。搜尋請先登入。";
    }
    if (els.btnSearch) els.btnSearch.disabled = !on;
  }

  function renderList() {
    if (!els.results) return;
    els.results.innerHTML = playlist
      .map(function (t, idx) {
        const active = idx === currentIndex ? " active" : "";
        return (
          '<div class="track' +
          active +
          '" data-idx="' +
          idx +
          '">' +
          (idx + 1) +
          ". " +
          String(t.title || t.id).replace(/</g, "") +
          "</div>"
        );
      })
      .join("");
  }

  function playTrack(index) {
    if (!playlist.length || !player || typeof player.loadVideoById !== "function") {
      return;
    }
    currentIndex = (index + playlist.length) % playlist.length;
    player.loadVideoById(playlist[currentIndex].id);
    renderList();
    setStatus("播放中：" + playlist[currentIndex].title);
  }

  function playNext() {
    if (!playlist.length) return;
    playTrack(currentIndex + 1);
  }

  window.onYouTubeIframeAPIReady = function () {
    player = new YT.Player("player", {
      height: "200",
      width: "100%",
      videoId: "",
      playerVars: { rel: 0, modestbranding: 1 },
      events: {
        onReady: function () {
          if (playlist.length) playTrack(0);
        },
        onStateChange: function (e) {
          if (e.data === YT.PlayerState.ENDED) playNext();
        },
      },
    });
  };

  async function loadHot() {
    try {
      const res = await fetch("hot.json", { cache: "no-store" });
      const data = await res.json();
      hotTracks = Array.isArray(data) ? data : [];
    } catch (_) {
      hotTracks = [];
    }
    if (!hotTracks.length) {
      setStatus("無法載入熱門清單");
      return;
    }
    playlist = hotTracks.slice();
    currentIndex = 0;
    renderList();
    if (player && typeof player.loadVideoById === "function") playTrack(0);
    else setStatus("已載入熱門清單，播放器就緒後開始");
  }

  async function searchMusic() {
    const q = String(els.keyword?.value || "").trim();
    if (!q) {
      setStatus("請輸入歌名或歌手");
      return;
    }
    if (!isLoggedIn()) {
      setStatus("請先登入小一才能搜尋（未登入可按「熱門清單」）");
      return;
    }
    const auth = window.XiaoYiAuth;
    const session = auth.loadSession?.();
    if (!session?.token) {
      setStatus("登入已失效，請重新登入");
      return;
    }
    setStatus("搜尋中…");
    try {
      const data = await auth.api("youtubeSearch", {
        token: session.token,
        q: q,
        maxResults: 10,
      });
      const tracks = Array.isArray(data.tracks) ? data.tracks : [];
      if (!tracks.length) {
        setStatus("沒有搜尋結果，改播熱門清單");
        await loadHot();
        return;
      }
      playlist = tracks;
      currentIndex = 0;
      renderList();
      playTrack(0);
    } catch (err) {
      setStatus(String(err?.message || err) + "；改播熱門清單");
      await loadHot();
    }
  }

  els.btnSearch?.addEventListener("click", function () {
    searchMusic();
  });
  els.keyword?.addEventListener("keydown", function (e) {
    if (e.key === "Enter") {
      e.preventDefault();
      searchMusic();
    }
  });
  els.btnPlay?.addEventListener("click", function () {
    try {
      player?.playVideo?.();
    } catch (_) {}
  });
  els.btnPause?.addEventListener("click", function () {
    try {
      player?.pauseVideo?.();
    } catch (_) {}
  });
  els.btnNext?.addEventListener("click", playNext);
  els.btnHot?.addEventListener("click", function () {
    loadHot();
  });
  els.results?.addEventListener("click", function (e) {
    const row = e.target.closest(".track");
    if (!row) return;
    const idx = Number(row.getAttribute("data-idx"));
    if (!Number.isFinite(idx)) return;
    playTrack(idx);
  });

  refreshAuthUi();
  if (window.XiaoYiAuth?.mountGoogleSignIn && els.googleBtn) {
    window.XiaoYiAuth.mountGoogleSignIn(els.googleBtn, {
      onSuccess: function () {
        refreshAuthUi();
        setStatus("已登入，可以搜尋歌曲");
      },
      onError: function (err) {
        setStatus("Google 登入失敗：" + (err?.message || err));
      },
    });
  }
  loadHot();
})();
