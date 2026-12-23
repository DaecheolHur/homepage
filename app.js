const canvas = document.getElementById("stage");
const ctx = canvas.getContext("2d");
const line = document.getElementById("line");
const when = document.getElementById("when");
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const stars = Array.from({ length: 110 }, (_, index) => ({
  x: ((index * 47) % 100) / 100,
  y: ((index * 31) % 70) / 100,
  r: 0.6 + (index % 4) * 0.35,
}));

let width = 0;
let height = 0;
let pointerX = 0.5;
let pointerY = 0.42;
let shiftX = 0;
let shiftY = 0;
let dragging = false;
let scrubSecond = null;
const falling = [];

function seoulParts(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Seoul",
    weekday: "long",
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const read = (type) => parts.find((part) => part.type === type).value;
  return {
    weekday: read("weekday"),
    month: Number(read("month")),
    day: Number(read("day")),
    hour: Number(read("hour")),
    minute: Number(read("minute")),
    second: Number(read("second")),
  };
}

function weekdayKo(name) {
  return {
    Monday: "월요일",
    Tuesday: "화요일",
    Wednesday: "수요일",
    Thursday: "목요일",
    Friday: "금요일",
    Saturday: "토요일",
    Sunday: "일요일",
  }[name] || name;
}

function glyphFor(hour) {
  if (hour < 5) return "별";
  if (hour < 8) return "빛";
  if (hour < 11) return "창";
  if (hour < 16) return "해";
  if (hour < 19) return "길";
  if (hour < 21) return "붉";
  return "달";
}

function sentence(hour) {
  if (hour < 5) return "아직 이름을 갖기 전의 시간입니다.";
  if (hour < 8) return "빛이 언덕 위에 먼저 닿습니다.";
  if (hour < 11) return "아침이 글자 안까지 들어왔습니다.";
  if (hour < 16) return "그림자가 가장 짧아지는 때입니다.";
  if (hour < 19) return "오후가 천천히 기울고 있습니다.";
  if (hour < 21) return "하늘이 글자보다 먼저 어두워집니다.";
  return "별이 글자 뒤에 걸립니다.";
}

function mix(a, b, t) {
  return a.map((value, index) => Math.round(value + (b[index] - value) * t));
}

function rgb(color) {
  return `rgb(${color[0]}, ${color[1]}, ${color[2]})`;
}

function skyColors(hourFloat) {
  const stops = [
    [0, [7, 12, 26], [16, 24, 42]],
    [5, [36, 42, 78], [120, 86, 112]],
    [7, [244, 168, 118], [126, 176, 206]],
    [11, [118, 178, 214], [206, 226, 236]],
    [16, [132, 168, 198], [236, 214, 180]],
    [18.5, [222, 112, 74], [58, 52, 92]],
    [21, [12, 18, 36], [28, 36, 58]],
    [24, [7, 12, 26], [16, 24, 42]],
  ];
  let index = 0;
  while (index < stops.length - 2 && hourFloat >= stops[index + 1][0]) index += 1;
  const start = stops[index];
  const end = stops[index + 1];
  const t = (hourFloat - start[0]) / (end[0] - start[0]);
  return { top: mix(start[1], end[1], t), bottom: mix(start[2], end[2], t) };
}

function resize() {
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  width = window.innerWidth;
  height = window.innerHeight;
  canvas.width = Math.floor(width * ratio);
  canvas.height = Math.floor(height * ratio);
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
}

function glyphSize() {
  return Math.min(width * 0.46, height * 0.42, 420);
}

function letterCenter() {
  return { x: width / 2 + shiftX, y: height * 0.46 + shiftY };
}

function ringRadius() {
  return glyphSize() * 0.62;
}

function beadPoint(second) {
  const center = letterCenter();
  const angle = (second / 60) * Math.PI * 2 - Math.PI / 2;
  const radius = ringRadius();
  return {
    x: center.x + Math.cos(angle) * radius,
    y: center.y + Math.sin(angle) * radius,
  };
}

function cloud(x, y, scale, night) {
  ctx.fillStyle = night ? "rgba(255,255,255,0.07)" : "rgba(255,255,255,0.55)";
  ctx.beginPath();
  ctx.ellipse(x, y, 78 * scale, 24 * scale, 0, 0, Math.PI * 2);
  ctx.ellipse(x + 46 * scale, y + 4, 52 * scale, 20 * scale, 0, 0, Math.PI * 2);
  ctx.ellipse(x - 40 * scale, y + 6, 44 * scale, 18 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawSky(now, hourFloat, offsetX, offsetY) {
  const colors = skyColors(hourFloat);
  const gradient = ctx.createLinearGradient(0, 0, 0, height);
  gradient.addColorStop(0, rgb(colors.top));
  gradient.addColorStop(1, rgb(colors.bottom));
  ctx.fillStyle = gradient;
  ctx.fillRect(-60, -60, width + 120, height + 120);

  const night = hourFloat < 6.2 || hourFloat >= 19.4;
  if (night) {
    ctx.fillStyle = "rgba(255, 248, 230, 0.92)";
    for (const star of stars) {
      ctx.beginPath();
      ctx.arc(star.x * width + offsetX, star.y * height + offsetY, star.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const day = hourFloat >= 6 && hourFloat < 19;
  const travel = day ? (hourFloat - 6) / 13 : ((hourFloat + 5) % 24) / 11;
  const orbX = width * (0.16 + travel * 0.68) + offsetX;
  const orbY = height * (0.28 - Math.sin(Math.min(1, Math.max(0, travel)) * Math.PI) * 0.16) + offsetY;
  if (day) {
    const glow = ctx.createRadialGradient(orbX, orbY, 8, orbX, orbY, 180);
    glow.addColorStop(0, "rgba(255, 236, 180, 0.9)");
    glow.addColorStop(1, "rgba(255, 236, 180, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(orbX, orbY, 180, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.fillStyle = day ? "#ffe7b0" : "#f3efe4";
  ctx.arc(orbX, orbY, day ? 28 : 18, 0, Math.PI * 2);
  ctx.fill();
  if (!day) {
    ctx.fillStyle = rgb(colors.top);
    ctx.beginPath();
    ctx.arc(orbX + 7, orbY - 3, 13, 0, Math.PI * 2);
    ctx.fill();
  }

  if (!reduceMotion) {
    const drift = (now.getTime() / 32) % (width + 280);
    cloud(drift - 180 + offsetX, height * 0.2 + offsetY, 1.05, night);
    cloud((drift * 0.5 + 260) % (width + 300) - 120 + offsetX, height * 0.32 + offsetY, 0.72, night);
  }

  ctx.fillStyle = night ? "rgba(18, 28, 34, 0.72)" : "rgba(62, 92, 78, 0.38)";
  ctx.beginPath();
  ctx.moveTo(-30, height * 0.62 + offsetY * 0.3);
  ctx.quadraticCurveTo(width * 0.22, height * 0.54, width * 0.48, height * 0.63);
  ctx.quadraticCurveTo(width * 0.74, height * 0.72, width + 30, height * 0.58);
  ctx.lineTo(width + 30, height + 30);
  ctx.lineTo(-30, height + 30);
  ctx.fill();

  const ground = ctx.createLinearGradient(0, height * 0.7, 0, height);
  ground.addColorStop(0, night ? "rgba(16, 22, 28, 0.2)" : "rgba(214, 196, 160, 0.15)");
  ground.addColorStop(1, night ? "rgba(8, 10, 16, 0.55)" : "rgba(168, 142, 104, 0.42)");
  ctx.fillStyle = ground;
  ctx.fillRect(0, height * 0.68, width, height * 0.32);
}

function drawLetter(glyph, hourFloat) {
  const center = letterCenter();
  const size = glyphSize();
  const night = hourFloat < 7 || hourFloat >= 19;
  ctx.save();
  ctx.font = `700 ${size}px "Gowun Batang", Batang, serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  ctx.shadowColor = night ? "rgba(0, 0, 0, 0.45)" : "rgba(40, 52, 68, 0.28)";
  ctx.shadowBlur = 28;
  ctx.shadowOffsetY = 10;
  ctx.fillStyle = night ? "rgba(18, 24, 40, 0.55)" : "rgba(255, 252, 246, 0.72)";
  ctx.fillText(glyph, center.x, center.y);
  ctx.shadowColor = "transparent";
  ctx.lineWidth = Math.max(2.5, size / 70);
  ctx.strokeStyle = night ? "rgba(244, 234, 220, 0.95)" : "rgba(28, 40, 56, 0.88)";
  ctx.strokeText(glyph, center.x, center.y);
  ctx.restore();
}

function drawRing(second, night) {
  const center = letterCenter();
  const radius = ringRadius();
  ctx.beginPath();
  ctx.arc(center.x, center.y, radius, 0, Math.PI * 2);
  ctx.strokeStyle = night ? "rgba(244, 234, 220, 0.22)" : "rgba(28, 36, 48, 0.18)";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(center.x, center.y, radius, -Math.PI / 2, -Math.PI / 2 + (second / 60) * Math.PI * 2);
  ctx.strokeStyle = night ? "rgba(244, 234, 220, 0.8)" : "rgba(28, 36, 48, 0.55)";
  ctx.lineWidth = 2.5;
  ctx.stroke();

  const bead = beadPoint(second);
  ctx.beginPath();
  ctx.fillStyle = night ? "#f4eadc" : "#1c2430";
  ctx.arc(bead.x, bead.y, dragging ? 11 : 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.strokeStyle = night ? "rgba(244, 234, 220, 0.7)" : "rgba(255, 255, 255, 0.8)";
  ctx.lineWidth = 2;
  ctx.arc(bead.x, bead.y, dragging ? 14 : 12, 0, Math.PI * 2);
  ctx.stroke();
}

function paint(now) {
  const parts = seoulParts(now);
  const second = scrubSecond == null ? parts.second : scrubSecond;
  const hourFloat = parts.hour + parts.minute / 60 + second / 3600;
  const night = parts.hour < 7 || parts.hour >= 19;
  document.body.classList.toggle("night", night);
  document.title = glyphFor(parts.hour);

  const targetX = reduceMotion ? 0 : (pointerX - 0.5) * 22;
  const targetY = reduceMotion ? 0 : (pointerY - 0.5) * 14;
  shiftX += (targetX - shiftX) * 0.08;
  shiftY += (targetY - shiftY) * 0.08;

  ctx.clearRect(0, 0, width, height);
  drawSky(now, hourFloat, -shiftX * 1.4, -shiftY * 1.4);
  drawRing(second, night);
  drawLetter(glyphFor(parts.hour), hourFloat);

  for (let index = falling.length - 1; index >= 0; index -= 1) {
    const drop = falling[index];
    drop.y += drop.speed;
    drop.life -= 0.01;
    if (drop.life <= 0 || drop.y > height + 30) {
      falling.splice(index, 1);
      continue;
    }
    ctx.globalAlpha = Math.max(0, drop.life);
    ctx.fillStyle = night ? "#f4eadc" : "#1c2430";
    ctx.font = "26px 'Gowun Batang', Batang, serif";
    ctx.textAlign = "center";
    ctx.fillText(drop.text, drop.x, drop.y);
    ctx.globalAlpha = 1;
  }

  line.textContent = sentence(parts.hour);
  const shown = String(second).padStart(2, "0");
  when.textContent = `${parts.month}월 ${parts.day}일 ${weekdayKo(parts.weekday)} · ${String(parts.hour).padStart(2, "0")}:${String(parts.minute).padStart(2, "0")}:${shown}`;
}

function tick() {
  paint(new Date());
  requestAnimationFrame(tick);
}

function secondFromPoint(x, y) {
  const center = letterCenter();
  const angle = Math.atan2(y - center.y, x - center.x) + Math.PI / 2;
  const turn = (angle + Math.PI * 2) % (Math.PI * 2);
  return Math.round((turn / (Math.PI * 2)) * 60) % 60;
}

function nearBead(x, y, second) {
  const bead = beadPoint(second);
  return Math.hypot(x - bead.x, y - bead.y) < 46;
}

canvas.addEventListener("pointerdown", (event) => {
  const parts = seoulParts();
  const second = scrubSecond == null ? parts.second : scrubSecond;
  if (nearBead(event.clientX, event.clientY, second)) {
    dragging = true;
    scrubSecond = secondFromPoint(event.clientX, event.clientY);
    canvas.setPointerCapture(event.pointerId);
    return;
  }
  falling.push({
    x: event.clientX,
    y: event.clientY,
    text: String(parts.second).padStart(2, "0"),
    speed: reduceMotion ? 0 : 1.2 + Math.random(),
    life: 1,
  });
});

canvas.addEventListener("pointermove", (event) => {
  pointerX = event.clientX / width;
  pointerY = event.clientY / height;
  if (!dragging) return;
  scrubSecond = secondFromPoint(event.clientX, event.clientY);
});

canvas.addEventListener("pointerup", () => {
  dragging = false;
  scrubSecond = null;
});

window.addEventListener("pointermove", (event) => {
  if (event.target === canvas) return;
  pointerX = event.clientX / width;
  pointerY = event.clientY / height;
});

window.addEventListener("resize", resize);

document.fonts.ready.then(() => {
  resize();
  tick();
});
