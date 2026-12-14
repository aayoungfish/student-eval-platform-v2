(() => {
const { state, ensureClass, createStudent } = window.AppState;
const { defaultOssConfig, defaultRosters = {}, lotteryItems: defaultLotteryItems } = window.AppConstants;
const { showMessage } = window.AppUtils;
const LOCAL_KEY = "student-eval-platform-data-v1";
// 运行期数据通道：api = 同源服务（只访问站点域名），oss = 直连阿里云 OSS
let dataMode = "oss";

function ensureOssConfig() {
  // 只补齐缺失字段，不覆盖已有配置（原来每次都用默认配置整体覆盖）
  state.storageConfig = { ...defaultOssConfig, ...(state.storageConfig || {}) };
}

function seedDefaultRosters() {
  Object.entries(defaultRosters).forEach(([classId, roster]) => {
    if (!Array.isArray(roster) || !roster.length) return;
    ensureClass(classId);
    const hasNames = state.classes[classId].some((s) => String(s.name || "").trim());
    if (hasNames) return;

    state.classes[classId] = roster.map((row) => {
      const student = createStudent();
      student.id = String(row.id);
      student.name = String(row.name || "").trim();
      return student;
    });

    if (!state.seating[classId]) {
      state.seating[classId] = {
        groups: Array.from({ length: window.AppConstants.GROUP_COUNT }, () => []),
        pairLeaders: Array(6).fill(""),
        scores: Array(window.AppConstants.GROUP_COUNT).fill(0),
        genderById: {},
        boyCount: null
      };
    }
    const board = state.seating[classId];
    if (!board.genderById || typeof board.genderById !== "object") board.genderById = {};
    const hasGender = Object.keys(board.genderById).length > 0;
    if (!hasGender) {
      roster.forEach((row) => {
        board.genderById[String(row.id)] = row.gender === "girl" ? "girl" : "boy";
      });
      board.boyCount = roster.filter((row) => row.gender !== "girl").length;
    }
  });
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
    storageConfig: state.storageConfig,
    seatingClass: state.seatingClass,
    seating: state.seating,
    schoolYear: state.schoolYear || 4,
    lotteryItems: state.lotteryItems
  };
}

function promoteClassId(id) {
  const { classIds, classPromoteMap } = window.AppConstants;
  const next = classPromoteMap[String(id)] || String(id || "");
  return classIds.includes(next) ? next : classIds[0];
}

function migratePromotedClasses(data) {
  const { classPromoteMap } = window.AppConstants;
  const classes = { ...(data.classes || {}) };
  const seating = { ...(data.seating || {}) };
  const progressAwards = { ...(data.progressAwards || {}) };

  Object.entries(classPromoteMap).forEach(([from, to]) => {
    const fromList = classes[from];
    const toHasNames = Array.isArray(classes[to]) && classes[to].some((s) => String(s.name || "").trim());
    if (Array.isArray(fromList) && fromList.length && !toHasNames) {
      classes[to] = JSON.parse(JSON.stringify(fromList));
    }
    if (seating[from] && !seating[to]) seating[to] = JSON.parse(JSON.stringify(seating[from]));
    if (progressAwards[from] && !progressAwards[to]) progressAwards[to] = JSON.parse(JSON.stringify(progressAwards[from]));
  });

  return { ...data, classes, seating, progressAwards };
}

function archiveGrade3AndStartYear4(classes) {
  const { createEmptyUnits, ensureStudentUnits } = window.AppState;
  let archived = 0;
  Object.values(classes || {}).forEach((list) => {
    if (!Array.isArray(list)) return;
    list.forEach((student) => {
      ensureStudentUnits(student);
      if (student.grade3Units) return;
      student.grade3Units = JSON.parse(JSON.stringify(student.units));
      student.units = createEmptyUnits();
      student.corrected = true;
      archived += 1;
    });
  });
  return archived;
}

function applySnapshot(data) {
  if (!data || typeof data !== "object") return false;
  const migrated = migratePromotedClasses(data);
  const alreadyYear4 = Number(migrated.schoolYear) === 4;
  if (!alreadyYear4) {
    archiveGrade3AndStartYear4(migrated.classes);
    migrated.schoolYear = 4;
    migrated.currentUnit = 1;
    migrated.progressAwards = {};
  } else {
    Object.values(migrated.classes || {}).forEach((list) => {
      if (!Array.isArray(list)) return;
      list.forEach((student) => window.AppState.ensureStudentUnits(student));
    });
  }

  state.currentClass = promoteClassId(migrated.currentClass);
  state.currentUnit = alreadyYear4 ? (Number(migrated.currentUnit) || 1) : 1;
  state.rankingClass = promoteClassId(migrated.rankingClass || migrated.currentClass);
  state.classes = migrated.classes || {};
  state.progressAwards = migrated.progressAwards || {};
  state.rankConfig = Array.isArray(migrated.rankConfig) ? migrated.rankConfig : state.rankConfig;
  state.seatingClass = promoteClassId(migrated.seatingClass || migrated.currentClass);
  state.seating = migrated.seating && typeof migrated.seating === "object" ? migrated.seating : {};
  state.schoolYear = 4;
  if (Array.isArray(migrated.lotteryItems) && migrated.lotteryItems.length === defaultLotteryItems.length) {
    state.lotteryItems = migrated.lotteryItems.map((item, index) =>
      typeof item === "string" ? item : defaultLotteryItems[index]
    );
  } else {
    state.lotteryItems = JSON.parse(JSON.stringify(defaultLotteryItems));
  }
  ensureOssConfig();
  state.rankConfig = state.rankConfig.map((item) => ({
    ...item,
    name: item.name === "侦探加" ? "侦探家" : item.name
  }));

  window.AppConstants.classIds.forEach((id) => ensureClass(id));
  seedDefaultRosters();
  if (!alreadyYear4) saveLocalSilently();
  return true;
}

function refreshLoadedViews() {
  window.AppUtils.fillClassSelects({
    "class-select": state.currentClass,
    "ranking-class-select": state.rankingClass,
    "seating-class-select": state.seatingClass
  });
  const unitSelect = document.getElementById("unit-select");
  if (unitSelect) unitSelect.value = String(state.currentUnit);
  if (window.AppPoints) window.AppPoints.renderTable();
  if (window.AppSettings) window.AppSettings.renderRankSettings();
  if (window.AppRanking) window.AppRanking.renderRankingViews();
  if (window.AppGroups) window.AppGroups.renderSeating();
  if (window.AppLottery) {
    window.AppLottery.refreshWheel();
    window.AppLottery.renderBlankEditors();
  }
}

function saveLocalSilently() {
  localStorage.setItem(LOCAL_KEY, JSON.stringify(snapshot()));
}

function loadLocalSilently() {
  const raw = localStorage.getItem(LOCAL_KEY);
  if (!raw) return false;
  return applySnapshot(JSON.parse(raw));
}

function timeoutMs() {
  const n = Number(state.storageConfig && state.storageConfig.requestTimeoutMs);
  return Number.isFinite(n) && n > 0 ? n : 8000;
}

function apiTimeoutMs() {
  const n = Number(state.storageConfig && state.storageConfig.apiTimeoutMs);
  return Number.isFinite(n) && n > 0 ? n : 25000;
}

function isApiMode() {
  return dataMode === "api";
}

function modeLabel() {
  return isApiMode() ? "同源服务" : "OSS 直连";
}

function setSyncMode() {
  const el = document.getElementById("sync-mode");
  if (!el) return;
  el.textContent = isApiMode()
    ? "数据通道：同源服务 —— 只访问网站自己的域名，校园网可用"
    : "数据通道：OSS 直连 —— 校园网若拦截 OSS 域名，请改用离线文件";
  el.style.color = isApiMode() ? "#0f766e" : "#b45309";
  el.style.borderColor = isApiMode() ? "#99f6e4" : "#fde68a";
  el.style.background = isApiMode() ? "#f0fdfa" : "#fffbeb";
}

// 自动识别部署环境：Node 服务提供 /api/health，探测成功即走同源；
// GitHub Pages 等纯静态部署探测失败，自动回退 OSS 直连。
async function detectDataMode() {
  ensureOssConfig();
  const cfg = state.storageConfig;
  if (cfg.mode === "api") dataMode = "api";
  else if (cfg.mode === "oss") dataMode = "oss";
  else {
    try {
      const resp = await fetchWithTimeout(
        cfg.apiHealthUrl || "./api/health",
        { method: "GET", cache: "no-store" },
        6000
      );
      const info = await resp.json();
      dataMode = resp.ok && info && info.ok === true ? "api" : "oss";
    } catch (_error) {
      dataMode = "oss";
    }
  }
  setSyncMode();
  return dataMode;
}

function endpoint() {
  return isApiMode()
    ? {
        read: state.storageConfig.dataApiUrl || "./api/data",
        write: state.storageConfig.dataApiUrl || "./api/data"
      }
    : { read: state.storageConfig.ossReadUrl, write: state.storageConfig.ossWriteUrl };
}

// 带超时的请求：校园网把连接挂住时，不让页面一直转圈
async function fetchWithTimeout(url, options = {}, ms) {
  if (typeof AbortController === "undefined") return fetch(url, options);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), Number(ms) > 0 ? Number(ms) : timeoutMs());
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

function ossHostHint() {
  try {
    return new URL(state.storageConfig.ossReadUrl).hostname;
  } catch (_error) {
    return "OSS 域名";
  }
}

// 把底层网络错误翻译成可执行的提示，而不是一律归咎于 CORS
function explainFetchError(error) {
  const api = isApiMode();
  const wait = Math.round((api ? apiTimeoutMs() : timeoutMs()) / 1000);
  if (error && error.name === "AbortError") {
    return api
      ? `连接超时（${wait} 秒无响应）。同源服务可能正在启动（Render 免费版闲置后会休眠），请稍等半分钟再试一次。`
      : `连接超时（${wait} 秒无响应）。校园网可能拦截了 ${ossHostHint()}，请换手机热点，或让信息中心放行该域名。`;
  }
  const raw = String((error && error.message) || "");
  if (/Failed to fetch|NetworkError|Load failed|ERR_/i.test(raw)) {
    if (api) {
      return "连不上同源服务：网站服务可能正在启动或暂时不可用，请刷新页面重试；本机数据仍完整，也可点「导出数据文件」备份。";
    }
    return `连不上云端：DNS 解析失败、连接被阻断或 HTTPS 证书不被信任。校园网常见原因是未放行 ${ossHostHint()}。可换手机热点验证，或用下方「导出数据文件 / 从文件导入」离线使用。`;
  }
  return raw || "未知网络错误";
}

async function readJsonResponse(resp, sourceName) {
  if (!resp.ok) {
    let detail = "";
    try { detail = (await resp.text()).slice(0, 120); } catch (_error) { /* ignore */ }
    return { error: `${sourceName}失败：HTTP ${resp.status} ${detail}` };
  }
  try {
    return { data: await resp.json() };
  } catch (_error) {
    return { error: `${sourceName}失败：返回的不是有效 JSON（可能被校园网网关替换成了拦截页）。` };
  }
}

async function saveData() {
  ensureOssConfig();
  saveLocalSilently();

  const { write } = endpoint();
  if (!write) {
    showMessage("数据写入地址未配置。数据已保存在本机。", true);
    return;
  }

  const headers = { "Content-Type": "application/json" };
  if (isApiMode() && state.storageConfig.apiWriteToken) {
    headers["X-Data-Token"] = state.storageConfig.apiWriteToken;
  }
  if (!isApiMode() && state.storageConfig.ossWriteToken) {
    headers.Authorization = `Bearer ${state.storageConfig.ossWriteToken}`;
  }

  let resp;
  try {
    resp = await fetchWithTimeout(write, {
      method: "PUT",
      headers,
      body: JSON.stringify(snapshot())
    }, isApiMode() ? apiTimeoutMs() : timeoutMs());
  } catch (error) {
    throw new Error(`保存失败：${explainFetchError(error)} 数据已保存在本机，可点「导出数据文件」带走。`);
  }

  if (!resp.ok) {
    let detail = "";
    try { detail = (await resp.text()).slice(0, 120); } catch (_error) { /* ignore */ }
    throw new Error(`${modeLabel()}保存失败：HTTP ${resp.status} ${detail}。数据已保存在本机。`);
  }
  showMessage(`已保存到本地和云端（${modeLabel()}）。`);
  setSyncStatus(`已保存到本地和云端（${modeLabel()}）。`);
}

async function loadData() {
  ensureOssConfig();

  const { read } = endpoint();
  if (!read) {
    showMessage("数据读取地址未配置。", true);
    setSyncStatus("数据读取地址未配置。", true);
    return;
  }

  let resp;
  try {
    resp = await fetchWithTimeout(read, { method: "GET", cache: "no-store" }, isApiMode() ? apiTimeoutMs() : timeoutMs());
  } catch (error) {
    throw new Error(`加载失败：${explainFetchError(error)}`);
  }

  const result = await readJsonResponse(resp, `${modeLabel()}加载`);
  if (result.error) throw new Error(result.error);
  applySnapshot(result.data);
  saveLocalSilently();
  showMessage(`已从云端加载数据（${modeLabel()}）。`);
  setSyncStatus(`已从云端加载数据（${modeLabel()}）。`);
  refreshLoadedViews();
}

async function loadLocalBackup() {
  const resp = await fetch("./_cloud-data.json");
  if (!resp.ok) throw new Error("本地备份不存在");
  applySnapshot(await resp.json());
  saveLocalSilently();
  showMessage("已从本地备份加载三年级名单；四年级积分已从 0 开始。");
  setSyncStatus("已从本地备份加载数据。");
  refreshLoadedViews();
}

// 离线方案：把当前数据导出成文件，用 U 盘 / 微信传到另一台电脑再导入
function exportDataFile() {
  ensureOssConfig();
  const blob = new Blob([JSON.stringify(snapshot(), null, 2)], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  const now = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  const stamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  a.href = url;
  a.download = `学生评价平台-数据-${stamp}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  showMessage("已导出当前数据文件。可用「从文件导入」在其他电脑恢复，全程不访问外网。");
  setSyncStatus("已导出本地数据文件（离线备份）。");
}

function importDataFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("文件读取失败。"));
    reader.onload = () => {
      try {
        const data = JSON.parse(String(reader.result));
        if (!data || typeof data !== "object" || !data.classes || typeof data.classes !== "object") {
          throw new Error("文件里没有找到班级数据（classes）。");
        }
        applySnapshot(data);
        saveLocalSilently();
        showMessage("已从文件导入数据，并覆盖本机当前数据。");
        setSyncStatus("已从文件导入数据（离线）。");
        refreshLoadedViews();
        resolve();
      } catch (error) {
        reject(new Error(`导入失败：${error.message || "文件格式不正确"}`));
      }
    };
    reader.readAsText(file, "utf-8");
  });
}

// 同源快照：只读网站自己域名下的 data.json，绕开被校园网拦截的 OSS 域名
async function loadSameOriginSnapshot() {
  ensureOssConfig();
  const url = state.storageConfig.sameOriginSnapshotUrl || "./data.json";
  let resp;
  try {
    resp = await fetchWithTimeout(url, { method: "GET", cache: "no-store" });
  } catch (error) {
    const raw = error && error.name === "AbortError"
      ? "请求超时"
      : String((error && error.message) || "网络错误");
    throw new Error(`站点快照读取失败：${raw}`);
  }
  const result = await readJsonResponse(resp, "站点快照读取");
  if (result.error) {
    if (/HTTP 404/.test(result.error)) {
      throw new Error("网站里还没有附带 data.json 快照。请先在能上网的电脑上点「导出数据文件」，把文件改名为 data.json 放进网站目录并重新部署。");
    }
    throw new Error(`${result.error}（若部署在 Render，请确认 /data.json 没有被 rewrite 到 index.html。）`);
  }
  applySnapshot(result.data);
  saveLocalSilently();
  showMessage("已从网站自带的 data.json 快照加载数据（同源，不访问外网）。");
  setSyncStatus("已从站点快照加载数据（同源）。");
  refreshLoadedViews();
}

function bindStorageButtons() {
  document.getElementById("save-data-btn").addEventListener("click", async () => {
    try {
      await saveData();
    } catch (error) {
      showMessage(error.message || "保存失败。", true);
      setSyncStatus("云端保存失败，数据仍在本机。", true);
      console.error("[OSS Save Error]", error);
    }
  });

  document.getElementById("load-data-btn").addEventListener("click", async () => {
    if (!window.confirm("「加载数据」会用云端数据覆盖本机当前数据。确定继续吗？")) return;
    try {
      await loadData();
    } catch (error) {
      const msg = error.message || "加载失败。";
      showMessage(msg, true);
      setSyncStatus(msg, true);
      console.error("[OSS Load Error]", error);
    }
  });

  document.getElementById("export-data-btn").addEventListener("click", () => {
    try {
      exportDataFile();
    } catch (error) {
      showMessage(`导出失败：${error.message || "未知错误"}`, true);
    }
  });

  const fileInput = document.getElementById("import-data-file");
  document.getElementById("import-data-btn").addEventListener("click", () => fileInput.click());
  fileInput.addEventListener("change", async () => {
    const file = fileInput.files && fileInput.files[0];
    if (!file) return;
    if (!window.confirm(`将用「${file.name}」覆盖本机当前数据，确定吗？`)) {
      fileInput.value = "";
      return;
    }
    try {
      await importDataFile(file);
    } catch (error) {
      const msg = error.message || "导入失败。";
      showMessage(msg, true);
      setSyncStatus(msg, true);
      console.error("[Import Error]", error);
    }
    fileInput.value = "";
  });

  document.getElementById("load-snapshot-btn").addEventListener("click", async () => {
    if (!window.confirm("将用网站附带的 data.json 快照覆盖本机当前数据，确定吗？")) return;
    try {
      await loadSameOriginSnapshot();
    } catch (error) {
      const msg = error.message || "站点快照加载失败。";
      showMessage(msg, true);
      setSyncStatus(msg, true);
      console.error("[Snapshot Load Error]", error);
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
  window.AppConstants.classIds.forEach((id) => ensureClass(id));
  seedDefaultRosters();
  saveLocalSilently();
}

function hasNamedStudents() {
  return Object.values(state.classes || {}).some((arr) =>
    Array.isArray(arr) && arr.some((s) => String(s.name || "").trim())
  );
}

async function bootstrapFromCloudIfEmpty() {
  if (hasNamedStudents()) return;
  try {
    await loadData();
    if (hasNamedStudents()) return;
  } catch (error) {
    console.warn("[OSS auto load]", error);
  }
  try {
    await loadLocalBackup();
  } catch (error) {
    console.warn("[local backup]", error);
  }
}

window.AppStorage = {
  bootstrapFromLocal,
  bootstrapFromCloudIfEmpty,
  detectDataMode,
  setSyncMode,
  bindStorageButtons,
  saveLocalSilently,
  saveData,
  loadData,
  loadLocalBackup,
  exportDataFile,
  importDataFile,
  loadSameOriginSnapshot,
  setSyncStatus
};
})();
