// Paste the address of a job on a line of its own in WordPress, and the job is on the page. No plugin and no code to copy.
// WordPress looks in the page's head for one link, opens the small file it points at, and makes the frame itself (oEmbed).
// It's all plain files: WordPress adds its questions to the address, and a file doesn't mind.
import { GAME, SITE, SIZES } from "./embed-code.mjs";
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

/** The line in the head of /play/<id>/, or nothing for a page that isn't one job. */
export function oembedTag(path, ids) {
  const id = path.match(/^play\/([a-z0-9-]+)\/$/)?.[1];
  return ids.includes(id) ? `\n<link rel="alternate" type="application/json+oembed" href="${SITE}/embed/oembed/${id}.json">` : "";
}
/** The file. Only plain attributes, because WordPress takes the others out and puts its own sandbox on. */
export function oembedFile({ id, title, picture }) {
  const { w, h } = SIZES.normal, name = `${title} | ${GAME}`;
  return `${JSON.stringify({ version: "1.0", type: "rich", provider_name: "Over My Dead Bot", provider_url: `${SITE}/`, title: name, width: w, height: h,
    html: `<iframe src="${SITE}/embed/${id}/" title="${esc(name)}" width="100%" height="${h}" frameborder="0"></iframe>`,
    thumbnail_url: `${SITE}${picture}`, thumbnail_width: 1200, thumbnail_height: 630 }, null, 1)}\n`;
}
