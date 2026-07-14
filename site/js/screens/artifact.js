import { escapeHtml, wireCopyButton, mdBlockToHtml } from "../util.js";
import { navigate } from "../router.js";

export function render(root, data, route) {
  root.className = "narrower";
  const id = `${route.kind}:${route.pluginName}/${route.artifactName}`;
  const item = data.byId.get(id);
  if (!item) {
    root.innerHTML = `<p>Артефакт не знайдено. <a href="#/">На головну</a></p>`;
    return;
  }
  const parent = data.byId.get(`plugin:${item.parentPlugin}`);

  root.innerHTML = `
    <div class="breadcrumb">
      <a href="#/search">Каталог</a>
      <span class="sep"> / </span>
      <a id="parent-link">${escapeHtml(parent ? parent.displayName : item.parentPlugin)}</a>
      <span class="sep"> / ${escapeHtml(item.name)}</span>
    </div>
    <div class="artifact-head" style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:6px">
      <span class="kind-badge kind-${item.kind}">${escapeHtml(item.kind)}</span>
      <h1>${escapeHtml(item.displayName)}</h1>
      ${item.invocation ? `<span class="invocation-chip">${escapeHtml(item.invocation)}</span>` : ""}
    </div>
    <p style="color:var(--text-dim);margin:8px 0 0;max-width:600px">${escapeHtml(item.description)}</p>

    ${item.tools.length ? `
    <div style="margin-top:16px">
      <div style="font-size:11px;font-weight:600;color:var(--text-faint);text-transform:uppercase;letter-spacing:.05em;margin-bottom:8px">Tools / permissions</div>
      <div class="tools-row">${item.tools.map((t) => `<span class="tool-chip">${escapeHtml(t)}</span>`).join("")}</div>
    </div>` : ""}

    <div class="install-row">
      <div class="install-cmd"><span class="prompt">$</span><span class="text">${escapeHtml(item.installCommand)}</span></div>
      <button class="btn-install-copy" id="copy-install">Copy install</button>
      ${item.githubUrl ? `<a class="btn-view-github" href="${escapeHtml(item.githubUrl)}" target="_blank" rel="noopener">View on GitHub ↗</a>` : ""}
    </div>

    ${item.bodyParagraphs.length ? `
    <section class="detail-section">
      <h2>Документація</h2>
      <div class="prose">${item.bodyParagraphs.map(mdBlockToHtml).join("")}</div>
    </section>` : `<p style="color:var(--text-faint)">Документація відсутня.</p>`}
  `;

  root.querySelector("#parent-link").addEventListener("click", () => navigate(`/plugins/${item.parentPlugin}`));
  wireCopyButton(root.querySelector("#copy-install"), item.installCommand);
}
