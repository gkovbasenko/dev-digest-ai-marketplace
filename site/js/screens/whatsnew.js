import { escapeHtml, el, inlineMd } from "../util.js";
import { navigate } from "../router.js";

export function render(root, data) {
  root.className = "article";
  root.innerHTML = `
    <button class="back-link" id="back-btn">← На головну</button>
    <div class="page-head">
      <h1>Що нового</h1>
      <a class="rss-link" href="data/changelog.xml" target="_blank" rel="noopener">Subscribe · RSS</a>
    </div>
    <div id="feed"></div>
  `;
  root.querySelector("#back-btn").addEventListener("click", () => navigate("/"));

  const feedEl = root.querySelector("#feed");
  if (!data.changelog.length) {
    feedEl.appendChild(el(`<p style="color:var(--text-dim)">Ще немає жодного запису changelog.</p>`));
    return;
  }
  data.changelog.forEach((c) => {
    const row = el(`
      <div class="update-row-full">
        <div class="vdate">
          <div class="v">v${escapeHtml(c.version)}</div>
          <div class="d">${escapeHtml(c.date)}</div>
        </div>
        <div style="flex:1">
          <div class="update-title">${escapeHtml(c.pluginDisplayName)}</div>
          <div class="update-summary" style="white-space:normal">${inlineMd(c.summary)}</div>
        </div>
      </div>`);
    row.addEventListener("click", () => navigate(`/plugins/${c.pluginName}`));
    feedEl.appendChild(row);
  });
}
