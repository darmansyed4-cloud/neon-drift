const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const startScreen = document.getElementById("start-screen");
const gameOverScreen = document.getElementById("game-over");
const countdownEl = document.getElementById("countdown");
const scoreEl = document.getElementById("score");
const finalScoreEl = document.getElementById("final-score");
const bestScoreEl = document.getElementById("best-score");
const shieldEls = [...document.querySelectorAll("#shields i")];

let width = 0;
let height = 0;
let dpr = 1;
let state = "menu";
let score = 0;
let speed = 300;
let shields = 3;
let elapsed = 0;
let invulnerable = 0;
let roadOffset = 0;
let spawnTimer = 0;
let particleTimer = 0;
let keys = {};
let obstacles = [];
let pickups = [];
let particles = [];
let best = Number(localStorage.getItem("neonDriftBest") || 0);
let player = { x: 0, y: 0, width: 36, height: 70, lean: 0 };

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  const rect = canvas.getBoundingClientRect();
  width = rect.width;
  height = rect.height;
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (!player.x) player.x = width / 2;
  player.y = height - 145;
}

function roadLeftAt(y) {
  const t = y / height;
  return width * (0.5 - (0.34 - t * 0.04));
}

function roadRightAt(y) {
  const t = y / height;
  return width * (0.5 + (0.34 - t * 0.04));
}

function resetGame() {
  score = 0;
  speed = 300;
  shields = 3;
  elapsed = 0;
  invulnerable = 0;
  spawnTimer = 0.5;
  obstacles = [];
  pickups = [];
  particles = [];
  player.x = width / 2;
  player.y = height - 145;
  player.lean = 0;
  updateHud();
}

function startCountdown() {
  resetGame();
  state = "countdown";
  startScreen.classList.add("hidden");
  gameOverScreen.classList.add("hidden");
  countdownEl.classList.remove("hidden");
  let n = 3;
  countdownEl.textContent = n;
  const timer = setInterval(() => {
    n--;
    if (n > 0) countdownEl.textContent = n;
    else if (n === 0) countdownEl.textContent = "GO";
    else {
      clearInterval(timer);
      countdownEl.classList.add("hidden");
      state = "playing";
    }
  }, 600);
}

function updateHud() {
  scoreEl.textContent = String(Math.floor(score)).padStart(5, "0");
  shieldEls.forEach((el, i) => el.classList.toggle("off", i >= shields));
  document.getElementById("shields").setAttribute("aria-label", `${shields} shields`);
}

function endGame() {
  state = "over";
  best = Math.max(best, Math.floor(score));
  localStorage.setItem("neonDriftBest", best);
  finalScoreEl.textContent = String(Math.floor(score)).padStart(5, "0");
  bestScoreEl.textContent = String(best).padStart(5, "0");
  setTimeout(() => gameOverScreen.classList.remove("hidden"), 350);
}

function spawnObstacle() {
  const type = Math.random() > 0.72 ? "barrier" : "block";
  const lane = roadLeftAt(50) + Math.random() * (roadRightAt(50) - roadLeftAt(50));
  obstacles.push({
    x: lane,
    y: -90,
    width: type === "barrier" ? 76 : 42,
    height: type === "barrier" ? 18 : 42,
    type,
    spin: Math.random() * Math.PI
  });
}

function spawnPickup() {
  const lane = roadLeftAt(50) + Math.random() * (roadRightAt(50) - roadLeftAt(50));
  pickups.push({ x: lane, y: -40, size: 14, pulse: 0 });
}

function burst(x, y, color, amount = 18) {
  for (let i = 0; i < amount; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speedValue = 40 + Math.random() * 180;
    particles.push({
      x, y,
      vx: Math.cos(angle) * speedValue,
      vy: Math.sin(angle) * speedValue,
      life: 0.5 + Math.random() * 0.5,
      maxLife: 1,
      color
    });
  }
}

function hitPlayer(obstacle) {
  if (invulnerable > 0) return;
  shields--;
  invulnerable = 1.5;
  obstacle.dead = true;
  burst(player.x, player.y, "#ff3eab", 26);
  updateHud();
  if (shields <= 0) endGame();
}

function rectsOverlap(a, b) {
  return Math.abs(a.x - b.x) < (a.width + b.width) / 2 &&
    Math.abs(a.y - b.y) < (a.height + b.height) / 2;
}

function update(dt) {
  if (state !== "playing") return;
  elapsed += dt;
  speed = 300 + elapsed * 8;
  score += dt * (speed * 0.05);
  invulnerable = Math.max(0, invulnerable - dt);
  roadOffset += speed * dt;

  const steer = (keys.ArrowLeft || keys.a ? -1 : 0) + (keys.ArrowRight || keys.d ? 1 : 0);
  player.x += steer * (310 + speed * 0.12) * dt;
  player.lean += (steer - player.lean) * Math.min(1, dt * 10);

  const margin = 38;
  player.x = Math.max(roadLeftAt(player.y) + margin, Math.min(roadRightAt(player.y) - margin, player.x));

  spawnTimer -= dt;
  if (spawnTimer <= 0) {
    spawnObstacle();
    if (Math.random() > 0.82) spawnPickup();
    spawnTimer = Math.max(0.42, 1.15 - elapsed * 0.012) * (0.75 + Math.random() * 0.5);
  }

  for (const o of obstacles) {
    o.y += speed * dt;
    o.spin += dt * 3;
    if (!o.dead && rectsOverlap(
      { x: player.x, y: player.y, width: player.width * 0.7, height: player.height * 0.65 },
      { x: o.x, y: o.y, width: o.width, height: o.height }
    )) hitPlayer(o);
  }

  for (const p of pickups) {
    p.y += speed * dt;
    p.pulse += dt * 5;
    if (rectsOverlap(
      { x: player.x, y: player.y, width: 42, height: 54 },
      { x: p.x, y: p.y, width: p.size * 2, height: p.size * 2 }
    )) {
      p.dead = true;
      score += 250;
      if (shields < 3) shields++;
      burst(p.x, p.y, "#ffe66d", 16);
      updateHud();
    }
  }

  particleTimer -= dt;
  for (const p of particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }

  obstacles = obstacles.filter(o => o.y < height + 100 && !o.dead);
  pickups = pickups.filter(p => p.y < height + 50 && !p.dead);
  particles = particles.filter(p => p.life > 0);
  updateHud();
}

function drawBackground() {
  ctx.fillStyle = "#080a1a";
  ctx.fillRect(0, 0, width, height);

  const horizon = height * 0.16;
  const glow = ctx.createRadialGradient(width / 2, horizon, 10, width / 2, horizon, height * 0.55);
  glow.addColorStop(0, "rgba(255,62,171,.18)");
  glow.addColorStop(0.35, "rgba(71,83,170,.08)");
  glow.addColorStop(1, "rgba(8,10,26,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(roadLeftAt(0), 0);
  ctx.lineTo(roadLeftAt(height), height);
  ctx.lineTo(roadRightAt(height), height);
  ctx.lineTo(roadRightAt(0), 0);
  ctx.closePath();
  ctx.fillStyle = "#0b0d24";
  ctx.fill();

  ctx.clip();
  ctx.strokeStyle = "rgba(102,233,255,.16)";
  ctx.lineWidth = 1;
  for (let i = -10; i < 11; i++) {
    ctx.beginPath();
    ctx.moveTo(width / 2 + i * 15, horizon);
    ctx.lineTo(width / 2 + i * width * 0.08, height);
    ctx.stroke();
  }

  const spacing = 80;
  for (let y = (roadOffset % spacing) - spacing + horizon; y < height + spacing; y += spacing) {
    ctx.beginPath();
    ctx.moveTo(roadLeftAt(y), y);
    ctx.lineTo(roadRightAt(y), y);
    ctx.stroke();
  }
  ctx.restore();

  ctx.strokeStyle = "rgba(102,233,255,.7)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(roadLeftAt(0), 0);
  ctx.lineTo(roadLeftAt(height), height);
  ctx.moveTo(roadRightAt(0), 0);
  ctx.lineTo(roadRightAt(height), height);
  ctx.stroke();

  ctx.setLineDash([22, 18]);
  ctx.lineDashOffset = roadOffset;
  ctx.strokeStyle = "rgba(255,62,171,.42)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(width / 2, horizon);
  ctx.lineTo(width / 2, height);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawPlayer() {
  if (invulnerable > 0 && Math.floor(invulnerable * 12) % 2 === 0) return;
  ctx.save();
  ctx.translate(player.x, player.y);
  ctx.rotate(player.lean * 0.16);

  ctx.shadowColor = "#66e9ff";
  ctx.shadowBlur = 18;
  ctx.fillStyle = "#eafcff";
  ctx.beginPath();
  ctx.moveTo(0, -38);
  ctx.lineTo(22, 26);
  ctx.lineTo(7, 33);
  ctx.lineTo(0, 20);
  ctx.lineTo(-7, 33);
  ctx.lineTo(-22, 26);
  ctx.closePath();
  ctx.fill();

  ctx.shadowColor = "#ff3eab";
  ctx.fillStyle = "#ff3eab";
  ctx.beginPath();
  ctx.moveTo(-10, 20);
  ctx.lineTo(-15, 43);
  ctx.lineTo(-3, 31);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(10, 20);
  ctx.lineTo(15, 43);
  ctx.lineTo(3, 31);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#1b1c38";
  ctx.beginPath();
  ctx.moveTo(0, -24);
  ctx.lineTo(9, 7);
  ctx.lineTo(0, 13);
  ctx.lineTo(-9, 7);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawObstacle(o) {
  ctx.save();
  ctx.translate(o.x, o.y);
  ctx.rotate(o.type === "barrier" ? Math.sin(o.spin) * 0.04 : 0);
  ctx.shadowColor = "#ff3eab";
  ctx.shadowBlur = 12;
  ctx.fillStyle = "#ff3eab";

  if (o.type === "barrier") {
    ctx.fillRect(-o.width / 2, -o.height / 2, o.width, o.height);
    ctx.fillStyle = "#fff";
    ctx.fillRect(-o.width / 2 + 8, -o.height / 2 + 5, 12, 8);
    ctx.fillRect(o.width / 2 - 20, -o.height / 2 + 5, 12, 8);
  } else {
    ctx.rotate(o.spin * 0.08);
    ctx.beginPath();
    ctx.moveTo(-22, -18);
    ctx.lineTo(22, -18);
    ctx.lineTo(16, 22);
    ctx.lineTo(-16, 22);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#080a1a";
    ctx.fillRect(-10, -8, 20, 20);
  }
  ctx.restore();
}

function drawPickup(p) {
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.pulse);
  ctx.shadowColor = "#ffe66d";
  ctx.shadowBlur = 18;
  ctx.strokeStyle = "#ffe66d";
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4;
    const r = i % 2 ? 8 : 15;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
  }
  ctx.closePath();
  ctx.stroke();
  ctx.restore();
}

function drawParticles() {
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
  }
  ctx.globalAlpha = 1;
}

function draw() {
  drawBackground();
  for (const p of pickups) drawPickup(p);
  for (const o of obstacles) drawObstacle(o);
  drawPlayer();
  drawParticles();
}

let lastTime = performance.now();
function loop(now) {
  const dt = Math.min((now - lastTime) / 1000, 0.032);
  lastTime = now;
  update(dt);
  draw();
  requestAnimationFrame(loop);
}

window.addEventListener("resize", resize);
window.addEventListener("keydown", e => {
  keys[e.key] = true;
  if (["ArrowLeft", "ArrowRight", " ", "a", "d", "w", "A", "D"].includes(e.key)) e.preventDefault();
});
window.addEventListener("keyup", e => { keys[e.key] = false; });

function bindHold(id, key) {
  const button = document.getElementById(id);
  const on = e => { e.preventDefault(); keys[key] = true; };
  const off = e => { e.preventDefault(); keys[key] = false; };
  button.addEventListener("pointerdown", on);
  button.addEventListener("pointerup", off);
  button.addEventListener("pointerleave", off);
  button.addEventListener("pointercancel", off);
}

document.getElementById("start-button").addEventListener("click", startCountdown);
document.getElementById("restart-button").addEventListener("click", startCountdown);
bindHold("left-button", "ArrowLeft");
bindHold("right-button", "ArrowRight");

resize();
bestScoreEl.textContent = String(best).padStart(5, "0");
requestAnimationFrame(loop);
