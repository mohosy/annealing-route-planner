const nodeCountInput = document.getElementById("nodeCount");
const startTempInput = document.getElementById("startTemp");
const coolingInput = document.getElementById("cooling");
const itersInput = document.getElementById("iters");
const toggleBtn = document.getElementById("toggle");
const reseedBtn = document.getElementById("reseed");
const restartBtn = document.getElementById("restart");
const stats = document.getElementById("stats");

const routeCanvas = document.getElementById("routeCanvas");
const routeCtx = routeCanvas.getContext("2d");
const trendCanvas = document.getElementById("trendCanvas");
const trendCtx = trendCanvas.getContext("2d");

let points = [];
let currentRoute = [];
let bestRoute = [];
let currentDistance = Infinity;
let bestDistance = Infinity;
let temperature = Number(startTempInput.value);
let running = true;
let accepted = 0;
let evaluated = 0;
let improvements = 0;
let distanceHistory = [];

function updateLabels() {
  document.getElementById("nodeCountValue").textContent = `${nodeCountInput.value}`;
  document.getElementById("startTempValue").textContent = `${startTempInput.value}`;
  document.getElementById("coolingValue").textContent = Number(coolingInput.value).toFixed(3);
  document.getElementById("itersValue").textContent = `${itersInput.value}`;
}

function resizeCanvas(canvas, ctx) {
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.floor(rect.width * dpr);
  canvas.height = Math.floor(rect.height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function routeDistance(route) {
  let total = 0;
  for (let i = 0; i < route.length; i += 1) {
    const from = points[route[i]];
    const to = points[route[(i + 1) % route.length]];
    total += distance(from, to);
  }
  return total;
}

function shuffledIndices(n) {
  const arr = Array.from({ length: n }, (_, i) => i);
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function randomPoints() {
  const count = Number(nodeCountInput.value);
  points = Array.from({ length: count }, () => ({
    x: 40 + Math.random() * 920,
    y: 40 + Math.random() * 620
  }));
}

function resetSearch() {
  currentRoute = shuffledIndices(points.length);
  currentDistance = routeDistance(currentRoute);
  bestRoute = [...currentRoute];
  bestDistance = currentDistance;
  temperature = Number(startTempInput.value);
  accepted = 0;
  evaluated = 0;
  improvements = 0;
  distanceHistory = [bestDistance];
}

function proposeSwap(route) {
  const next = [...route];
  let a = Math.floor(Math.random() * next.length);
  let b = Math.floor(Math.random() * next.length);
  if (a > b) [a, b] = [b, a];
  while (a === b) {
    b = Math.floor(Math.random() * next.length);
    if (a > b) [a, b] = [b, a];
  }

  const reversed = next.slice(a, b + 1).reverse();
  next.splice(a, reversed.length, ...reversed);
  return next;
}

function annealStep(iterations) {
  const cooling = Number(coolingInput.value);

  for (let i = 0; i < iterations; i += 1) {
    const candidate = proposeSwap(currentRoute);
    const candidateDistance = routeDistance(candidate);
    const delta = candidateDistance - currentDistance;

    const accept = delta < 0 || Math.random() < Math.exp(-delta / Math.max(temperature, 0.0001));
    evaluated += 1;

    if (accept) {
      accepted += 1;
      currentRoute = candidate;
      currentDistance = candidateDistance;
    }

    if (candidateDistance < bestDistance) {
      bestDistance = candidateDistance;
      bestRoute = [...candidate];
      improvements += 1;
      distanceHistory.push(bestDistance);
      if (distanceHistory.length > 220) distanceHistory.shift();
    }

    temperature *= cooling;
  }
}

function drawRoute() {
  resizeCanvas(routeCanvas, routeCtx);

  const w = routeCanvas.clientWidth;
  const h = routeCanvas.clientHeight;
  const sx = (w - 40) / 1000;
  const sy = (h - 40) / 700;

  function mapPoint(p) {
    return { x: 20 + p.x * sx, y: 20 + p.y * sy };
  }

  routeCtx.fillStyle = "#08111a";
  routeCtx.fillRect(0, 0, w, h);

  routeCtx.strokeStyle = "#f08a5d";
  routeCtx.lineWidth = 1;
  routeCtx.beginPath();
  bestRoute.forEach((idx, i) => {
    const p = mapPoint(points[idx]);
    if (i === 0) routeCtx.moveTo(p.x, p.y);
    else routeCtx.lineTo(p.x, p.y);
  });
  if (bestRoute.length) {
    const first = mapPoint(points[bestRoute[0]]);
    routeCtx.lineTo(first.x, first.y);
  }
  routeCtx.stroke();

  routeCtx.strokeStyle = "#67d8ff";
  routeCtx.lineWidth = 1.4;
  routeCtx.beginPath();
  currentRoute.forEach((idx, i) => {
    const p = mapPoint(points[idx]);
    if (i === 0) routeCtx.moveTo(p.x, p.y);
    else routeCtx.lineTo(p.x, p.y);
  });
  if (currentRoute.length) {
    const first = mapPoint(points[currentRoute[0]]);
    routeCtx.lineTo(first.x, first.y);
  }
  routeCtx.stroke();

  points.forEach((point, idx) => {
    const p = mapPoint(point);
    routeCtx.fillStyle = idx === bestRoute[0] ? "#8effa8" : "#dfe8f7";
    routeCtx.beginPath();
    routeCtx.arc(p.x, p.y, 3, 0, Math.PI * 2);
    routeCtx.fill();
  });

  routeCtx.fillStyle = "#d7e6fa";
  routeCtx.font = "12px Urbanist, sans-serif";
  routeCtx.fillText("Current route", 16, 18);
  routeCtx.fillStyle = "#f0b08a";
  routeCtx.fillText("Best route", 118, 18);
}

function drawTrend() {
  resizeCanvas(trendCanvas, trendCtx);

  const w = trendCanvas.clientWidth;
  const h = trendCanvas.clientHeight;
  const pad = { t: 20, r: 20, b: 28, l: 55 };

  trendCtx.fillStyle = "#09121d";
  trendCtx.fillRect(0, 0, w, h);

  const min = Math.min(...distanceHistory);
  const max = Math.max(...distanceHistory);
  const range = Math.max(1, max - min);

  trendCtx.strokeStyle = "#29405b";
  for (let i = 0; i <= 4; i += 1) {
    const y = pad.t + (i / 4) * (h - pad.t - pad.b);
    trendCtx.beginPath();
    trendCtx.moveTo(pad.l, y);
    trendCtx.lineTo(w - pad.r, y);
    trendCtx.stroke();
  }

  trendCtx.strokeStyle = "#7de3a6";
  trendCtx.lineWidth = 2;
  trendCtx.beginPath();
  distanceHistory.forEach((value, i) => {
    const x = pad.l + (i / Math.max(1, distanceHistory.length - 1)) * (w - pad.l - pad.r);
    const y = h - pad.b - ((value - min) / range) * (h - pad.t - pad.b);
    if (i === 0) trendCtx.moveTo(x, y);
    else trendCtx.lineTo(x, y);
  });
  trendCtx.stroke();

  trendCtx.fillStyle = "#c7d8ef";
  trendCtx.font = "12px Urbanist, sans-serif";
  trendCtx.fillText(`Best ${min.toFixed(1)}`, 8, 22);
  trendCtx.fillText(`Init ${max.toFixed(1)}`, 8, h - 10);
  trendCtx.fillText("Improvement history", w / 2 - 56, h - 8);
}

function updateStats() {
  const acceptance = (accepted / Math.max(1, evaluated)) * 100;
  stats.innerHTML = [
    `<strong>Best Distance:</strong> ${bestDistance.toFixed(2)}`,
    `<strong>Current Distance:</strong> ${currentDistance.toFixed(2)}`,
    `<strong>Temperature:</strong> ${temperature.toFixed(4)}`,
    `<strong>Acceptance Rate:</strong> ${acceptance.toFixed(1)}%`,
    `<strong>Accepted / Evaluated:</strong> ${accepted} / ${evaluated}`,
    `<strong>Improvements:</strong> ${improvements}`
  ].join("<br>");
}

function tick() {
  if (running) {
    annealStep(Number(itersInput.value));
    if (temperature < 0.0005) {
      running = false;
      toggleBtn.textContent = "Resume";
    }
  }

  drawRoute();
  drawTrend();
  updateStats();
  requestAnimationFrame(tick);
}

function regenerateNodes() {
  randomPoints();
  resetSearch();
}

[nodeCountInput, startTempInput, coolingInput, itersInput].forEach((el) => {
  el.addEventListener("input", updateLabels);
});

nodeCountInput.addEventListener("change", regenerateNodes);
startTempInput.addEventListener("change", resetSearch);

reseedBtn.addEventListener("click", regenerateNodes);
restartBtn.addEventListener("click", resetSearch);

toggleBtn.addEventListener("click", () => {
  running = !running;
  toggleBtn.textContent = running ? "Pause" : "Resume";
});

window.addEventListener("resize", () => {
  drawRoute();
  drawTrend();
});

updateLabels();
regenerateNodes();
requestAnimationFrame(tick);
