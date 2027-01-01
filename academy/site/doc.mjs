// Takes a part of docs/*.md as it stands and makes it HTML, so a page on the site can't say less than the docs do.
import { readFileSync } from "node:fs";
import { REPO } from "./chrome.mjs";
const docs = new URL("../../docs/", import.meta.url);
export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const read = (file) => readFileSync(new URL(file, docs), "utf8");
const to = (file, href) => (/^https?:/.test(href) ? href : href.startsWith("#") ? `${REPO}/blob/main/docs/${file}${href}` : `${REPO}/blob/main/${new URL(href, "http://x/docs/").pathname.slice(1)}${new URL(href, "http://x/docs/").hash}`);
const words = (file, s) => esc(s).replace(/`([^`]+)`/g, "<code>$1</code>").replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, t, l) => `<a href="${to(file, l)}">${t}</a>`).replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>");

/** Everything under one heading, up to the next one. It stops the build when the heading is gone. */
export function under(file, heading) {
  const text = read(file), i = text.indexOf(`\n${heading}\n`);
  if (i < 0) throw new Error(`docs/${file} has no "${heading}" any more, and a page on the site shows it`);
  return text.slice(i + heading.length + 2).split(/\n#{1,6} /)[0].trim();
}
/** Paragraphs and lists. `from` starts after a line, for when only the end is wanted. */
export function part(file, heading, from = "") {
  let text = under(file, heading);
  if (from) { const i = text.indexOf(from); if (i < 0) throw new Error(`docs/${file} doesn't say "${from}" under "${heading}" any more`); text = text.slice(i + from.length).trim(); }
  return text.split(/\n{2,}/).map((b) => (b.startsWith("- ") ? `<ul>${b.split("\n").map((l) => `<li>${words(file, l.slice(2))}</li>`).join("")}</ul>` : `<p>${words(file, b.replaceAll("\n", " "))}</p>`)).join("\n");
}
/** The one paragraph that starts like this. */
export function paragraph(file, start) {
  const p = read(file).split(/\n{2,}/).find((b) => b.startsWith(start));
  if (!p) throw new Error(`docs/${file} has no paragraph that starts "${start}" any more`);
  return words(file, p.replaceAll("\n", " "));
}
/** The rows of the table under a heading, without the top. */
export const rows = (file, heading) => under(file, heading).split("\n").filter((l) => l.startsWith("|")).slice(2).map((l) => l.slice(1, -1).split("|").map((c) => words(file, c.trim())));
