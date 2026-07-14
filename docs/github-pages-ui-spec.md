# Specification: GitHub Pages UI app for dev-digest-ai-marketplace

> Status: draft for review
> Date: 2026-07-14
> Design reference: interactive prototype `Catalog.dc.html` (reviewed and reconciled with this spec on 2026-07-14) — all screens, data, and behavior below are aligned with it.

## 1. Goal

Build a static web app on GitHub Pages that lets marketplace users:

1. Find the right artifact (plugin/skill/agent/command/hook/mcp) via natural-language keywords ("I need a skill for this"), see results as cards, and jump straight to one via the command palette (⌘K) when needed.
2. Get enough context on each artifact to decide whether to install it, without leaving the site for the GitHub repo.
3. Use basic "community" mechanics (feedback, comments, requests for new plugins) with no backend of our own.

## 2. Key constraint

GitHub Pages only serves static files — there's no runtime server, database, or server-side code. This drives the core architectural principle of the spec:

- All "smart" processing (content indexing, similarity computation, changelog aggregation) happens **at build time (GitHub Actions)**, not at runtime.
- The browser runtime only does: reading pre-built static JSON/XML files + client-side search/render.
- Any "community" feature that requires writing data (comments, stars) is delegated to third-party services that work on top of the public GitHub API via browser-side OAuth (giscus) or public anonymous GET endpoints (GitHub REST API for stars/commits) — no custom secrets or servers.

### Decision: site hosting
The site is hosted in **this same repository**, deployed via GitHub Actions (`actions/deploy-pages`) directly from a build artifact (GitHub Pages source: "GitHub Actions"). No committing the built site to `/docs` or a separate `gh-pages` branch — the build job packages the site into an artifact and publishes it. Reason: the site and the marketplace data are one source of truth; a separate repo only makes sense for a personal/portfolio site aggregating multiple projects, which isn't the case here.

## 3. Solution architecture

```
┌─────────────────────────┐     ┌──────────────────────────┐     ┌────────────────────────┐
│  Source of truth         │     │  Build-time generation     │     │  Static site             │
│  (marketplace.json,      │ --> │  (GitHub Actions)          │ --> │  (GitHub Pages)          │
│   plugins/**/plugin.json,│     │  - build-index.js          │     │  - index.json            │
│   plugins/**/SKILL.md,   │     │  - claude plugin validate  │     │  - changelog.xml          │
│   CHANGELOG.md)          │     │  - changelog aggregator    │     │  - HTML/JS/CSS SPA        │
└─────────────────────────┘     └──────────────────────────┘     └────────────────────────┘
```

The pipeline runs on every push to `main` (GitHub Actions workflow), generates static data artifacts, and deploys the site.

## 4. Data indexing

### 4.1 Sources
- `.claude-plugin/marketplace.json` — plugin listing, `name`, `description`, `source`.
- `plugins/<name>/.claude-plugin/plugin.json` — plugin metadata (`version`, `author`, `keywords`, `category`, `tags`, `dependencies`).
- `plugins/<name>/skills/**/SKILL.md` — frontmatter (`name`, `description`) for each skill.
- `plugins/<name>/agents/*.md` — agent frontmatter.
- `plugins/<name>/commands/*.md` — legacy flat commands (frontmatter if present, otherwise the file's first heading).
- `plugins/<name>/hooks/hooks.json` — hook definitions.
- `plugins/<name>/.mcp.json` — MCP server definitions.
- `plugins/<name>/CHANGELOG.md` (if present) — for the updates feed.
- Git metadata (last commit date for the plugin's path) — via `git log -1 --format=%cI -- plugins/<name>`.

### 4.2 Artifact type taxonomy (`kind`)

The index covers **6 types**, not just plugin/skill/agent — this matches the actual Claude Code plugin component types:

| `kind` | Example invocation | `invocation` field | `tools` field |
|---|---|---|---|
| `plugin` | — | not applicable | aggregated from all components (for the "Plugin contents" section) |
| `skill` | `/refactor` | slash command | list of allowed tools |
| `agent` | `@react-analyzer` | @mention | list of allowed tools + model |
| `command` | `/commit` (legacy) | slash command | list of allowed tools |
| `hook` | — | none (triggered by an event, not invoked manually) | usually `[]` |
| `mcp` | — | none | list of exposed MCP tools |

Each skill/agent/command/hook/mcp is indexed as a separate item linked to its parent plugin via `parentPlugin`, so it's independently searchable while the card still shows its plugin affiliation (`plugin · author`).

### 4.3 `index.json` schema (build output)

```jsonc
{
  "generatedAt": "2026-07-14T12:00:00Z",
  "items": [
    {
      "id": "plugin:code-review-plugin",
      "kind": "plugin", // "plugin" | "skill" | "agent" | "command" | "hook" | "mcp"
      "name": "code-review-plugin",
      "displayName": "Code Review Plugin",
      "description": "…",
      "keywords": ["code review", "quality"],
      "author": "Platform Team",
      "version": "1.2.0",
      "lastUpdated": "2026-07-01T10:00:00Z",
      "validated": true,
      "installCommand": "/plugin install code-review-plugin@dev-digest-ai-marketplace",
      "githubUrl": "https://github.com/gkovbasenko/dev-digest-ai-marketplace/tree/main/plugins/code-review-plugin",
      "invocation": "",
      "tools": [],
      "bodyParagraphs": ["…", "…"], // flattened SKILL.md/README text, used for rendering and search
      "parentPlugin": null, // for skill/agent/command/hook/mcp — the parent plugin's name
      "dependencies": [], // plugin-kind only: [{ name, marketplace }], marketplace is null for same-marketplace deps, a marketplace id for cross-marketplace ones (plugin.json.dependencies entries can be a plain name string or { name, marketplace })
      "changelog": [{ "version": "1.2.0", "date": "2026-07-01", "summary": "…" }], // plugin-kind only
      "relatedIds": ["skill:pdf-processor/extract"] // optional, see 4.6
    }
  ]
}
```

### 4.4 Build-time indexing limitations for hooks/MCP/legacy commands

Unlike skills/agents, the following sources have no guaranteed human-readable description under the Claude Code spec — this needs to be settled as a convention before building the indexer:

- **`hooks/hooks.json`** describes a trigger (event/matcher) and a command, with no "human description" field. Proposal: allow an optional `description` field on each hooks.json entry — Claude Code ignores unknown fields (confirmed in `docs/tmp/marketplace-research.md`), so this is safe; if the field is absent, the hook's card simply ships without a description.
- **`.mcp.json`** only describes how to launch an MCP server; the actual list of `tools` is declared dynamically by the server at runtime, not statically in the file. The indexer cannot auto-extract a tool list. Proposal: plugin authors optionally add a companion file (e.g. `mcp-tools.json`) describing tools for indexing/site purposes; without it, the mcp card just shows the plugin's description.
- **`commands/*.md`** (legacy) aren't required to have frontmatter. Proposal: if there's no frontmatter, use the file's first `# Heading` as `displayName` and its first paragraph as `description`.

This is an open question (a convention needs to be agreed on) — see section 10.

### 4.5 Computing `relatedIds` (optional, lower priority)
A build-time script counts the overlap of `keywords` across all items and takes the top 3 by shared-keyword count. In the `Catalog.dc.html` prototype this block isn't implemented in the UI yet (the plugin page shows explicit `dependencies` instead — see 5.3), so `relatedIds` remains a desirable but non-first-priority v1 feature.

### 4.6 Validated/version/date badges
- `validated`: `true`/`false` — the result of running `claude plugin validate ./plugins/<name> --strict` in the same CI workflow that generates the index.
- `version`: taken from `plugin.json` (fallback — the marketplace entry, then the git SHA, per the rules in `docs/tmp/marketplace-research.md`).
- `lastUpdated`: date of the last commit touching the plugin's directory.

## 5. UI functionality

### 5.0 Screen overview

| Screen | Route | Purpose |
|---|---|---|
| Home | `/` | Hero search, per-type stats, "What's new" (top 4), browse-by-kind |
| Search | `/search?q=…` | Result cards + facets (kind/keywords/author) + sorting |
| Plugin detail | `/plugins/<name>/` | Plugin description, install, contents (skills/agents/…), dependencies, README, changelog |
| Artifact detail | `/plugins/<name>/<kind>/<artifact>/` | Description of a specific skill/agent/command/hook/mcp, tools, install, docs |
| What's new | `/whats-new/` | Full changelog feed across all plugins + link to RSS |
| Getting Started | `/getting-started/` | 3 steps to connect the marketplace, with copyable commands |
| Command Palette | overlay (⌘K/Ctrl+K) | Quick jump to any artifact without leaving the current screen |

### 5.1 Home
- Hero heading + search field (natural language).
- Chips with the top 7 most frequent keywords (computed client-side from the already-loaded `index.json` — the dataset is small, no build-time computation needed) — clicking one immediately applies that keyword filter on the Search screen.
- Stats row: artifact count per major type, click → Search with the corresponding facet.
- "What's new" preview — the 4 most recent changelog entries, with a "Full feed" link → `/whats-new/`.
- "Browse by type" — button-cards for all 6 kinds, with counts.
- Empty catalog (`marketplace.json.plugins` still has no plugins): a dedicated empty state with a "Getting Started" CTA and a CONTRIBUTING.md link — this reflects the repo's actual current state.

### 5.2 Search and cards
- Client-side search — **custom token-based scoring**, no external library (fuzzy search via Fuse.js was deemed unnecessary after reconciling with the prototype):
  - The query is split into tokens on whitespace.
  - Every token must match somewhere (substring match), otherwise the item is dropped (AND semantics across tokens).
  - Field match weights: `name`/`displayName` +5 (plus +3 if it matches from the start of a word), `keywords` +3, `description` +2, `bodyParagraphs` +1.
  - The total score determines relevance; an empty query means every item passes with score 1.
- Facets on the left: **Type** (multi-select by kind, with counts), **Keywords** (multi-select), **Author** (single-select) — applied on top of the search results.
- Sorting: by relevance (default) / by name / by last updated.
- Card: kind badge (color-coded by type), version, name (click → detail), description (clamped to 2 lines), up to 3 keywords, meta line (author / plugin·author), "Copy install" button (shows "Copied ✓" for 2s), and "Open" button.
- No-results state: icon + text + "Clear filters" button.

### 5.3 Plugin detail page
- Title, version, compatibility badge (`compatibility` from `plugin.json`), description, author + last-updated date.
- Install line (terminal-style `$ /plugin install …`) + Copy button + "View on GitHub ↗" link.
- "Plugin contents" — components grouped by kind (skill/agent/command/hook/mcp), each a card with name, invocation (if any), and description, click → Artifact detail.
- "Dependencies" (optional block, only if `plugin.json.dependencies` is non-empty) — chips with names of other plugins; same-marketplace deps are clickable and navigate to their detail page, cross-marketplace deps (`{ name, marketplace }`, e.g. `code-review@claude-plugins-official`) render as plain non-clickable chips labeled with their marketplace.
- README — paragraphs split at build time from the plugin's `SKILL.md`/README.
- Changelog — list of versions with date and summary of changes (same source used for `/whats-new/`).

### 5.4 Artifact detail page (skill/agent/command/hook/mcp)
- Breadcrumb: Catalog / <plugin displayName> / <artifact name>.
- Title with a kind badge and (if present) an invocation chip.
- Description.
- "Tools / permissions" block (if non-empty).
- Install line + Copy (the same command as the parent plugin — the whole plugin gets installed, not an individual component).
- "Documentation" — paragraphs from the component's own file body (SKILL.md/agent file/etc.).

### 5.5 What's new
- A build-time script aggregates each plugin's `CHANGELOG.md` (if present) into a single list of entries `{ pluginName, version, date, summary }`, sorted by date.
- Generates:
  - `changelog.xml` (Atom/RSS feed) — for subscribing in external readers; a "Subscribe · RSS" link on the page.
  - The full feed at `/whats-new/` (clicking an entry → the corresponding plugin's page).
- If a plugin has no `CHANGELOG.md` — no entry is created (no fabricated data).

### 5.6 Getting Started
- A static page with 3 steps, each with a description + a command line with a Copy button:
  1. `/plugin marketplace add gkovbasenko/dev-digest-ai-marketplace`
  2. `/plugin install <plugin-name>@dev-digest-ai-marketplace`
  3. `/plugin marketplace update`
- An explanatory note at the bottom: the difference between "marketplace update" (updates the list of sources) and "plugin update" (updates a specific installed plugin's code).

### 5.7 Command Palette (⌘K / Ctrl+K)
- Opens via a keyboard shortcut or a header button; closes on Esc or a click outside the modal.
- The same scoring search as on the Search screen, but **without facets** — just the top 8 matches (or the first 8 index items if the query is empty).
- Clicking a result navigates straight to the corresponding screen (plugin/artifact detail).
- The input field must be auto-focused on open (autofocus) for accessibility/speed.

### 5.8 Theming
- A dark/light toggle in the header (☾/☀ icon), default is dark; the state should persist in `localStorage`, and on the first visit should follow `prefers-color-scheme`.
- Accent color (blue/green/violet/amber) is a brand token, chosen once by the site owner at build/design time, **not** a user-facing toggle in production UI (in the prototype it's a design-tool parameter for previewing variants, not a runtime feature).

### 5.9 Community (with no backend of our own)
- **Comments via giscus** — an embedded `<script>` widget on detail pages, backed by this repository's GitHub Discussions. Requires a one-time setup of the giscus app on the repo (public repo, Discussions enabled).
- **"Suggest a plugin" button** — a static link of the form `https://github.com/gkovbasenko/dev-digest-ai-marketplace/issues/new?template=plugin-request.md&title=...`, backed by an issue template `.github/ISSUE_TEMPLATE/plugin-request.md`.
- **Live GitHub stars/last commit** — a client-side `fetch` to the public `api.github.com/repos/gkovbasenko/dev-digest-ai-marketplace` on page load (anonymous GET, no token; keep in mind the anonymous rate limit of ~60 req/hour/IP — cache the result in `localStorage` for ~1 hour to avoid hitting the limit on frequent reloads).

## 6. Tech stack (proposal)

- Static site: a lightweight SPA/MPA with no heavy framework — vanilla JS/TS plus a small bundler (Vite) is enough, or minimal React/Preact if the card/filter interactivity turns out to need more. The prototype shows that even a custom component runtime (an `x-dc`/`sc-if`/`sc-for`-like one) fits into a single HTML file — an external UI framework isn't required.
- Search: custom token-based scoring in plain JS (no Fuse.js — see 5.2), ~30-50 lines of code, zero dependencies.
- Markdown rendering: `marked` + sanitization (`DOMPurify`) — important, since `SKILL.md` could in theory contain arbitrary HTML/scripts if the plugin comes from a third party.
- Comments: `giscus`.
- Build/deploy: GitHub Actions (`actions/deploy-pages` + a custom job generating `index.json`/`changelog.xml`).

## 7. CI/CD pipeline

Workflow `deploy-site.yml` (runs on push to `main` and on a schedule, e.g. daily, so dates from git log stay fresh even without changes to the site itself):

1. Checkout the repository.
2. Run `claude plugin validate .` + `claude plugin validate ./plugins/<name> --strict` for every plugin → collect the `validated` status for each.
3. Run the `index.json` generation script (parsing `marketplace.json`, `plugin.json`, `SKILL.md`/agent files/`commands`/`hooks.json`/`.mcp.json` per the conventions in 4.4, and git dates).
4. Run the `CHANGELOG.md` aggregator → `changelog.xml` + data for `/whats-new/`.
5. Build the site (if a bundler is used) or simply copy the static files.
6. Deploy via `actions/deploy-pages`.

### 7.1 Rollback strategy for a bad deploy
No custom rollback script is needed for the site itself: `deploy-site.yml` should expose a `workflow_dispatch` trigger with a `ref` input, so a bad deploy is fixed by manually re-running the workflow against a previous known-good commit SHA — GitHub Actions/Pages already supports re-deploying an artifact this way, nothing bespoke to build or maintain. This is distinct from plugin-level release/rollback tooling — see `scripts/release-plugin.sh` and `scripts/rollback-plugin.sh` (and `scripts/README.md`) for versioning individual plugins.

## 8. Non-functional requirements

- **Performance**: `index.json` should stay small (tens to hundreds of artifacts are expected) — the custom client-side token scoring will handle it without index pagination; add client-side pagination/virtualization for cards only if the artifact count exceeds ~200.
- **Security**: no secrets/tokens in client-side code. Sanitize any rendered Markdown/HTML coming from repo content (third-party plugins may contain untrusted content).
- **Accessibility (a11y)**: cards, search, and the command palette are keyboard-navigable (including autofocus and Esc-to-close for the palette), semantic HTML, ARIA labels for search/filter fields.
- **Responsiveness**: works correctly on mobile (single-column cards, collapsible facets panel).
- **UI state persistence**: theme choice (dark/light) is stored in `localStorage`.
- **Degradation without JS**: not a requirement (search is impossible without client-side JS by definition) — but a basic HTML artifact list is worth rendering server/build-side as a fallback for SEO and no-JS scenarios.

## 9. Explicitly out of scope for this iteration

- Semantic search based on an in-browser embedding model (considered, deferred — can be added later as a separate spec if token-based search proves insufficient).
- Ratings/likes for artifacts, download counters — require writing data; there's no simple no-backend solution without a third-party service and an account.
- Side-by-side artifact comparison — not prioritized for this iteration.
- User-selectable accent color at runtime — the accent stays a build-time brand token (see 5.8).

## 10. Risks / open questions

1. GitHub Pages source needs to be set to "GitHub Actions" once in the repo settings (Settings → Pages) — an organizational action outside the code, done before the first deploy.
2. Giscus requires a public repo with Discussions enabled and the GitHub App installed — a one-time organizational action outside the code.
3. The anonymous GitHub REST API rate limit (60/hour/IP) for the "stars/last commit" block — could be exhausted under heavy site use from a single office/IP; mitigated by caching in `localStorage`.
4. The repository currently has no real plugins yet (`marketplace.json.plugins` is an empty array) — the UI and build pipeline will need to be tested against fixture data until the first real plugins appear.
5. **Needs agreement**: a description convention for `hooks.json`/`.mcp.json`/legacy `commands/*.md` (see 4.4) — without it, hook/mcp/command cards will either lack a description or need data the build script physically cannot extract.
6. ~~The design prototype `Catalog.dc.html` currently lives only locally...~~ Resolved: copied into `docs/design/Catalog.dc.html` (with its `support.js` runtime) and versioned alongside this spec. Note: `support.js` is the proprietary runtime of the external design tool that rendered the prototype's preview — the file won't render as a working preview outside that tool, but it remains valid as the source of truth for content, copy, and interaction logic (search scoring, screen structure, fixture data).
