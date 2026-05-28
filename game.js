const ROWS = 4;
const COLS = 4;
const COURSES = [
  { name: "书法", icon: "brush" },
  { name: "声乐", icon: "music" },
  { name: "美妆", icon: "makeup" },
  { name: "口琴", icon: "harmonica" },
  { name: "钢琴", icon: "piano" },
  { name: "朗诵", icon: "mic" }
];
const LEVELS = [
  { seconds: 90, pairs: 6, title: "第1关·热身" },
  { seconds: 75, pairs: 7, title: "第2关·进阶" },
  { seconds: 60, pairs: 8, title: "第3关·稳住" },
  { seconds: 50, pairs: 8, title: "第4关·冲刺" },
  { seconds: 40, pairs: 8, title: "第5关·登榜" }
];
const IDIOMS = [
  ["春暖", "花开"], ["福如", "东海"], ["寿比", "南山"], ["老当", "益壮"],
  ["学无", "止境"], ["画龙", "点睛"], ["心旷", "神怡"], ["天伦", "之乐"],
  ["欢声", "笑语"], ["琴棋", "书画"], ["笑口", "常开"], ["神采", "奕奕"],
  ["温故", "知新"], ["妙笔", "生花"], ["德高", "望重"], ["满面", "春风"],
  ["怡然", "自得"], ["和气", "生财"], ["其乐", "融融"], ["才高", "八斗"],
  ["博古", "通今"], ["一鸣", "惊人"], ["风华", "正茂"], ["桃李", "满园"],
  ["声情", "并茂"], ["余音", "绕梁"], ["字正", "腔圆"], ["落落", "大方"]
];

const introEl = document.querySelector("#intro");
const gameEl = document.querySelector("#game");
const certificateEl = document.querySelector("#certificate");
const rulesEl = document.querySelector("#rules");
const boardEl = document.querySelector("#board");
const lineLayer = document.querySelector("#lineLayer");
const levelTitleEl = document.querySelector("#levelTitle");
const remainingEl = document.querySelector("#remaining");
const timerEl = document.querySelector("#timer");
const hintsEl = document.querySelector("#hints");
const messageEl = document.querySelector("#message");
const progressFill = document.querySelector("#progressFill");
const startBtn = document.querySelector("#startBtn");
const ruleBtn = document.querySelector("#ruleBtn");
const hintBtn = document.querySelector("#hintBtn");
const shareBtn = document.querySelector("#shareBtn");
const restartBtn = document.querySelector("#restartBtn");
const certTime = document.querySelector("#certTime");
const certRank = document.querySelector("#certRank");
const certTitle = document.querySelector("#certTitle");
const courseGrid = document.querySelector("#courseGrid");
const phoneInput = document.querySelector("#phoneInput");
const claimBtn = document.querySelector("#claimBtn");
const claimTip = document.querySelector("#claimTip");
const backHomeBtn = document.querySelector("#backHomeBtn");

let grid = [];
let selected = null;
let levelIndex = 0;
let remainingPairs = 0;
let hints = 1;
let shared = false;
let locked = false;
let secondsLeft = 0;
let levelStartedAt = 0;
let totalSecondsUsed = 0;
let timerId = null;
let messageTimer = null;
let selectedCourse = COURSES[0].name;

function startRun() {
  window.clearInterval(timerId);
  window.scrollTo(0, 0);
  introEl.hidden = true;
  certificateEl.hidden = true;
  gameEl.hidden = false;
  levelIndex = 0;
  totalSecondsUsed = 0;
  hints = 1;
  shared = false;
  startLevel();
}

function startLevel() {
  const level = LEVELS[levelIndex];
  grid = makeBoard(level.pairs);
  selected = null;
  remainingPairs = level.pairs;
  secondsLeft = level.seconds;
  levelStartedAt = Date.now();
  locked = false;
  ensureMove();
  render();
  updateStats();
  clearLine();
  showMessage(levelIndex === 0 ? "开始挑战" : "下一关开始");
  window.clearInterval(timerId);
  timerId = window.setInterval(tick, 1000);
}

function makeBoard(pairCount) {
  const idioms = shuffle([...IDIOMS]).slice(0, pairCount);
  const cards = idioms.flatMap(([front, back], index) => [
    { id: `i${index}-front`, pair: `i${index}`, text: front, side: "front" },
    { id: `i${index}-back`, pair: `i${index}`, text: back, side: "back" }
  ]);

  while (cards.length < ROWS * COLS) {
    cards.push({ id: `empty-${cards.length}`, empty: true });
  }

  shuffle(cards);
  return Array.from({ length: ROWS }, (_, row) =>
    Array.from({ length: COLS }, (_, col) => ({
      row,
      col,
      empty: cards[row * COLS + col].empty,
      value: cards[row * COLS + col]
    }))
  );
}

function render() {
  boardEl.innerHTML = "";

  for (const tile of grid.flat()) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `tile${tile.empty ? " empty" : ""}`;
    button.dataset.row = tile.row;
    button.dataset.col = tile.col;

    if (!tile.empty) {
      button.dataset.side = tile.value.side;
      button.textContent = tile.value.text;
      button.setAttribute("aria-label", `${tile.value.text}，${tile.value.side === "front" ? "成语前半句" : "成语后半句"}`);
      button.addEventListener("click", () => chooseTile(tile));
    }

    boardEl.append(button);
  }
}

function chooseTile(tile) {
  if (locked || tile.empty) return;

  const el = tileElement(tile);
  if (selected && samePosition(selected, tile)) {
    selected = null;
    el.classList.remove("selected");
    return;
  }

  if (!selected) {
    selected = tile;
    el.classList.add("selected");
    return;
  }

  const first = selected;
  const firstEl = tileElement(first);
  firstEl.classList.remove("selected");
  selected = null;

  if (!isPair(first, tile)) {
    pulseWrong(firstEl, el);
    showMessage("这两个不能组成成语");
    return;
  }

  const path = findPath(first, tile);
  if (!path) {
    pulseWrong(firstEl, el);
    showMessage("中间被挡住了");
    return;
  }

  removePair(first, tile, path);
}

function isPair(a, b) {
  return a.value.pair === b.value.pair && a.value.side !== b.value.side;
}

function removePair(a, b, path) {
  locked = true;
  drawLine(path);
  tileElement(a).classList.add("removing");
  tileElement(b).classList.add("removing");

  window.setTimeout(() => {
    grid[a.row][a.col].empty = true;
    grid[b.row][b.col].empty = true;
    remainingPairs -= 1;
    render();
    clearLine();
    locked = false;
    updateStats();

    if (remainingPairs === 0) {
      completeLevel();
      return;
    }

    if (!findHint()) {
      shuffleRemaining();
      showMessage("已帮你调整牌面");
    }
  }, 260);
}

function completeLevel() {
  locked = true;
  totalSecondsUsed += Math.max(1, Math.ceil((Date.now() - levelStartedAt) / 1000));
  window.clearInterval(timerId);

  if (levelIndex === LEVELS.length - 1) {
    showCertificate();
    return;
  }

  levelIndex += 1;
  showMessage("过关，进入下一关");
  window.setTimeout(startLevel, 900);
}

function tick() {
  secondsLeft -= 1;
  updateStats();

  if (secondsLeft <= 0) {
    window.clearInterval(timerId);
    locked = true;
    selected = null;
    clearSelections();
    showMessage("时间到了，再来一次");
    window.setTimeout(() => {
      totalSecondsUsed += LEVELS[levelIndex].seconds;
      startLevel();
    }, 1300);
  }
}

function findPath(a, b) {
  const start = { row: a.row + 1, col: a.col + 1 };
  const end = { row: b.row + 1, col: b.col + 1 };
  const paddedRows = ROWS + 2;
  const paddedCols = COLS + 2;
  const visited = Array.from({ length: paddedRows }, () =>
    Array.from({ length: paddedCols }, () => Array(4).fill(Infinity))
  );
  const dirs = [
    { dr: -1, dc: 0 },
    { dr: 1, dc: 0 },
    { dr: 0, dc: -1 },
    { dr: 0, dc: 1 }
  ];
  const queue = [{ ...start, dir: -1, turns: 0, path: [start] }];

  while (queue.length) {
    const current = queue.shift();

    for (let dir = 0; dir < dirs.length; dir += 1) {
      const nextTurns = current.dir === -1 || current.dir === dir ? current.turns : current.turns + 1;
      if (nextTurns > 2) continue;

      const next = {
        row: current.row + dirs[dir].dr,
        col: current.col + dirs[dir].dc
      };

      if (next.row < 0 || next.row >= paddedRows || next.col < 0 || next.col >= paddedCols) continue;
      if (!isWalkable(next, end)) continue;
      if (visited[next.row][next.col][dir] <= nextTurns) continue;

      const path = simplifyPath([...current.path, next]);
      if (next.row === end.row && next.col === end.col) {
        return path.map((point) => ({ row: point.row - 1, col: point.col - 1 }));
      }

      visited[next.row][next.col][dir] = nextTurns;
      queue.push({ ...next, dir, turns: nextTurns, path });
    }
  }

  return null;
}

function isWalkable(point, end) {
  if (point.row === end.row && point.col === end.col) return true;
  if (point.row === 0 || point.col === 0 || point.row === ROWS + 1 || point.col === COLS + 1) return true;
  return grid[point.row - 1][point.col - 1].empty;
}

function simplifyPath(path) {
  const compact = [path[0]];
  for (let i = 1; i < path.length - 1; i += 1) {
    const prev = compact[compact.length - 1];
    const current = path[i];
    const next = path[i + 1];
    if (!((prev.row === current.row && current.row === next.row) || (prev.col === current.col && current.col === next.col))) {
      compact.push(current);
    }
  }
  compact.push(path[path.length - 1]);
  return compact;
}

function drawLine(path) {
  clearLine();
  const firstTile = tileElement({ row: 0, col: 0 });
  const secondTile = tileElement({ row: 0, col: 1 });
  const lowerTile = tileElement({ row: 1, col: 0 });
  const wrapRect = lineLayer.getBoundingClientRect();

  if (!firstTile || !secondTile || !lowerTile) return;

  const firstRect = firstTile.getBoundingClientRect();
  const secondRect = secondTile.getBoundingClientRect();
  const lowerRect = lowerTile.getBoundingClientRect();
  const pitchX = secondRect.left - firstRect.left;
  const pitchY = lowerRect.top - firstRect.top;
  const originX = firstRect.left - wrapRect.left;
  const originY = firstRect.top - wrapRect.top;

  lineLayer.setAttribute("viewBox", `0 0 ${wrapRect.width} ${wrapRect.height}`);
  lineLayer.setAttribute("width", wrapRect.width);
  lineLayer.setAttribute("height", wrapRect.height);

  const points = path.map((point) => {
    const x = originX + point.col * pitchX + firstRect.width / 2;
    const y = originY + point.row * pitchY + firstRect.height / 2;
    return `${x},${y}`;
  });

  const polyline = document.createElementNS("http://www.w3.org/2000/svg", "polyline");
  polyline.setAttribute("class", "link-line");
  polyline.setAttribute("points", points.join(" "));
  lineLayer.append(polyline);
}

function clearLine() {
  lineLayer.innerHTML = "";
}

function findHint() {
  const tiles = grid.flat().filter((tile) => !tile.empty);

  for (let i = 0; i < tiles.length; i += 1) {
    for (let j = i + 1; j < tiles.length; j += 1) {
      if (isPair(tiles[i], tiles[j]) && findPath(tiles[i], tiles[j])) {
        return [tiles[i], tiles[j]];
      }
    }
  }

  return null;
}

function useHint() {
  if (locked || hints <= 0) return;

  const pair = findHint();
  if (!pair) {
    showMessage("暂时没有可提示的成语");
    return;
  }

  hints -= 1;
  updateStats();
  pair.forEach((tile) => tileElement(tile).classList.add("hint"));
  drawLine(findPath(pair[0], pair[1]));
  window.setTimeout(() => {
    pair.forEach((tile) => {
      const el = tileElement(tile);
      if (el) el.classList.remove("hint");
    });
    clearLine();
  }, 1800);
}

function shareForHints() {
  if (shared) {
    showMessage("本局已经领过分享提示");
    return;
  }

  shared = true;
  hints += 2;
  updateStats();
  showMessage("分享成功，提示 +2");
}

function shuffleRemaining() {
  const active = grid.flat().filter((tile) => !tile.empty);
  const values = active.map((tile) => tile.value);

  for (let attempt = 0; attempt < 60; attempt += 1) {
    shuffle(values);
    active.forEach((tile, index) => {
      tile.value = values[index];
    });
    if (findHint()) break;
  }

  selected = null;
  render();
}

function ensureMove() {
  if (remainingPairs === 0 || findHint()) return;

  const active = grid.flat().filter((tile) => !tile.empty);
  const values = active.map((tile) => tile.value);
  for (let attempt = 0; attempt < 60; attempt += 1) {
    shuffle(values);
    active.forEach((tile, index) => {
      tile.value = values[index];
    });
    if (findHint()) return;
  }
}

function showCertificate() {
  gameEl.hidden = true;
  certificateEl.hidden = false;
  window.scrollTo(0, 0);
  const rank = Math.max(12, 248 - totalSecondsUsed - Math.floor(Math.random() * 36));
  const title = totalSecondsUsed <= 220 ? "成语高手" : totalSecondsUsed <= 280 ? "成语达人" : "文化闯关星";

  certTime.textContent = formatTime(totalSecondsUsed);
  certRank.textContent = `第 ${rank} 名`;
  certTitle.textContent = title;
  renderCourses();
}

function renderCourses() {
  courseGrid.innerHTML = "";
  COURSES.forEach((course) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `course-chip${course.name === selectedCourse ? " selected" : ""}`;
    button.dataset.icon = course.icon;
    button.innerHTML = `<span aria-hidden="true"></span>${course.name}`;
    button.addEventListener("click", () => {
      selectedCourse = course.name;
      renderCourses();
    });
    courseGrid.append(button);
  });
}

function claimReward() {
  const phone = phoneInput.value.trim();
  if (!/^1\d{10}$/.test(phone)) {
    claimTip.textContent = "请填写 11 位手机号，方便老师联系你。";
    return;
  }

  claimTip.textContent = `已为你登记 ${selectedCourse} 体验课，老师会尽快联系。`;
}

function updateStats() {
  const level = LEVELS[levelIndex];
  levelTitleEl.textContent = level.title;
  remainingEl.textContent = remainingPairs;
  timerEl.textContent = secondsLeft;
  hintsEl.textContent = hints;
  hintBtn.disabled = locked || hints <= 0;
  shareBtn.disabled = shared;
  progressFill.style.width = `${((levelIndex + 1) / LEVELS.length) * 100}%`;
  document.body.classList.toggle("urgent", secondsLeft <= 10 && gameEl.hidden === false);
}

function showMessage(text) {
  window.clearTimeout(messageTimer);
  messageEl.textContent = text;
  messageEl.classList.add("show");
  messageTimer = window.setTimeout(() => {
    messageEl.classList.remove("show");
  }, 1400);
}

function pulseWrong(...elements) {
  elements.forEach((el) => {
    el.animate(
      [
        { transform: "translateX(0)" },
        { transform: "translateX(-6px)" },
        { transform: "translateX(6px)" },
        { transform: "translateX(0)" }
      ],
      { duration: 200, easing: "ease-out" }
    );
  });
}

function clearSelections() {
  document.querySelectorAll(".tile.selected").forEach((el) => el.classList.remove("selected"));
}

function tileElement(tile) {
  return boardEl.querySelector(`[data-row="${tile.row}"][data-col="${tile.col}"]`);
}

function samePosition(a, b) {
  return a.row === b.row && a.col === b.col;
}

function shuffle(items) {
  for (let i = items.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

function formatTime(seconds) {
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return minutes > 0 ? `${minutes}分${rest}秒` : `${rest}秒`;
}

startBtn.addEventListener("click", startRun);
ruleBtn.addEventListener("click", () => {
  rulesEl.hidden = !rulesEl.hidden;
});
hintBtn.addEventListener("click", useHint);
shareBtn.addEventListener("click", shareForHints);
restartBtn.addEventListener("click", startRun);
claimBtn.addEventListener("click", claimReward);
backHomeBtn.addEventListener("click", () => {
  window.clearInterval(timerId);
  certificateEl.hidden = true;
  gameEl.hidden = true;
  introEl.hidden = false;
});
