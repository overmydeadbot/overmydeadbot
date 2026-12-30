#!/usr/bin/env node
// Writes sitemap.xml from what's really in the built folder, so a page anyone adds is in it by itself.
//   node academy/learn/sitemap.mjs <folder>             write it again
//   node academy/learn/sitemap.mjs <folder> --robots    and a robots.txt that says where it is
// A page is in it when it names its own address as the canonical one and doesn't ask to stay out of search.
// Dares, short links and embeds do ask. A result page points at its job, and the plain result page is only for the player.
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join, sep } from "node:path";
import { fileURLToPath } from "node:url";

export const ROBOTS = (site) => `# Everything here may be read. Pages that belong to one person say noindex themselves,\n# and a crawler has to be able to open them to see that.\nUser-agent: *\nAllow: /\n\nSitemap: ${site}/sitemap.xml\n`;

/** The addresses that belong in search, in order. */
export function pagesIn(out, site) {
  return readdirSync(out, { recursive: true }).filter((f) => f === "index.html" || f.endsWith(`${sep}index.html`)).flatMap((f) => {
    const head = readFileSync(join(out, f), "utf8").split(/<\/head>/i)[0], at = f.slice(0, -"index.html".length).split(sep).join("/");
    const tag = (re) => head.match(/<(?:meta|link)\b[^>]*>/gi)?.find((t) => re.test(t)), of = (t, k) => t?.match(new RegExp(`\\b${k}=["']([^"']*)`, "i"))?.[1] ?? "";
    if (/noindex|none/i.test(of(tag(/name=["']robots["']/i), "content")) || at.endsWith("done/")) return [];
    return of(tag(/rel=["']canonical["']/i), "href") === `${site}/${at}` ? [`${site}/${at}`] : [];
  }).sort();
}
export function sitemap(out, site) {
  const all = pagesIn(out, site);
  writeFileSync(join(out, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${all.map((u) => `<url><loc>${u.replaceAll("&", "&amp;")}</loc></url>`).join("\n")}\n</urlset>\n`);
  return all.length;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const site = "https://overmydeadbot.com", out = process.argv[2];
  if (!out) console.error("Say where: node academy/learn/sitemap.mjs <folder>"), process.exit(2);
  console.log(`${sitemap(out, site)} pages in ${join(out, "sitemap.xml")}`);
  if (process.argv.includes("--robots")) writeFileSync(join(out, "robots.txt"), ROBOTS(site)), console.log(`and ${join(out, "robots.txt")}`);
}
