const sky = document.getElementById("sky");
const fog = document.getElementById("fog");
const hourLine = document.getElementById("hourLine");
const when = document.getElementById("when");
const hint = document.getElementById("hint");
const lamp = document.getElementById("lamp");
const skyCtx = sky.getContext("2d");
const fogCtx = fog.getContext("2d");
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const stars = Array.from({ length: 70 }, (_, index) => ({
  x: ((index * 47) % 100) / 100,
  y: ((index * 29) % 62) / 100,
  r: 0.6 + (index % 3) * 0.4,
}));

let width = 0;
let height = 0;
let drawing = false;
let idleTimer = 0;

function seoulParts(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    weekday: "long",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const read = (type) => parts.find((part) => part.type === type).value;
  return {
    year: read("year"),
    month: Number(read("month")),
    day: Number(read("day")),
    weekday: read("weekday"),
    hour: Number(read("hour")),
    minute: Number(read("minute")),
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

function sentence(hour) {
  if (hour < 5) return "창밖이 아직 이름을 갖기 전입니다.";
  if (hour < 8) return "빛이 창틀에 먼저 닿습니다.";
  if (hour < 11) return "아침이 방 안까지 들어왔습니다.";
  if (hour < 15) return "그림자가 가장 짧아지는 때입니다.";
  if (hour < 18) return "오후가 천천히 기울고 있습니다.";
  if (hour < 20) return "창이 방보다 먼저 어두워집니다.";
  return "별이 창틀에 걸립니다.";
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
  const rect = sky.getBoundingClientRect();
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  width = Math.max(1, Math.floor(rect.width));
  height = Math.max(1, Math.floor(rect.height));
  for (const canvas of [sky, fog]) {
    canvas.width = Math.floor(width * ratio);
    canvas.height = Math.floor(height * ratio);
  }
  skyCtx.setTransform(ratio, 0, 0, ratio, 0, 0);
  fogCtx.setTransform(ratio, 0, 0, ratio, 0, 0);
}

function drawSky(now) {
  const parts = seoulParts(now);
  const hourFloat = parts.hour + parts.minute / 60;
  const colors = skyColors(hourFloat);
  const gradient = skyCtx.createLinearGradient(0, 0, 0, height);
  gradient.addColorStop(0, rgb(colors.top));
  gradient.addColorStop(1, rgb(colors.bottom));
  skyCtx.fillStyle = gradient;
  skyCtx.fillRect(0, 0, width, height);

  const night = hourFloat < 6 || hourFloat >= 19.5;
  if (night) {
    skyCtx.fillStyle = "rgba(255, 248, 230, 0.9)";
    for (const star of stars) {
      skyCtx.beginPath();
      skyCtx.arc(star.x * width, star.y * height, star.r, 0, Math.PI * 2);
      skyCtx.fill();
    }
  }

  const day = hourFloat >= 6 && hourFloat < 19;
  const travel = day ? (hourFloat - 6) / 13 : ((hourFloat + 5) % 24) / 11;
  const orbX = width * (0.12 + travel * 0.76);
  const orbY = height * (0.62 - Math.sin(Math.min(1, Math.max(0, travel)) * Math.PI) * 0.42);
  if (day) {
    const glow = skyCtx.createRadialGradient(orbX, orbY, 8, orbX, orbY, 90);
    glow.addColorStop(0, "rgba(255, 236, 180, 0.95)");
    glow.addColorStop(1, "rgba(255, 236, 180, 0)");
    skyCtx.fillStyle = glow;
    skyCtx.beginPath();
    skyCtx.arc(orbX, orbY, 90, 0, Math.PI * 2);
    skyCtx.fill();
  }
  skyCtx.beginPath();
  skyCtx.fillStyle = day ? "#ffe7b0" : "#f4efe2";
  skyCtx.arc(orbX, orbY, day ? 26 : 18, 0, Math.PI * 2);
  skyCtx.fill();
  if (!day) {
    skyCtx.fillStyle = rgb(colors.top);
    skyCtx.beginPath();
    skyCtx.arc(orbX + 7, orbY - 3, 14, 0, Math.PI * 2);
    skyCtx.fill();
  }

  if (!reduceMotion) {
    const drift = (now.getTime() / 40) % (width + 180);
    skyCtx.fillStyle = night ? "rgba(255,255,255,0.05)" : "rgba(255,255,255,0.28)";
    cloud(drift - 120, height * 0.22, 1);
    cloud((drift * 0.6 + 180) % (width + 220) - 80, height * 0.34, 0.75);
  }

  skyCtx.fillStyle = "rgba(36, 48, 42, 0.55)";
  skyCtx.beginPath();
  skyCtx.moveTo(0, height * 0.78);
  skyCtx.quadraticCurveTo(width * 0.25, height * 0.7, width * 0.5, height * 0.76);
  skyCtx.quadraticCurveTo(width * 0.78, height * 0.84, width, height * 0.74);
  skyCtx.lineTo(width, height);
  skyCtx.lineTo(0, height);
  skyCtx.fill();
}

function cloud(x, y, scale) {
  skyCtx.beginPath();
  skyCtx.ellipse(x, y, 46 * scale, 16 * scale, 0, 0, Math.PI * 2);
  skyCtx.ellipse(x + 28 * scale, y + 2, 34 * scale, 14 * scale, 0, 0, Math.PI * 2);
  skyCtx.ellipse(x - 26 * scale, y + 4, 28 * scale, 12 * scale, 0, 0, Math.PI * 2);
  skyCtx.fill();
}

function fadeFog() {
  fogCtx.save();
  fogCtx.globalCompositeOperation = "destination-out";
  fogCtx.fillStyle = "rgba(0, 0, 0, 0.012)";
  fogCtx.fillRect(0, 0, width, height);
  fogCtx.restore();
}

function paintFog(event) {
  const rect = fog.getBoundingClientRect();
  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;
  fogCtx.fillStyle = "rgba(236, 244, 248, 0.16)";
  fogCtx.beginPath();
  fogCtx.arc(x, y, 16, 0, Math.PI * 2);
  fogCtx.fill();
}

function writeOnGlass(text) {
  fogCtx.save();
  fogCtx.fillStyle = "rgba(244, 250, 252, 0.72)";
  fogCtx.font = "28px 'Gowun Batang', Batang, serif";
  fogCtx.textAlign = "center";
  fogCtx.fillText(text, width / 2, height * 0.42);
  fogCtx.restore();
}

function tick() {
  const now = new Date();
  const parts = seoulParts(now);
  hourLine.textContent = sentence(parts.hour);
  when.textContent = `${parts.month}월 ${parts.day}일 ${weekdayKo(parts.weekday)} · ${String(parts.hour).padStart(2, "0")}:${String(parts.minute).padStart(2, "0")}`;
  drawSky(now);
  if (!reduceMotion) fadeFog();
  requestAnimationFrame(tick);
}

function bindCurtain(button) {
  button.addEventListener("click", () => {
    button.classList.toggle("open");
  });
}

bindCurtain(document.getElementById("curtainLeft"));
bindCurtain(document.getElementById("curtainRight"));

lamp.addEventListener("click", () => {
  const on = lamp.getAttribute("aria-pressed") !== "true";
  lamp.setAttribute("aria-pressed", on ? "true" : "false");
  document.body.classList.toggle("lamp-off", !on);
});

fog.addEventListener("pointerdown", (event) => {
  drawing = true;
  fog.setPointerCapture(event.pointerId);
  paintFog(event);
});
fog.addEventListener("pointermove", (event) => {
  if (drawing) paintFog(event);
});
fog.addEventListener("pointerup", () => {
  drawing = false;
});

window.addEventListener("resize", resize);
resize();
tick();

idleTimer = window.setTimeout(() => {
  writeOnGlass("오래 서 계셨네요.");
  hint.textContent = "유리에 남은 글씨는 잠시 뒤 사라집니다.";
}, 22000);
