(() => {
const { state, ensureClass, createStudent } = window.AppState;
const { defaultOssConfig, defaultRosters = {}, lotteryItems: defaultLotteryItems } = window.AppConstants;
const { showMessage } = window.AppUtils;
const LOCAL_KEY = "student-eval-platform-data-v1";

function ensureOssConfig() {
  state.storageConfig = { ...defaultOssConfig };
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
  bindStorageButtons,
  saveLocalSilently,
  saveData,
  loadData,
  setSyncStatus
};
})();
