(() => {
const { state, ensureClass } = window.AppState;
const { defaultOssConfig } = window.AppConstants;
const { showMessage } = window.AppUtils;
const LOCAL_KEY = "student-eval-platform-data-v1";

function ensureOssConfig() {
  state.storageConfig = { ...defaultOssConfig };
}

function setSyncStatus(text, isError = false) {
  const el = document.getElementById("sync-status");
  if (!el) return;
  el.textContent = `同步状态：${text}`;
  el.style.color = isError ? "#b91c1c" : "#334155";
  el.style.borderColor = isError ? "#fecaca" : "#c7d2fe";
  el.style.background = isError ? "#fff1f2" : "#f8faff";
}

function snapshot() {
  ensureOssConfig();
  return {
    currentClass: state.currentClass,
    currentUnit: state.currentUnit,
    rankingClass: state.rankingClass,
    classes: state.classes,
    progressAwards: state.progressAwards,
    rankConfig: state.rankConfig,
    storageConfig: state.storageConfig
  };
}

function applySnapshot(data) {
  if (!data || typeof data !== "object") return false;
  state.currentClass = data.currentClass || "301";
  state.currentUnit = Number(data.currentUnit) || 1;
  state.rankingClass = data.rankingClass || state.currentClass;
  state.classes = data.classes || {};
  state.progressAwards = data.progressAwards || {};
  state.rankConfig = Array.isArray(data.rankConfig) ? data.rankConfig : state.rankConfig;
  ensureOssConfig();
  state.rankConfig = state.rankConfig.map((item) => ({
    ...item,
    name: item.name === "侦探加" ? "侦探家" : item.name
  }));

  ["301", "302", "303", "304", "307"].forEach((id) => ensureClass(id));
  return true;
}

function saveLocalSilently() {
  localStorage.setItem(LOCAL_KEY, JSON.stringify(snapshot()));
}

function loadLocalSilently() {
  const raw = localStorage.getItem(LOCAL_KEY);
  if (!raw) return false;
  return applySnapshot(JSON.parse(raw));
}

async function saveData() {
  ensureOssConfig();
  saveLocalSilently();

  if (!state.storageConfig.ossWriteUrl) {
    showMessage("OSS 写入地址未配置。", true);
    return;
  }

  const headers = { "Content-Type": "application/json" };
  if (state.storageConfig.ossWriteToken) {
    headers.Authorization = `Bearer ${state.storageConfig.ossWriteToken}`;
  }

  const resp = await fetch(state.storageConfig.ossWriteUrl, {
    method: "PUT",
    headers,
    body: JSON.stringify(snapshot())
  });

  if (!resp.ok) {
    const detail = await resp.text();
    throw new Error(`云端保存失败: ${resp.status} ${detail.slice(0, 120)}`);
  }
  showMessage("已保存到本地和云端。");
}

async function loadData() {
  ensureOssConfig();

  if (!state.storageConfig.ossReadUrl) {
    showMessage("OSS 读取地址未配置。", true);
    setSyncStatus("OSS 读取地址未配置。", true);
    return;
  }

  const resp = await fetch(state.storageConfig.ossReadUrl, { method: "GET" });
  if (!resp.ok) {
    const detail = await resp.text();
    throw new Error(`云端加载失败: ${resp.status} ${detail.slice(0, 120)}`);
  }
  const data = await resp.json();
  applySnapshot(data);
  saveLocalSilently();
  showMessage("已从云端加载数据。");
  setSyncStatus("已从云端加载数据。");

  document.getElementById("class-select").value = state.currentClass;
  document.getElementById("unit-select").value = String(state.currentUnit);
  document.getElementById("ranking-class-select").value = state.rankingClass;
  window.AppPoints.renderTable();
  window.AppSettings.renderRankSettings();
  window.AppRanking.renderRankingViews();
}

function bindStorageButtons() {
  document.getElementById("save-data-btn").addEventListener("click", async () => {
    try {
      await saveData();
    } catch (error) {
      const isFetchError = (error && String(error.message || "").includes("Failed to fetch"));
      const msg = isFetchError
        ? "保存失败：网络/CORS拦截，请检查 OSS 跨域与公开写权限。"
        : (error.message || "保存失败。");
      showMessage(msg, true);
      console.error("[OSS Save Error]", error);
    }
  });

  document.getElementById("load-data-btn").addEventListener("click", async () => {
    try {
      await loadData();
    } catch (error) {
      const isFetchError = (error && String(error.message || "").includes("Failed to fetch"));
      const msg = isFetchError
        ? "加载失败：网络/CORS拦截，请检查 OSS 跨域与公开读权限。"
        : (error.message || "加载失败。");
      showMessage(msg, true);
      setSyncStatus(msg, true);
      console.error("[OSS Load Error]", error);
    }
  });
}

function bootstrapFromLocal() {
  try {
    loadLocalSilently();
  } catch (_error) {
    // ignore corrupted local data
  }
  ensureOssConfig();
}

window.AppStorage = {
  bootstrapFromLocal,
  bindStorageButtons,
  saveLocalSilently,
  setSyncStatus
};
})();
