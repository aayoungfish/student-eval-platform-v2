(() => {
const { MAX_BAR_SCORE } = window.AppConstants;
const { state } = window.AppState;

window.AppUtils = {
  safeNumber(value) {
    const num = Number(value);
    if (Number.isNaN(num)) return 0;
    return Number(num.toFixed(2));
  },
  showMessage(text, isError = false) {
    const color = isError ? "#dc2626" : "#0f766e";
    document.querySelectorAll(".message").forEach((msgEl) => {
      msgEl.textContent = text;
      msgEl.style.color = color;
    });
  },
  isStudentCorrected(student) {
    if (student.corrected === undefined) return true;
    return Boolean(student.corrected);
  },
  getUnitTotal(student, unitId, units = student?.units) {
    const unit = units?.[unitId] || {};
    return window.AppUtils.safeNumber((unit.homework || 0) + (unit.classwork || 0) + (unit.practice || 0) + (unit.bonus || 0));
  },
  getAccumulatedTotal(student, unitId, units = student?.units) {
    let total = 0;
    for (let i = 1; i <= unitId; i += 1) total += window.AppUtils.getUnitTotal(student, i, units);
    return window.AppUtils.safeNumber(total);
  },
  getGrade3Total(student) {
    return window.AppUtils.getAccumulatedTotal(student, 3, student?.grade3Units || {});
  },
  getRankData(score) {
    const matched = state.rankConfig.find((rank) => score >= rank.min && score <= rank.max);
    if (matched) return matched;
    return state.rankConfig[state.rankConfig.length - 1];
  },
  getBarWidth(score) {
    const width = (window.AppUtils.safeNumber(score) / MAX_BAR_SCORE) * 100;
    return Math.max(0, Math.min(100, width));
  },
  parseClipboardLines(text) {
    return text.split(/\r?\n/).map((line) => line.replace(/\r/g, "").trim()).filter(Boolean);
  },
  fillClassSelects(selectedById = {}) {
    const { classIds } = window.AppConstants;
    ["class-select", "ranking-class-select", "seating-class-select"].forEach((selectId) => {
      const el = document.getElementById(selectId);
      if (!el) return;
      const wanted = selectedById[selectId] || el.value;
      el.innerHTML = classIds.map((id) => `<option value="${id}">${id}班</option>`).join("");
      el.value = classIds.includes(wanted) ? wanted : classIds[0];
    });
  },
  parseBasicLine(line) {
    let cols = line.split("\t").map((v) => v.trim()).filter(Boolean);
    if (cols.length < 2) cols = line.split(/[,\s]+/).map((v) => v.trim()).filter(Boolean);
    if (cols.length < 2) return null;
    if (/^[34]0\d(班)?$/.test(cols[0]) || cols[0].includes("班")) cols = cols.slice(1);
    if (cols.length < 2) return null;
    return { id: cols[0].replace(/\s+/g, ""), name: cols[1].replace(/\s+/g, "") };
  }
};
})();
