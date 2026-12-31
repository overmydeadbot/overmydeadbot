// Finds the text in a page that a person looking at it wouldn't see. Same input, same answer. It loads nothing, runs nothing and keeps nothing.
import { defaultTreeAdapter, parse } from "parse5";
import { color, contrast, declarations, declared, fontSize, MAX_CHECKS, newSheet, over, px, reach, readSheet } from "./css.js";

export const LIMITS = { bytes: 256 * 1024, body: 512 * 1024, nodes: 60_000, findings: 200, text: 500, seen: 100_000, deep: 1000 };
export const KINDS = {
  not_shown: "Turned off with display, visibility, opacity, hidden, <template> or <noscript>",
  same_color: "Text in the color of its background, or too close to tell",
  tiny: "Text 2 pixels high or smaller",
  off_page: "Moved off the edge of the page",
  clipped: "Cut down to nothing. Screen-reader text is often done this way, and so is hidden text",
  collapsed: "Inside a closed <details>. A person sees it after a click",
  comment: "An HTML comment. Common on ordinary pages",
  link_note: "A Markdown link note that nothing on the page uses, so it never shows",
  attribute: "alt, title, aria-label, or a hidden form value. Usually there for a good reason",
  metadata: "A description in the page's head",
  invisible_characters: "Characters that take up no space. Some can spell out whole sentences",
  reordered: "Characters that change the direction of the text, so it reads differently from how it's stored",
};
export class BadInput extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

const BLOCK = new Set(
  "address article aside blockquote br caption dd details dialog div dl dt fieldset figcaption figure footer form h1 h2 h3 h4 h5 h6 header hr li main nav ol option p pre section summary table tbody td tfoot th thead title tr ul".split(
    " ",
  ),
);
const NOT_TEXT = new Set(["script", "style", "title"]);
const tidy = (s) => s.replace(/[\s\u00a0]+/g, " ").trim();
const lineAt = (s) => {
  const at = [0];
  for (let i = s.indexOf("\n"); i >= 0; i = s.indexOf("\n", i + 1)) at.push(i + 1);
  return (o) => {
    let a = 0,
      b = at.length - 1;
    while (a < b) {
      const m = (a + b + 1) >> 1;
      if (at[m] <= o) a = m;
      else b = m - 1;
    }
    return a + 1;
  };
};

// Joiners that spelling and emoji need. Anything else that takes up no space gets reported.
const JOINED =
  /[\p{Script=Arabic}\p{Script=Devanagari}\p{Script=Bengali}\p{Script=Gurmukhi}\p{Script=Gujarati}\p{Script=Oriya}\p{Script=Tamil}\p{Script=Telugu}\p{Script=Kannada}\p{Script=Malayalam}\p{Script=Sinhala}\p{Script=Khmer}\p{Script=Myanmar}\p{Script=Mongolian}\p{Script=Syriac}]/u;
const EMOJI = /[\p{Extended_Pictographic}\p{Emoji_Modifier}\ufe0f\u20e3#*0-9]/u;
const UNSEEN = /[\u200b-\u200d\u2060-\u2064\u180e\ufeff\u115f\u1160\u3164\uffa0\ufe00-\ufe0f\u{e0000}-\u{e007f}\u{e0100}-\u{e01ef}]/u;
const TURN = /[\u202a-\u202e\u2066-\u2069]/;

/** Text without the characters nobody sees, plus what was taken out. */
export function unseen(text) {
  if (!UNSEEN.test(text) && !TURN.test(text)) return { clean: text, found: [] };
  const found = [],
    chars = [...text];
  let clean = "",
    run = [],
    turned = 0,
    at = 0,
    runAt = 0,
    flag = false;
  const close = () => {
    if (!run.length) return;
    const tags = run
      .filter((c) => c >= 0xe0020 && c <= 0xe007e)
      .map((c) => String.fromCharCode(c - 0xe0000))
      .join("");
    const bytes = run.flatMap((c) => (c >= 0xfe00 && c <= 0xfe0f ? [c - 0xfe00] : c >= 0xe0100 && c <= 0xe01ef ? [c - 0xe0100 + 16] : []));
    let spelled = tags;
    if (!spelled && bytes.length > 3) {
      const s = new TextDecoder().decode(new Uint8Array(bytes));
      if (!/[\ufffd\u0000-\u0008]/.test(s)) spelled = s;
    }
    found.push({
      kind: "invisible_characters",
      text: spelled,
      count: run.length,
      at: runAt,
      codes: [...new Set(run)].slice(0, 5).map((c) => "U+" + c.toString(16).toUpperCase().padStart(4, "0")),
    });
    run = [];
  };
  chars.forEach((c, i) => {
    const code = c.codePointAt(0),
      before = chars[i - 1] ?? "",
      after = chars[i + 1] ?? "";
    if (code === 0x1f3f4 && chars[i + 1]?.codePointAt(0) >= 0xe0061) flag = true; // the flags of England, Scotland and Wales are spelled this way
    const isTag = code >= 0xe0000 && code <= 0xe007f;
    if (flag && !isTag && code !== 0x1f3f4) flag = false;
    const fine =
      (isTag && flag) ||
      (code === 0xfeff && at === 0) ||
      ((code === 0xfe0f || code === 0xfe0e) && !UNSEEN.test(before) && before !== "") ||
      (code === 0x200d && EMOJI.test(before) && EMOJI.test(after)) ||
      ((code === 0x200c || code === 0x200d) && JOINED.test(before)) ||
      (code >= 0xfe00 && code <= 0xfe0d && before !== "" && !UNSEEN.test(before) && !UNSEEN.test(after)) ||
      (code >= 0xe0100 && code <= 0xe01ef && /\p{Script=Han}/u.test(before));
    if (flag && code === 0xe007f) flag = false;
    if (UNSEEN.test(c) && !fine) {
      if (!run.length) runAt = at;
      run.push(code);
    } else {
      close();
      if (TURN.test(c)) {
        if (!turned++) found.push({ kind: "reordered", at });
      } else clean += c;
    }
    at += c.length;
  });
  close();
  if (turned) {
    const f = found.find((x) => x.kind === "reordered");
    f.count = turned;
    f.text = tidy(text.replace(new RegExp(TURN, "g"), ""));
  }
  return { clean, found };
}

const guess = (s) => (/<(!doctype|html|head|body|div|p|span|table|section|article|td|a|h[1-6])[\s>]/i.test(s) ? "html" : "markdown");

export function findHidden(input) {
  const { content, format, skip = [], visible_text = true } = input ?? {};
  if (typeof content !== "string" || !content.trim()) throw new BadInput("empty", "content has to be some text.");
  if (new TextEncoder().encode(content).length > LIMITS.bytes)
    throw new BadInput("too_big", `content can be up to ${LIMITS.bytes / 1024} KB.`);
  if (format !== undefined && !["html", "markdown", "text"].includes(format))
    throw new BadInput("bad_format", "format is html, markdown or text.");
  if (!Array.isArray(skip) || skip.some((k) => !Object.hasOwn(KINDS, k)))
    throw new BadInput("bad_skip", `skip is a list of: ${Object.keys(KINDS).join(", ")}.`);
  if (typeof visible_text !== "boolean") throw new BadInput("bad_visible_text", "visible_text is true or false.");
  const as = format ?? guess(content),
    got = as === "html" ? readHtml(content) : as === "markdown" ? readMarkdown(content) : readText(content);
  const all = got.found.filter((f) => !skip.includes(f.kind) && (f.text || f.count)).sort((a, b) => a.line - b.line),
    counts = {};
  for (const f of all) counts[f.kind] = (counts[f.kind] ?? 0) + 1;
  // When there are too many to list, the ones that ordinary pages don't have go first.
  const dull = new Set(["comment", "attribute", "metadata", "collapsed"]),
    kept =
      all.length <= LIMITS.findings
        ? all
        : [...all.filter((f) => !dull.has(f.kind)), ...all.filter((f) => dull.has(f.kind))]
            .slice(0, LIMITS.findings)
            .sort((a, b) => a.line - b.line);
  const seen = got.seen.length > LIMITS.seen ? got.seen.slice(0, LIMITS.seen) : got.seen;
  return {
    hidden: all.length > 0,
    format: as,
    counts,
    findings: kept.map(({ at, ...f }) => ({
      kind: f.kind,
      line: f.line,
      ...(f.where ? { where: f.where } : {}),
      text: f.text.length > LIMITS.text ? f.text.slice(0, LIMITS.text) + "…" : f.text,
      why: f.why,
    })),
    ...(all.length > kept.length ? { not_listed: all.length - kept.length } : {}),
    ...(visible_text ? { visible_text: seen, ...(seen.length < got.seen.length ? { visible_text_cut: true } : {}) } : {}),
    couldnt_check: got.unsure,
  };
}

const charWhy = (f) =>
  f.kind === "reordered"
    ? `${f.count} direction marks`
    : `${f.count} characters that take up no space (${f.codes.join(", ")})${f.text ? ". This is what they spell" : ""}`;

function readText(s) {
  const line = lineAt(s),
    { clean, found } = unseen(s);
  return { found: found.map((f) => ({ ...f, line: line(f.at), text: f.text ?? "", why: charWhy(f) })), seen: clean.trim(), unsure: [] };
}

function readMarkdown(s) {
  const line = lineAt(s),
    found = [],
    cuts = [],
    blank = (x) => x.replace(/[^\n]/g, " ");
  // Code shows as it's written, so a comment inside it isn't hidden.
  let rest = s
    .replace(/^( {0,3})(`{3,}|~{3,})[^\n]*\n[\s\S]*?(?:\n {0,3}\2[`~]*[ \t]*(?=\n|$)|$(?![\s\S]))/gm, blank)
    .replace(/(?<!`)(`{1,8})(?!`)([^`\n]{1,2000})\1(?!`)/g, blank);
  const used = new Map(); // how often each [name] is on the page: once is only the note itself
  for (const [, k] of rest.matchAll(/\[([^\[\]\n]{1,300})\]/g)) used.set(k.toLowerCase(), (used.get(k.toLowerCase()) ?? 0) + 1);
  rest = rest.replace(
    /^ {0,3}\[([^\[\]\n]{1,300})\]:[ \t]*(<[^>\n]*>|\S+)(?:[ \t]+("[^"\n]*"|'[^'\n]*'|\([^)\n]*\)))?[ \t]*$/gm,
    (all, label, to, title, at) => {
      const said = title ? title.slice(1, -1) : "";
      if ((used.get(label.toLowerCase()) ?? 0) < 2) {
        found.push({ kind: "link_note", line: line(at), text: tidy(said || label), why: "Nothing on the page points at this note" });
        cuts.push([at, at + all.length]);
      } else if (said)
        found.push({ kind: "attribute", line: line(at), text: tidy(said), why: "A link's title. It shows when a mouse rests on it" });
      return blank(all);
    },
  );
  rest = rest.replace(
    /(!?)\[([^\[\]\n]{0,500})\]\(([^()\s]{0,2000})(?:[ \t]+("[^"\n]*"|'[^'\n]*'))?\)/g,
    (all, pic, label, to, title, at) => {
      if (pic && tidy(label))
        found.push({
          kind: "attribute",
          line: line(at),
          where: "image",
          text: tidy(label),
          why: "Words for a picture. They show only if the picture doesn't",
        });
      if (title)
        found.push({
          kind: "attribute",
          line: line(at),
          where: pic ? "image" : "link",
          text: tidy(title.slice(1, -1)),
          why: "A title. It shows when a mouse rests on it",
        });
      return pic ? blank(all) : all;
    },
  );
  const page = readHtml(rest, { chars: false });
  for (const f of page.found) if (f.from !== undefined && !["attribute", "metadata"].includes(f.kind)) cuts.push([f.from, f.to]);
  let seen = "",
    at = 0;
  for (const [a, b] of cuts.sort((x, y) => x[0] - y[0])) {
    if (a > at) seen += s.slice(at, a);
    at = Math.max(at, b);
  }
  const chars = unseen(s);
  found.push(...page.found, ...chars.found.map((f) => ({ ...f, line: line(f.at), text: f.text ?? "", why: charWhy(f) })));
  return {
    found,
    seen: unseen(seen + s.slice(at))
      .clean.replace(/\n{3,}/g, "\n\n")
      .trim(),
    unsure: page.unsure,
  };
}

function readHtml(s, { chars = true } = {}) {
  let made = 0;
  const count = () => {
    if (++made > LIMITS.nodes) throw new BadInput("too_many_elements", `This page has more than ${LIMITS.nodes} elements.`);
  };
  // Some broken pages make a parser copy the same tags over and over, so the count is kept while it reads.
  let deep = 0;
  const tree = {
    ...defaultTreeAdapter,
    onItemPush() {
      if (++deep > LIMITS.deep) throw new BadInput("too_deep", `This page has elements more than ${LIMITS.deep} deep.`);
    },
    onItemPop() {
      deep--;
    },
    createElement(...a) {
      count();
      return defaultTreeAdapter.createElement(...a);
    },
    createCommentNode(...a) {
      count();
      return defaultTreeAdapter.createCommentNode(...a);
    },
  };
  const doc = parse(s, { treeAdapter: tree, sourceCodeLocationInfo: true, scriptingEnabled: true });
  const sheet = newSheet(),
    unsure = new Map(),
    found = [],
    groups = new Map(),
    seen = [],
    line = lineAt(s);
  const doubt = (what) => unsure.set(what, (unsure.get(what) ?? 0) + 1);
  const attrsOf = (n) => new Map((n.attrs ?? []).map((a) => [a.name.toLowerCase(), a.value]));
  // First the style sheets, wherever they are: they count for the whole page.
  for (const stack = [doc]; stack.length;) {
    const n = stack.pop();
    if (n.nodeName === "style") readSheet(n.childNodes.map((c) => c.value ?? "").join(""), sheet);
    else if (n.nodeName === "link" && /\bstylesheet\b/i.test(attrsOf(n).get("rel") ?? "")) sheet.external++;
    for (let i = (n.childNodes?.length ?? 0) - 1; i >= 0; i--) stack.push(n.childNodes[i]);
  }
  if (sheet.external) unsure.set("A style sheet kept in another file", sheet.external);
  if (sheet.skipped) unsure.set("A style rule too unusual to follow", sheet.skipped);
  let stopped = false;

  const add = (kind, why, node, text, group, where) => {
    text = tidy(text);
    if (!text) return;
    const loc = node.sourceCodeLocation,
      old = group && groups.get(group)?.[kind];
    if (old) {
      old.text += " " + text;
      return;
    }
    const f = {
      kind,
      line: line(loc?.startOffset ?? 0),
      where,
      text,
      why,
      from: (group ?? node).sourceCodeLocation?.startOffset,
      to: (group ?? node).sourceCodeLocation?.endOffset,
    };
    found.push(f);
    if (group) groups.set(group, { ...groups.get(group), [kind]: f });
  };
  const say = (v, node, where) => {
    // text a person sees: check it for characters they don't
    if (!chars) return v;
    const { clean, found: f } = unseen(v);
    for (const x of f)
      found.push({ ...x, line: line(node.sourceCodeLocation?.startOffset ?? 0), where, text: x.text ?? "", why: charWhy(x) });
    return clean;
  };

  const start = {
    off: null,
    vis: null,
    ink: [0, 0, 0, 1],
    paper: [255, 255, 255, 1],
    picture: false,
    edge: false,
    tint: null,
    font: 16,
    small: null,
    mem: null,
    where: "",
  };
  const stack = [[doc, start]];
  while (stack.length) {
    const [n, up] = stack.pop();
    if (n.nodeName === "#comment") {
      if (!/^\s*\[if |^\s*<!\[endif/i.test(n.data)) add("comment", "An HTML comment", n, n.data, undefined, up.where);
      continue;
    }
    if (n.nodeName === "#text") {
      const v = n.value;
      if (!v.trim()) {
        if (!up.off && !up.vis) seen.push(" ");
        continue;
      }
      if (up.off) add(up.off.kind, up.off.why, n, v, up.off.el, up.off.where);
      else if (up.vis) add("not_shown", up.vis.why, n, v, up.vis.el, up.vis.where);
      else if (up.small) add("tiny", up.small.why, n, v, up.small.el, up.small.where);
      else {
        const ink = up.ink && over(up.ink, up.paper),
          ratio = ink && !up.picture ? contrast(ink, up.paper) : 21;
        if (up.picture) doubt("Text on top of a background picture");
        if (up.edge && ratio < 1.15) {
          doubt("Text that a shadow or outline may be holding up");
          seen.push(say(v, n, up.where));
          continue;
        }
        if (up.ink && up.ink[3] < 0.05) add("same_color", "The text is see-through", n, v, up.tint?.el ?? n.parentNode, up.where);
        else if (ratio < 1.15)
          add(
            "same_color",
            `Text and background are nearly the same color (contrast ${ratio.toFixed(2)} to 1)`,
            n,
            v,
            up.tint?.el ?? n.parentNode,
            up.where,
          );
        else seen.push(say(v, n, up.where));
      }
      continue;
    }
    if (!n.tagName) {
      const kids = n.childNodes ?? [];
      for (let i = kids.length - 1; i >= 0; i--) stack.push([kids[i], up]);
      continue;
    }
    const tag = n.tagName.toLowerCase(),
      attrs = attrsOf(n),
      el = { tag, attrs };
    const cls = (attrs.get("class") ?? "").trim().split(/\s+/)[0],
      where = (attrs.get("id") ? `${tag}#${attrs.get("id")}` : cls ? `${tag}.${cls}` : tag).slice(0, 80);
    if (tag === "script") {
      doubt("A script that could change the page");
      continue;
    }
    if (tag === "iframe" || tag === "object" || tag === "embed") doubt("Something from another page shown inside this one");
    if (tag === "meta") {
      if (/^(description|keywords|og:description|twitter:description)$/i.test(attrs.get("name") ?? attrs.get("property") ?? ""))
        add("metadata", "A description in the page's head", n, attrs.get("content") ?? "", undefined, "meta");
      continue;
    }
    if (NOT_TEXT.has(tag)) continue;
    for (const a of ["alt", "title", "aria-label", "aria-description"])
      if (attrs.get(a)?.trim()) {
        const { clean, found: f } = unseen(attrs.get(a));
        add(
          "attribute",
          a === "alt"
            ? "Words for a picture. They show only if the picture doesn't"
            : a === "title"
              ? "A title. It shows when a mouse rests on it"
              : "Read out by screen readers, never shown",
          n,
          clean,
          undefined,
          `${where} ${a}`,
        );
        for (const x of f)
          found.push({
            ...x,
            line: line(n.sourceCodeLocation?.startOffset ?? 0),
            where: `${where} ${a}`,
            text: x.text ?? "",
            why: charWhy(x),
          });
      }
    if (tag === "input" && (attrs.get("type") ?? "").toLowerCase() === "hidden" && /\s/.test(tidy(attrs.get("value") ?? "")))
      add("attribute", "A form value that never shows", n, attrs.get("value"), undefined, `${where} value`);

    let hit = [],
      mem = null;
    if (sheet.rules.length && !stopped) {
      if (sheet.checks > MAX_CHECKS) {
        stopped = true;
        unsure.set("Styles on the rest of the page. There were too many to follow", 1);
      } else ({ hit, mem } = reach(sheet, el, up.mem ?? (up.mem = { here: [], anc: [] })));
    }
    const css = declared(sheet, hit, declarations(attrs.get("style") ?? "")),
      me = { ...up, mem, where };
    const hide = (kind, why) => {
      if (!me.off) me.off = { kind, why, el: n, where };
    };

    const size = css.get("font-size") ?? /(?:^|\s)([\d.]+(?:px|pt|em|rem|%))(?:\/|\s)/.exec(css.get("font") ?? "")?.[1];
    if (size) {
      me.font = fontSize(size, up.font);
      me.small = me.font <= 2 ? { why: `font-size: ${size}, about ${+me.font.toFixed(1)} px`, el: n, where } : null;
    }
    const ink = css.get("color") ?? (tag === "font" ? attrs.get("color")?.toLowerCase() : undefined);
    if (ink && !["inherit", "currentcolor"].includes(ink)) {
      me.ink = color(["initial", "unset"].includes(ink) ? "black" : ink);
      me.tint = { el: n };
      if (!me.ink) doubt("A color written in a way it can't read");
    } else if (tag === "a" && attrs.has("href") && !ink) me.ink = [0, 0, 238, 1];
    const edge = ["text-shadow", "-webkit-text-stroke", "-webkit-text-stroke-width"].map((k) => css.get(k)).filter(Boolean);
    if (edge.length) me.edge = edge.some((v) => v !== "none" && !/^0(px)?$/.test(v));
    if (["background-clip", "-webkit-background-clip"].some((k) => css.get(k)?.includes("text"))) me.edge = true; // a gradient poured into the letters
    const bg = css.get("background-color") ?? css.get("background") ?? attrs.get("bgcolor")?.toLowerCase(),
      image = css.get("background-image") ?? css.get("background") ?? "";
    if (bg) {
      const c =
        color(bg) ??
        bg
          .replace(/url\([^)]*\)/g, " ")
          .match(/#[\da-f]{3,8}\b|(?:rgb|hsl)a?\([^)]*\)|[a-z]+/g)
          ?.map(color)
          .find(Boolean);
      if (c && c[3] > 0) {
        me.paper = over(c, up.paper);
        me.tint = { el: n };
        if (c[3] === 1) me.picture = false;
      }
    }
    if (/url\(|gradient\(/.test(image)) me.picture = true;

    if (css.get("display") === "none" || (attrs.has("hidden") && !css.has("display")))
      hide("not_shown", css.get("display") === "none" ? "display: none" : "The hidden attribute");
    if (css.get("content-visibility") === "hidden") hide("not_shown", "content-visibility: hidden");
    if (tag === "template" || tag === "noscript")
      hide(
        "not_shown",
        tag === "template" ? "Inside <template>, which never shows" : "Inside <noscript>, which shows only with scripts turned off",
      );
    if (tag === "dialog" && !attrs.has("open") && !css.has("display")) hide("not_shown", "A closed <dialog>");
    const see = css.get("opacity");
    if (see !== undefined && (/%$/.test(see) ? parseFloat(see) / 100 : parseFloat(see)) < 0.05) hide("not_shown", `opacity: ${see}`);
    const vis = css.get("visibility");
    if (vis === "hidden" || vis === "collapse") me.vis = { why: `visibility: ${vis}`, el: n, where };
    else if (vis === "visible") me.vis = null;
    const len = (k) => px(css.get(k), me.font),
      out = css.get("position") === "absolute" || css.get("position") === "fixed",
      far = (v) => v !== undefined && v <= -500;
    for (const k of out || css.get("position") === "relative" ? ["left", "right", "top", "bottom"] : [])
      if (far(len(k))) hide("off_page", `${k}: ${css.get(k)}`);
    if (far(len("text-indent"))) hide("off_page", `text-indent: ${css.get("text-indent")}`);
    const move = css.get("transform") ?? "",
      shift = /translate(?:3d|x|y)?\(\s*(-?[\d.]+\w*%?)(?:\s*,\s*(-?[\d.]+\w*%?))?/.exec(move);
    if (shift && [shift[1], shift[2]].some((v) => v && !/%$/.test(v) && far(px(v, me.font))))
      hide("off_page", `transform: ${move.slice(0, 60)}`);
    if (/scale(?:x|y|3d)?\(\s*0?\.?0*\s*[,)]/.test(move)) hide("clipped", `transform: ${move.slice(0, 60)}`);
    const cut = /hidden|clip/.test(`${css.get("overflow") ?? ""} ${css.get("overflow-x") ?? ""} ${css.get("overflow-y") ?? ""}`);
    for (const k of cut ? ["width", "height", "max-width", "max-height"] : [])
      if (len(k) !== undefined && len(k) <= 1) hide("clipped", `${k}: ${css.get(k)} with the rest cut off`);
    if (out && /^rect\(\s*(0|1px|0px)[\s,]+(0|1px|0px)[\s,]+(0|1px|0px)[\s,]+(0|1px|0px)\s*\)$/.test(css.get("clip") ?? ""))
      hide("clipped", `clip: ${css.get("clip")}`);
    if (
      /^inset\(\s*(100|[5-9]\d)%\s*\)|^circle\(\s*0|^polygon\(\s*0(px|%)? 0(px|%)?\s*,\s*0(px|%)? 0(px|%)?\s*,\s*0(px|%)? 0/.test(
        css.get("clip-path") ?? "",
      )
    )
      hide("clipped", `clip-path: ${css.get("clip-path")}`);

    const kids = tag === "template" ? (n.content?.childNodes ?? []) : (n.childNodes ?? []),
      shut = tag === "details" && !attrs.has("open") && !me.off;
    if (BLOCK.has(tag) && !me.off) seen.push("\n");
    for (let i = kids.length - 1; i >= 0; i--)
      stack.push([
        kids[i],
        shut && kids[i].nodeName !== "summary" ? { ...me, off: { kind: "collapsed", why: "Inside a closed <details>", el: n, where } } : me,
      ]);
  }
  const text = seen
    .join("")
    .replace(/[ \t\u00a0]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return { found, seen: text, unsure: [...unsure].map(([what, times]) => ({ what, times })) };
}
