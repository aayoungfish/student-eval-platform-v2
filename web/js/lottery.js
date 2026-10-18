(() => {
const { rewardImages = [], blankLotteryIndices = [], VIDEO_PRIZE_MAX_PER_SESSION = 3 } = window.AppConstants;
const { state } = window.AppState;
const { showMessage } = window.AppUtils;
let spinTimer = null;
let pendingPrize = null;
let hasPendingPrize = false;
let pendingIsVideo = false;
let videoWinCount = 0;

function getLotteryItems() {
  if (!Array.isArray(state.lotteryItems) || !state.lotteryItems.length) {
    state.lotteryItems = JSON.parse(JSON.stringify(window.AppConstants.lotteryItems));
  }
  return state.lotteryItems;
}

function getRewardItems() {
  const items = getLotteryItems();
  if (Array.isArray(rewardImages) && rewardImages.length) return rewardImages;
  return items.map((name) => ({ name: splitPrizeText(name).title, url: "" }));
}

function buildWheelStyle() {
  const items = getLotteryItems();
  const step = 360 / items.length;
  const colors = items.map((_, i) => (i % 2 ? "#dbeafe" : "#fde68a"));
  const slices = colors.map((color, i) => `${color} ${i * step}deg ${(i + 1) * step}deg`);
  return `conic-gradient(${slices.join(",")})`;
}

function splitPrizeText(item) {
  const text = String(item || "").trim();
  if (!text) return { title: "空白", detail: "" };
  const left = text.indexOf("(");
  if (left === -1) return { title: text, detail: "" };
  const title = text.slice(0, left).trim() || "空白";
  return {
    title,
    detail: text.slice(left)
  };
}

function isVideoPrize(item) {
  return String(item || "").includes("视频兑换");
}

function getPrizeIndexByDeg(deg) {
  const items = getLotteryItems();
  const step = 360 / items.length;
  const normalized = ((deg % 360) + 360) % 360;
  const pointerDeg = (360 - normalized) % 360;
  return Math.floor(pointerDeg / step) % items.length;
}

function updateTopLabelByDeg(deg) {
  const items = getLotteryItems();
  const index = getPrizeIndexByDeg(deg);
  const { title } = splitPrizeText(items[index]);
  document.getElementById("wheel-top-label").textContent = `当前：${title}`;
}

function renderWheelLabels() {
  const items = getLotteryItems();
  const wheel = document.getElementById("wheel");
  wheel.innerHTML = "";
  const step = 360 / items.length;
  const labelRadius = 196;
  items.forEach((item, index) => {
    const { title } = splitPrizeText(item);
    const shortText = title.length > 10 ? `${title.slice(0, 10)}...` : title;
    const label = document.createElement("div");
    label.className = "wheel-label";
    label.textContent = shortText;
    label.style.transform = `rotate(${index * step}deg) translate(28px, -${labelRadius}px) rotate(90deg)`;
    wheel.appendChild(label);
  });
}

function refreshWheel() {
  const wheel = document.getElementById("wheel");
  if (!wheel) return;
  wheel.style.background = buildWheelStyle();
  renderWheelLabels();
}

function renderRewardCarousel() {
  const track = document.getElementById("reward-carousel-track");
  if (!track) return;
  const items = getRewardItems();
  const loopItems = [...items, ...items];
  track.innerHTML = loopItems
    .map(
      (item) => `
      <article class="reward-card">
        <img src="${item.url}" alt="${item.name}" loading="lazy">
        <div class="reward-card-title">${item.name}</div>
      </article>
    `
    )
    .join("");
}

function updateVideoLimitHint() {
  const el = document.getElementById("video-prize-hint");
  if (!el) return;
  const left = Math.max(0, VIDEO_PRIZE_MAX_PER_SESSION - videoWinCount);
  el.textContent = `本次打开页面，视频兑换券最多还可抽中 ${left} 次（上限 ${VIDEO_PRIZE_MAX_PER_SESSION} 次）。`;
}

function pickPrizeIndex() {
  const items = getLotteryItems();
  const candidates = items
    .map((item, index) => ({ item, index }))
    .filter(({ item }) => !(isVideoPrize(item) && videoWinCount >= VIDEO_PRIZE_MAX_PER_SESSION));
  const pool = candidates.length ? candidates : items.map((item, index) => ({ item, index })).filter(({ item }) => !isVideoPrize(item));
  const chosen = pool[Math.floor(Math.random() * pool.length)];
  return chosen.index;
}

function startSpin() {
  if (state.wheel.spinning) return;
  state.wheel.spinning = true;
  const wheel = document.getElementById("wheel");
  wheel.style.transition = "none";
  if (spinTimer) clearInterval(spinTimer);
  document.getElementById("wheel-top-label").textContent = "当前：等待停止后显示";
  document.getElementById("lottery-result").textContent = "当前奖品：等待停止后显示";
  spinTimer = setInterval(() => {
    state.wheel.currentDeg += 8;
    wheel.style.transform = `rotate(${state.wheel.currentDeg}deg)`;
  }, 16);
  showMessage("转盘已开始，请点击停止。");
}

function stopSpin() {
  if (!state.wheel.spinning) return;
  const items = getLotteryItems();
  const wheel = document.getElementById("wheel");
  const index = pickPrizeIndex();
  const step = 360 / items.length;
  const currentNorm = ((state.wheel.currentDeg % 360) + 360) % 360;
  const targetNorm = (360 - (index * step + step / 2)) % 360;
  const delta = (targetNorm - currentNorm + 360) % 360;

  if (spinTimer) {
    clearInterval(spinTimer);
    spinTimer = null;
  }

  state.wheel.currentDeg += 360 * 3 + delta;
  wheel.style.transition = "transform 4.2s cubic-bezier(0.12, 0.92, 0.12, 1)";
  wheel.style.transform = `rotate(${state.wheel.currentDeg}deg)`;
  state.wheel.spinning = false;
  pendingPrize = items[index];
  hasPendingPrize = true;
  pendingIsVideo = isVideoPrize(pendingPrize);
  showMessage("转盘正在减速，请等待停止。");
}

function parseEditablePrize(title, detail) {
  const t = String(title || "").trim();
  const d = String(detail || "").trim();
  if (!t && !d) return "";
  if (!d) return t;
  const wrapped = d.startsWith("(") ? d : `(${d})`;
  return `${t}${wrapped}`;
}

function renderBlankEditors() {
  const box = document.getElementById("blank-prize-editors");
  if (!box) return;
  const items = getLotteryItems();
  box.innerHTML = blankLotteryIndices
    .map((index, order) => {
      const { title, detail } = splitPrizeText(items[index]);
      const displayTitle = title === "空白" && !String(items[index] || "").trim() ? "" : title;
      const detailBody = String(detail || "").replace(/^\(|\)$/g, "");
      return `
        <div class="blank-prize-row" data-blank-index="${index}">
          <label>空白奖品 ${order + 1}</label>
          <input type="text" data-blank-field="title" placeholder="奖品名称" value="${displayTitle}">
          <input type="text" data-blank-field="detail" placeholder="说明（可选）" value="${detailBody}">
        </div>
      `;
    })
    .join("");
}

function saveBlankPrizes() {
  const items = getLotteryItems();
  blankLotteryIndices.forEach((index) => {
    const row = document.querySelector(`.blank-prize-row[data-blank-index="${index}"]`);
    if (!row) return;
    const title = row.querySelector('[data-blank-field="title"]').value;
    const detail = row.querySelector('[data-blank-field="detail"]').value;
    items[index] = parseEditablePrize(title, detail);
  });
  state.lotteryItems = items;
  refreshWheel();
  if (window.AppStorage) window.AppStorage.saveLocalSilently();
  showMessage("空白奖品已更新。保存数据后会同步到云端。");
}

function initLottery() {
  const wheel = document.getElementById("wheel");
  refreshWheel();
  renderRewardCarousel();
  renderBlankEditors();
  updateVideoLimitHint();
  wheel.addEventListener("transitionend", (event) => {
    if (event.target !== wheel || event.propertyName !== "transform") return;
    if (!hasPendingPrize) return;
    const { title, detail } = splitPrizeText(pendingPrize);
    document.getElementById("wheel-top-label").textContent = `当前：${title}`;
    document.getElementById("lottery-result").textContent = `当前奖券：${title}${detail}`;
    if (pendingIsVideo) {
      videoWinCount += 1;
      updateVideoLimitHint();
    }
    showMessage("转盘已停止，奖品已公布。");
    pendingPrize = null;
    hasPendingPrize = false;
    pendingIsVideo = false;
  });
  document.getElementById("start-spin-btn").addEventListener("click", startSpin);
  document.getElementById("stop-spin-btn").addEventListener("click", stopSpin);
  const saveBlankBtn = document.getElementById("save-blank-prizes-btn");
  if (saveBlankBtn) saveBlankBtn.addEventListener("click", saveBlankPrizes);
}

window.AppLottery = {
  initLottery,
  refreshWheel,
  renderBlankEditors
};
})();
