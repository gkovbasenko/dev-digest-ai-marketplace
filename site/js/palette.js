import { escapeHtml, el, entryPath } from "./util.js";
import { navigate } from "./router.js";
import { filterAndSort } from "./search.js";

export function initPalette(data) {
  const overlay = document.getElementById("palette-overlay");
  const input = document.getElementById("palette-input");
  const resultsEl = document.getElementById("palette-results");
  const openBtn = document.getElementById("open-palette");

  function open() {
    overlay.classList.remove("hidden");
    input.value = "";
    renderResults("");
    input.focus();
  }
  function close() {
    overlay.classList.add("hidden");
  }

  function renderResults(q) {
    const results = (q ? filterAndSort(data.items, { query: q }) : data.items).slice(0, 8);
    resultsEl.innerHTML = "";
    if (!results.length) {
      resultsEl.appendChild(el(`<div class="palette-empty">Нічого не знайдено</div>`));
      return;
    }
    results.forEach((item) => {
      const meta = item.kind === "plugin" ? "плагін" : item.parentPlugin;
      const row = el(`
        <button class="palette-item">
          <span class="dot kind-${item.kind}"></span>
          <span class="name">${escapeHtml(item.displayName)} <span class="meta">· ${escapeHtml(meta)}</span></span>
          <span class="kind">${escapeHtml(item.kind)}</span>
        </button>`);
      row.addEventListener("click", () => {
        close();
        navigate(entryPath(item));
      });
      resultsEl.appendChild(row);
    });
  }

  input.addEventListener("input", (ev) => renderResults(ev.target.value));
  openBtn.addEventListener("click", open);
  overlay.addEventListener("click", (ev) => { if (ev.target === overlay) close(); });

  window.addEventListener("keydown", (ev) => {
    const k = (ev.key || "").toLowerCase();
    if ((ev.metaKey || ev.ctrlKey) && k === "k") {
      ev.preventDefault();
      overlay.classList.contains("hidden") ? open() : close();
    } else if (ev.key === "Escape" && !overlay.classList.contains("hidden")) {
      close();
    }
  });
}
