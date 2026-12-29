import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../../academy/web/game.css", import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const stage = readFileSync(new URL("../../academy/web/stage.mjs", import.meta.url), "utf8");

test("no page style paints over the street", () => {
  const layers = [...stage.matchAll(/this\.\w+\.className = "(\w+)"/g)].map((m) => m[1]);
  assert.deepEqual(layers, ["back", "layer", "front"]);
  for (const [, sel] of css.matchAll(/([^{}]+)\{/g)) for (const one of sel.split(",")) {
    const s = one.trim();
    if (/^\.layer(?![\w-])/.test(s)) continue; // the street's own rules for its own layer
    if (layers.some((l) => new RegExp(`(^|\\s)\\.${l}(?![\\w-])`).test(s))) assert.match(s, /^\.(stage|public)\b/, `${s} would reach the game's own canvases`);
  }
});
