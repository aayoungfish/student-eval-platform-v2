(() => {
const { GROUP_COUNT, GROUP_COLORS } = window.AppConstants;
const { state, ensureClass } = window.AppState;
const { showMessage } = window.AppUtils;

let selectedId = "";
let selectedFrom = -1;

function grade3Score(student) {
  return window.AppUtils.getGrade3Total(student);
}

function classStudents() {
  ensureClass(state.seatingClass);
  return state.classes[state.seatingClass] || [];
}

function namedStudents() {
  return classStudents().filter((s) => String(s.id || "").trim() && String(s.name || "").trim());
}

function studentById(id) {
  return classStudents().find((s) => String(s.id) === String(id));
}

function pairIndex(groupIndex) {
  return groupIndex >= 10 ? 5 : Math.floor(groupIndex / 2);
}

function pairLabel(groupIndex) {
  if (groupIndex >= 10) return "第11组";
  const a = groupIndex - (groupIndex % 2) + 1;
  return `第${a}-${a + 1}组`;
}

function emptyBoard() {
  return {
    groups: Array.from({ length: GROUP_COUNT }, () => []),
    pairLeaders: Array(6).fill(""),
    scores: Array(GROUP_COUNT).fill(0),
    genderById: {},
    boyCount: null
  };
}

function ensureBoard(classId = state.seatingClass) {
  if (!state.seating[classId]) {
    state.seating[classId] = emptyBoard();
  }
  const board = state.seating[classId];
  if (!Array.isArray(board.groups) || board.groups.length !== GROUP_COUNT) {
    board.groups = Array.from({ length: GROUP_COUNT }, (_, i) => board.groups?.[i] || []);
  }
  if (!Array.isArray(board.pairLeaders) || board.pairLeaders.length !== 6) {
    board.pairLeaders = Array(6).fill("").map((_, i) => board.pairLeaders?.[i] || "");
  }
  if (!Array.isArray(board.scores) || board.scores.length !== GROUP_COUNT) {
    board.scores = Array(GROUP_COUNT).fill(0).map((_, i) => Number(board.scores?.[i] || 0));
  }
  if (!board.genderById || typeof board.genderById !== "object") board.genderById = {};
  refreshGender(board, classId);
  return board;
}

function defaultBoyCount(n) {
  return Math.floor(n / 2);
}

function readBoyCount(n) {
  const input = document.getElementById("boy-count-input");
  const raw = Number(input?.value);
  if (Number.isFinite(raw) && raw >= 0) return Math.max(0, Math.min(n, Math.round(raw)));
  return defaultBoyCount(n);
}

function syncBoyCountInput(board, n) {
  const input = document.getElementById("boy-count-input");
  if (!input) return;
  const count = Number.isFinite(Number(board.boyCount)) ? Number(board.boyCount) : defaultBoyCount(n);
  input.value = String(count);
}

function classStudentsOf(classId) {
  ensureClass(classId);
  return state.classes[classId] || [];
}

function namedStudentsOf(classId) {
  return classStudentsOf(classId).filter((s) => String(s.id || "").trim() && String(s.name || "").trim());
}

function studentByIdIn(classId, id) {
  return classStudentsOf(classId).find((s) => String(s.id) === String(id));
}

function refreshGender(board, classId = state.seatingClass) {
  const students = namedStudentsOf(classId);
  const n = students.length;
  const hasAny = students.some((s) => board.genderById[String(s.id)]);
  if (!hasAny) {
    const stored = Number(board.boyCount);
    const boyCount = Number.isFinite(stored) && stored > 0
      ? Math.min(n, stored)
      : defaultBoyCount(n);
    board.boyCount = boyCount;
    board.genderById = markGender(students, boyCount);
    return;
  }
  students.forEach((s, i) => {
    const id = String(s.id);
    if (!board.genderById[id]) {
      const boyCount = Number.isFinite(Number(board.boyCount)) ? Number(board.boyCount) : defaultBoyCount(n);
      board.genderById[id] = i < boyCount ? "boy" : "girl";
    }
  });
  board.boyCount = students.filter((s) => board.genderById[String(s.id)] !== "girl").length;
}

function markGender(students, boyCount) {
  const genderById = {};
  students.forEach((s, i) => {
    genderById[String(s.id)] = i < boyCount ? "boy" : "girl";
  });
  return genderById;
}

function splitCounts(total, sizes) {
  const sumSizes = sizes.reduce((a, b) => a + b, 0) || 1;
  const raw = sizes.map((size) => Math.floor((total * size) / sumSizes));
  let remain = total - raw.reduce((a, b) => a + b, 0);
  for (let i = 0; remain > 0 && i < sizes.length * 8; i += 1) {
    const idx = i % sizes.length;
    if (raw[idx] < sizes[idx]) {
      raw[idx] += 1;
      remain -= 1;
    }
  }
  return raw;
}

function pickPairLeader(board, pIndex, classId = state.seatingClass) {
  const memberIds = [];
  board.groups.forEach((members, g) => {
    if (pairIndex(g) === pIndex) memberIds.push(...members);
  });
  let best = "";
  let bestScore = -Infinity;
  memberIds.forEach((id) => {
    const student = studentByIdIn(classId, id);
    if (!student) return;
    const score = grade3Score(student);
    if (score > bestScore) {
      bestScore = score;
      best = String(id);
    }
  });
  return best;
}

function targetSizes(total) {
  const base = Math.floor(total / GROUP_COUNT);
  const extra = total % GROUP_COUNT;
  const extraStart = GROUP_COUNT - extra;
  return Array.from({ length: GROUP_COUNT }, (_, i) => base + (i >= extraStart ? 1 : 0));
}

function scoreOfId(classId, id) {
  const student = studentByIdIn(classId, id);
  return student ? grade3Score(student) : 0;
}

function groupAverages(groups, classId) {
  return groups.map((members) => {
    if (!members.length) return 0;
    const total = members.reduce((sum, id) => sum + scoreOfId(classId, id), 0);
    return total / members.length;
  });
}

function improveBalance(groups, genderById, classId) {
  for (let pass = 0; pass < 60; pass += 1) {
    let improved = false;
    const avgs = groupAverages(groups, classId);
    for (let a = 0; a < GROUP_COUNT; a += 1) {
      for (let b = a + 1; b < GROUP_COUNT; b += 1) {
        for (let ia = 0; ia < groups[a].length; ia += 1) {
          for (let ib = 0; ib < groups[b].length; ib += 1) {
            const idA = groups[a][ia];
            const idB = groups[b][ib];
            if (genderById[idA] !== genderById[idB]) continue;
            const sa = scoreOfId(classId, idA);
            const sb = scoreOfId(classId, idB);
            const newA = avgs[a] + (sb - sa) / groups[a].length;
            const newB = avgs[b] + (sa - sb) / groups[b].length;
            const beforeGap = Math.abs(avgs[a] - avgs[b]);
            const afterGap = Math.abs(newA - newB);
            if (afterGap + 0.08 < beforeGap) {
              groups[a][ia] = idB;
              groups[b][ib] = idA;
              avgs[a] = newA;
              avgs[b] = newB;
              improved = true;
            }
          }
        }
      }
    }
    if (!improved) break;
  }
}

function snakeFill(people, gender, groups, genderTargets, targets, genderById) {
  let dir = 1;
  let g = 0;
  people.forEach((student) => {
    let placed = false;
    for (let tries = 0; tries < GROUP_COUNT * 3; tries += 1) {
      const same = groups[g].filter((id) => genderById[id] === gender).length;
      if (same < genderTargets[g] && groups[g].length < targets[g]) {
        groups[g].push(String(student.id));
        placed = true;
        g += dir;
        if (g >= GROUP_COUNT) {
          g = GROUP_COUNT - 1;
          dir = -1;
        } else if (g < 0) {
          g = 0;
          dir = 1;
        }
        break;
      }
      g += dir;
      if (g >= GROUP_COUNT) {
        g = GROUP_COUNT - 1;
        dir = -1;
      } else if (g < 0) {
        g = 0;
        dir = 1;
      }
    }
    if (!placed) {
      const fallback = groups.findIndex((members, i) => members.length < targets[i]);
      if (fallback >= 0) groups[fallback].push(String(student.id));
    }
  });
}

function mixSeats(members, genderById) {
  const boys = members.filter((id) => genderById[id] !== "girl");
  const girls = members.filter((id) => genderById[id] === "girl");
  const mixed = [];
  const n = Math.max(boys.length, girls.length);
  for (let k = 0; k < n; k += 1) {
    if (boys[k]) mixed.push(boys[k]);
    if (girls[k]) mixed.push(girls[k]);
  }
  return mixed;
}

function autoAssignGroups(classId = state.seatingClass, options = {}) {
  const students = namedStudentsOf(classId);
  if (students.length < 8) {
    if (!options.silent) showMessage("当前班级有效学生太少，无法均匀分成 11 组。请先确认已加载三年级名单。", true);
    return false;
  }

  const prev = ensureBoard(classId);
  const n = students.length;
  const genderById = { ...(prev.genderById || {}) };
  const fallbackBoys = Number.isFinite(Number(prev.boyCount))
    ? Math.max(0, Math.min(n, Number(prev.boyCount)))
    : defaultBoyCount(n);
  students.forEach((s, i) => {
    const id = String(s.id);
    if (!genderById[id]) genderById[id] = i < fallbackBoys ? "boy" : "girl";
  });

  const targets = targetSizes(n);
  const actualBoys = students.filter((s) => genderById[String(s.id)] !== "girl").length;
  const boyTargets = splitCounts(actualBoys, targets);
  const girlTargets = targets.map((size, i) => size - boyTargets[i]);
  const groups = Array.from({ length: GROUP_COUNT }, () => []);

  const rankedBoys = students.filter((s) => genderById[String(s.id)] !== "girl").sort((a, b) => grade3Score(b) - grade3Score(a));
  const rankedGirls = students.filter((s) => genderById[String(s.id)] === "girl").sort((a, b) => grade3Score(b) - grade3Score(a));
  snakeFill(rankedBoys, "boy", groups, boyTargets, targets, genderById);
  snakeFill(rankedGirls, "girl", groups, girlTargets, targets, genderById);
  improveBalance(groups, genderById, classId);
  groups.forEach((members, i) => {
    groups[i] = mixSeats(members, genderById);
  });

  const board = emptyBoard();
  board.groups = groups;
  board.scores = prev.scores.slice();
  board.boyCount = actualBoys;
  board.genderById = genderById;
  board.pairLeaders = Array(6).fill("").map((_, i) => pickPairLeader(board, i, classId));
  state.seating[classId] = board;
  if (classId === state.seatingClass) {
    selectedId = "";
    selectedFrom = -1;
  }
  return true;
}

function ungroupedIds(board) {
  const assigned = new Set(board.groups.flat().map(String));
  return namedStudents().filter((s) => !assigned.has(String(s.id))).map((s) => String(s.id));
}

function groupAvg(members) {
  if (!members.length) return 0;
  const total = members.reduce((sum, id) => {
    const s = studentById(id);
    return sum + (s ? grade3Score(s) : 0);
  }, 0);
  return window.AppUtils.safeNumber(total / members.length);
}

function avgSpread(board) {
  const avgs = board.groups.filter((g) => g.length).map((members) => groupAvg(members));
  if (!avgs.length) return 0;
  return window.AppUtils.safeNumber(Math.max(...avgs) - Math.min(...avgs));
}

function seatingMode() {
  return document.getElementById("seating-tab")?.dataset.seatingMode || "score";
}

function setSeatingMode(mode) {
  const tab = document.getElementById("seating-tab");
  if (tab) tab.dataset.seatingMode = mode;
  document.getElementById("mode-score-btn")?.classList.toggle("active", mode === "score");
  document.getElementById("mode-seat-btn")?.classList.toggle("active", mode === "edit");
}

function renderGenderPreview(board) {
  const el = document.getElementById("gender-preview");
  if (!el) return;
  const students = namedStudents();
  const boys = students.filter((s) => board.genderById[String(s.id)] !== "girl");
  const girls = students.filter((s) => board.genderById[String(s.id)] === "girl");
  if (seatingMode() === "score" && board.groups.some((g) => g.length)) {
    el.innerHTML = `<p class="tip">当前判定：男生 ${boys.length} 人，女生 ${girls.length} 人。要改名单请切到「调整座位」。</p>`;
    return;
  }
  const chip = (s, gender) => `<button type="button" class="gender-chip ${gender}" data-toggle-gender="${s.id}">${s.name}</button>`;
  el.innerHTML = `
    <div class="gender-col boy-col">
      <h4>男生 ${boys.length} 人（点名字可改成女生）</h4>
      <div class="gender-chips">${boys.map((s) => chip(s, "boy")).join("")}</div>
    </div>
    <div class="gender-col girl-col">
      <h4>女生 ${girls.length} 人（点名字可改成男生）</h4>
      <div class="gender-chips">${girls.map((s) => chip(s, "girl")).join("")}</div>
    </div>
  `;
}

function genderTag(id, board) {
  return board.genderById[String(id)] === "girl" ? "女" : "男";
}

function renderChip(id, board, groupIndex) {
  const student = studentById(id);
  if (!student) return "";
  const p = groupIndex >= 0 ? pairIndex(groupIndex) : -1;
  const isLeader = p >= 0 && String(board.pairLeaders[p] || "") === String(id);
  const gender = board.genderById[String(id)] || "boy";
  const selected = String(selectedId) === String(id) ? " is-selected" : "";
  const leaderBtn = groupIndex >= 0 && seatingMode() === "edit"
    ? `<button type="button" class="set-leader-btn" data-leader-id="${id}" data-pair-index="${p}" title="设为这两名组的组长">组长</button>`
    : "";
  const canDrag = seatingMode() === "edit";
  return `
    <div class="seat-chip ${gender}${isLeader ? " is-leader" : ""}${selected}" draggable="${canDrag ? "true" : "false"}" data-student-id="${id}" data-from-group="${groupIndex}">
      <span class="seat-name">${student.name}</span>
      <span class="seat-meta">${genderTag(id, board)} · 三年级${grade3Score(student)}${isLeader ? " · 组长" : ""}</span>
      ${leaderBtn}
    </div>
  `;
}

function renderGroupCard(board, i, avgs, maxAbs) {
  const members = board.groups[i];
  const score = Number(board.scores[i] || 0);
  const bar = Math.max(8, Math.min(100, (Math.abs(score) / maxAbs) * 100));
  const leaderId = board.pairLeaders[pairIndex(i)];
  const leader = studentById(leaderId);
  return `
    <article class="group-card" data-group-index="${i}" style="background:${GROUP_COLORS[i]}">
      <header class="group-card-head">
        <div>
          <h3>第${i + 1}组</h3>
          <p class="pair-note">${pairLabel(i)}组长：${leader ? leader.name : "待指定"}</p>
        </div>
        <div class="group-score-box">
          <div class="group-score-value">${score}</div>
          <div class="group-score-btns">
            <button type="button" class="group-plus" data-score-group="${i}" data-score-delta="1">+</button>
            <button type="button" class="group-minus" data-score-group="${i}" data-score-delta="-1">−</button>
          </div>
        </div>
      </header>
      <div class="group-score-bar"><span class="${score < 0 ? "is-neg" : ""}" style="width:${bar}%"></span></div>
      <p class="group-avg">三年级均分 ${avgs[i]} · ${members.length} 人</p>
      <div class="seat-list" data-drop-group="${i}">
        ${members.map((id) => renderChip(id, board, i)).join("") || `<div class="seat-empty">点选学生后点这里，或把名字拖过来</div>`}
      </div>
    </article>
  `;
}

function renderSeating() {
  const boardEl = document.getElementById("seating-board");
  const ungroupedEl = document.getElementById("seating-ungrouped");
  const summaryEl = document.getElementById("seating-summary");
  const scoreboardEl = document.getElementById("seating-scoreboard");
  if (!boardEl) return;

  const board = ensureBoard();
  if (!namedStudents().length) {
    if (scoreboardEl) scoreboardEl.innerHTML = "";
    if (summaryEl) summaryEl.innerHTML = "";
    renderGenderPreview(board);
    boardEl.innerHTML = `<p class="tip">这个班还没有名单。请先切到「系统设置」点「加载数据」，或用本地预览打开本页以便自动读入三年级备份。</p>`;
    if (ungroupedEl) ungroupedEl.innerHTML = "";
    return;
  }

  const avgs = board.groups.map((members) => groupAvg(members));
  const maxAbs = Math.max(1, ...board.scores.map((s) => Math.abs(Number(s) || 0)));
  const ranked = board.groups
    .map((members, i) => ({ i, score: Number(board.scores[i] || 0), n: members.length }))
    .sort((a, b) => b.score - a.score);

  syncBoyCountInput(board, namedStudents().length);
  renderGenderPreview(board);

  if (scoreboardEl) {
    scoreboardEl.innerHTML = ranked.map((item) => `
      <div class="scoreboard-item" data-jump-group="${item.i}" style="background:${GROUP_COLORS[item.i]}">
        <strong>第${item.i + 1}组</strong>
        <span>${item.score}分</span>
        <div class="scoreboard-ops">
          <button type="button" class="group-plus" data-score-group="${item.i}" data-score-delta="1">+</button>
          <button type="button" class="group-minus" data-score-group="${item.i}" data-score-delta="-1">−</button>
        </div>
      </div>
    `).join("");
  }

  summaryEl.innerHTML = [
    `<span class="seating-summary-item seating-spread">三年级组均分极差 ${avgSpread(board)}</span>`,
    ...board.groups.map((members, i) => `<span class="seating-summary-item" style="background:${GROUP_COLORS[i]}">第${i + 1}组 ${members.length}人 · 三年级均分 ${avgs[i]}</span>`)
  ].join("");

  const pairBlocks = [];
  for (let p = 0; p < 5; p += 1) {
    const a = p * 2;
    const b = a + 1;
    const leader = studentById(board.pairLeaders[p]);
    pairBlocks.push(`
      <section class="pair-block">
        <div class="pair-banner">第${a + 1}组 + 第${b + 1}组 · 共用组长：${leader ? leader.name : "待指定"}</div>
        <div class="pair-grid">
          ${renderGroupCard(board, a, avgs, maxAbs)}
          ${renderGroupCard(board, b, avgs, maxAbs)}
        </div>
      </section>
    `);
  }
  pairBlocks.push(`
    <section class="pair-block pair-block-last">
      <div class="pair-banner">第11组 · 单独组长：${studentById(board.pairLeaders[5])?.name || "待指定"}</div>
      <div class="pair-grid pair-grid-single">
        ${renderGroupCard(board, 10, avgs, maxAbs)}
      </div>
    </section>
  `);
  boardEl.innerHTML = pairBlocks.join("");

  const leftover = ungroupedIds(board);
  const emptyHint = !board.groups.some((g) => g.length) && leftover.length
    ? `<p class="tip">这个班还没分组。先核对「男生 / 女生」名单，再点「按三年级成绩均匀分组」。</p>`
    : "";
  ungroupedEl.innerHTML = leftover.length && seatingMode() === "edit"
    ? `${emptyHint}<h3>未分组（${leftover.length}人）</h3><div class="seat-list" data-drop-group="-1">${leftover.map((id) => renderChip(id, board, -1)).join("")}</div>`
    : (emptyHint || "");
}

function refreshLeaders(board) {
  board.pairLeaders = board.pairLeaders.map((id, i) => {
    const stillHere = board.groups.some((members, g) => pairIndex(g) === i && members.includes(String(id)));
    return stillHere ? id : pickPairLeader(board, i);
  });
}

function moveStudent(studentId, fromGroup, toGroup, beforeId) {
  const board = ensureBoard();
  const id = String(studentId);
  if (fromGroup === toGroup && !beforeId) return;

  if (fromGroup === toGroup && beforeId && String(beforeId) !== id) {
    const list = board.groups[fromGroup];
    const fromIdx = list.indexOf(id);
    const toIdx = list.indexOf(String(beforeId));
    if (fromIdx < 0 || toIdx < 0) return;
    list.splice(fromIdx, 1);
    const insertAt = list.indexOf(String(beforeId));
    list.splice(insertAt, 0, id);
    return;
  }

  if (fromGroup >= 0 && toGroup >= 0 && beforeId && String(beforeId) !== id) {
    const fromList = board.groups[fromGroup];
    const toList = board.groups[toGroup];
    const fromIdx = fromList.indexOf(id);
    const toIdx = toList.indexOf(String(beforeId));
    if (fromIdx >= 0 && toIdx >= 0) {
      fromList[fromIdx] = String(beforeId);
      toList[toIdx] = id;
      return;
    }
  }

  if (fromGroup >= 0) {
    const fromList = board.groups[fromGroup];
    const idx = fromList.indexOf(id);
    if (idx >= 0) fromList.splice(idx, 1);
  }

  if (toGroup < 0) return;

  const toList = board.groups[toGroup];
  if (beforeId && toList.includes(String(beforeId))) {
    const at = toList.indexOf(String(beforeId));
    const existing = toList.indexOf(id);
    if (existing >= 0) toList.splice(existing, 1);
    toList.splice(at, 0, id);
  } else if (!toList.includes(id)) {
    toList.push(id);
  }
}

function persistBoard(options = {}) {
  if (options.refreshLeaders !== false) refreshLeaders(ensureBoard());
  window.AppStorage.saveLocalSilently();
  const y = window.scrollY;
  renderSeating();
  if (options.keepScroll) window.scrollTo(0, y);
}

function scoreStep() {
  return Number(document.getElementById("group-score-step")?.value || 1) || 1;
}

function changeGroupScore(groupIndex, sign) {
  const board = ensureBoard();
  const delta = scoreStep() * sign;
  board.scores[groupIndex] = window.AppUtils.safeNumber((Number(board.scores[groupIndex]) || 0) + delta);
  persistBoard({ refreshLeaders: false, keepScroll: true });
}

function bindSeatingEvents() {
  const classSelect = document.getElementById("seating-class-select");
  const boardEl = document.getElementById("seating-board");
  const ungroupedEl = document.getElementById("seating-ungrouped");
  const scoreboardEl = document.getElementById("seating-scoreboard");

  classSelect.addEventListener("change", () => {
    state.seatingClass = classSelect.value;
    ensureClass(state.seatingClass);
    selectedId = "";
    selectedFrom = -1;
    renderSeating();
    showMessage(`已切换到 ${state.seatingClass} 班座位分组。`);
  });

  document.getElementById("auto-group-btn").addEventListener("click", () => {
    const board = ensureBoard();
    const hasGroups = board.groups.some((g) => g.length);
    if (hasGroups && !window.confirm("将按三年级累计分重新均匀分组，现有座位会被覆盖（小组分保留）。确定吗？")) return;
    if (!autoAssignGroups()) return;
    window.AppStorage.saveLocalSilently();
    renderSeating();
    const next = ensureBoard();
    showMessage(`${state.seatingClass} 班已分成 11 组（男 ${next.boyCount} / 女 ${namedStudents().length - next.boyCount}），组均分极差 ${avgSpread(next)}。可再点选或拖动微调。`);
  });

  document.getElementById("auto-group-all-btn").addEventListener("click", () => {
    if (!window.confirm("将按三年级累计分为 401–404 四个班重新均匀分组。已有座位会被覆盖，小组分保留。确定吗？")) return;
    const { classIds } = window.AppConstants;
    const current = state.seatingClass;
    const ok = [];
    classIds.forEach((id) => {
      if (autoAssignGroups(id, { silent: true })) ok.push(id);
    });
    state.seatingClass = current;
    window.AppStorage.saveLocalSilently();
    renderSeating();
    showMessage(ok.length ? `已完成 ${ok.join("、")} 班均匀分组。请再核对后点「保存分组与小组分」。` : "四个班都缺少有效名单，未能分组。", !ok.length);
  });

  document.getElementById("save-seating-btn").addEventListener("click", async () => {
    try {
      await window.AppStorage.saveData();
    } catch (error) {
      showMessage(error.message || "保存失败。", true);
    }
  });

  document.getElementById("reset-group-scores-btn").addEventListener("click", () => {
    if (!window.confirm(`确认清空 ${state.seatingClass} 班全部小组分吗？`)) return;
    ensureBoard().scores = Array(GROUP_COUNT).fill(0);
    persistBoard();
    showMessage("本班小组分已清零。");
  });

  let dragId = "";
  let dragFrom = -1;

  function onDragStart(event) {
    if (seatingMode() === "score") {
      event.preventDefault();
      return;
    }
    const chip = event.target.closest(".seat-chip");
    if (!chip) return;
    dragId = chip.dataset.studentId;
    dragFrom = Number(chip.dataset.fromGroup);
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", dragId);
    chip.classList.add("dragging");
  }

  function onDragEnd(event) {
    const chip = event.target.closest(".seat-chip");
    if (chip) chip.classList.remove("dragging");
  }

  function handleDrop(event) {
    const list = event.target.closest("[data-drop-group]");
    const chip = event.target.closest(".seat-chip");
    if (!list || !dragId) return;
    event.preventDefault();
    const toGroup = Number(list.dataset.dropGroup);
    const beforeId = chip && chip.dataset.studentId !== dragId ? chip.dataset.studentId : "";
    moveStudent(dragId, dragFrom, toGroup, beforeId);
    selectedId = "";
    selectedFrom = -1;
    persistBoard();
  }

  function handleBoardClick(event) {
    const plus = event.target.closest(".group-plus, .group-minus");
    if (plus) {
      changeGroupScore(Number(plus.dataset.scoreGroup), Number(plus.dataset.scoreDelta));
      return;
    }
    const leaderBtn = event.target.closest(".set-leader-btn");
    if (leaderBtn) {
      const board = ensureBoard();
      board.pairLeaders[Number(leaderBtn.dataset.pairIndex)] = String(leaderBtn.dataset.leaderId);
      persistBoard();
      const student = studentById(leaderBtn.dataset.leaderId);
      showMessage(`已将 ${student?.name || ""} 设为${pairLabel(Number(leaderBtn.dataset.pairIndex) * 2)}组长。`);
      return;
    }
    const chip = event.target.closest(".seat-chip");
    if (chip) {
      if (seatingMode() === "score") return;
      const id = String(chip.dataset.studentId);
      const from = Number(chip.dataset.fromGroup);
      if (selectedId && selectedId !== id) {
        const toGroup = from;
        moveStudent(selectedId, selectedFrom, toGroup, id);
        selectedId = "";
        selectedFrom = -1;
        persistBoard();
        showMessage("已互换这两位同学的座位。");
        return;
      }
      selectedId = selectedId === id ? "" : id;
      selectedFrom = selectedId ? from : -1;
      renderSeating();
      return;
    }
    const list = event.target.closest("[data-drop-group]");
    if (list && selectedId) {
      moveStudent(selectedId, selectedFrom, Number(list.dataset.dropGroup), "");
      selectedId = "";
      selectedFrom = -1;
      persistBoard();
    }
  }

  [boardEl, ungroupedEl].forEach((el) => {
    el.addEventListener("dragstart", onDragStart);
    el.addEventListener("dragend", onDragEnd);
    el.addEventListener("dragover", (event) => {
      if (event.target.closest("[data-drop-group]")) {
        event.preventDefault();
        event.dataTransfer.dropEffect = "move";
      }
    });
    el.addEventListener("drop", handleDrop);
    el.addEventListener("click", handleBoardClick);
  });

  if (scoreboardEl) {
    scoreboardEl.addEventListener("click", (event) => {
      const plus = event.target.closest(".group-plus, .group-minus");
      if (plus) {
        changeGroupScore(Number(plus.dataset.scoreGroup), Number(plus.dataset.scoreDelta));
        return;
      }
      const item = event.target.closest("[data-jump-group]");
      if (!item) return;
      const card = document.querySelector(`.group-card[data-group-index="${item.dataset.jumpGroup}"]`);
      if (card) card.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  }

  const boyInput = document.getElementById("boy-count-input");
  if (boyInput) {
    boyInput.addEventListener("change", () => {
      const board = ensureBoard();
      const students = namedStudents();
      board.boyCount = readBoyCount(students.length);
      board.genderById = markGender(students, board.boyCount);
      persistBoard();
      showMessage(`已按名单前 ${board.boyCount} 人记为男生。可在「调整座位」里点名字再改。`);
    });
  }

  document.getElementById("mode-score-btn")?.addEventListener("click", () => {
    setSeatingMode("score");
    renderSeating();
  });
  document.getElementById("mode-seat-btn")?.addEventListener("click", () => {
    setSeatingMode("edit");
    renderSeating();
  });

  document.getElementById("gender-preview")?.addEventListener("click", (event) => {
    const btn = event.target.closest("[data-toggle-gender]");
    if (!btn) return;
    const board = ensureBoard();
    const id = String(btn.dataset.toggleGender);
    board.genderById[id] = board.genderById[id] === "girl" ? "boy" : "girl";
    board.boyCount = namedStudents().filter((s) => board.genderById[String(s.id)] !== "girl").length;
    persistBoard();
  });
}

function initGroups() {
  const seatingClassSelect = document.getElementById("seating-class-select");
  if (seatingClassSelect) seatingClassSelect.value = state.seatingClass;
  setSeatingMode("edit");
  bindSeatingEvents();
  renderSeating();
}

window.AppGroups = {
  initGroups,
  renderSeating
};
})();
