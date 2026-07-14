import { el, wireCopyButton } from "../util.js";
import { navigate } from "../router.js";

export function render(root, data) {
  root.className = "article-sm";
  const marketplaceName = data.marketplaceName || "dev-digest-ai-marketplace";
  const repoSlug = (data.repoUrl || "").replace(/^https?:\/\/github\.com\//, "") || "gkovbasenko/dev-digest-ai-marketplace";
  const firstPlugin = data.items.find((i) => i.kind === "plugin");

  const steps = [
    {
      title: "Додати marketplace як джерело",
      desc: "Реєструє репозиторій каталогу у твоєму Claude Code.",
      cmd: `/plugin marketplace add ${repoSlug}`,
    },
    {
      title: "Встановити потрібний плагін",
      desc: "Постав конкретний плагін за іменем із цього marketplace.",
      cmd: firstPlugin ? firstPlugin.installCommand : `/plugin install <plugin-name>@${marketplaceName}`,
    },
    {
      title: "Оновлювати",
      desc: "Періодично оновлюй список джерел і самі плагіни.",
      cmd: "/plugin marketplace update",
    },
  ];

  root.innerHTML = `
    <button class="back-link" id="back-btn">← На головну</button>
    <h1 style="font-size:28px;font-weight:700;margin:0 0 8px;letter-spacing:-.02em">Як підключити marketplace</h1>
    <p style="color:var(--text-dim);margin:0 0 32px;max-width:560px">Три кроки. Спершу додай marketplace як джерело, потім став окремі плагіни.</p>
    <div class="steps" id="steps"></div>
    <div class="note-box">
      <strong>marketplace update vs plugin update.</strong> Перше оновлює список джерел (звідки брати плагіни), друге — код конкретного встановленого плагіна.
    </div>
  `;
  root.querySelector("#back-btn").addEventListener("click", () => navigate("/"));

  const stepsEl = root.querySelector("#steps");
  steps.forEach((s, i) => {
    const stepEl = el(`
      <div class="step">
        <div class="step-num">${i + 1}</div>
        <div style="flex:1">
          <h3 class="step-title">${s.title}</h3>
          <p class="step-desc">${s.desc}</p>
          <div class="step-cmd">
            <span style="color:var(--text-faint)">$</span>
            <span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${s.cmd}</span>
            <button>Copy</button>
          </div>
        </div>
      </div>`);
    wireCopyButton(stepEl.querySelector("button"), s.cmd);
    stepsEl.appendChild(stepEl);
  });
}
