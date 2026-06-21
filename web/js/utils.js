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
    const msgEl = document.getElementById("message");
    msgEl.textContent = text;
    msgEl.style.color = isError ? "#dc2626" : "#0f766e";
  },
  isStudentCorrected(student) {
    if (student.corrected === undefined) return true;
    return Boolean(student.corrected);
  },
  getUnitTotal(student, unitId) {
    const unit = student.units[unitId];
    return window.AppUtils.safeNumber(unit.homework + unit.classwork + unit.practice + unit.bonus);
  },
  getAccumulatedTotal(student, unitId) {
    let total = 0;
    for (let i = 1; i <= unitId; i += 1) total += window.AppUtils.getUnitTotal(student, i);
    return window.AppUtils.safeNumber(total);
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
  parseBasicLine(line) {
    let cols = line.split("\t").map((v) => v.trim()).filter(Boolean);
    if (cols.length < 2) cols = line.split(/[,\s]+/).map((v) => v.trim()).filter(Boolean);
    if (cols.length < 2) return null;
    if (/^30\d(班)?$/.test(cols[0]) || cols[0].includes("班")) cols = cols.slice(1);
    if (cols.length < 2) return null;
    return { id: cols[0].replace(/\s+/g, ""), name: cols[1].replace(/\s+/g, "") };
  }
};
})();
