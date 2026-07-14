export const KIND_LABELS = {
  plugin: "плагіни",
  skill: "скіли",
  agent: "агенти",
  command: "команди",
  hook: "hooks",
  mcp: "MCP",
};

export const KIND_ORDER = ["plugin", "skill", "agent", "command", "hook", "mcp"];

export function escapeHtml(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[c]));
}

export function el(html) {
  const t = document.createElement("template");
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
}

let toastTimer1, toastTimer2;
export function showToast() {
  const toast = document.getElementById("toast");
  toast.classList.remove("hidden");
  clearTimeout(toastTimer2);
  toastTimer2 = setTimeout(() => toast.classList.add("hidden"), 1800);
}

export async function copyText(text) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
    } else {
      throw new Error("no clipboard API");
    }
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand("copy"); } catch { /* best effort */ }
    document.body.removeChild(ta);
  }
  showToast();
}

// Binds a "Copy install" button: shows "Скопійовано ✓" for ~2s after a click.
export function wireCopyButton(button, text) {
  button.addEventListener("click", async (ev) => {
    ev.stopPropagation();
    await copyText(text);
    const original = button.textContent;
    button.textContent = "Скопійовано ✓";
    button.classList.add("copied");
    clearTimeout(button._resetTimer);
    button._resetTimer = setTimeout(() => {
      button.textContent = original;
      button.classList.remove("copied");
    }, 2000);
  });
}

export function fmtDate(iso) {
  if (!iso) return "—";
  return iso.slice(0, 10);
}

// Minimal, dependency-free markdown -> HTML for the small inline subset that
// shows up in SKILL.md/README/CHANGELOG bodies (bold, code spans, links,
// headings, bullet lists). Not a CommonMark implementation — deliberately
// narrow so it stays safe without a sanitizer library: text is HTML-escaped
// first, then a fixed set of regexes layers in a small allowlist of tags on
// top of the already-escaped string, and link URLs are restricted to
// http(s):// or a same-site "/..." path (no "javascript:" etc).
export function inlineMd(text) {
  let s = escapeHtml(text);
  s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+|\/[^\s)]*)\)/g, (_, label, url) => `<a href="${url}" target="_blank" rel="noopener">${label}</a>`);
  s = s.replace(/`([^`]+)`/g, "<code>$1</code>");
  s = s.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  return s;
}

export function mdBlockToHtml(block) {
  const lines = block.split(/\r?\n/);
  let html = "";
  let listBuf = [];
  let fenceBuf = null; // array while inside a ``` fence, else null
  const flushList = () => {
    if (listBuf.length) {
      html += `<ul>${listBuf.map((l) => `<li>${inlineMd(l)}</li>`).join("")}</ul>`;
      listBuf = [];
    }
  };
  for (const rawLine of lines) {
    if (/^\s*```/.test(rawLine)) {
      if (fenceBuf === null) {
        flushList();
        fenceBuf = [];
      } else {
        html += `<pre><code>${escapeHtml(fenceBuf.join("\n"))}</code></pre>`;
        fenceBuf = null;
      }
      continue;
    }
    if (fenceBuf !== null) {
      fenceBuf.push(rawLine);
      continue;
    }
    const line = rawLine.trim();
    if (!line) continue;
    const heading = line.match(/^#{1,6}\s+(.*)$/);
    const bullet = line.match(/^[-*]\s+(.*)$/);
    if (heading) {
      flushList();
      html += `<p class="md-heading">${inlineMd(heading[1])}</p>`;
    } else if (bullet) {
      listBuf.push(bullet[1]);
    } else {
      flushList();
      html += `<p>${inlineMd(line)}</p>`;
    }
  }
  flushList();
  if (fenceBuf !== null) html += `<pre><code>${escapeHtml(fenceBuf.join("\n"))}</code></pre>`;
  return html || `<p>${inlineMd(block)}</p>`;
}

export function entryPath(item) {
  if (item.kind === "plugin") return `/plugins/${item.name}`;
  return `/plugins/${item.parentPlugin}/${item.kind}/${item.name}`;
}

