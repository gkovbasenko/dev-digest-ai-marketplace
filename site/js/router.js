// Hash-based routing — no server rewrite rules needed on GitHub Pages.
// #/                                        -> home
// #/search?q=&kinds=&keywords=&author=&sort= -> search
// #/plugins/<name>                          -> plugin detail
// #/plugins/<name>/<kind>/<artifact>        -> artifact detail
// #/whats-new                               -> what's new
// #/getting-started                         -> getting started

export function parseRoute() {
  const raw = location.hash.replace(/^#/, "") || "/";
  const [pathPart, queryPart] = raw.split("?");
  const segments = pathPart.split("/").filter(Boolean);
  const query = Object.fromEntries(new URLSearchParams(queryPart || ""));

  if (segments.length === 0) return { screen: "home", query };
  if (segments[0] === "search") return { screen: "search", query };
  if (segments[0] === "whats-new") return { screen: "whats-new", query };
  if (segments[0] === "getting-started") return { screen: "getting-started", query };
  if (segments[0] === "plugins" && segments[1]) {
    if (segments[2] && segments[3]) {
      return { screen: "artifact", pluginName: segments[1], kind: segments[2], artifactName: segments[3], query };
    }
    return { screen: "plugin", pluginName: segments[1], query };
  }
  return { screen: "home", query };
}

function toHash(path, query) {
  const qs = query && Object.keys(query).length ? "?" + new URLSearchParams(query).toString() : "";
  return "#" + path + qs;
}

// Use for real navigations (screen changes): pushes a history entry, browser
// back button returns to the previous screen.
export function navigate(path, query) {
  location.hash = toHash(path, query);
}

// Use for in-screen refinements (typing a query, toggling a facet, changing
// sort): replaces the current history entry so repeated keystrokes/clicks
// don't flood browser history. Manually re-dispatches "hashchange" since
// history.replaceState doesn't fire it natively.
export function replaceRoute(path, query) {
  history.replaceState(null, "", toHash(path, query));
  window.dispatchEvent(new Event("hashchange"));
}

// Shared by the header search box and the Home hero search box: if we're
// already on the Search screen, merge the new query into the existing facets
// (in place, no history entry) so typing doesn't silently drop active
// kind/keyword/author filters; otherwise it's a fresh navigation to Search.
export function liveSearch(value) {
  const route = parseRoute();
  if (route.screen === "search") {
    replaceRoute("/search", { ...route.query, q: value });
  } else {
    navigate("/search", { q: value });
  }
}

export function onRouteChange(cb) {
  window.addEventListener("hashchange", () => cb(parseRoute()));
  cb(parseRoute());
}
