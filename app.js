const canvas = document.getElementById("stage");
const ctx = canvas.getContext("2d");
const line = document.getElementById("line");
const when = document.getElementById("when");
const flash = document.getElementById("flash");
const opening = document.getElementById("opening");
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const stars = Array.from({ length: 140 }, (_, index) => ({
  x: ((index * 53) % 100) / 100,
  y: ((index * 29) % 62) / 100,
  r: 0.5 + (index % 3) * 0.4,
}));

const rain = Array.from({ length: 90 }, (_, index) => ({
  x: (index * 37) % 100,
  y: (index * 19) % 100,
  speed: 8 + (index % 7),
  length: 10 + (index % 12),
}));

let width = 0;
let height = 0;
let pointerX = 0.5;
let pointerY = 0.5;
let shake = 0;
let lightning = 0;
let nextFlash = 1800;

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

function sentence(hour) {
  if (hour < 5) return "어둠이 먼저 도착합니다.";
  if (hour < 8) return "빛이 수평선을 가릅니다.";
  if (hour < 12) return "아침이 화면을 밀어 올립니다.";
  if (hour < 17) return "한낮의 빛이 가장 셉니다.";
  if (hour < 20) return "하늘이 붉게 무너집니다.";
  return "밤이 도시를 덮습니다.";
}

function resize() {
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  width = window.innerWidth;
  height = window.innerHeight;
  canvas.width = Math.floor(width * ratio);
  canvas.height = Math.floor(height * ratio);
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
}

function drawWorld(now, hour) {
  const night = hour < 6 || hour >= 19;
  const dusk = hour >= 17 && hour < 20;
  const sky = ctx.createLinearGradient(0, 0, 0, height);
  if (night) {
    sky.addColorStop(0, "#05060c");
    sky.addColorStop(0.55, "#12182a");
    sky.addColorStop(1, "#2a140f");
  } else if (dusk) {
    sky.addColorStop(0, "#1a1024");
    sky.addColorStop(0.45, "#8d2d2a");
    sky.addColorStop(1, "#f0a15a");
  } else if (hour < 8) {
    sky.addColorStop(0, "#1b2744");
    sky.addColorStop(0.5, "#c4654a");
    sky.addColorStop(1, "#f2c48a");
  } else {
    sky.addColorStop(0, "#0d1c33");
    sky.addColorStop(0.42, "#1f4f78");
    sky.addColorStop(1, "#f0b15a");
  }
  ctx.fillStyle = sky;
  ctx.fillRect(-20, -20, width + 40, height + 40);

  if (night) {
    ctx.fillStyle = "rgba(255, 244, 220, 0.9)";
    for (const star of stars) {
      ctx.beginPath();
      ctx.arc(star.x * width, star.y * height, star.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const sunX = width * (0.72 + (pointerX - 0.5) * 0.04);
  const sunY = height * (night ? 0.22 : 0.34);
  const glow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, height * 0.42);
  glow.addColorStop(0, night ? "rgba(255, 214, 160, 0.55)" : "rgba(255, 196, 110, 0.95)");
  glow.addColorStop(1, "rgba(255, 120, 40, 0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(sunX, sunY, height * 0.42, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.fillStyle = night ? "#f4efe4" : "#ffe1a3";
  ctx.arc(sunX, sunY, night ? 18 : 36, 0, Math.PI * 2);
  ctx.fill();

  if (!reduceMotion) {
    ctx.strokeStyle = night ? "rgba(180, 210, 255, 0.28)" : "rgba(255, 255, 255, 0.18)";
    ctx.lineWidth = 1;
    for (const drop of rain) {
      drop.y += drop.speed * 0.35;
      if (drop.y > 110) drop.y = -10;
      const x = (drop.x / 100) * width + (pointerX - 0.5) * 30;
      const y = (drop.y / 100) * height;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - 4, y + drop.length);
      ctx.stroke();
    }
  }

  ctx.fillStyle = "#07080c";
  ctx.beginPath();
  ctx.moveTo(0, height * 0.62);
  for (let x = 0; x <= width; x += 40) {
    const ridge = Math.sin(x * 0.01 + 1.4) * 28 + Math.sin(x * 0.023) * 16;
    ctx.lineTo(x, height * 0.58 + ridge);
  }
  ctx.lineTo(width, height);
  ctx.lineTo(0, height);
  ctx.fill();

  const beams = [0.12, 0.31, 0.5, 0.69, 0.88];
  beams.forEach((spot, index) => {
    const x = width * spot + (pointerX - 0.5) * (index - 2) * 8;
    const beam = ctx.createLinearGradient(x, height * 0.62, x, height * 0.18);
    beam.addColorStop(0, "rgba(255, 90, 42, 0.05)");
    beam.addColorStop(0.4, "rgba(255, 140, 70, 0.55)");
    beam.addColorStop(1, "rgba(255, 230, 190, 0.0)");
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(x - 10, height * 0.64);
    ctx.lineTo(x + 10, height * 0.64);
    ctx.lineTo(x + 46, height * 0.16);
    ctx.lineTo(x - 46, height * 0.16);
    ctx.fill();
    ctx.fillStyle = "#ff6a32";
    ctx.fillRect(x - 3, height * 0.6, 6, 18);
  });

  if (lightning > 0) {
    ctx.fillStyle = `rgba(255, 255, 255, ${lightning})`;
    ctx.fillRect(0, 0, width, height);
    lightning *= 0.82;
    if (lightning < 0.02) lightning = 0;
  }
}

function paint(now) {
  const parts = seoulParts(now);
  ctx.save();
  if (shake > 0) {
    ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    shake *= 0.86;
  }
  drawWorld(now, parts.hour);
  ctx.restore();
  line.textContent = sentence(parts.hour);
  when.textContent = `${parts.month}월 ${parts.day}일 ${weekdayKo(parts.weekday)}  ${String(parts.hour).padStart(2, "0")}:${String(parts.minute).padStart(2, "0")}:${String(parts.second).padStart(2, "0")}`;
}

function tick(now) {
  if (!reduceMotion && now > nextFlash) {
    lightning = 0.55;
    shake = 10;
    nextFlash = now + 4200 + Math.random() * 3800;
  }
  paint(new Date());
  requestAnimationFrame(tick);
}

function openScene() {
  document.body.classList.remove("intro");
}

opening.addEventListener("click", openScene);
window.setTimeout(openScene, reduceMotion ? 200 : 2600);

document.querySelectorAll("nav a").forEach((link) => {
  link.addEventListener("click", (event) => {
    if (reduceMotion) return;
    event.preventDefault();
    flash.style.transition = "opacity 0.12s linear";
    flash.style.opacity = "0.9";
    window.setTimeout(() => {
      window.location.href = link.href;
    }, 140);
  });
});

window.addEventListener("pointermove", (event) => {
  pointerX = event.clientX / width;
  pointerY = event.clientY / height;
});
window.addEventListener("resize", resize);

resize();
requestAnimationFrame(tick);
