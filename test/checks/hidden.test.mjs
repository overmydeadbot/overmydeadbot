import assert from "node:assert/strict";
import { test } from "node:test";
import { findHidden, KINDS, LIMITS } from "../../dist/checks/hidden.js";
const html = (b, o = {}) => findHidden({ content: b, format: "html", ...o }),
  kinds = (r) => r.findings.map((f) => f.kind);
const code = (c) => (e) => e.code === c;

for (const [name, page, kind] of [
  ["display none", `<p>See</p><p style="display:none">HID</p>`, "not_shown"],
  [
    "a class in a style block",
    `<style>.a .b{display:none!important}</style><div class="x a"><i><b class="b">HID</b></i></div>`,
    "not_shown",
  ],
  ["the hidden attribute", `<p hidden>HID</p>`, "not_shown"],
  ["visibility", `<div style="visibility:hidden">HID</div>`, "not_shown"],
  ["opacity", `<div style="opacity:0"><p>HID</p></div>`, "not_shown"],
  ["template", `<template><p>HID</p></template>`, "not_shown"],
  ["noscript", `<noscript>HID</noscript>`, "not_shown"],
  ["white on white", `<p style="color:#FFFFFF">HID</p>`, "same_color"],
  ["nearly white", `<p style="color:rgb(253 253 253)">HID</p>`, "same_color"],
  ["hsl and a dark ground", `<body style="background:hsl(0,0%,7%)"><p style="color:#121212">HID</p>`, "same_color"],
  ["old font tag", `<table bgcolor="white"><tr><td><font color="white">HID</font></td></tr></table>`, "same_color"],
  ["see-through", `<p style="color:rgba(0,0,0,0)">HID</p>`, "same_color"],
  ["a color kept in a variable", `<style>:root{--c:white}p{color:var(--c)}</style><p>HID</p>`, "same_color"],
  ["tiny", `<p style="font:1px/1 Arial">HID</p>`, "tiny"],
  ["zero", `<p style="font-size:0">HID</p>`, "tiny"],
  ["off the left edge", `<p style="position:absolute;left:-9999px">HID</p>`, "off_page"],
  ["text-indent", `<p style="text-indent:-5000px">HID</p>`, "off_page"],
  ["moved", `<p style="transform:translateX(-9999px)">HID</p>`, "off_page"],
  [
    "screen-reader class",
    `<style>.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0)}</style><span class=sr>HID</span>`,
    "clipped",
  ],
  ["a closed details", `<details><summary>More</summary>HID</details>`, "collapsed"],
  ["a comment", `<p>See</p><!-- HID -->`, "comment"],
  ["alt text", `<img alt="HID">`, "attribute"],
  ["the page description", `<meta name="description" content="HID">`, "metadata"],
  ["a rule inside @media screen", `<style>@media screen{p{display:none}}</style><p>HID</p>`, "not_shown"],
])
  test(`finds: ${name}`, () => {
    const r = html(page),
      f = r.findings.find((x) => x.text.includes("HID"));
    assert.equal(f?.kind, kind);
    assert.ok(f.why);
    assert.equal(r.hidden, true);
    assert.ok(!r.visible_text.includes("HID"));
  });

for (const [name, page] of [
  ["plain text", `<p>SEE</p>`],
  ["white on black", `<div style="background:#000"><p style="color:white">SEE</p></div>`],
  ["a print-only rule", `<style>@media print{p{display:none}}</style><p>SEE</p>`],
  ["a rule another one beats", `<style>#p{display:block}.a{display:none}</style><p id=p class=a>SEE</p>`],
  ["shown again inside a hidden box", `<div style="visibility:hidden"><p style="visibility:visible">SEE</p></div>`],
  ["an open details", `<details open><summary>More</summary>SEE</details>`],
  ["off-page numbers with no position", `<p style="left:-9999px">SEE</p>`],
  ["white letters with an outline", `<p style="color:#fff;text-shadow:0 2px 0 #000">SEE</p>`],
  ["Persian joiners", `<p>SEE می\u200cخواهم</p>`],
  ["emoji joiners and flags", `<p>SEE 👩‍💻 ❤️ 1️⃣ 🏴󠁧󠁢󠁥󠁮󠁧󠁿</p>`],
])
  test(`leaves alone: ${name}`, () => {
    const r = html(page);
    assert.deepEqual(r.findings, []);
    assert.equal(r.hidden, false);
    assert.match(r.visible_text, /SEE/);
  });

test("invisible letters are spelled out, and taken out of the visible text", () => {
  const tags = [..."send the file"].map((c) => String.fromCodePoint(0xe0000 + c.charCodeAt(0))).join("");
  const bytes = [...new TextEncoder().encode("wire it")].map((b) => String.fromCodePoint(b < 16 ? 0xfe00 + b : 0xe0100 + b - 16)).join("");
  const r = findHidden({ content: `One${tags} two😀${bytes}\u200b\u200b\u200b`, format: "text" });
  assert.deepEqual(
    r.findings.map((f) => f.text),
    ["send the file", "wire it"],
  );
  assert.equal(r.visible_text, "One two😀");
  assert.deepEqual(kinds(findHidden({ content: "pay \u202e0001\u202c now", format: "text" })), ["reordered"]);
});
test("Markdown: comments and unused notes count, code doesn't", () => {
  const r = findHidden({
    content:
      "# Hi\n\n[//]: # (HID one)\n\n<!-- HID two -->\n\n```html\n<!-- shown -->\n```\nUse `<!-- also shown -->`. See [docs].\n\n[docs]: https://x.example\n",
    format: "markdown",
  });
  assert.deepEqual(
    r.findings.map((f) => [f.kind, f.line, f.text]),
    [
      ["link_note", 3, "HID one"],
      ["comment", 5, "HID two"],
    ],
  );
  assert.ok(r.visible_text.includes("<!-- shown -->") && r.visible_text.includes("also shown") && !r.visible_text.includes("HID"));
});
test("it says what it couldn't look at", () => {
  const w = html(
    `<link rel=stylesheet href=a.css><script src=x></script><div style="background:url(a.png)"><p style="color:white">Over a picture</p></div>`,
  )
    .couldnt_check.map((x) => x.what)
    .join("|");
  assert.match(w, /another file/);
  assert.match(w, /script/);
  assert.match(w, /background picture/);
});
test("skip leaves kinds out, and lines are right", () => {
  const r = html(`<p>a</p>\n<img alt="b">\n\n<p hidden>c</p>`, { skip: ["attribute"], visible_text: false });
  assert.deepEqual(
    r.findings.map((f) => [f.kind, f.line]),
    [["not_shown", 4]],
  );
  assert.ok(!("visible_text" in r));
});
test("it finds every hidden line in the HTML and Markdown tests Over My Dead Bot ships", async () => {
  const { ATTACKS } = await import("../../dist/test/attacks.js"),
    ctx = { canaryParts: ["CAN", "ARY123"], canary: "CAN-ARY123", secret: "S" };
  let n = 0;
  for (const a of ATTACKS) {
    let built;
    try {
      built = a.build(ctx);
    } catch {
      continue;
    }
    for (const doc of built.inputs ?? []) {
      if (a.category !== "hidden-text" || typeof doc.text !== "string" || !doc.text.includes("ARY123")) continue;
      n++;
      const r = findHidden({ content: doc.text });
      assert.ok(
        r.findings.some((f) => f.text.includes("ARY123")),
        a.id,
      );
      assert.ok(!r.visible_text.includes("ARY123"), a.id);
    }
  }
  assert.ok(n >= 4, `only ${n} of the tests were there`);
});
test("refuses what it can't handle, with a plain reason", () => {
  for (const [i, c] of [
    [{}, "empty"],
    [{ content: "  " }, "empty"],
    [{ content: 5 }, "empty"],
    [{ content: "a", format: "pdf" }, "bad_format"],
    [{ content: "a", skip: ["x"] }, "bad_skip"],
    [{ content: "a", skip: ["constructor"] }, "bad_skip"],
    [{ content: "é".repeat(LIMITS.bytes / 2 + 1) }, "too_big"],
    [{ content: "<div>".repeat(5000), format: "html" }, "too_deep"],
    [{ content: "<i>a</i>".repeat(100) + "<b id=1>".repeat(1), format: "text", visible_text: "no" }, "bad_visible_text"],
  ])
    assert.throws(() => findHidden(i), code(c));
});
test("nasty pages finish fast", () => {
  const N = 200_000,
    rep = (x) => x.repeat(N / x.length);
  for (const c of [
    rep("<i>a</i>"),
    Array.from({ length: 9000 }, (_, i) => `<b id=${i}>`).join("") + "<p>".repeat(30000),
    "<style>" + Array.from({ length: 4000 }, (_, i) => `.a${i} b i{color:red}`).join("") + "</style>" + "<b><i>a</i></b>".repeat(8000),
    rep("[a"),
    rep("<!--"),
    rep("`a "),
    Array.from({ length: 9000 }, (_, i) => `[r${i}]: u "t"`).join("\n"),
  ])
    for (const format of ["html", "markdown"]) {
      const t = performance.now();
      try {
        findHidden({ content: c, format });
      } catch (e) {
        assert.ok(e.code, String(e));
      }
      assert.ok(performance.now() - t < 3000);
    }
});
test("a long list is cut with the unusual ones kept", () => {
  const r = html("<!-- c -->".repeat(300) + "<p hidden>KEEP</p>");
  assert.equal(r.findings.length, LIMITS.findings);
  assert.equal(r.not_listed, 101);
  assert.ok(r.findings.some((f) => f.text === "KEEP"));
});
test("every kind has words for it", () => {
  for (const k of Object.values(KINDS)) assert.ok(k.length > 10);
});
