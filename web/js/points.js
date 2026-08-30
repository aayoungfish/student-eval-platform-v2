(() => {
const { state, createStudent, getCurrentStudents, ensureClass } = window.AppState;
const { safeNumber, showMessage, getUnitTotal, getAccumulatedTotal, getGrade3Total, getRankData, getBarWidth, parseClipboardLines, parseBasicLine, isStudentCorrected } = window.AppUtils;

function buildScoreCell(field, rowIndex, value) {
  return `
    <div class="score-cell">
      <input class="score-input" type="number" step="1" data-field="${field}" data-index="${rowIndex}" value="${value}">
      <div class="score-bar-track"><div class="score-bar-fill" style="width:${getBarWidth(value)}%"></div></div>
    </div>
  `;
}

function renderTable() {
  const tbody = document.getElementById("score-tbody");
  const students = getCurrentStudents();
  const unitId = state.currentUnit;
  tbody.innerHTML = "";

  students.forEach((student, rowIndex) => {
    window.AppState.ensureStudentUnits(student);
    if (!Number.isFinite(Number(student.lotteryChances))) student.lotteryChances = 0;
    const unit = student.units[unitId];
    const unitTotal = getUnitTotal(student, unitId);
    const accTotal = getAccumulatedTotal(student, unitId);
    const grade3Total = getGrade3Total(student);
    const corrected = isStudentCorrected(student);
    const rankData = corrected ? getRankData(accTotal) : { name: "—", color: "#d1d5db" };
    const tr = document.createElement("tr");
    if (!corrected) tr.classList.add("row-not-corrected");

    tr.innerHTML = `
      <td><input type="checkbox" class="row-select" data-select-index="${rowIndex}"></td>
      <td><input type="text" data-field="id" data-index="${rowIndex}" value="${student.id}"></td>
      <td><input type="text" data-field="name" data-index="${rowIndex}" value="${student.name}"></td>
      <td>${buildScoreCell("homework", rowIndex, unit.homework)}</td>
      <td>${buildScoreCell("classwork", rowIndex, unit.classwork)}</td>
      <td>${buildScoreCell("practice", rowIndex, unit.practice)}</td>
      <td>${buildScoreCell("bonus", rowIndex, unit.bonus)}</td>
      <td class="score-readonly" data-cell="unit-total">${unitTotal}</td>
      <td class="score-readonly" data-cell="acc-total">${accTotal}</td>
      <td class="score-readonly" data-cell="grade3-total">${grade3Total}</td>
      <td class="rank-pill" data-cell="rank" style="background:${rankData.color}">${rankData.name}</td>
      <td><input type="checkbox" class="row-corrected" data-corrected-index="${rowIndex}" ${corrected ? "checked" : ""} title="勾选表示订正完成"></td>
      <td><button class="delete-btn" data-delete-index="${rowIndex}">删除</button></td>
    `;

    tbody.appendChild(tr);
  });
  const selectAll = document.getElementById("select-all-students");
  const selectAllCorrected = document.getElementById("select-all-corrected");
  if (selectAll) selectAll.checked = false;
  if (selectAllCorrected) {
    selectAllCorrected.checked = students.length > 0 && students.every((s) => isStudentCorrected(s));
  }

  window.AppRanking.renderRankingViews();
}

function updateRowDisplay(rowIndex) {
  const row = document.querySelector(`#score-tbody tr:nth-child(${rowIndex + 1})`);
  const student = getCurrentStudents()[rowIndex];
  if (!row || !student) return;

  const unitTotal = getUnitTotal(student, state.currentUnit);
  const accTotal = getAccumulatedTotal(student, state.currentUnit);
  const grade3Total = getGrade3Total(student);
  const corrected = isStudentCorrected(student);
  const rankData = corrected ? getRankData(accTotal) : { name: "—", color: "#d1d5db" };

  row.classList.toggle("row-not-corrected", !corrected);

  const unitCell = row.querySelector('[data-cell="unit-total"]');
  const accCell = row.querySelector('[data-cell="acc-total"]');
  const grade3Cell = row.querySelector('[data-cell="grade3-total"]');
  const rankCell = row.querySelector('[data-cell="rank"]');
  const correctedCheckbox = row.querySelector(".row-corrected");

  if (unitCell) unitCell.textContent = String(unitTotal);
  if (accCell) accCell.textContent = String(accTotal);
  if (grade3Cell) grade3Cell.textContent = String(grade3Total);
  if (rankCell) {
    rankCell.textContent = rankData.name;
    rankCell.style.background = rankData.color;
  }
  if (correctedCheckbox) correctedCheckbox.checked = corrected;

  row.querySelectorAll(".score-input").forEach((input) => {
    const width = getBarWidth(input.value);
    const fill = input.parentElement?.querySelector(".score-bar-fill");
    if (fill) fill.style.width = `${width}%`;
  });
}

function syncSelectAllCorrected() {
  const selectAllCorrected = document.getElementById("select-all-corrected");
  if (!selectAllCorrected) return;
  const students = getCurrentStudents();
  selectAllCorrected.checked = students.length > 0 && students.every((s) => isStudentCorrected(s));
}

function awardProgressStars() {
  const unitId = state.currentUnit;
  if (unitId <= 1) {
    showMessage("第一单元没有上一单元对比，无法评选进步之星。", true);
    return;
  }

  const students = getCurrentStudents();
  const ranked = students
    .map((student, index) => {
      if (!isStudentCorrected(student)) return null;
      const prev = getUnitTotal(student, unitId - 1);
      const curr = getUnitTotal(student, unitId);
      const denominator = prev <= 0 ? 1 : prev;
      const growth = (curr - prev) / denominator;
      if (!Number.isFinite(growth) || growth <= 0) return null;
      return { index, growth };
    })
    .filter(Boolean)
    .sort((a, b) => b.growth - a.growth)
    .slice(0, 5);

  if (!ranked.length) {
    showMessage("当前没有可评选的进步之星（需上一单元总分大于 0 且本单元有增长）。", true);
    return;
  }

  ranked.forEach(({ index }) => {
    const student = students[index];
    student.lotteryChances = Number(student.lotteryChances || 0) + 1;
  });
  renderTable();
  const winners = ranked.map(({ index }) => students[index].name || students[index].id || `第${index + 1}行`).join("、");
  showMessage(`已为本班第 ${unitId} 单元进步之星发放抽奖次数：${winners}。`);
}

function deleteAllStudents() {
  const students = getCurrentStudents();
  if (!students.length) {
    showMessage("当前班级没有可删除的数据。", true);
    return;
  }
  const ok = window.confirm(`确认删除 ${state.currentClass} 班全部学生数据吗？该操作不可撤销。`);
  if (!ok) return;
  state.classes[state.currentClass] = [];
  renderTable();
  showMessage(`已清空 ${state.currentClass} 班全部学生数据。`);
}

function clearCurrentUnitScores() {
  const students = getCurrentStudents();
  if (!students.length) {
    showMessage("当前班级没有可清空的积分数据。", true);
    return;
  }
  const ok = window.confirm(`确认清空 ${state.currentClass} 班第 ${state.currentUnit} 单元积分吗？将保留学生名单和其他单元数据。`);
  if (!ok) return;
  students.forEach((student) => {
    window.AppState.ensureStudentUnits(student);
    const unit = student.units[state.currentUnit];
    unit.homework = 0;
    unit.classwork = 0;
    unit.practice = 0;
    unit.bonus = 0;
  });
  renderTable();
  showMessage(`已清空 ${state.currentClass} 班第 ${state.currentUnit} 单元积分（名单保留）。`);
}

function clearSelectedCurrentUnitScores() {
  const students = getCurrentStudents();
  if (!students.length) {
    showMessage("当前班级没有可清空的积分数据。", true);
    return;
  }
  const selectedIndexes = [...document.querySelectorAll(".row-select:checked")]
    .map((el) => Number(el.dataset.selectIndex))
    .filter((index) => Number.isInteger(index) && index >= 0 && index < students.length);
  if (!selectedIndexes.length) {
    showMessage("请先勾选要清空积分的学生。", true);
    return;
  }
  const ok = window.confirm(`确认清空已勾选的 ${selectedIndexes.length} 名学生在第 ${state.currentUnit} 单元的积分吗？`);
  if (!ok) return;
  selectedIndexes.forEach((index) => {
    const unit = students[index].units[state.currentUnit];
    unit.homework = 0;
    unit.classwork = 0;
    unit.practice = 0;
    unit.bonus = 0;
  });
  renderTable();
  showMessage(`已清空 ${selectedIndexes.length} 名勾选学生第 ${state.currentUnit} 单元积分。`);
}

async function importBasicFromClipboard() {
  try {
    const lines = parseClipboardLines(await navigator.clipboard.readText());
    if (!lines.length) return showMessage("剪贴板内容为空，无法导入。", true);
    const students = getCurrentStudents();
    let count = 0;

    lines.forEach((line, index) => {
      const data = parseBasicLine(line);
      if (!data) return;
      if (!students[index]) students[index] = createStudent();
      students[index].id = data.id;
      students[index].name = data.name;
      count += 1;
    });

    if (!count) return showMessage("未识别到有效的“学号+姓名”两列数据。", true);
    renderTable();
    showMessage(`已导入 ${count} 行学号和姓名（不含班级列）。`);
  } catch (err) {
    showMessage("读取剪贴板失败，请检查浏览器授权。", true);
  }
}

async function importScoresFromClipboard() {
  try {
    const lines = parseClipboardLines(await navigator.clipboard.readText());
    if (!lines.length) return showMessage("剪贴板内容为空，无法导入。", true);
    const students = getCurrentStudents();

    lines.forEach((line, index) => {
      const scores = line.split(/[\s,\t]+/).filter(Boolean).slice(0, 4).map((v) => safeNumber(v));
      if (!students[index]) students[index] = createStudent();
      window.AppState.ensureStudentUnits(students[index]);
      const unit = students[index].units[state.currentUnit];
      unit.homework = scores[0] ?? 0;
      unit.classwork = scores[1] ?? 0;
      unit.practice = scores[2] ?? 0;
      unit.bonus = scores[3] ?? 0;
    });

    renderTable();
    showMessage(`已导入 ${lines.length} 行积分数据（第3-6列）。`);
  } catch (err) {
    showMessage("读取剪贴板失败，请检查浏览器授权。", true);
  }
}

async function copyScoresToClipboard() {
  const students = getCurrentStudents();
  if (!students.length) return showMessage("当前没有可复制的数据。", true);

  const text = students.map((student) => {
    const unit = student.units[state.currentUnit];
    return `${unit.homework}\t${unit.classwork}\t${unit.practice}\t${unit.bonus}`;
  }).join("\n");

  try {
    await navigator.clipboard.writeText(text);
    showMessage("第3-6列积分已复制到剪贴板。");
  } catch (err) {
    showMessage("写入剪贴板失败，请检查浏览器授权。", true);
  }
}

function bindTableEvents() {
  const tbody = document.getElementById("score-tbody");
  const selectAll = document.getElementById("select-all-students");
  const selectAllCorrected = document.getElementById("select-all-corrected");

  tbody.addEventListener("input", (event) => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement)) return;
    const rowIndex = Number(target.dataset.index);
    const field = target.dataset.field;
    const student = getCurrentStudents()[rowIndex];
    if (!student) return;

    if (field === "id" || field === "name") {
      student[field] = target.value.trim();
      window.AppRanking.renderRankingViews();
      return;
    }

    window.AppState.ensureStudentUnits(student);
    student.units[state.currentUnit][field] = safeNumber(target.value);
    updateRowDisplay(rowIndex);
    window.AppRanking.renderRankingViews();
  });

  tbody.addEventListener("change", (event) => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement) || !target.classList.contains("row-corrected")) return;
    const rowIndex = Number(target.dataset.correctedIndex);
    const student = getCurrentStudents()[rowIndex];
    if (!student) return;
    student.corrected = target.checked;
    updateRowDisplay(rowIndex);
    syncSelectAllCorrected();
    window.AppRanking.renderRankingViews();
  });

  tbody.addEventListener("click", (event) => {
    const target = event.target;
    if (!(target instanceof HTMLElement) || !target.classList.contains("delete-btn")) return;
    const rowIndex = Number(target.dataset.deleteIndex);
    getCurrentStudents().splice(rowIndex, 1);
    renderTable();
    showMessage("已删除该学生记录。");
  });
  if (selectAll) {
    selectAll.addEventListener("change", () => {
      document.querySelectorAll(".row-select").forEach((checkbox) => {
        checkbox.checked = selectAll.checked;
      });
    });
  }
  if (selectAllCorrected) {
    selectAllCorrected.addEventListener("change", () => {
      const students = getCurrentStudents();
      students.forEach((student) => {
        student.corrected = selectAllCorrected.checked;
      });
      renderTable();
      showMessage(selectAllCorrected.checked ? "已全部标记为订正完成。" : "已全部标记为未订正。");
    });
  }
}

function bindPointControls() {
  const classSelect = document.getElementById("class-select");
  const unitSelect = document.getElementById("unit-select");
  const addRowBtn = document.getElementById("add-row-btn");

  classSelect.addEventListener("change", () => {
    state.currentClass = classSelect.value;
    ensureClass(state.currentClass);
    renderTable();
    showMessage(`已切换到 ${state.currentClass} 班。`);
  });

  unitSelect.addEventListener("change", () => {
    state.currentUnit = Number(unitSelect.value);
    renderTable();
    showMessage(`已切换到第 ${state.currentUnit} 单元。`);
  });

  addRowBtn.addEventListener("click", () => {
    getCurrentStudents().push(createStudent());
    renderTable();
    showMessage("已新增一行学生记录。");
  });

  document.getElementById("import-basic-btn").addEventListener("click", importBasicFromClipboard);
  document.getElementById("import-score-btn").addEventListener("click", importScoresFromClipboard);
  document.getElementById("copy-score-btn").addEventListener("click", copyScoresToClipboard);
  document.getElementById("award-progress-stars-btn").addEventListener("click", awardProgressStars);
  document.getElementById("clear-current-unit-btn").addEventListener("click", clearCurrentUnitScores);
  document.getElementById("clear-selected-unit-btn").addEventListener("click", clearSelectedCurrentUnitScores);
  document.getElementById("delete-all-btn").addEventListener("click", deleteAllStudents);
}

function initPoints() {
  bindPointControls();
  bindTableEvents();
}

window.AppPoints = {
  initPoints,
  renderTable
};
})();
