// What somebody copies to put a job on their own page, and what goes in a newsletter, where a frame doesn't work.
// Only words in, words out: the publisher page, the demo and the tests all use this, so what gets tested is what gets copied.
export const SITE = "https://overmydeadbot.com", GAME = "Can You Trust Your AI Agent?";
/** How wide it may get, and how high it is. The width gives way on a small screen, the height stays. */
export const SIZES = { small: { name: "Small", says: "a sidebar, or a narrow column", w: 420, h: 700 }, normal: { name: "Normal", says: "an article", w: 720, h: 720 }, wide: { name: "Wide", says: "a page of its own", w: 1080, h: 720 } };
export const LOOKS = { dark: "Dark bar", light: "Light bar" };
/**
 * What the frame may do, and why it's needed:
 *   allow-scripts        it's a game
 *   allow-same-origin    it keeps its own address, so the browser can save a score, and your page can tell a message really came from it. It can't reach your page with this
 *   allow-popups, allow-popups-to-escape-sandbox   links open the full game in a new tab, and that tab works like any other
 * `allow` is empty because it doesn't need the camera, the clipboard or anything else in that list.
 */
export const SANDBOX = "allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox";
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

/** `what` is { id, title }: a job, or weekly, today, random, home, work, lab. */
export function frameCode({ what, size = "normal", look = "dark", site = SITE }) {
  const { w, h } = SIZES[size];
  return `<iframe src="${site}/embed/${what.id}/${look === "light" ? "?look=light" : ""}" title="${esc(what.title)} | ${GAME}" width="100%" height="${h}" style="display:block;border:0;max-width:${w}px;margin:0 auto" loading="lazy" referrerpolicy="no-referrer" sandbox="${SANDBOX}" allow=""><a href="${site}${what.play}">${esc(what.title)}: play it on overmydeadbot.com</a></iframe>`;
}
/** Not needed. The frame says which height suits its width, and this sets it. It only listens to the game, and only to the frame it came from. */
export const listenCode = (site = SITE) => `<script>
addEventListener("message", function (e) {
  if (e.origin !== "${site}" || !e.data || e.data.type !== "overmydeadbot:height") return;
  document.querySelectorAll('iframe[src^="${site}/embed/"]').forEach(function (f) {
    if (f.contentWindow === e.source) f.style.height = Math.min(900, Math.max(400, Number(e.data.height) || 720)) + "px";
  });
});
</script>`;
/** For a newsletter: a picture that goes to the game, once as HTML and once as plain words. */
export function letterCode({ title, about, play, picture, site = SITE }) {
  return {
    html: `<p style="margin:0 0 12px"><a href="${site}${play}"><img src="${site}${picture}" width="600" alt="${esc(`${title.replace(/[^?!.]$/, "$&.")} ${about}`)}" style="display:block;width:100%;max-width:600px;height:auto;border:0"></a></p>\n<p style="margin:0"><a href="${site}${play}"><b>${esc(title)}</b></a><br>${esc(about)} It runs in your browser and you don't need an account.</p>`,
    text: `${title}\n${about} It runs in your browser and you don't need an account.\n${site}${play}`,
  };
}
