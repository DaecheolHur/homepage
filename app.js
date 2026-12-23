const canvas = document.getElementById("stage");
const ctx = canvas.getContext("2d");
const line = document.getElementById("line");
const when = document.getElementById("when");
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const stars = Array.from({ length: 90 }, (_, index) => ({
  x: ((index * 47) % 100) / 100,
  y: ((index * 29) % 78) / 100,
  r: 0.7 + (index % 3) * 0.45,
}));

let width = 0;
let height = 0;
let pointerX = 0.5;
let pointerY = 0.5;
let shiftX = 0;
let shiftY = 0;
let skyShiftX = 0;
let skyShiftY = 0;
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
  if (hour < 8) return "빛이 글자 안에 먼저 들어옵니다.";
  if (hour < 11) return "아침이 글자 안까지 들어왔습니다.";
  if (hour < 16) return "그림자가 가장 짧아지는 때입니다.";
  if (hour < 19) return "오후가 천천히 기울고 있습니다.";
  if (hour < 21) return "글자가 방보다 먼저 어두워집니다.";
  return "별이 글자 안에 걸립니다.";
}

function mix(a, b, t) {
  return a.map((value, index) => Math.round(value + (b[index] - value) * t));
}

function rgb(color) {
  return `rgb(${color[0]}, ${color[1]}, ${color[2]})`;
}

function skyColors(hourFloat) {
  const stops = [
    [0, [8, 14, 28], [18, 28, 48]],
    [5, [28, 36, 68], [92, 78, 110]],
    [7, [232, 154, 112], [120, 164, 196]],
    [11, [126, 186, 222], [214, 232, 240]],
    [16, [142, 176, 206], [232, 214, 186]],
    [18.5, [214, 112, 78], [62, 58, 96]],
    [21, [16, 22, 42], [36, 42, 68]],
    [24, [8, 14, 28], [18, 28, 48]],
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

function cloud(x, y, scale, night) {
  ctx.fillStyle = night ? "rgba(255,255,255,0.08)" : "rgba(255,255,255,0.42)";
  ctx.beginPath();
  ctx.ellipse(x, y, 70 * scale, 22 * scale, 0, 0, Math.PI * 2);
  ctx.ellipse(x + 40 * scale, y + 4, 48 * scale, 18 * scale, 0, 0, Math.PI * 2);
  ctx.ellipse(x - 36 * scale, y + 6, 40 * scale, 16 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawSky(now, hourFloat) {
  const colors = skyColors(hourFloat);
  const gradient = ctx.createLinearGradient(0, 0, 0, height);
  gradient.addColorStop(0, rgb(colors.top));
  gradient.addColorStop(1, rgb(colors.bottom));
  ctx.fillStyle = gradient;
  ctx.fillRect(-40, -40, width + 80, height + 80);

  const night = hourFloat < 6 || hourFloat >= 19.5;
  if (night) {
    ctx.fillStyle = "rgba(255, 248, 230, 0.95)";
    for (const star of stars) {
      ctx.beginPath();
      ctx.arc(star.x * width + skyShiftX, star.y * height + skyShiftY, star.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const day = hourFloat >= 6 && hourFloat < 19;
  const travel = day ? (hourFloat - 6) / 13 : ((hourFloat + 5) % 24) / 11;
  const orbX = width * (0.18 + travel * 0.64) + skyShiftX;
  const orbY = height * (0.42 - Math.sin(Math.min(1, Math.max(0, travel)) * Math.PI) * 0.22) + skyShiftY;
  if (day) {
    const glow = ctx.createRadialGradient(orbX, orbY, 10, orbX, orbY, 160);
    glow.addColorStop(0, "rgba(255, 236, 180, 0.95)");
    glow.addColorStop(1, "rgba(255, 236, 180, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(orbX, orbY, 160, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.fillStyle = day ? "#ffe7b0" : "#f4efe2";
  ctx.arc(orbX, orbY, day ? 34 : 22, 0, Math.PI * 2);
  ctx.fill();
  if (!day) {
    ctx.fillStyle = rgb(colors.top);
    ctx.beginPath();
    ctx.arc(orbX + 8, orbY - 4, 16, 0, Math.PI * 2);
    ctx.fill();
  }

  if (!reduceMotion) {
    const drift = (now.getTime() / 28) % (width + 260);
    cloud(drift - 160 + skyShiftX, height * 0.28 + skyShiftY, 1.15, night);
    cloud((drift * 0.55 + 240) % (width + 280) - 100 + skyShiftX, height * 0.4 + skyShiftY, 0.8, night);
  }

  ctx.fillStyle = "rgba(28, 40, 36, 0.62)";
  ctx.beginPath();
  ctx.moveTo(-20, height * 0.72 + skyShiftY);
  ctx.quadraticCurveTo(width * 0.28, height * 0.64 + skyShiftY, width * 0.52, height * 0.73 + skyShiftY);
  ctx.quadraticCurveTo(width * 0.8, height * 0.84 + skyShiftY, width + 20, height * 0.7 + skyShiftY);
  ctx.lineTo(width + 20, height + 20);
  ctx.lineTo(-20, height + 20);
  ctx.fill();
}

function glyphSize() {
  return Math.min(width * 0.78, height * 0.72);
}

function paint(now) {
  const parts = seoulParts(now);
  const hourFloat = parts.hour + parts.minute / 60 + parts.second / 3600;
  const glyph = glyphFor(parts.hour);
  document.title = glyph;

  ctx.clearRect(0, 0, width, height);
  ctx.save();
  drawSky(now, hourFloat);
  ctx.globalCompositeOperation = "destination-in";
  ctx.fillStyle = "#fff";
  ctx.font = `700 ${glyphSize()}px "Gowun Batang", Batang, serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(glyph, width / 2 + shiftX, height * 0.46 + shiftY);
  ctx.restore();

  ctx.font = `700 ${glyphSize()}px "Gowun Batang", Batang, serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineWidth = Math.max(1.5, width / 700);
  ctx.strokeStyle = "rgba(243, 234, 220, 0.42)";
  ctx.strokeText(glyph, width / 2 + shiftX, height * 0.46 + shiftY);

  for (let index = falling.length - 1; index >= 0; index -= 1) {
    const drop = falling[index];
    drop.y += drop.speed;
    drop.life -= 0.012;
    if (drop.life <= 0 || drop.y > height + 40) {
      falling.splice(index, 1);
      continue;
    }
    ctx.globalAlpha = Math.max(0, drop.life);
    ctx.fillStyle = "#f3eadc";
    ctx.font = "28px 'Gowun Batang', Batang, serif";
    ctx.fillText(drop.text, drop.x, drop.y);
    ctx.globalAlpha = 1;
  }

  line.textContent = sentence(parts.hour);
  when.textContent = `${parts.month}월 ${parts.day}일 ${weekdayKo(parts.weekday)} · ${String(parts.hour).padStart(2, "0")}:${String(parts.minute).padStart(2, "0")}:${String(parts.second).padStart(2, "0")}`;
}

function tick() {
  const targetX = reduceMotion ? 0 : (pointerX - 0.5) * 28;
  const targetY = reduceMotion ? 0 : (pointerY - 0.5) * 18;
  shiftX += (targetX - shiftX) * 0.08;
  shiftY += (targetY - shiftY) * 0.08;
  skyShiftX += (-targetX * 1.6 - skyShiftX) * 0.08;
  skyShiftY += (-targetY * 1.6 - skyShiftY) * 0.08;
  paint(new Date());
  requestAnimationFrame(tick);
}

window.addEventListener("pointermove", (event) => {
  pointerX = event.clientX / width;
  pointerY = event.clientY / height;
});

window.addEventListener("pointerdown", (event) => {
  if (event.target instanceof Element && event.target.closest("a")) return;
  const parts = seoulParts();
  falling.push({
    x: event.clientX,
    y: event.clientY,
    text: String(parts.second).padStart(2, "0"),
    speed: reduceMotion ? 0 : 1.4 + Math.random() * 1.2,
    life: 1,
  });
});

window.addEventListener("resize", resize);

document.fonts.ready.then(() => {
  resize();
  tick();
});
