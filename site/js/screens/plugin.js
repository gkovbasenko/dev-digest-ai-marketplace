import { KIND_LABELS, KIND_ORDER, escapeHtml, el, entryPath, wireCopyButton, fmtDate, inlineMd, mdBlockToHtml } from "../util.js";
import { navigate } from "../router.js";

export function render(root, data, route) {
  root.className = "narrow";
  const plugin = data.byId.get(`plugin:${route.pluginName}`);
  if (!plugin) {
    root.innerHTML = `<p>Плагін "${escapeHtml(route.pluginName)}" не знайдено. <a href="#/">На головну</a></p>`;
    return;
  }
  const components = data.items.filter((i) => i.parentPlugin === plugin.name);
  const groups = KIND_ORDER.filter((k) => k !== "plugin")
    .map((k) => ({ kind: k, items: components.filter((c) => c.kind === k) }))
    .filter((g) => g.items.length);

  root.innerHTML = `
    <button class="back-link" id="back-btn">← Назад</button>
    <div class="detail-head">
      <div class="detail-icon">◆</div>
      <div style="flex:1">
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
          <h1>${escapeHtml(plugin.displayName)}</h1>
          <span class="badge-version">v${escapeHtml(plugin.version)}</span>
          <span class="validated-badge ${plugin.validated ? "validated-true" : "validated-false"}">
            ${plugin.validated === null ? "не перевірено" : plugin.validated ? "✓ validated" : "✘ validation failed"}
          </span>
        </div>
        <p style="color:var(--text-dim);margin:8px 0 0;max-width:600px">${escapeHtml(plugin.description)}</p>
        <div class="detail-meta-line">${escapeHtml(plugin.author || "")} · оновлено ${fmtDate(plugin.lastUpdated)}</div>
      </div>
    </div>

    <div class="install-row">
      <div class="install-cmd"><span class="prompt">$</span><span class="text">${escapeHtml(plugin.installCommand)}</span></div>
      <button class="btn-install-copy" id="copy-install">Copy install</button>
      ${plugin.githubUrl ? `<a class="btn-view-github" href="${escapeHtml(plugin.githubUrl)}" target="_blank" rel="noopener">View on GitHub ↗</a>` : ""}
    </div>

    ${groups.length ? `
    <section class="detail-section">
      <h2>Склад плагіна</h2>
      <div id="comp-groups"></div>
    </section>` : ""}

    ${plugin.dependencies.length ? `
    <section class="detail-section">
      <h2>Залежності</h2>
      <div style="display:flex;flex-wrap:wrap;gap:8px" id="deps"></div>
    </section>` : ""}

    ${plugin.bodyParagraphs.length ? `
    <section class="detail-section">
      <h2>README</h2>
      <div class="prose">${plugin.bodyParagraphs.map(mdBlockToHtml).join("")}</div>
    </section>` : ""}

    ${plugin.changelog.length ? `
    <section class="detail-section">
      <h2>Changelog</h2>
      <div class="changelog-list" id="changelog-list"></div>
    </section>` : ""}
  `;

  root.querySelector("#back-btn").addEventListener("click", () => navigate("/search"));
  wireCopyButton(root.querySelector("#copy-install"), plugin.installCommand);

  const groupsEl = root.querySelector("#comp-groups");
  if (groupsEl) groups.forEach((g) => groupsEl.appendChild(renderGroup(g)));

  const depsEl = root.querySelector("#deps");
  if (depsEl) {
    plugin.dependencies.forEach((d) => {
      if (d.marketplace) {
        depsEl.appendChild(el(`<span class="dep-chip static">${escapeHtml(d.name)}@${escapeHtml(d.marketplace)}</span>`));
      } else {
        const known = data.byId.has(`plugin:${d.name}`);
        const chip = el(`<button class="dep-chip">${escapeHtml(d.name)} ${known ? "↗" : ""}</button>`);
        if (known) chip.addEventListener("click", () => navigate(`/plugins/${d.name}`));
        else chip.classList.add("static");
        depsEl.appendChild(chip);
      }
    });
  }

  const changelogEl = root.querySelector("#changelog-list");
  if (changelogEl) {
    plugin.changelog.forEach((c) => {
      changelogEl.appendChild(el(`
        <div class="changelog-entry">
          <div class="changelog-top">
            <span class="changelog-version">v${escapeHtml(c.version)}</span>
            <span class="changelog-date">${escapeHtml(c.date)}</span>
          </div>
          <div class="changelog-summary">${inlineMd(c.summary)}</div>
        </div>`));
    });
  }
}

function renderGroup(g) {
  const group = el(`
    <div class="comp-group">
      <div class="comp-group-head">
        <span class="dot kind-${g.kind}"></span>
        <span class="label">${escapeHtml(KIND_LABELS[g.kind])}</span>
        <span class="count">${g.items.length}</span>
      </div>
      <div class="comp-items"></div>
    </div>`);
  const itemsEl = group.querySelector(".comp-items");
  g.items.forEach((it) => {
    const btn = el(`
      <button class="comp-item">
        <div class="comp-item-top">
          <span class="comp-item-name">${escapeHtml(it.displayName)}</span>
          <span class="comp-item-inv">${escapeHtml(it.invocation)}</span>
        </div>
        <div class="comp-item-desc">${escapeHtml(it.description)}</div>
      </button>`);
    btn.addEventListener("click", () => navigate(entryPath(it)));
    itemsEl.appendChild(btn);
  });
  return group;
}
