(() => {
const { state } = window.AppState;
const { safeNumber, showMessage } = window.AppUtils;

function renderRankSettings() {
  const tbody = document.getElementById("rank-settings-tbody");
  tbody.innerHTML = state.rankConfig.map((rank, index) => `
    <tr>
      <td>${rank.name}</td>
      <td><input type="number" step="0.1" data-rank-index="${index}" data-rank-field="min" value="${rank.min}"></td>
      <td><input type="number" step="0.1" data-rank-index="${index}" data-rank-field="max" value="${rank.max}"></td>
      <td><input type="color" data-rank-index="${index}" data-rank-field="color" value="${rank.color}"></td>
    </tr>
  `).join("");
}

function saveRankSettings() {
  const rows = [...document.querySelectorAll("#rank-settings-tbody tr")];
  const next = rows.map((row, index) => ({
    name: state.rankConfig[index].name,
    min: safeNumber(row.querySelector('[data-rank-field="min"]').value),
    max: safeNumber(row.querySelector('[data-rank-field="max"]').value),
    color: row.querySelector('[data-rank-field="color"]').value
  }));

  const invalid = next.some((item) => item.max < item.min);
  if (invalid) return showMessage("段位设置有误：最大分不能小于最小分。", true);

  state.rankConfig = next;
  window.AppPoints.renderTable();
  window.AppRanking.renderRankingViews();
  showMessage("段位设置已保存并生效。");
}

function initSettings() {
  document.getElementById("save-rank-settings-btn").addEventListener("click", saveRankSettings);
}

window.AppSettings = {
  initSettings,
  renderRankSettings
};
})();
