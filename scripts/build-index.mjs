#!/usr/bin/env node
// Builds site/data/index.json, site/data/changelog.json and site/data/changelog.xml
// from the marketplace's plugin sources, per docs/github-pages-ui-spec.md section 4.
//
// Zero external dependencies on purpose (see spec section 6): only Node builtins.
//
// Known open convention gaps (spec section 4.4): hooks.json has no standard
// human-readable description field, and .mcp.json cannot statically expose the
// tool list a server registers at runtime. This script supports optional,
// non-standard extensions to fill those gaps (see indexHooks/indexMcp below);
// Claude Code ignores unknown fields, so these are safe to add to real plugins.

import { execSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync, mkdirSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT_DIR = path.join(REPO_ROOT, "site", "data");

function readJson(p) {
  return JSON.parse(readFileSync(p, "utf8"));
}

function tryReadJson(p) {
  return existsSync(p) ? readJson(p) : null;
}

function sh(cmd, cwd) {
  try {
    return execSync(cmd, { cwd: cwd || REPO_ROOT, stdio: ["ignore", "pipe", "ignore"] }).toString().trim();
  } catch {
    return null;
  }
}

// ---- repo web URL (for githubUrl links) ----
function repoWebUrl() {
  const remote = sh("git remote get-url origin");
  if (!remote) return null;
  let m = remote.match(/^git@([^:]+):(.+?)(\.git)?$/);
  if (m) return `https://${m[1]}/${m[2]}`;
  m = remote.match(/^https?:\/\/(.+?)(\.git)?$/);
  if (m) return `https://${m[1]}`;
  return null;
}
const REPO_WEB_URL = repoWebUrl();

function githubUrlFor(relPath) {
  if (!REPO_WEB_URL) return null;
  return `${REPO_WEB_URL}/tree/main/${relPath.split(path.sep).join("/")}`;
}

// ---- minimal frontmatter parser (only what SKILL.md/agent/command files need) ----
// Supports: scalars ("key: value"), inline lists ("key: [a, b]"), and simple
// block lists ("key:\n  - a\n  - b"). Not a general YAML parser by design.
function parseFrontmatter(raw) {
  const m = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!m) return { data: {}, body: raw.trim() };
  const [, front, body] = m;
  const data = {};
  const lines = front.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const kv = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (!kv) continue;
    const [, key, rest] = kv;
    if (rest === "" || rest === undefined) {
      // possible block list on following lines
      const items = [];
      while (i + 1 < lines.length && /^\s*-\s+/.test(lines[i + 1])) {
        i++;
        items.push(lines[i].replace(/^\s*-\s+/, "").trim().replace(/^["']|["']$/g, ""));
      }
      data[key] = items.length ? items : "";
    } else if (/^\[.*\]$/.test(rest.trim())) {
      data[key] = rest
        .trim()
        .slice(1, -1)
        .split(",")
        .map((s) => s.trim().replace(/^["']|["']$/g, ""))
        .filter(Boolean);
    } else {
      data[key] = rest.trim().replace(/^["']|["']$/g, "");
    }
  }
  return { data, body: body.trim() };
}

function titleCase(name) {
  return name
    .split(/[-_]+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

function toParagraphs(body) {
  return body
    .split(/\r?\n\s*\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function toToolsList(v) {
  if (Array.isArray(v)) return v;
  if (typeof v === "string" && v.length) return v.split(",").map((s) => s.trim()).filter(Boolean);
  return [];
}

function firstHeadingAndParagraph(body) {
  const lines = body.split(/\r?\n/);
  let heading = null;
  let restStart = 0;
  for (let i = 0; i < lines.length; i++) {
    const h = lines[i].match(/^#\s+(.+)$/);
    if (h) {
      heading = h[1].trim();
      restStart = i + 1;
      break;
    }
  }
  const rest = lines.slice(restStart).join("\n").trim();
  const paras = toParagraphs(rest);
  return { heading, description: paras[0] || "" };
}

// ---- CHANGELOG.md (Keep a Changelog style) ----
function parseChangelog(filePath) {
  if (!existsSync(filePath)) return [];
  const raw = readFileSync(filePath, "utf8");
  const entries = [];
  const parts = raw.split(/\r?\n(?=##\s)/).slice(1); // drop content before first "## "
  for (const part of parts) {
    const header = part.match(/^##\s+\[?([^\]\s]+)\]?\s*-?\s*(\d{4}-\d{2}-\d{2})?/);
    if (!header) continue;
    const bodyLines = part.split(/\r?\n/).slice(1);
    // Keep a Changelog nests bullets under "### Added"/"### Fixed"/etc
    // subheadings with no blank line before the first bullet — skip those
    // subheadings and take the first actual "- " bullet line as the summary.
    const firstBullet = bodyLines.map((l) => l.trim()).find((l) => /^-\s+/.test(l));
    entries.push({
      version: header[1],
      date: header[2] || "",
      summary: (firstBullet || "").replace(/^-\s*/, ""),
    });
  }
  return entries;
}

function lastCommitDate(relPath) {
  const out = sh(`git log -1 --format=%cI -- "${relPath}"`);
  return out || null;
}

function readReadmeParagraphs(pluginDir) {
  for (const name of ["README.md", "SKILL.md"]) {
    const p = path.join(pluginDir, name);
    if (existsSync(p)) return toParagraphs(parseFrontmatter(readFileSync(p, "utf8")).body);
  }
  return [];
}

function validatePlugin(pluginDir) {
  if (!sh("command -v claude")) return null; // claude CLI not available: unknown, not false
  try {
    execSync(`claude plugin validate "${pluginDir}" --strict`, { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

// ---- per-kind indexers ----
function indexSkills(pluginDir, pluginRelDir, skillsSpec) {
  const skillsDir = path.join(pluginDir, typeof skillsSpec === "string" ? skillsSpec : "skills");
  if (!existsSync(skillsDir)) return [];
  const items = [];
  const direct = path.join(skillsDir, "SKILL.md");
  const candidateDirs = existsSync(direct)
    ? [skillsDir]
    : readdirSync(skillsDir, { withFileTypes: true })
        .filter((d) => d.isDirectory())
        .map((d) => path.join(skillsDir, d.name));
  for (const dir of candidateDirs) {
    const file = path.join(dir, "SKILL.md");
    if (!existsSync(file)) continue;
    const { data, body } = parseFrontmatter(readFileSync(file, "utf8"));
    const name = data.name || path.basename(dir);
    items.push({
      kind: "skill",
      name,
      displayName: titleCase(name),
      description: data.description || "",
      invocation: `/${name}`,
      tools: toToolsList(data["allowed-tools"] || data.tools),
      bodyParagraphs: toParagraphs(body),
      relPath: path.relative(REPO_ROOT, file).replace(/\/[^/]+$/, ""),
    });
  }
  return items;
}

function indexAgents(pluginDir, agentsSpec) {
  const defaultDir = path.join(pluginDir, "agents");
  const files = Array.isArray(agentsSpec)
    ? agentsSpec.map((p) => path.join(pluginDir, p))
    : existsSync(defaultDir)
      ? readdirSync(defaultDir).filter((f) => f.endsWith(".md")).map((f) => path.join(defaultDir, f))
      : [];
  return files.filter(existsSync).map((file) => {
    const { data, body } = parseFrontmatter(readFileSync(file, "utf8"));
    const name = data.name || path.basename(file, ".md");
    return {
      kind: "agent",
      name,
      displayName: titleCase(name),
      description: data.description || "",
      invocation: `@${name}`,
      tools: toToolsList(data["allowed-tools"] || data.tools),
      model: data.model || "",
      bodyParagraphs: toParagraphs(body),
      relPath: path.relative(REPO_ROOT, file),
    };
  });
}

function indexCommands(pluginDir, commandsSpec) {
  const defaultDir = path.join(pluginDir, "commands");
  const files = Array.isArray(commandsSpec)
    ? commandsSpec.map((p) => path.join(pluginDir, p))
    : existsSync(defaultDir)
      ? readdirSync(defaultDir).filter((f) => f.endsWith(".md")).map((f) => path.join(defaultDir, f))
      : [];
  return files.filter(existsSync).map((file) => {
    const raw = readFileSync(file, "utf8");
    const { data, body } = parseFrontmatter(raw);
    // Legacy commands/*.md invoke as /<filename> — the slash name is the file
    // basename, not a frontmatter field (frontmatter here only carries
    // description/argument-hint per the real convention, no "name" key).
    const name = path.basename(file, ".md");
    const description = data.description || firstHeadingAndParagraph(body).description || "";
    return {
      kind: "command",
      name,
      displayName: titleCase(name),
      description,
      invocation: `/${name}`,
      tools: toToolsList(data["allowed-tools"] || data.tools),
      bodyParagraphs: toParagraphs(body),
      relPath: path.relative(REPO_ROOT, file),
    };
  });
}

// Convention gap (spec 4.4): hooks.json has no standard description field.
// We read an optional non-standard "description" per hook entry; Claude Code
// ignores unknown fields, so authors can add it safely. Without it, the hook
// still gets indexed, just without a description.
function indexHooks(pluginDir, hooksSpec) {
  const file = path.join(pluginDir, typeof hooksSpec === "string" ? hooksSpec : "hooks/hooks.json");
  const data = tryReadJson(file);
  if (!data || !data.hooks || typeof data.hooks !== "object") return [];
  const items = [];
  for (const [event, matchers] of Object.entries(data.hooks)) {
    if (!Array.isArray(matchers)) continue;
    matchers.forEach((m, i) => {
      const name = matchers.length > 1 ? `${event.toLowerCase()}-${i + 1}` : event.toLowerCase();
      items.push({
        kind: "hook",
        name,
        displayName: m.description || titleCase(event),
        description: m.description || "",
        invocation: "",
        tools: [],
        bodyParagraphs: [],
        relPath: path.relative(REPO_ROOT, file),
      });
    });
  }
  return items;
}

// Convention gap (spec 4.4): .mcp.json can't statically list a server's tools
// (those are registered dynamically at runtime). We look for an optional
// companion "mcp-tools.json" next to it: { "<server-name>": { description, tools } }.
function indexMcp(pluginDir, mcpSpec) {
  const file = path.join(pluginDir, typeof mcpSpec === "string" ? mcpSpec : ".mcp.json");
  const data = tryReadJson(file);
  if (!data || !data.mcpServers || typeof data.mcpServers !== "object") return [];
  const companionFile = path.join(path.dirname(file), "mcp-tools.json");
  const companion = tryReadJson(companionFile) || {};
  return Object.keys(data.mcpServers).map((name) => ({
    kind: "mcp",
    name,
    displayName: titleCase(name),
    description: companion[name]?.description || "",
    invocation: "",
    tools: companion[name]?.tools || [],
    bodyParagraphs: [],
    relPath: path.relative(REPO_ROOT, file),
  }));
}

function computeRelated(entries) {
  for (const e of entries) {
    const scored = entries
      .filter((o) => o.id !== e.id)
      .map((o) => ({ id: o.id, shared: o.keywords.filter((k) => e.keywords.includes(k)).length }))
      .filter((x) => x.shared > 0)
      .sort((a, b) => b.shared - a.shared)
      .slice(0, 3);
    e.relatedIds = scored.map((x) => x.id);
  }
}

function buildIndex() {
  const marketplacePath = path.join(REPO_ROOT, ".claude-plugin", "marketplace.json");
  const marketplace = readJson(marketplacePath);
  const marketplaceName = marketplace.name;
  const entries = [];
  const allChangelog = [];

  for (const p of marketplace.plugins || []) {
    if (typeof p.source !== "string" || !p.source.startsWith("./")) {
      console.warn(`Skipping "${p.name}": only local "./..." sources are indexed by this script.`);
      continue;
    }
    const pluginRelDir = p.source.replace(/^\.\//, "");
    const pluginDir = path.join(REPO_ROOT, pluginRelDir);
    if (!existsSync(pluginDir)) {
      console.warn(`Skipping "${p.name}": source directory not found: ${pluginRelDir}`);
      continue;
    }
    const manifestPath = path.join(pluginDir, ".claude-plugin", "plugin.json");
    const manifest = tryReadJson(manifestPath) || {};
    const name = manifest.name || p.name;
    const gitShortSha = sh(`git log -1 --format=%h -- "${pluginRelDir}"`);
    const version = manifest.version || p.version || (gitShortSha ? `sha-${gitShortSha}` : "0.0.0");
    const author = typeof manifest.author === "string" ? manifest.author : manifest.author?.name || "";
    const keywords = manifest.keywords || [];
    const description = manifest.description || p.description || "";
    const lastUpdated = lastCommitDate(pluginRelDir);
    const validated = validatePlugin(pluginDir);
    const installCommand = `/plugin install ${name}@${marketplaceName}`;
    const changelog = parseChangelog(path.join(pluginDir, "CHANGELOG.md"));
    // Dependencies can be a plain plugin name (same marketplace, resolvable to
    // a local id below) or { name, marketplace } for a cross-marketplace
    // dependency (see marketplace.json's allowCrossMarketplaceDependenciesOn) —
    // those aren't resolvable locally and render as plain, non-clickable chips.
    const dependencies = (manifest.dependencies || []).map((d) =>
      typeof d === "string" ? { name: d, marketplace: null } : { name: d.name, marketplace: d.marketplace || null }
    );

    const pluginEntry = {
      id: `plugin:${name}`,
      kind: "plugin",
      name,
      displayName: manifest.displayName || titleCase(name),
      description,
      keywords,
      author,
      version,
      lastUpdated,
      validated,
      installCommand,
      githubUrl: githubUrlFor(pluginRelDir),
      invocation: "",
      tools: [],
      bodyParagraphs: readReadmeParagraphs(pluginDir),
      parentPlugin: null,
      dependencies,
      changelog,
      relatedIds: [],
    };
    entries.push(pluginEntry);

    changelog.forEach((c) => allChangelog.push({ pluginName: name, pluginDisplayName: pluginEntry.displayName, ...c }));

    const components = [
      ...indexSkills(pluginDir, pluginRelDir, manifest.skills),
      ...indexAgents(pluginDir, manifest.agents),
      ...indexCommands(pluginDir, manifest.commands),
      ...indexHooks(pluginDir, manifest.hooks),
      ...indexMcp(pluginDir, manifest.mcpServers),
    ];
    for (const c of components) {
      entries.push({
        id: `${c.kind}:${name}/${c.name}`,
        kind: c.kind,
        name: c.name,
        displayName: c.displayName,
        description: c.description,
        keywords,
        author,
        version,
        lastUpdated,
        validated,
        installCommand,
        githubUrl: githubUrlFor(c.relPath),
        invocation: c.invocation,
        tools: c.tools,
        bodyParagraphs: c.bodyParagraphs,
        parentPlugin: name,
        dependencies: [],
        changelog: [],
        relatedIds: [],
      });
    }
  }

  computeRelated(entries);
  allChangelog.sort((a, b) => (b.date || "").localeCompare(a.date || ""));

  return {
    index: {
      generatedAt: new Date().toISOString(),
      marketplaceName,
      marketplaceDescription: marketplace.description || "",
      repoUrl: REPO_WEB_URL,
      items: entries,
    },
    changelog: allChangelog,
  };
}

function changelogToRss(entries, marketplace) {
  const siteUrl = REPO_WEB_URL ? REPO_WEB_URL.replace("github.com", "gkovbasenko.github.io").replace(/\/[^/]+$/, "") : "";
  const items = entries
    .slice(0, 50)
    .map(
      (e) => `    <item>
      <title>${escapeXml(e.pluginDisplayName)} v${escapeXml(e.version)}</title>
      <description>${escapeXml(e.summary)}</description>
      <pubDate>${e.date ? new Date(e.date).toUTCString() : ""}</pubDate>
      <guid isPermaLink="false">${escapeXml(e.pluginName)}-v${escapeXml(e.version)}</guid>
    </item>`
    )
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>${escapeXml(marketplace.name)} — What's new</title>
    <link>${escapeXml(siteUrl)}</link>
    <description>${escapeXml(marketplace.description || "")}</description>
${items}
  </channel>
</rss>
`;
}

function escapeXml(s) {
  return String(s || "").replace(/[<>&'"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", '"': "&quot;" }[c]));
}

function main() {
  const marketplace = readJson(path.join(REPO_ROOT, ".claude-plugin", "marketplace.json"));
  const { index, changelog } = buildIndex();
  mkdirSync(OUT_DIR, { recursive: true });
  writeFileSync(path.join(OUT_DIR, "index.json"), JSON.stringify(index, null, 2));
  writeFileSync(path.join(OUT_DIR, "changelog.json"), JSON.stringify(changelog, null, 2));
  writeFileSync(path.join(OUT_DIR, "changelog.xml"), changelogToRss(changelog, marketplace));
  console.log(`Wrote ${index.items.length} item(s) to site/data/index.json`);
}

main();
