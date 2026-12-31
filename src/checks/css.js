// Just enough CSS to know whether a person can see a piece of text: which rules reach an element, and what they say about hiding it.
// It never loads anything. What it can't work out goes in `skipped`, so the answer can say so.
import colors from "color-name";
import { parse as parseSelector } from "css-what";

const PROPS = new Set(
  "display visibility opacity color background background-color background-image font font-size position left right top bottom text-indent clip clip-path width height max-width max-height overflow overflow-x overflow-y transform content-visibility text-shadow -webkit-text-stroke -webkit-text-stroke-width background-clip -webkit-background-clip".split(
    " ",
  ),
);
export const MAX_RULES = 3000,
  MAX_CHECKS = 4_000_000,
  VIEW = 1280;

/** "a: b; c: d" to [name, value, important]. Semicolons inside quotes and brackets don't split. */
export function declarations(text) {
  const out = [];
  let from = 0,
    depth = 0,
    quote = "";
  for (let i = 0; i <= text.length; i++) {
    const c = text[i];
    if (quote) {
      if (c === "\\") i++;
      else if (c === quote) quote = "";
      if (i < text.length) continue;
    }
    if (c === '"' || c === "'") quote = c;
    else if (c === "(") depth++;
    else if (c === ")") depth = Math.max(0, depth - 1);
    else if ((c === ";" && !depth) || i >= text.length) {
      const part = text.slice(from, i),
        colon = part.indexOf(":");
      from = i + 1;
      if (colon < 1) continue;
      const name = part.slice(0, colon).trim().toLowerCase(),
        raw = part.slice(colon + 1).trim(),
        important = /!\s*important$/i.test(raw);
      if (PROPS.has(name) || name.startsWith("--"))
        out.push([
          name,
          raw
            .replace(/!\s*important$/i, "")
            .trim()
            .toLowerCase(),
          important,
        ]);
    }
  }
  return out;
}

const mediaApplies = (q) =>
  q.split(",").some((part) => {
    const s = part.trim().toLowerCase();
    if (/^(only )?(print|speech)/.test(s) || /^not (all|screen)/.test(s)) return false;
    const rest = s
      .replace(/^(only )?(all|screen)/, "")
      .replace(/\band\b/g, "")
      .replace(/\((min|max)-width:\s*([\d.]+)(px|em|rem)\)/g, (_, m, n, u) => {
        const px = n * (u === "px" ? 1 : 16);
        return (m === "min" ? px <= VIEW : px >= VIEW) ? "" : "no";
      })
      .trim();
    return rest === "" ? true : rest.includes("no") ? false : null;
  });
const mediaKnown = (q) =>
  q
    .split(",")
    .every((p) =>
      /^(only |not )?(all|screen|print|speech)?(\s*and)?\s*(\((min|max)-width:\s*[\d.]+(px|em|rem)\)\s*(and\s*)?)*$/.test(
        p.trim().toLowerCase(),
      ),
    );

/** All the rules in a style sheet that could matter here, in order. */
export function readSheet(css, sheet) {
  css = css.replace(/\/\*[\s\S]*?(\*\/|$)/g, " ").replace(/<!--|-->/g, " ");
  let i = 0;
  const until = (stops) => {
    // read to one of these characters, stepping over quotes and round brackets
    const start = i;
    let q = "",
      d = 0;
    for (; i < css.length; i++) {
      const c = css[i];
      if (q) {
        if (c === "\\") i++;
        else if (c === q) q = "";
        continue;
      }
      if (c === '"' || c === "'") q = c;
      else if (c === "(") d++;
      else if (c === ")") d = Math.max(0, d - 1);
      else if (!d && stops.includes(c)) break;
    }
    return css.slice(start, i);
  };
  const skipBlock = () => {
    let d = 1;
    i++;
    while (i < css.length && d) {
      until("{}");
      if (css[i] === "{") d++;
      else d--;
      i++;
    }
  };
  let open = 0;
  while (i < css.length) {
    const head = until("{};").trim(),
      c = css[i];
    if (c === undefined) break;
    if (c === "}") {
      open = Math.max(0, open - 1);
      i++;
      continue;
    }
    if (c === ";") {
      i++;
      if (/^@import/i.test(head)) sheet.external++;
      continue;
    }
    if (head[0] === "@") {
      const [, name, rest] = /^@([\w-]+)\s*([\s\S]*)$/.exec(head) ?? [, "", ""],
        at = name.toLowerCase();
      const inside = at === "layer" || at === "supports" || at === "container" || (at === "media" && mediaApplies(rest));
      if (at === "media" && !mediaKnown(rest)) sheet.skipped++;
      if (inside) {
        open++;
        i++;
      } else skipBlock();
      continue;
    }
    i++;
    const body = until("}");
    i++;
    const decls = declarations(body);
    if (!decls.length) continue;
    if (/^(:root|html|body|\*)$/i.test(head)) for (const [n, v] of decls) if (n.startsWith("--")) sheet.vars.set(n, v);
    const real = decls.filter(([n]) => !n.startsWith("--"));
    if (!real.length) continue;
    let list;
    try {
      list = parseSelector(head);
    } catch {
      sheet.skipped++;
      continue;
    }
    for (const tokens of list) {
      if (sheet.rules.length >= MAX_RULES) {
        sheet.skipped++;
        continue;
      }
      const parts = [{ how: null, tests: [] }],
        spec = [0, 0, 0];
      let ok = true;
      for (const t of tokens) {
        if (["descendant", "child", "adjacent", "sibling"].includes(t.type)) {
          parts.push({ how: t.type, tests: [] });
          continue;
        }
        if (t.type === "tag") spec[2]++;
        else if (t.type === "attribute") spec[t.name === "id" ? 0 : 1]++;
        else if (t.type === "pseudo" && t.name === "root") spec[1]++;
        else if (t.type !== "universal") ok = false;
        parts.at(-1).tests.push(t);
      }
      if (ok) sheet.rules.push({ parts, decls: real, spec: spec[0] * 1e6 + spec[1] * 1e3 + spec[2], order: sheet.rules.length });
      else if (tokens.at(-1)?.type !== "pseudo-element") sheet.skipped++;
    }
  }
}
export const newSheet = () => ({ rules: [], vars: new Map(), external: 0, skipped: 0, checks: 0 });

const test = (t, el) => {
  if (t.type === "universal") return true;
  if (t.type === "tag") return t.name.toLowerCase() === el.tag;
  if (t.type === "pseudo") return el.tag === "html";
  const v = el.attrs.get(t.name.toLowerCase());
  if (v === undefined) return false;
  const low = t.ignoreCase === true,
    a = low ? v.toLowerCase() : v,
    b = low ? t.value.toLowerCase() : t.value;
  switch (t.action) {
    case "exists":
      return true;
    case "equals":
      return a === b;
    case "element":
      return b !== "" && ` ${a.replace(/[\t\n\f\r]/g, " ")} `.includes(` ${b} `);
    case "start":
      return b !== "" && a.startsWith(b);
    case "end":
      return b !== "" && a.endsWith(b);
    case "any":
      return b !== "" && a.includes(b);
    case "hyphen":
      return a === b || a.startsWith(b + "-");
    case "not":
      return a !== b;
    default:
      return false;
  }
};

/**
 * Which rules reach this element. Goes left to right and remembers how far each selector got for the parent and the
 * elements before it, so the work is one step per part, however the page is nested. `up` is the parent's memory.
 */
export function reach(sheet, el, up) {
  const { rules } = sheet,
    here = new Int32Array(rules.length),
    anc = new Int32Array(rules.length),
    hit = [];
  for (let r = 0; r < rules.length; r++) {
    const { parts } = rules[r];
    let m = 0,
      a = up?.anc[r] ?? 0;
    const pm = up?.here[r] ?? 0,
      prev = up?.last?.[r] ?? 0,
      sibs = up?.sibs?.[r] ?? 0;
    for (let p = 0; p < parts.length && p < 30; p++) {
      const before = p === 0 || { descendant: a, child: pm, adjacent: prev, sibling: sibs }[parts[p].how] & (1 << (p - 1));
      if (!before) continue;
      sheet.checks++;
      if (parts[p].tests.every((t) => test(t, el))) m |= 1 << p;
    }
    here[r] = m;
    anc[r] = a | m;
    if (m & (1 << (parts.length - 1))) hit.push(rules[r]);
  }
  if (up) {
    up.last = here;
    up.sibs = up.sibs ? up.sibs.map((x, i) => x | here[i]) : here.slice();
  }
  hit.sort((x, y) => x.spec - y.spec || x.order - y.order);
  return { mem: { here, anc }, hit };
}

/** The declared values for one element, later and more important ones winning. */
export function declared(sheet, hit, inline) {
  const out = new Map(),
    set = (list, imp) => {
      for (const [n, v, i] of list)
        if (i === imp && !n.startsWith("--")) {
          if (n === "background") {
            out.delete("background-color");
            out.delete("background-image");
          }
          if (n === "font") out.delete("font-size");
          out.set(
            n,
            v.replace(/var\(\s*(--[\w-]+)\s*(?:,\s*([^()]*))?\)/g, (_, k, d) => sheet.vars.get(k) ?? d ?? "?"),
          );
        }
    };
  for (const imp of [false, true]) {
    for (const r of hit) set(r.decls, imp);
    set(inline, imp);
  }
  return out;
}

/** px, or undefined when it can't be told. */
export function px(v, font = 16) {
  if (v === undefined) return undefined;
  const m = /^(-?[\d.]+)(px|pt|em|rem|ex|ch|%|vw|vh|cm|mm|in)?$/.exec(v.trim());
  if (!m) return undefined;
  const n = +m[1];
  return Number.isNaN(n)
    ? undefined
    : n *
        ({
          px: 1,
          pt: 4 / 3,
          em: font,
          rem: 16,
          ex: font / 2,
          ch: font / 2,
          "%": VIEW / 100,
          vw: VIEW / 100,
          vh: 8,
          cm: 37.8,
          mm: 3.78,
          in: 96,
        }[m[2]] ?? (n === 0 ? 1 : NaN));
}
const SIZES = { "xx-small": 9, "x-small": 10, small: 13, medium: 16, large: 18, "x-large": 24, "xx-large": 32 };
export const fontSize = (v, parent) => SIZES[v] ?? (/%$/.test(v) ? (parent * parseFloat(v)) / 100 : px(v, parent)) ?? parent;

/** [r, g, b, alpha], or undefined when it isn't a color we can read. */
export function color(v) {
  if (!v) return undefined;
  v = v.trim();
  if (v === "transparent") return [0, 0, 0, 0];
  if (Object.hasOwn(colors, v)) return [...colors[v], 1];
  let m = /^#([\da-f]{3,8})$/.exec(v);
  if (m) {
    let h = m[1];
    if (h.length < 5) h = [...h].map((c) => c + c).join("");
    if (h.length !== 6 && h.length !== 8) return undefined;
    const n = h.match(/../g).map((x) => parseInt(x, 16));
    return [n[0], n[1], n[2], n.length > 3 ? n[3] / 255 : 1];
  }
  m = /^(rgb|hsl)a?\(([^)]*)\)$/.exec(v);
  if (!m) return undefined;
  const p = m[2].split(/[\s,/]+/).filter(Boolean),
    num = (x, full) => (/%$/.test(x) ? (parseFloat(x) / 100) * full : parseFloat(x)),
    alpha = p[3] === undefined ? 1 : num(p[3], 1);
  if (p.length < 3 || p.slice(0, 3).some((x) => Number.isNaN(parseFloat(x)))) return undefined;
  if (m[1] === "rgb") return [num(p[0], 255), num(p[1], 255), num(p[2], 255), alpha];
  const h = (((parseFloat(p[0]) % 360) + 360) % 360) / 30,
    s = parseFloat(p[1]) / 100,
    l = parseFloat(p[2]) / 100,
    a = s * Math.min(l, 1 - l);
  return [
    ...[0, 8, 4].map((n) => {
      const k = (n + h) % 12;
      return 255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)));
    }),
    alpha,
  ];
}
export const over = (top, under) => [0, 1, 2].map((i) => top[i] * top[3] + under[i] * (1 - top[3])).concat(1);
const light = (c) => {
  const [r, g, b] = c.map((x) => {
    const s = x / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
/** 1 is no difference at all, 21 is black on white. */
export const contrast = (a, b) => {
  const [x, y] = [light(a.slice(0, 3)), light(b.slice(0, 3))].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};
