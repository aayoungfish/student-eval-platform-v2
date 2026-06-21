(() => {
const { classIds } = window.AppConstants;
const { ensureClass, state, createStudent } = window.AppState;
const { showMessage } = window.AppUtils;

function initClassData() {
  classIds.forEach((id) => ensureClass(id));
  if (!state.classes[state.currentClass].length) {
    state.classes[state.currentClass].push(createStudent());
  }
}

function init() {
  window.AppStorage.bootstrapFromLocal();
  window.AppTabs.initTabs();
  initClassData();
  window.AppPoints.initPoints();
  window.AppRanking.bindRankingControls();
  window.AppSettings.initSettings();
  window.AppStorage.bindStorageButtons();
  window.AppLottery.initLottery();

  document.getElementById("class-select").value = state.currentClass;
  document.getElementById("unit-select").value = String(state.currentUnit);
  document.getElementById("ranking-class-select").value = state.rankingClass;

  window.AppPoints.renderTable();
  window.AppSettings.renderRankSettings();
  window.AppStorage.renderStorageConfig();
  window.AppRanking.renderRankingViews();
  showMessage("系统已就绪，可开始录入或导入数据。");
}

init();
})();
