(() => {
  const STORAGE_KEY = "yanagi_survey_demo_responses_v1";
  const config = window.SURVEY_CONFIG || { GAS_ENDPOINT: "", ADMIN_PASSCODE: "yanagi-admin" };
  const isRemoteMode = Boolean(config.GAS_ENDPOINT && config.GAS_ENDPOINT.trim());

  let cachedResponses = [];
  let adminUnlocked = false;

  // DOM Elements
  const surveyView = document.getElementById("survey-view");
  const adminView = document.getElementById("admin-view");
  const openAdminBtn = document.getElementById("open-admin-btn");
  const backToSurveyBtn = document.getElementById("back-to-survey-btn");
  const modeBanner = document.getElementById("mode-banner");

  const surveyForm = document.getElementById("survey-form");
  const thankYouView = document.getElementById("thank-you-view");
  const answerAgainBtn = document.getElementById("answer-again-btn");
  const formError = document.getElementById("form-error");
  const submitBtn = document.getElementById("submit-btn");
  const ruleConsent = document.getElementById("rule-consent");

  const adminLock = document.getElementById("admin-lock");
  const adminContent = document.getElementById("admin-content");
  const adminLoginForm = document.getElementById("admin-login-form");
  const adminPasscodeInput = document.getElementById("admin-passcode-input");
  const adminLoginError = document.getElementById("admin-login-error");
  const totalCountEl = document.getElementById("total-count");
  const responsesList = document.getElementById("responses-list");
  const refreshBtn = document.getElementById("refresh-responses-btn");
  const exportCsvBtn = document.getElementById("export-csv-btn");
  const exportJsonBtn = document.getElementById("export-json-btn");

  function showModeBanner() {
    if (!isRemoteMode) {
      modeBanner.hidden = false;
      modeBanner.textContent =
        "現在プレビュー／デモモードです（回答はこのブラウザ内に一時保存されます）。みんなに配布する際は config.js に Google Apps Script のURLを設定してください。";
    }
  }

  function showError(el, msg) {
    el.textContent = msg;
    el.hidden = false;
  }

  function clearError(el) {
    el.textContent = "";
    el.hidden = true;
  }

  // Local storage helpers (demo mode)
  function loadLocalResponses() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  function saveLocalResponse(entry) {
    const list = loadLocalResponses();
    list.unshift(entry);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  }

  // Submit handler
  surveyForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    clearError(formError);

    const payload = {
      submittedAt: new Date().toISOString(),
      personality: document.getElementById("personality").value.trim(),
      persona: document.getElementById("persona").value.trim(),
      nickname: document.getElementById("nickname").value.trim(),
      catchphrase: document.getElementById("catchphrase").value.trim(),
      episode: document.getElementById("episode").value.trim(),
      other: document.getElementById("other").value.trim(),
    };

    const hasAnyAnswer =
      payload.personality ||
      payload.persona ||
      payload.nickname ||
      payload.catchphrase ||
      payload.episode ||
      payload.other;

    if (!hasAnyAnswer) {
      showError(formError, "少なくとも1つの項目を入力してから送信してください。");
      return;
    }

    if (!ruleConsent.checked) {
      showError(formError, "送信前に「ルールを確認しました」にチェックを入れてください。");
      ruleConsent.focus();
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = "送信中...";

    try {
      if (isRemoteMode) {
        const bodyStr = JSON.stringify(payload);
        try {
          const res = await fetch(config.GAS_ENDPOINT, {
            method: "POST",
            mode: "cors",
            credentials: "omit",
            redirect: "follow",
            headers: { "Content-Type": "text/plain;charset=utf-8" },
            body: bodyStr,
          });
          if (!res.ok) {
            throw new Error(`HTTP ${res.status}`);
          }
          const data = await res.json().catch(() => ({ ok: true }));
          if (data && data.ok === false) {
            throw new Error(data.error || "サーバー側で保存に失敗しました");
          }
        } catch (corsErr) {
          // Google Apps Script の 302 リダイレクトで一部ブラウザが CORS エラーを出す場合のフォールバック
          if (corsErr instanceof TypeError) {
            await fetch(config.GAS_ENDPOINT, {
              method: "POST",
              mode: "no-cors",
              credentials: "omit",
              redirect: "follow",
              headers: { "Content-Type": "text/plain;charset=utf-8" },
              body: bodyStr,
            });
          } else {
            throw corsErr;
          }
        }
      } else {
        saveLocalResponse(payload);
      }

      surveyForm.hidden = true;
      thankYouView.hidden = false;
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      console.error(err);
      showError(formError, "送信に失敗しました。時間をおいてもう一度お試しください。");
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = "匿名で回答を送信する";
    }
  });

  answerAgainBtn.addEventListener("click", () => {
    surveyForm.reset();
    clearError(formError);
    thankYouView.hidden = true;
    surveyForm.hidden = false;
    window.scrollTo({ top: 0, behavior: "smooth" });
  });

  // View switching
  function openAdminView() {
    surveyView.hidden = true;
    adminView.hidden = false;
    if (adminUnlocked) {
      loadAndRenderAdminResponses();
    } else {
      adminPasscodeInput.focus();
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function openSurveyView() {
    adminView.hidden = true;
    surveyView.hidden = false;
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  openAdminBtn.addEventListener("click", openAdminView);
  backToSurveyBtn.addEventListener("click", openSurveyView);

  // Admin unlock
  adminLoginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    clearError(adminLoginError);
    const inputPass = adminPasscodeInput.value.trim();

    if (isRemoteMode) {
      try {
        const url = `${config.GAS_ENDPOINT}?passcode=${encodeURIComponent(inputPass)}`;
        const res = await fetch(url, { credentials: "omit", redirect: "follow" });
        const data = await res.json();
        if (!data.ok) {
          showError(adminLoginError, "合言葉が違います。");
          return;
        }
        adminUnlocked = true;
        cachedResponses = data.responses || [];
        adminLock.hidden = true;
        adminContent.hidden = false;
        renderAdminDashboard(cachedResponses);
      } catch (err) {
        console.error(err);
        showError(adminLoginError, "回答の読み込みに失敗しました。GASの設定を確認してください。");
      }
    } else {
      if (inputPass !== config.ADMIN_PASSCODE) {
        showError(adminLoginError, "合言葉が違います。（初期設定: yanagi-admin）");
        return;
      }
      adminUnlocked = true;
      adminLock.hidden = true;
      adminContent.hidden = false;
      loadAndRenderAdminResponses();
    }
  });

  async function loadAndRenderAdminResponses() {
    if (isRemoteMode) {
      const pass = adminPasscodeInput.value.trim();
      try {
        const res = await fetch(`${config.GAS_ENDPOINT}?passcode=${encodeURIComponent(pass)}`, {
          credentials: "omit",
          redirect: "follow",
        });
        const data = await res.json();
        if (data.ok) {
          cachedResponses = data.responses || [];
          renderAdminDashboard(cachedResponses);
        }
      } catch (err) {
        console.error(err);
      }
    } else {
      cachedResponses = loadLocalResponses();
      renderAdminDashboard(cachedResponses);
    }
  }

  function formatDate(iso) {
    if (!iso) return "";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString("ja-JP", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  function renderAdminDashboard(responses) {
    totalCountEl.textContent = String(responses.length);

    responsesList.innerHTML = "";
    if (responses.length === 0) {
      const empty = document.createElement("div");
      empty.className = "empty-state";
      empty.textContent = "まだ回答がありません。アンケート画面からテスト回答を送信して確認できます。";
      responsesList.appendChild(empty);
      return;
    }

    responses.forEach((r, idx) => {
      const card = document.createElement("article");
      card.className = "response-card";

      const meta = document.createElement("div");
      meta.className = "response-meta";
      meta.innerHTML = `<span>匿名回答 #${responses.length - idx}</span><span>${formatDate(r.submittedAt)}</span>`;
      card.appendChild(meta);

      const grid = document.createElement("div");
      grid.className = "response-grid";

      const fields = [
        ["性格", r.personality],
        ["人物像・イメージ", r.persona],
        ["あだ名・呼び方", r.nickname],
        ["口癖・よく言うセリフ", r.catchphrase],
        ["印象的なエピソード", r.episode],
        ["その他ひとこと", r.other],
      ];

      fields.forEach(([label, value]) => {
        if (!value) return;
        const item = document.createElement("div");
        const lbl = document.createElement("div");
        lbl.className = "response-item-label";
        lbl.textContent = label;
        const body = document.createElement("p");
        body.className = "response-item-body";
        body.textContent = value;
        item.append(lbl, body);
        grid.appendChild(item);
      });

      card.appendChild(grid);
      responsesList.appendChild(card);
    });
  }

  refreshBtn.addEventListener("click", loadAndRenderAdminResponses);

  // CSV Export
  exportCsvBtn.addEventListener("click", () => {
    const headers = [
      "回答日時",
      "性格",
      "人物像・イメージ",
      "あだ名・呼び方",
      "口癖・よく言うセリフ",
      "印象的なエピソード",
      "その他ひとこと",
    ];
    const escapeCsv = (val) => `"${String(val ?? "").replace(/"/g, '""')}"`;
    const rows = cachedResponses.map((r) =>
      [
        formatDate(r.submittedAt),
        r.personality,
        r.persona,
        r.nickname,
        r.catchphrase,
        r.episode,
        r.other,
      ]
        .map(escapeCsv)
        .join(",")
    );
    const bom = "\uFEFF";
    const blob = new Blob([bom + [headers.map(escapeCsv).join(","), ...rows].join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `yanagi-survey-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  });

  // JSON Copy
  exportJsonBtn.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(cachedResponses, null, 2));
      const orig = exportJsonBtn.textContent;
      exportJsonBtn.textContent = "コピーしました！";
      setTimeout(() => {
        exportJsonBtn.textContent = orig;
      }, 1800);
    } catch {
      alert("クリップボードへのコピーに失敗しました。");
    }
  });

  // Init
  showModeBanner();
  if (new URLSearchParams(window.location.search).has("admin")) {
    openAdminView();
  }
})();
