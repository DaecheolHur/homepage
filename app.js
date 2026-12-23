const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const videos = [...document.querySelectorAll("video[data-autoplay]")];

function playVideo(video) {
  if (reduceMotion) {
    video.pause();
    return;
  }
  const attempt = video.play();
  if (attempt) attempt.catch(() => {});
}

const observer = new IntersectionObserver((entries) => {
  for (const entry of entries) {
    const video = entry.target;
    if (entry.isIntersecting && entry.intersectionRatio >= 0.45) playVideo(video);
    else video.pause();
  }
}, { threshold: [0, 0.45, 0.75] });

for (const video of videos) {
  video.muted = true;
  video.defaultMuted = true;
  observer.observe(video);
}

document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    for (const video of videos) video.pause();
  }
});
