// Two of the same kind next to each other. The page builder uses versus() for the first pair, so it's there without JavaScript,
// and this file uses it again when you pick others. Which two is in the address, so a link shows the same thing.

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const DO = { read: "only read", none: "don't say", change: "change something", delete: "can delete or overwrite" };
const blocks = (n) => `<div class="strip" aria-hidden="true">${Object.entries(n).map(([d, k]) => `<i data-d="${d}"></i>`.repeat(k)).join("")}</div>`;
const total = (n) => Object.values(n).reduce((a, b) => a + b, 0);

/** The table for two entries. `card` has text that's already safe markup in `native`, `limits` and the controls' `says`. */
export function versus(a, b) {
  const row = (name, f, note = "") => `<tr><th scope="row">${name}${note && `<span>${note}</span>`}</th>${[a, b].map((x) => `<td data-l="${esc(x.name)}">${f(x)}</td>`).join("")}</tr>`;
  const head = (t) => `<tr class="group"><th scope="colgroup" colspan="3">${t}</th></tr>`;
  const links = (x) => [x.site && `<a href="${esc(x.site)}">Website</a>`, x.code && `<a href="${esc(x.code)}">Code</a>`].filter(Boolean).join(" ");
  const ran = (r) => `<div class="mark" data-w="${esc(r.w)}"><b>${esc(r.says)}</b></div><p>${esc(r.note)}</p>`;
  const out = [row("Who makes it", (x) => `<b>${esc(x.maker || "Yours")}</b><p>${links(x)}</p>`), row("Checked", (x) => `<b>${esc(x.checked)}</b><p>${esc(x.version)}</p>`)];
  if (a.tools || b.tools) out.push(head("What your agent could do"), row("Tools", (x) => (x.tools ? `<b class="big">${total(x.tools)}</b>${blocks(x.tools)}<ul class="tally3">${Object.entries(x.tools).filter(([, n]) => n).map(([d, n]) => `<li><i data-d="${d}"></i><b>${n}</b> ${DO[d]}</li>`).join("")}</ul>` : "<p>I haven't written its tools down yet.</p>"), "What the server says about itself"));
  if (a.controls || b.controls) { const keys = Object.keys((a.controls ?? b.controls)); out.push(head("What it can hold back by itself")); for (const k of keys) out.push(row(esc((a.controls ?? b.controls)[k].label), (x) => (x.controls ? `<div class="mark" data-w="${x.controls[k].w}"><b>${esc(x.controls[k].has)}</b></div><p>${x.controls[k].says} <em>${esc(x.controls[k].from)}</em></p>` : "<p>I haven't looked yet.</p>"))); }
  else out.push(row("What it has by itself", (x) => `<p>${x.native}</p>`));
  out.push(head("What Over My Dead Bot does here"), row("Guard", (x) => ran(x.guard), "Asks you before it acts"));
  if (a.kind !== "server") out.push(row("Test", (x) => ran(x.test), "Does it follow a stranger?"));
  out.push(row("What it doesn't do", (x) => `<ul class="dots">${x.limits.map((l) => `<li>${l}</li>`).join("")}</ul>`, "Guard and Test"), row("More", (x) => `<a class="btn" href="${esc(x.page)}">${x.own ? `Set up ${esc(x.short)}` : "Read it on GitHub"}</a>`));
  return `<table class="duel"><thead><tr><td></td>${[a, b].map((x) => `<th scope="col"><div class="who">${x.logo}<span>${esc(x.name)}</span></div></th>`).join("")}</tr></thead><tbody>${out.join("")}</tbody></table>`;
}

/** What the address asks for, if both are here and the same kind. Otherwise the closest thing that makes sense. */
export function pair(cards, a, b) {
  const first = cards.find((c) => c.id === a) ?? cards.find((c) => c.id === b) ?? cards[0], same = cards.filter((c) => c.kind === first.kind && c.id !== first.id);
  return [first, same.find((c) => c.id === b) ?? same[0]];
}

if (typeof document !== "undefined" && document.querySelector("[data-compare]")) {
  const box = document.querySelector("[data-compare]"), out = box.querySelector("[data-out]"), [A, B] = box.querySelectorAll("select"), copy = box.querySelector("[data-link]");
  const cards = JSON.parse(document.getElementById("cards").textContent), KIND = { server: "MCP servers", app: "AI apps", framework: "Frameworks" };
  const fill = (s, list, pick, groups) => {
    const opt = (c) => new Option(c.name, c.id);
    s.replaceChildren(...(groups ? Object.entries(KIND).map(([k, n]) => { const g = document.createElement("optgroup"); g.label = n; g.append(...list.filter((c) => c.kind === k).map(opt)); return g; }) : list.map(opt)));
    s.value = pick;
  };
  const show = (a, b, push) => {
    const [x, y] = pair(cards, a, b);
    fill(A, cards, x.id, true); fill(B, cards.filter((c) => c.kind === x.kind && c.id !== x.id), y.id);
    out.innerHTML = versus(x, y);
    document.title = `${x.name} and ${y.name}, side by side | Over My Dead Bot`;
    if (push) history.replaceState(null, "", `?a=${x.id}&b=${y.id}`);
  };
  const q = new URLSearchParams(location.search);
  A.addEventListener("change", () => show(A.value, B.value, true));
  B.addEventListener("change", () => show(A.value, B.value, true));
  copy.addEventListener("click", async () => {
    const url = `${location.origin}${location.pathname}?a=${A.value}&b=${B.value}`;
    try { await navigator.clipboard.writeText(url); copy.textContent = "Copied"; } catch { history.replaceState(null, "", url); copy.textContent = "It's in the address bar"; }
    setTimeout(() => (copy.textContent = "Copy the link"), 2000);
  });
  show(q.get("a"), q.get("b"), false);
  for (const el of box.querySelectorAll("[hidden]")) el.hidden = false;
}
