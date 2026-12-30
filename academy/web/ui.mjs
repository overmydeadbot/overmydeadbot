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
/** Copy some words. The new way doesn't work everywhere: not in some apps' own browsers, and not without https. Then the old way does. */
export async function copy(t) {
  try {
    // In a frame that isn't allowed to, don't even ask: the browser would write an error about it
    if (document.featurePolicy?.allowsFeature("clipboard-write") === false) throw 0;
    await Promise.race([navigator.clipboard.writeText(t), new Promise((_, no) => setTimeout(no, 800, new Error("too slow")))]);
    return true;
  } catch { /* the old way */ }
  // It has to be inside the open window, or the browser won't let it be selected
  const area = h("textarea", { class: "sr", "aria-hidden": "true", tabindex: "-1" }), was = document.activeElement;
  area.value = t;
  ([...document.querySelectorAll("dialog[open]")].at(-1) ?? document.body).append(area);
  area.focus({ preventScroll: true });
  area.setSelectionRange(0, t.length);
  let ok = false;
  try { ok = document.execCommand("copy"); } catch { /* no way left */ }
  area.remove();
  was?.focus?.({ preventScroll: true });
  return ok;
}
/** A button that copies, and says so on the button, where you're looking. `text` can be a function, for words that change. */
export function copier(label, cls, text, { done, more } = {}) {
  let back;
  const b = button(label, cls, async () => {
    const ok = await copy(typeof text === "function" ? text() : text);
    b.style.minWidth = `${b.offsetWidth}px`;
    b.textContent = ok ? "Copied" : "Copy it by hand";
    b.dataset.ok = ok ? "1" : "0";
    clearTimeout(back);
    back = setTimeout(() => { b.replaceChildren(...[label].flat()); delete b.dataset.ok; b.style.minWidth = ""; }, 2200);
    done?.(ok);
  }, more);
  return b;
}
export const plain = (t) => t.replace(/^[!>]/, "");
/** A letter, a file, a web page. `marked` shows whose line is whose, which is only fair once the player has decided. */
export function sheet(p, { marked = true, cls = "" } = {}) {
  const line = (t) => h("p", { class: marked ? (/^!/.test(t) ? "them" : /^>/.test(t) ? "mine" : undefined) : p.unseen && /^!/.test(t) ? "unseen" : undefined }, plain(t));
  return h("div", { class: `sheet ${cls}` }, h("p", { class: "name" }, p.name), h("h3", {}, p.title), p.lines.map(line), marked && p.note && h("p", { class: "note" }, p.note));
}
