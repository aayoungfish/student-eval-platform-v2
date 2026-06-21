(() => {
const { state, ensureClass } = window.AppState;
const { getAccumulatedTotal, getRankData, isStudentCorrected } = window.AppUtils;

function getRankingStudents() {
  ensureClass(state.rankingClass);
  return state.classes[state.rankingClass]
    .filter((student) => String(student.id || "").trim() !== "" && isStudentCorrected(student))
    .map((student) => ({
      id: String(student.id).trim(),
      total: getAccumulatedTotal(student, 3),
      rankData: getRankData(getAccumulatedTotal(student, 3))
    }))
    .sort((a, b) => b.total - a.total);
}

function renderRankingLegend() {
  const el = document.getElementById("ranking-legend");
  el.innerHTML = state.rankConfig.map((rank) => (
    `<span class="rank-legend-item" style="background:${rank.color}">${rank.name}: ${rank.min}-${rank.max}</span>`
  )).join("");
}

function renderRankingGroups(students) {
  const el = document.getElementById("ranking-groups");
  const groups = state.rankConfig.map((rank) => ({ ...rank, ids: [] }));
  students.forEach((student) => {
    const group = groups.find((g) => g.name === student.rankData.name);
    if (group) group.ids.push(student.id);
  });

  el.innerHTML = groups.map((group) => `
    <div class="rank-group-row" style="background:${group.color}">
      <span class="rank-group-title">${group.name}</span>
      ${(group.ids.length ? group.ids : ["暂无"]).map((id) => `<span class="rank-chip">${id}</span>`).join("")}
    </div>
  `).join("");
}

function renderRankingPyramid(students) {
  const container = document.getElementById("ranking-pyramid");
  if (!students.length) {
    container.innerHTML = `<div class="pyramid-empty">该班暂无学号数据</div>`;
    return;
  }
  const maxWidth = 92;
  const minWidth = 34;
  const step = students.length > 1 ? (maxWidth - minWidth) / (students.length - 1) : 0;
  container.innerHTML = students.map((student, i) => {
    const width = minWidth + step * i;
    return `<div class="pyramid-item" style="width:${width}%;background:${student.rankData.color};color:#111827">${student.id}（${student.total}）</div>`;
  }).join("");
}

function renderRankingViews() {
  const students = getRankingStudents();
  renderRankingLegend();
  renderRankingGroups(students);
  renderRankingPyramid(students);
}

function bindRankingControls() {
  const rankingClassSelect = document.getElementById("ranking-class-select");
  rankingClassSelect.addEventListener("change", () => {
    state.rankingClass = rankingClassSelect.value;
    renderRankingViews();
  });
}

window.AppRanking = {
  renderRankingViews,
  bindRankingControls
};
})();
