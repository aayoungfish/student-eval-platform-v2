(() => {
const { lotteryItems, rewardImages = [] } = window.AppConstants;
const { state } = window.AppState;
const { showMessage } = window.AppUtils;
let spinTimer = null;
let pendingPrize = null;

function getRewardItems() {
  if (Array.isArray(rewardImages) && rewardImages.length) return rewardImages;
  return lotteryItems.map((name) => ({ name: splitPrizeText(name).title, url: "" }));
}

function buildWheelStyle() {
  const step = 360 / lotteryItems.length;
  const colors = lotteryItems.map((_, i) => (i % 2 ? "#dbeafe" : "#fde68a"));
  const slices = colors.map((color, i) => `${color} ${i * step}deg ${(i + 1) * step}deg`);
  return `conic-gradient(${slices.join(",")})`;
}

function splitPrizeText(item) {
  const left = item.indexOf("(");
  if (left === -1) return { title: item, detail: "" };
  return {
    title: item.slice(0, left),
    detail: item.slice(left)
  };
}

function getPrizeIndexByDeg(deg) {
  const step = 360 / lotteryItems.length;
  const normalized = ((deg % 360) + 360) % 360;
  const pointerDeg = (360 - normalized) % 360;
  return Math.floor(pointerDeg / step) % lotteryItems.length;
}

function updateTopLabelByDeg(deg) {
  const index = getPrizeIndexByDeg(deg);
  const { title } = splitPrizeText(lotteryItems[index]);
  document.getElementById("wheel-top-label").textContent = `当前：${title}`;
}

function renderWheelLabels() {
  const wheel = document.getElementById("wheel");
  wheel.innerHTML = "";
  const step = 360 / lotteryItems.length;
  const labelRadius = 196;
  lotteryItems.forEach((item, index) => {
    const { title } = splitPrizeText(item);
    const shortText = title.length > 10 ? `${title.slice(0, 10)}...` : title;
    const label = document.createElement("div");
    label.className = "wheel-label";
    label.textContent = shortText;
    label.style.transform = `rotate(${index * step}deg) translate(28px, -${labelRadius}px) rotate(90deg)`;
    wheel.appendChild(label);
  });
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
  const wheel = document.getElementById("wheel");
  const index = Math.floor(Math.random() * lotteryItems.length);
  const step = 360 / lotteryItems.length;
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
  pendingPrize = lotteryItems[index];
  showMessage("转盘正在减速，请等待停止。");
}

function initLottery() {
  const wheel = document.getElementById("wheel");
  wheel.style.background = buildWheelStyle();
  renderWheelLabels();
  renderRewardCarousel();
  wheel.addEventListener("transitionend", () => {
    if (!pendingPrize) return;
    const { title, detail } = splitPrizeText(pendingPrize);
    document.getElementById("wheel-top-label").textContent = `当前：${title}`;
    document.getElementById("lottery-result").textContent = `当前奖券：${title}${detail}`;
    showMessage("转盘已停止，奖品已公布。");
    pendingPrize = null;
  });
  document.getElementById("start-spin-btn").addEventListener("click", startSpin);
  document.getElementById("stop-spin-btn").addEventListener("click", stopSpin);
}

window.AppLottery = {
  initLottery
};
})();
