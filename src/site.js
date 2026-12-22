// Header shared by every page
const THEME_KEY = "general-hook:theme";
const header = document.querySelector(".site-header");
const themeBtn = document.getElementById("theme-btn");
const menuBtn = document.getElementById("menu-btn");

function setIcon(button, name) {
  button.querySelector("use").setAttribute("href", `/icons.svg#${name}`);
}

function applyTheme(light) {
  document.body.classList.toggle("light", light);
  setIcon(themeBtn, light ? "moon" : "sun");
  themeBtn.setAttribute("aria-label", light ? "Switch to night" : "Switch to day");
}

function setMenu(open) {
  header.classList.toggle("open", open);
  setIcon(menuBtn, open ? "close" : "menu");
  menuBtn.setAttribute("aria-expanded", String(open));
}

applyTheme(localStorage.getItem(THEME_KEY) === "light");

themeBtn.addEventListener("click", () => {
  const light = !document.body.classList.contains("light");
  applyTheme(light);
  localStorage.setItem(THEME_KEY, light ? "light" : "dark");
});

menuBtn.addEventListener("click", () => setMenu(!header.classList.contains("open")));

document.addEventListener("click", (e) => {
  if (!e.target.closest(".site-header") || e.target.closest(".site-nav a")) setMenu(false);
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") setMenu(false);
});

function syncHeader() {
  header.classList.toggle("solid", scrollY > 8);
}

addEventListener("scroll", syncHeader, { passive: true });
syncHeader();

// Page you are on
for (const link of document.querySelectorAll(".site-nav a")) {
  const path = link.getAttribute("href");
  const inside = path !== "/" && location.pathname.startsWith(path);
  if (location.pathname === path || inside) link.setAttribute("aria-current", "page");
}

// ── Sea sound ──
const SOUND_KEY = "general-hook:sea-ambience";
const soundBtn = document.getElementById("toggle-ambience-btn");
let sound = null;

async function setSound(on) {
  soundBtn.setAttribute("aria-pressed", String(on));
  setIcon(soundBtn, on ? "sound-on" : "sound-off");
  localStorage.setItem(SOUND_KEY, on ? "on" : "off");
  if (!on) return sound?.pause();
  if (!sound) {
    sound = new Audio("/audio/577424__legnalegna55__water-wave.mp3");
    sound.loop = true;
    sound.volume = 0.1;
  }
  try {
    await sound.play();
  } catch {
    // Needs a click first
    document.addEventListener("pointerdown", resumeSound, { once: true });
  }
}

function resumeSound(e) {
  if (e.target.closest("#toggle-ambience-btn")) return;
  if (localStorage.getItem(SOUND_KEY) === "on") setSound(true);
}

soundBtn.addEventListener("click", () => setSound(!sound || sound.paused));
if (localStorage.getItem(SOUND_KEY) === "on") setSound(true);
