// Pick what an agent may do with each tool of a server, and get a rules file for the guard.
// The table is in the page already, so without JavaScript it's still there to read. Nothing leaves the browser.

/** A plain YAML rules file. `pick` is run, ask or hide for each tool. A test reads it back with the guard's own code. */
export function rulesText(server, tools) {
  const shown = tools.filter((t) => t.pick !== "hide"), asks = tools.filter((t) => t.pick === "ask");
  const list = (key, items, pad) => (items.length ? [`${pad}${key}:`, ...items.map((t) => `${pad}  - ${JSON.stringify(t.name)}`)] : [`${pad}${key}: []`]);
  return [
    `# Rules for ${server}. Made at overmydeadbot.com, yours to edit.`,
    `# ${shown.length - asks.length} run without asking, ${asks.length} ask a person, ${tools.length - shown.length} are hidden. A tool the server adds later stays hidden too.`,
    "tools:",
    ...list("allow", shown, "  "),
    "",
    "# These wait for a yes. If the app can't ask, the call is refused.",
    ...list("approve", asks, ""),
    "",
  ].join("\n");
}

const PRESETS = { ask: (reads) => (reads ? "run" : "ask"), read: (reads) => (reads ? "run" : "hide"), all: () => "ask" };

function start(box) {
  const rows = [...box.querySelectorAll("tr[data-tool]")];
  const pre = box.querySelector("pre"), count = box.querySelector("[data-count]"), file = box.querySelector("[data-file]");
  const picks = () => rows.map((r) => ({ name: r.dataset.tool, pick: r.querySelector("select").value }));
  const show = () => {
    const p = picks(), n = (k) => p.filter((t) => t.pick === k).length;
    pre.textContent = rulesText(box.dataset.server, p);
    count.textContent = `${n("run")} run, ${n("ask")} ask you, ${n("hide")} hidden`;
    for (const r of rows) r.dataset.pick = r.querySelector("select").value;
    file.disabled = n("hide") === p.length; // nothing left for the agent to use
  };
  const preset = (k) => {
    for (const r of rows) r.querySelector("select").value = PRESETS[k](r.dataset.reads === "yes");
    for (const b of box.querySelectorAll("[data-preset]")) b.setAttribute("aria-pressed", String(b.dataset.preset === k));
    show();
  };
  for (const r of rows) {
    const s = document.createElement("select");
    s.setAttribute("aria-label", `What your agent may do with ${r.dataset.tool}`);
    for (const [v, t] of [["run", "Runs"], ["ask", "Asks you"], ["hide", "Hidden"]]) s.add(new Option(t, v));
    s.addEventListener("change", () => {
      for (const b of box.querySelectorAll("[data-preset]")) b.setAttribute("aria-pressed", "false");
      show();
    });
    r.lastElementChild.replaceChildren(s);
  }
  for (const b of box.querySelectorAll("[data-preset]")) b.addEventListener("click", () => preset(b.dataset.preset));
  file.addEventListener("click", () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([pre.textContent], { type: "text/yaml" }));
    a.download = "overmydeadbot.yaml";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
  for (const el of box.querySelectorAll("[hidden]")) el.hidden = false;
  preset("ask");
}
if (typeof document !== "undefined") for (const box of document.querySelectorAll("[data-rules]")) start(box);
