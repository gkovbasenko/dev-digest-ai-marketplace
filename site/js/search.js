// Custom token-based scoring — no external library (see docs/github-pages-ui-spec.md 5.2).
// Every query token must match somewhere (AND semantics); weighted by field.
export function score(item, query) {
  if (!query) return 1;
  const tokens = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  if (!tokens.length) return 1;
  const name = `${item.name} ${item.displayName}`.toLowerCase();
  const kw = (item.keywords || []).join(" ").toLowerCase();
  const desc = (item.description || "").toLowerCase();
  const body = (item.bodyParagraphs || []).join(" ").toLowerCase();

  let total = 0;
  for (const tok of tokens) {
    let hit = 0;
    if (name.includes(tok)) hit += 5;
    if (name.startsWith(tok)) hit += 3;
    if (kw.includes(tok)) hit += 3;
    if (desc.includes(tok)) hit += 2;
    if (body.includes(tok)) hit += 1;
    if (hit === 0) return 0; // every token must match somewhere
    total += hit;
  }
  return total;
}

export function filterAndSort(items, { query = "", kinds = [], keywords = [], author = null, sort = "relevance" } = {}) {
  let scored = items.map((item) => ({ item, s: score(item, query) })).filter((x) => x.s > 0);
  if (kinds.length) scored = scored.filter((x) => kinds.includes(x.item.kind));
  if (keywords.length) scored = scored.filter((x) => keywords.some((k) => (x.item.keywords || []).includes(k)));
  if (author) scored = scored.filter((x) => x.item.author === author);

  scored.sort((a, b) => {
    if (sort === "name") return a.item.displayName.localeCompare(b.item.displayName);
    if (sort === "updated") return (b.item.lastUpdated || "").localeCompare(a.item.lastUpdated || "");
    return b.s - a.s || a.item.displayName.localeCompare(b.item.displayName);
  });
  return scored.map((x) => x.item);
}
