import { KIND_LABELS, KIND_ORDER, escapeHtml, el, inlineMd } from "../util.js";
import { navigate, liveSearch } from "../router.js";

export function render(root, data) {
  root.className = "";
  const items = data.items;
  const hasCatalog = items.length > 0;

  const countBy = (k) => items.filter((i) => i.kind === k).length;

  const kwCount = {};
  items.forEach((i) => (i.keywords || []).forEach((k) => (kwCount[k] = (kwCount[k] || 0) + 1)));
  const topKw = Object.keys(kwCount).sort((a, b) => kwCount[b] - kwCount[a]).slice(0, 7);

  root.innerHTML = `
    <section class="hero">
      <div class="hero-eyebrow">Marketplace плагінів · скілів · агентів</div>
      <h1>Знайди потрібний артефакт<br>і постав його одним copy-paste</h1>
      <p>Клієнтський пошук по описах, frontmatter і тілу markdown. Без бекенду — уся статика зібрана в CI.</p>
      <div class="hero-search">
        <span class="hero-search-icon">⌕</span>
        <input id="hero-search-input" type="text" placeholder='Опиши, що треба — напр. "скіл для рефакторингу React"'>
      </div>
      <div class="chip-row" id="hero-chips"></div>
    </section>
    ${hasCatalog ? "" : `
    <section class="empty-state">
      <div class="icon">📦</div>
      <h2>Каталог порожній</h2>
      <p>Ще немає жодного плагіна. Додай перший — і він одразу зʼявиться тут після білду індексу в CI.</p>
      <div class="empty-actions">
        <a href="#/getting-started" class="btn btn-primary">Як почати</a>
        <a href="${escapeHtml(data.repoUrl || "#")}/blob/main/plugins/README.md" target="_blank" rel="noopener" class="btn">plugins/README.md</a>
      </div>
    </section>`}
    ${hasCatalog ? `
    <section class="stats-grid" id="stats-grid"></section>
    <section class="section">
      <div class="section-head">
        <h2>Що нового</h2>
        <a href="#/whats-new">Уся стрічка →</a>
      </div>
      <div id="whats-new-preview"></div>
    </section>
    <section class="section">
      <h2 style="font-size:16px;font-weight:600;margin:0 0 14px">Переглянути за типом</h2>
      <div class="kind-grid" id="kind-grid"></div>
    </section>` : ""}
  `;

  const heroInput = root.querySelector("#hero-search-input");
  heroInput.addEventListener("input", (ev) => liveSearch(ev.target.value));

  const chipsEl = root.querySelector("#hero-chips");
  topKw.forEach((k) => {
    const chip = el(`<button class="chip">#${escapeHtml(k)}</button>`);
    chip.addEventListener("click", () => navigate("/search", { keywords: k }));
    chipsEl.appendChild(chip);
  });

  if (!hasCatalog) return;

  const statsEl = root.querySelector("#stats-grid");
  const statKinds = ["plugin", "skill", "agent", "command", "mcp"];
  statKinds.forEach((k) => {
    const card = el(`
      <button class="stat-card">
        <div class="stat-count">${countBy(k)}</div>
        <div class="stat-label">${escapeHtml(KIND_LABELS[k])}</div>
      </button>`);
    card.addEventListener("click", () => navigate("/search", { kinds: k }));
    statsEl.appendChild(card);
  });

  const whatsNewEl = root.querySelector("#whats-new-preview");
  data.changelog.slice(0, 4).forEach((c) => {
    const row = el(`
      <div class="update-row">
        <span class="badge-version">v${escapeHtml(c.version)}</span>
        <div style="flex:1;min-width:0">
          <div class="update-title">${escapeHtml(c.pluginDisplayName)}</div>
          <div class="update-summary">${inlineMd(c.summary)}</div>
        </div>
        <span class="update-date">${escapeHtml(c.date)}</span>
      </div>`);
    row.addEventListener("click", () => navigate(`/plugins/${c.pluginName}`));
    whatsNewEl.appendChild(row);
  });
  if (!data.changelog.length) {
    whatsNewEl.appendChild(el(`<p style="color:var(--text-dim);font-size:13px">Ще немає жодного запису changelog.</p>`));
  }

  const kindGridEl = root.querySelector("#kind-grid");
  KIND_ORDER.forEach((k) => {
    const btn = el(`
      <button class="kind-btn">
        <span class="dot kind-${k}"></span>
        <span class="kind-label">${escapeHtml(KIND_LABELS[k])}</span>
        <span class="kind-count">${countBy(k)}</span>
      </button>`);
    btn.addEventListener("click", () => navigate("/search", { kinds: k }));
    kindGridEl.appendChild(btn);
  });
}
