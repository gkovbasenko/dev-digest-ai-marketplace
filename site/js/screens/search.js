import { KIND_LABELS, KIND_ORDER, escapeHtml, el, entryPath, wireCopyButton } from "../util.js";
import { navigate, replaceRoute } from "../router.js";
import { filterAndSort } from "../search.js";

function parseList(v) {
  return v ? v.split(",").filter(Boolean) : [];
}

export function render(root, data, route) {
  root.className = "wide";
  const q = route.query.q || "";
  const kinds = parseList(route.query.kinds);
  const keywords = parseList(route.query.keywords);
  const author = route.query.author || null;
  const sort = route.query.sort || "relevance";

  const results = filterAndSort(data.items, { query: q, kinds, keywords, author, sort });
  const countBy = (k) => data.items.filter((i) => i.kind === k).length;
  const kwCount = {};
  data.items.forEach((i) => (i.keywords || []).forEach((k) => (kwCount[k] = (kwCount[k] || 0) + 1)));
  const authors = [...new Set(data.items.map((i) => i.author).filter(Boolean))];

  root.innerHTML = `
    <div class="search-layout">
      <aside class="facets">
        <div class="facets-head">
          <span>Фільтри</span>
          <button id="clear-facets">Скинути</button>
        </div>
        <div class="facet-group-title">Тип</div>
        <div class="facet-list" id="kind-facets"></div>
        <div class="facet-group-title">Keywords</div>
        <div class="keyword-facets" id="keyword-facets"></div>
        <div class="facet-group-title">Автор</div>
        <div class="facet-list" id="author-facets"></div>
      </aside>
      <section>
        <div class="results-head">
          <div>
            <h1>${q ? `Результати: "${escapeHtml(q)}"` : "Огляд каталогу"}</h1>
            <div class="results-count">${results.length} ${results.length === 1 ? "артефакт" : "артефактів"}</div>
          </div>
          <label class="sort-select">Сортувати
            <select id="sort-select">
              <option value="relevance">За релевантністю</option>
              <option value="name">За назвою</option>
              <option value="updated">Нещодавно оновлені</option>
            </select>
          </label>
        </div>
        ${results.length ? `<div class="card-grid" id="card-grid"></div>` : `
        <div class="no-results">
          <div class="icon">🔍</div>
          <h3>Нічого не знайшли</h3>
          <p>Спробуйте скинути фільтри або змінити запит.</p>
          <button id="clear-facets-2" class="btn">Скинути фільтри</button>
        </div>`}
      </section>
    </div>
  `;

  root.querySelector("#sort-select").value = sort;

  function currentQuery() {
    return { q, kinds: kinds.join(","), keywords: keywords.join(","), author: author || "", sort };
  }
  function refine(patch) {
    const merged = { ...currentQuery(), ...patch };
    Object.keys(merged).forEach((k) => { if (!merged[k]) delete merged[k]; });
    replaceRoute("/search", merged);
  }

  root.querySelector("#clear-facets").addEventListener("click", () => navigate("/search", { q }));
  root.querySelector("#clear-facets-2")?.addEventListener("click", () => navigate("/search", { q }));
  root.querySelector("#sort-select").addEventListener("change", (ev) => refine({ sort: ev.target.value }));

  const kindFacetsEl = root.querySelector("#kind-facets");
  KIND_ORDER.forEach((k) => {
    const on = kinds.includes(k);
    const btn = el(`
      <button class="facet-btn ${on ? "active" : ""}">
        <span class="dot kind-${k}"></span>
        <span class="facet-name">${escapeHtml(KIND_LABELS[k])}</span>
        <span class="facet-count">${countBy(k)}</span>
      </button>`);
    btn.addEventListener("click", () => refine({ kinds: (on ? kinds.filter((x) => x !== k) : [...kinds, k]).join(",") }));
    kindFacetsEl.appendChild(btn);
  });

  const keywordFacetsEl = root.querySelector("#keyword-facets");
  Object.keys(kwCount).sort().forEach((k) => {
    const on = keywords.includes(k);
    const chip = el(`<button class="keyword-chip ${on ? "active" : ""}">${escapeHtml(k)}</button>`);
    chip.addEventListener("click", () => refine({ keywords: (on ? keywords.filter((x) => x !== k) : [...keywords, k]).join(",") }));
    keywordFacetsEl.appendChild(chip);
  });

  const authorFacetsEl = root.querySelector("#author-facets");
  authors.forEach((a) => {
    const on = author === a;
    const btn = el(`
      <button class="author-btn ${on ? "active" : ""}">
        <span>${escapeHtml(a)}</span>
        <span class="facet-count">${data.items.filter((i) => i.author === a).length}</span>
      </button>`);
    btn.addEventListener("click", () => refine({ author: on ? "" : a }));
    authorFacetsEl.appendChild(btn);
  });

  const grid = root.querySelector("#card-grid");
  if (grid) results.forEach((item) => grid.appendChild(renderCard(item)));
}

function renderCard(item) {
  const meta = item.kind === "plugin" ? item.author : `${item.parentPlugin} · ${item.author}`;
  const card = el(`
    <div class="card">
      <div class="card-body">
        <div class="card-top">
          <span class="kind-badge kind-${item.kind}">${escapeHtml(item.kind)}</span>
          <span class="card-version">v${escapeHtml(item.version)}</span>
        </div>
        <div class="card-name">${escapeHtml(item.displayName)}</div>
        <p class="card-desc">${escapeHtml(item.description)}</p>
        <div class="card-keywords">
          ${(item.keywords || []).slice(0, 3).map((k) => `<span>#${escapeHtml(k)}</span>`).join("")}
        </div>
      </div>
      <div class="card-footer">
        <span class="card-meta">${escapeHtml(meta)}</span>
        <div class="card-actions">
          <button class="btn-copy">Copy install</button>
          <button class="btn-open">Відкрити</button>
        </div>
      </div>
    </div>`);
  card.querySelector(".card-name").addEventListener("click", () => navigate(entryPath(item)));
  card.querySelector(".btn-open").addEventListener("click", () => navigate(entryPath(item)));
  wireCopyButton(card.querySelector(".btn-copy"), item.installCommand);
  return card;
}
