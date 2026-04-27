const {
  BALL_RADIUS,
  createTable,
  createRack,
  stepPhysics,
  allStopped,
  applyShot,
  chooseAiShot,
  activeTargets,
} = window.PoolCore;

const canvas = document.querySelector("#table");
const ctx = canvas.getContext("2d");
const table = createTable();

const ui = {
  humanScore: document.querySelector("#humanScore"),
  aiScore: document.querySelector("#aiScore"),
  humanGroup: document.querySelector("#humanGroup"),
  aiGroup: document.querySelector("#aiGroup"),
  humanCard: document.querySelector("#humanCard"),
  aiCard: document.querySelector("#aiCard"),
  turn: document.querySelector("#turn"),
  message: document.querySelector("#message"),
  meter: document.querySelector("#powerMeter"),
  restart: document.querySelector("#restart"),
  rackStrip: document.querySelector("#rackStrip"),
};

const colors = {
  0: "#f5f1df",
  1: "#f1c232",
  2: "#2f69bf",
  3: "#cf3d35",
  4: "#563a92",
  5: "#ee7f2d",
  6: "#2f8f5b",
  7: "#7b2e2a",
  8: "#151515",
  9: "#f1c232",
  10: "#2f69bf",
  11: "#cf3d35",
  12: "#563a92",
  13: "#ee7f2d",
  14: "#2f8f5b",
  15: "#7b2e2a",
};

let state;
let aim = null;
let animationFrame = 0;

function newGame() {
  state = {
    balls: createRack(table),
    turn: "human",
    groups: { human: null, ai: null },
    scores: { human: 0, ai: 0 },
    shotPocketed: [],
    firstHit: null,
    moving: false,
    winner: null,
    message: "拖动白球方向蓄力，松开击球",
  };
  aim = null;
  drawRackStrip();
  updateUi();
}

function labelGroup(group) {
  if (!group) return "未定目标";
  if (group === "solids") return "目标：1-7 实色";
  return "目标：9-15 花色";
}

function cueBall() {
  return state.balls.find((ball) => ball.id === 0);
}

function livingBalls(group) {
  return state.balls.filter((ball) => !ball.pocketed && ball.group === group);
}

function legalTargetsFor(player) {
  return activeTargets(state.balls, state.groups[player] || "open");
}

function opponent(player) {
  return player === "human" ? "ai" : "human";
}

function assignGroups(player, pocketed) {
  if (state.groups.human || state.groups.ai) return;
  const firstGroupBall = pocketed.find((ball) => ball.group === "solids" || ball.group === "stripes");
  if (!firstGroupBall) return;
  state.groups[player] = firstGroupBall.group;
  state.groups[opponent(player)] = firstGroupBall.group === "solids" ? "stripes" : "solids";
}

function placeCueBall() {
  const cue = cueBall();
  cue.pocketed = false;
  cue.x = 260;
  cue.y = table.height / 2;
  cue.vx = 0;
  cue.vy = 0;
}

function scorePocketed(player, pocketed) {
  for (const ball of pocketed) {
    if (ball.id === 0 || ball.id === 8) continue;
    if (!state.groups[player] || ball.group === state.groups[player]) {
      state.scores[player] += 1;
    }
  }
}

function finishShot() {
  const player = state.turn;
  const pocketed = state.shotPocketed;
  const sankCue = pocketed.some((ball) => ball.id === 0);
  const sankEight = pocketed.some((ball) => ball.id === 8);
  const legalGroups = state.groups[player] ? [state.groups[player]] : ["solids", "stripes"];
  const legalPocket = pocketed.some((ball) => legalGroups.includes(ball.group));

  assignGroups(player, pocketed);
  scorePocketed(player, pocketed);

  if (sankEight) {
    const cleared = state.groups[player] && livingBalls(state.groups[player]).length === 0;
    state.winner = cleared && !sankCue ? player : opponent(player);
    state.message = state.winner === "human" ? "你清台后打进 8 号，获胜" : "电脑赢下这一局";
  } else if (sankCue) {
    placeCueBall();
    state.turn = opponent(player);
    state.message = player === "human" ? "白球落袋，电脑获得球权" : "电脑犯规，轮到你摆好白球击球";
  } else if (legalPocket) {
    state.message = player === "human" ? "进球有效，继续击球" : "电脑进球，继续出杆";
  } else {
    state.turn = opponent(player);
    state.message = state.turn === "human" ? "轮到你击球" : "轮到电脑思考";
  }

  state.shotPocketed = [];
  state.firstHit = null;
  drawRackStrip();
  updateUi();

  if (!state.winner && state.turn === "ai") {
    window.setTimeout(aiShoot, 750);
  }
}

function startShot(player, angle, power) {
  if (state.winner || state.moving) return;
  state.shotPocketed = [];
  state.firstHit = null;
  state.moving = true;
  applyShot(cueBall(), angle, power);
  state.message = player === "human" ? "球正在滚动" : "电脑击球中";
  updateUi();
}

function aiShoot() {
  if (state.turn !== "ai" || state.moving || state.winner) return;
  const shot = chooseAiShot({
    balls: state.balls,
    table,
    targetGroup: state.groups.ai || "open",
  });
  state.message = `电脑瞄准 ${shot.targetBall.id} 号球`;
  updateUi();
  window.setTimeout(() => startShot("ai", shot.angle, shot.power), 500);
}

function updatePhysics() {
  const events = stepPhysics(state.balls, table);
  for (const ball of events.pocketed) {
    state.shotPocketed.push(ball);
  }
  if (state.moving && allStopped(state.balls)) {
    state.moving = false;
    finishShot();
  }
}

function drawTable() {
  ctx.clearRect(0, 0, table.width, table.height);

  const railGradient = ctx.createLinearGradient(0, 0, table.width, table.height);
  railGradient.addColorStop(0, "#4b3322");
  railGradient.addColorStop(1, "#21150f");
  ctx.fillStyle = railGradient;
  roundRect(0, 0, table.width, table.height, 24);
  ctx.fill();

  ctx.fillStyle = "#0d6845";
  roundRect(table.left, table.top, table.right - table.left, table.bottom - table.top, 12);
  ctx.fill();

  const felt = ctx.createRadialGradient(table.width * 0.35, table.height * 0.35, 80, table.width / 2, table.height / 2, 620);
  felt.addColorStop(0, "rgba(255,255,255,0.09)");
  felt.addColorStop(1, "rgba(0,0,0,0.18)");
  ctx.fillStyle = felt;
  roundRect(table.left, table.top, table.right - table.left, table.bottom - table.top, 12);
  ctx.fill();

  ctx.strokeStyle = "rgba(255,255,255,0.14)";
  ctx.lineWidth = 1;
  ctx.setLineDash([5, 16]);
  ctx.beginPath();
  ctx.moveTo(260, table.top + 18);
  ctx.lineTo(260, table.bottom - 18);
  ctx.stroke();
  ctx.setLineDash([]);

  for (const pocket of table.pockets) {
    const pocketGradient = ctx.createRadialGradient(pocket.x - 6, pocket.y - 6, 4, pocket.x, pocket.y, table.pocketRadius);
    pocketGradient.addColorStop(0, "#2b1c12");
    pocketGradient.addColorStop(1, "#020202");
    ctx.fillStyle = pocketGradient;
    ctx.beginPath();
    ctx.arc(pocket.x, pocket.y, table.pocketRadius, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawAim() {
  if (!aim || state.turn !== "human" || state.moving || state.winner) return;
  const cue = cueBall();
  const dx = aim.x - cue.x;
  const dy = aim.y - cue.y;
  const angle = Math.atan2(dy, dx);
  const power = Math.min(1, Math.hypot(dx, dy) / 190);

  ctx.save();
  ctx.strokeStyle = `rgba(217, 170, 75, ${0.35 + power * 0.45})`;
  ctx.lineWidth = 3;
  ctx.setLineDash([12, 10]);
  ctx.beginPath();
  ctx.moveTo(cue.x, cue.y);
  ctx.lineTo(cue.x - Math.cos(angle) * (130 + power * 110), cue.y - Math.sin(angle) * (130 + power * 110));
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.strokeStyle = "rgba(255, 255, 255, 0.66)";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(cue.x + Math.cos(angle) * 24, cue.y + Math.sin(angle) * 24);
  ctx.lineTo(cue.x + Math.cos(angle) * (155 + power * 120), cue.y + Math.sin(angle) * (155 + power * 120));
  ctx.stroke();
  ctx.restore();
}

function drawBalls() {
  const balls = [...state.balls].sort((a, b) => a.y - b.y);
  for (const ball of balls) {
    if (ball.pocketed) continue;
    const gradient = ctx.createRadialGradient(ball.x - 4, ball.y - 5, 3, ball.x, ball.y, BALL_RADIUS + 3);
    gradient.addColorStop(0, "#fff7de");
    gradient.addColorStop(ball.id > 8 ? 0.38 : 0.18, ball.id > 8 ? "#f7f0db" : colors[ball.id]);
    gradient.addColorStop(1, colors[ball.id]);
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, BALL_RADIUS, 0, Math.PI * 2);
    ctx.fill();

    if (ball.id > 8) {
      ctx.save();
      ctx.strokeStyle = colors[ball.id];
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(ball.x, ball.y, BALL_RADIUS - 2, -0.2 * Math.PI, 1.2 * Math.PI);
      ctx.stroke();
      ctx.restore();
    }

    if (ball.id !== 0) {
      ctx.fillStyle = ball.id === 8 ? "#f8f5ea" : "#191919";
      ctx.font = "700 9px Segoe UI, Arial";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(ball.id, ball.x, ball.y + 0.5);
    }
  }
}

function drawTargets() {
  if (state.turn !== "human" || state.moving || state.winner) return;
  const targets = legalTargetsFor("human");
  ctx.save();
  ctx.strokeStyle = "rgba(217, 170, 75, 0.48)";
  ctx.lineWidth = 2;
  for (const ball of targets) {
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, BALL_RADIUS + 5, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function render() {
  if (state.moving) updatePhysics();
  drawTable();
  drawTargets();
  drawAim();
  drawBalls();
  animationFrame = requestAnimationFrame(render);
}

function roundRect(x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + width, y, x + width, y + height, radius);
  ctx.arcTo(x + width, y + height, x, y + height, radius);
  ctx.arcTo(x, y + height, x, y, radius);
  ctx.arcTo(x, y, x + width, y, radius);
  ctx.closePath();
}

function pointerToTable(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * table.width,
    y: ((event.clientY - rect.top) / rect.height) * table.height,
  };
}

function updateUi() {
  ui.humanScore.textContent = state.scores.human;
  ui.aiScore.textContent = state.scores.ai;
  ui.humanGroup.textContent = labelGroup(state.groups.human);
  ui.aiGroup.textContent = labelGroup(state.groups.ai);
  ui.turn.textContent = state.winner ? "比赛结束" : state.turn === "human" ? "玩家回合" : "电脑回合";
  ui.message.textContent = state.message;
  ui.humanCard.classList.toggle("active", state.turn === "human" && !state.winner);
  ui.aiCard.classList.toggle("active", state.turn === "ai" && !state.winner);
}

function drawRackStrip() {
  ui.rackStrip.innerHTML = "";
  for (const ball of state.balls.filter((item) => item.id !== 0).sort((a, b) => a.id - b.id)) {
    const el = document.createElement("span");
    el.className = `mini-ball${ball.pocketed ? " pocketed" : ""}`;
    el.textContent = ball.id;
    el.style.background = ball.id > 8 ? `linear-gradient(#f8f2dc 0 32%, ${colors[ball.id]} 32% 68%, #f8f2dc 68%)` : colors[ball.id];
    el.style.color = ball.id === 8 ? "#f6f2e8" : "#161616";
    ui.rackStrip.appendChild(el);
  }
}

canvas.addEventListener("pointerdown", (event) => {
  if (state.turn !== "human" || state.moving || state.winner) return;
  aim = pointerToTable(event);
  canvas.setPointerCapture(event.pointerId);
});

canvas.addEventListener("pointermove", (event) => {
  if (!aim) return;
  aim = pointerToTable(event);
  const cue = cueBall();
  ui.meter.value = Math.min(1, Math.hypot(aim.x - cue.x, aim.y - cue.y) / 190);
});

canvas.addEventListener("pointerup", (event) => {
  if (!aim || state.turn !== "human" || state.moving || state.winner) return;
  const point = pointerToTable(event);
  const cue = cueBall();
  const dx = point.x - cue.x;
  const dy = point.y - cue.y;
  const power = Math.min(1, Math.hypot(dx, dy) / 190);
  const angle = Math.atan2(dy, dx) + Math.PI;
  aim = null;
  ui.meter.value = 0;
  if (power > 0.08) {
    startShot("human", angle, power);
  }
});

ui.restart.addEventListener("click", () => {
  newGame();
});

newGame();
cancelAnimationFrame(animationFrame);
render();
