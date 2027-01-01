// The menu and the footer of every page outside the game. One place, so a new page can't end up with its own.
// The styles are in chrome.css, and every name in there starts with omdb- so it fits next to any other stylesheet.
export const REPO = "https://github.com/overmydeadbot/overmydeadbot";
const MENU = [["Test", "/test/"], ["Guard", "/guard/"], ["Integrations", "/integrations/"], ["Academy", "/academy/"]];
const MAP = [
  ["Tools", ["Test", "/test/"], ["Guard", "/guard/"], ["Integrations", "/integrations/"], ["Badge for your README", "/badges/"]],
  ["Learn", ["The game", "/play/"], ["Academy", "/academy/"], ["Questions people ask", "/learn/"]],
  ["Use it with people", ["For teachers", "/teach/"], ["Put it on your site", "/embed/"]],
  ["Who makes it", ["Sam B Studio", "https://sambstudio.com"], ["GitHub", REPO], ["npm", "https://www.npmjs.com/package/overmydeadbot"], ["Tell me what got in the way", `${REPO}/issues/new?template=feedback.yml`]],
];
/** `at` is the page's own address, so the menu can show where you are. */
export const bar = (at = "") => `<header class="omdb-bar"><div><a class="omdb-home" href="/"><img src="/bot.svg" alt="" width="39" height="33"><span>over my dead bot</span></a><nav aria-label="Site">${MENU.map(([n, h]) => `<a href="${h}"${at.startsWith(h.slice(1)) ? ' aria-current="page"' : ""}>${n}</a>`).join("")}<a class="omdb-play" href="/play/">Play</a></nav></div></header>`;
export const map = `<nav class="omdb-map" aria-label="Everything">${MAP.map(([h, ...links]) => `<div><h3>${h}</h3>${links.map(([n, l]) => `<a href="${l}">${n}</a>`).join("")}</div>`).join("")}</nav>`;
export const foot = `<footer class="omdb-foot"><div><p class="omdb-sign"><img src="/bot.svg" alt="" width="78" height="66"><strong>Your bot. Your say.</strong><span>Free and open source, MIT licensed.</span></p>${map}</div></footer>`;
