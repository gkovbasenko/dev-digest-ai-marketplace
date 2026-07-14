import { loadData } from "./data.js";
import { onRouteChange, liveSearch } from "./router.js";
import { initPalette } from "./palette.js";
import * as home from "./screens/home.js";
import * as search from "./screens/search.js";
import * as plugin from "./screens/plugin.js";
import * as artifact from "./screens/artifact.js";
import * as whatsnew from "./screens/whatsnew.js";
import * as gettingstarted from "./screens/gettingstarted.js";

const SCREENS = {
  home: home,
  search: search,
  plugin: plugin,
  artifact: artifact,
  "whats-new": whatsnew,
  "getting-started": gettingstarted,
};

function initTheme() {
  const btn = document.getElementById("toggle-theme");
  const stored = localStorage.getItem("theme");
  if (stored) document.documentElement.dataset.theme = stored;
  const current = () => document.documentElement.dataset.theme
    || (matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark");
  const updateIcon = () => { btn.textContent = current() === "dark" ? "☾" : "☀"; };
  updateIcon();
  btn.addEventListener("click", () => {
    const next = current() === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    localStorage.setItem("theme", next);
    updateIcon();
  });
}

function initGlobalSearch() {
  const input = document.getElementById("global-search");
  input.addEventListener("input", (ev) => liveSearch(ev.target.value));
}

async function main() {
  initTheme();
  initGlobalSearch();

  const data = await loadData();
  document.getElementById("marketplace-tag").textContent = data.marketplaceName || "marketplace";
  const repoLink = document.getElementById("repo-link");
  if (data.repoUrl) repoLink.href = data.repoUrl;

  initPalette(data);

  const screenEl = document.getElementById("screen");
  onRouteChange((route) => {
    const mod = SCREENS[route.screen] || SCREENS.home;
    const globalSearchInput = document.getElementById("global-search");
    globalSearchInput.value = route.query?.q || "";
    mod.render(screenEl, data, route);
    window.scrollTo(0, 0);
  });
}

main().catch((err) => {
  console.error(err);
  document.getElementById("screen").innerHTML =
    `<p style="color:var(--kind-command)">Не вдалося завантажити дані каталогу: ${err.message}</p>`;
});
