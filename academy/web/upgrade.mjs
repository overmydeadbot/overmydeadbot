// "I'm on this version and want that one. What should I look at?" From the server's history, which is in the page's data.
// Nothing leaves the browser.

/** What's different between two versions, from the steps in between. A tool that came and went again isn't in it. */
export function between(versions, from, to) {
  const a = versions.findIndex((v) => v.version === from), b = versions.findIndex((v) => v.version === to);
  const added = new Map(), gone = new Map(), changed = new Map();
  if (a < 0 || b <= a) return { added: [], gone: [], changed: [] };
  for (const v of versions.slice(a + 1, b + 1)) {
    for (const t of v.new) {
      if (gone.delete(t.name)) changed.set(t.name, { name: t.name, what: ["it was gone for a while, and it's back"] });
      else added.set(t.name, t);
    }
    for (const name of v.gone) {
      changed.delete(name);
      if (!added.delete(name)) gone.set(name, { name });
    }
    for (const t of v.changed) {
      if (added.has(t.name)) continue; // new to you anyway
      const c = changed.get(t.name) ?? { name: t.name, what: [], words: true };
      changed.set(t.name, { ...c, what: [...new Set([...c.what, ...t.what])], words: !!c.words && !!t.words, stopped_reading: c.stopped_reading || t.stopped_reading });
    }
  }
  return { added: [...added.values()], gone: [...gone.values()], changed: [...changed.values()] };
}

/** In the order a person should read it: what can do something new, then what's different, then the rest. */
export function review(d) {
  const acts = d.added.filter((t) => !t.reads), reads = d.added.filter((t) => t.reads);
  const inputs = d.changed.filter((t) => !t.words || t.stopped_reading), words = d.changed.filter((t) => t.words && !t.stopped_reading);
  return [
    ["New, and can change something", acts.map((t) => [t.name, t.mark])],
    ["Takes something else now", inputs.map((t) => [t.name, t.what.filter((w) => !/description|differently/.test(w)).join("; ") || "looked like it only reads, and doesn't now"])],
    ["Gone", d.gone.map((t) => [t.name, "your rules can drop it"])],
    ["New, and looks like it only reads", reads.map((t) => [t.name, t.mark])],
    ["Only worded differently", words.map((t) => [t.name, ""])],
  ].filter(([, rows]) => rows.length);
}

async function start(box) {
  const { versions } = await (await fetch(box.dataset.upgrade)).json();
  const [from, to] = box.querySelectorAll("select"), out = box.querySelector("[data-out]");
  const fill = (s, list, pick) => { s.replaceChildren(...list.map((v) => new Option(`${v.version} (${v.date})`, v.version))); s.value = pick; };
  const show = () => {
    const d = review(between(versions, from.value, to.value));
    out.replaceChildren();
    if (!d.length) return void (out.textContent = "No tool was added, removed or changed.");
    for (const [title, rows] of d) {
      const h = document.createElement("h3"), ul = document.createElement("ul");
      h.textContent = `${title} (${rows.length})`;
      for (const [name, says] of rows) { const li = document.createElement("li"), c = document.createElement("code"); c.textContent = name; li.append(c, says ? ` ${says}` : ""); ul.append(li); }
      ul.className = "dots"; out.append(h, ul);
    }
  };
  const later = () => { const i = versions.findIndex((v) => v.version === from.value), rest = versions.slice(i + 1); fill(to, rest, rest.some((v) => v.version === to.value) ? to.value : rest.at(-1).version); show(); };
  fill(from, versions.slice(0, -1), versions.at(-2).version);
  from.addEventListener("change", later); to.addEventListener("change", show);
  later(); box.hidden = false;
}
if (typeof document !== "undefined") for (const box of document.querySelectorAll("[data-upgrade]")) start(box).catch(() => {}); // the table above still says it
