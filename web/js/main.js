(() => {
const { classIds } = window.AppConstants;
const { ensureClass, state, createStudent } = window.AppState;
const { showMessage } = window.AppUtils;

function initClassData() {
  classIds.forEach((id) => ensureClass(id));
  window.AppUtils.fillClassSelects({
    "class-select": state.currentClass,
    "ranking-class-select": state.rankingClass,
    "seating-class-select": state.seatingClass
  });
  if (!state.classes[state.currentClass].length) {
    state.classes[state.currentClass].push(createStudent());
  }
}

async function init() {
  window.AppStorage.bootstrapFromLocal();
  window.AppTabs.initTabs();
  initClassData();
  window.AppPoints.initPoints();
  window.AppRanking.bindRankingControls();
  window.AppSettings.initSettings();
  window.AppStorage.bindStorageButtons();
  window.AppLottery.initLottery();
  window.AppGroups.initGroups();

  await window.AppStorage.bootstrapFromCloudIfEmpty();

  document.getElementById("class-select").value = state.currentClass;
  document.getElementById("unit-select").value = String(state.currentUnit);
  document.getElementById("ranking-class-select").value = state.rankingClass;
  document.getElementById("seating-class-select").value = state.seatingClass;

  window.AppPoints.renderTable();
  window.AppSettings.renderRankSettings();
  window.AppRanking.renderRankingViews();
  window.AppGroups.renderSeating();
  showMessage("四年级已从 0 开始计分。三年级成绩已封存，可在表格最后一列和座位分组中查看。");
}

init();
})();
