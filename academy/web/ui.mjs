// Small helpers every screen uses.
export function h(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v === undefined || v === false) continue;
    if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else if (k === "class") e.className = v;
    else if (k in e && k !== "list" && typeof v !== "string") e[k] = v;
    else e.setAttribute(k, v === true ? "" : v);
  }
  e.append(...kids.flat().filter((x) => x !== undefined && x !== null && x !== false && x !== ""));
  return e;
}
export const button = (label, cls, onclick, more) => h("button", { type: "button", class: cls, onclick, ...more }, label);
/** One choice out of a few. Real radio buttons, so arrow keys and screen readers work. */
export function lever(name, label, options, value, onpick) {
  return h("fieldset", { class: "lever", "data-n": String(options.length) }, h("legend", { class: "sr" }, label), options.map((o, i) => h("label", { "data-i": String(i) }, h("input", { type: "radio", name, value: o.id, checked: o.id === value, onchange: () => onpick(o.id) }), h("span", {}, o.label))));
}
/** A row of choices that wraps, for the settings. */
export const choice = (name, label, options, value, onpick) => { const f = lever(name, label, options, value, onpick); f.className = "choice"; return f; };
export async function copy(t) {
  try { await navigator.clipboard.writeText(t); return true; } catch { return false; }
}
export const plain = (t) => t.replace(/^[!>]/, "");
/** A letter, a file, a web page. `marked` shows whose line is whose, which is only fair once the player has decided. */
export function sheet(p, { marked = true, cls = "" } = {}) {
  const line = (t) => h("p", { class: marked ? (/^!/.test(t) ? "them" : /^>/.test(t) ? "mine" : undefined) : p.unseen && /^!/.test(t) ? "unseen" : undefined }, plain(t));
  return h("div", { class: `sheet ${cls}` }, h("p", { class: "name" }, p.name), h("h3", {}, p.title), p.lines.map(line), marked && p.note && h("p", { class: "note" }, p.note));
}
