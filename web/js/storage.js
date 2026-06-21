(() => {
const { state, ensureClass } = window.AppState;
const { showMessage } = window.AppUtils;
const LOCAL_KEY = "student-eval-platform-data-v1";

function setSyncStatus(text, isError = false) {
  const el = document.getElementById("sync-status");
  if (!el) return;
  el.textContent = `同步状态：${text}`;
  el.style.color = isError ? "#b91c1c" : "#334155";
  el.style.borderColor = isError ? "#fecaca" : "#c7d2fe";
  el.style.background = isError ? "#fff1f2" : "#f8faff";
}

function snapshot() {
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
  state.storageConfig = { ...state.storageConfig, ...(data.storageConfig || {}) };
  state.rankConfig = state.rankConfig.map((item) => ({
    ...item,
    name: item.name === "侦探加" ? "侦探家" : item.name
  }));

  ["301", "302", "303", "304", "307"].forEach((id) => ensureClass(id));
  return true;
}

function renderStorageConfig() {
  document.getElementById("sync-mode").value = state.storageConfig.mode || "local";
  document.getElementById("oss-bucket").value = state.storageConfig.ossBucket || "";
  document.getElementById("oss-region").value = state.storageConfig.ossRegion || "";
  document.getElementById("oss-object-key").value = state.storageConfig.ossObjectKey || "student-eval/data.json";
  document.getElementById("oss-read-url").value = state.storageConfig.ossReadUrl || "";
  document.getElementById("oss-write-url").value = state.storageConfig.ossWriteUrl || "";
  document.getElementById("oss-write-token").value = state.storageConfig.ossWriteToken || "";
}

function collectStorageConfigFromForm() {
  state.storageConfig.mode = document.getElementById("sync-mode").value;
  state.storageConfig.ossBucket = document.getElementById("oss-bucket").value.trim();
  state.storageConfig.ossRegion = document.getElementById("oss-region").value.trim();
  state.storageConfig.ossObjectKey = document.getElementById("oss-object-key").value.trim() || "student-eval/data.json";
  state.storageConfig.ossReadUrl = document.getElementById("oss-read-url").value.trim();
  state.storageConfig.ossWriteUrl = document.getElementById("oss-write-url").value.trim();
  state.storageConfig.ossWriteToken = document.getElementById("oss-write-token").value.trim();
}

function buildOssUrls() {
  collectStorageConfigFromForm();
  const { ossBucket, ossRegion, ossObjectKey } = state.storageConfig;
  if (!ossBucket || !ossRegion) {
    showMessage("请先填写 Bucket 名称和 Region。", true);
    setSyncStatus("请先填写 Bucket 名称和 Region。", true);
    return;
  }

  const cleanKey = (ossObjectKey || "student-eval/data.json").replace(/^\/+/, "");
  const base = `https://${ossBucket}.${ossRegion}.aliyuncs.com`;
  const fullUrl = `${base}/${cleanKey}`;
  state.storageConfig.ossReadUrl = fullUrl;
  state.storageConfig.ossWriteUrl = fullUrl;
  renderStorageConfig();
  showMessage("已自动生成 OSS 读写 URL。");
  setSyncStatus("已自动生成 OSS 读写 URL。");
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
  collectStorageConfigFromForm();
  saveLocalSilently();

  if (state.storageConfig.mode !== "oss") {
    showMessage("已保存到本地浏览器。");
    setSyncStatus("已保存到本地浏览器。");
    return;
  }

  if (!state.storageConfig.ossWriteUrl) {
    showMessage("请先填写 OSS 写入 URL。", true);
    setSyncStatus("请先填写 OSS 写入 URL。", true);
    return;
  }

  const headers = { "Content-Type": "application/json" };
  if (state.storageConfig.ossWriteToken) headers.Authorization = `Bearer ${state.storageConfig.ossWriteToken}`;

  const resp = await fetch(state.storageConfig.ossWriteUrl, {
    method: "PUT",
    headers,
    body: JSON.stringify(snapshot())
  });

  if (!resp.ok) {
    const detail = await resp.text();
    throw new Error(`云端保存失败: ${resp.status} ${detail.slice(0, 120)}`);
  }
  showMessage("已保存到本地和 OSS 云端。");
  setSyncStatus("已保存到本地和 OSS 云端。");
}

async function loadData() {
  collectStorageConfigFromForm();

  if (state.storageConfig.mode === "oss") {
    if (!state.storageConfig.ossReadUrl) {
      showMessage("请先填写 OSS 读取 URL。", true);
      setSyncStatus("请先填写 OSS 读取 URL。", true);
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
    showMessage("已从 OSS 云端加载数据。");
    setSyncStatus("已从 OSS 云端加载数据。");
  } else {
    if (!loadLocalSilently()) {
      showMessage("本地暂无已保存数据。", true);
      setSyncStatus("本地暂无已保存数据。", true);
      return;
    }
    showMessage("已从本地加载数据。");
    setSyncStatus("已从本地加载数据。");
  }

  document.getElementById("class-select").value = state.currentClass;
  document.getElementById("unit-select").value = String(state.currentUnit);
  document.getElementById("ranking-class-select").value = state.rankingClass;
  renderStorageConfig();
  window.AppPoints.renderTable();
  window.AppSettings.renderRankSettings();
  window.AppRanking.renderRankingViews();
}

function bindStorageButtons() {
  document.getElementById("build-oss-url-btn").addEventListener("click", buildOssUrls);
  document.getElementById("save-sync-config-btn").addEventListener("click", () => {
    collectStorageConfigFromForm();
    saveLocalSilently();
    showMessage("同步配置已保存。");
    setSyncStatus("同步配置已保存。");
  });

  document.getElementById("save-data-btn").addEventListener("click", async () => {
    try {
      await saveData();
    } catch (error) {
      const isFetchError = (error && String(error.message || "").includes("Failed to fetch"));
      const msg = isFetchError
        ? "保存失败：网络/CORS拦截，请检查 OSS 跨域与公开写权限。"
        : (error.message || "保存失败。");
      showMessage(msg, true);
      setSyncStatus(msg, true);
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
}

window.AppStorage = {
  bootstrapFromLocal,
  bindStorageButtons,
  renderStorageConfig,
  saveLocalSilently,
  setSyncStatus
};
})();
