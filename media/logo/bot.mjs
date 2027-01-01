// Over My Dead Bot's logo. The same drawing greets you in the terminal (src/bot.ts), and a test keeps the two alike.
//   node media/logo/bot.mjs       writes bot.svg (no background), bot-512.png (a square, for profile pictures) and the
//                                 website's tab icon: icon.svg, favicon.ico, apple-touch-icon.png
// When the icon changes, raise ICON in academy/web/build.mjs too. Browsers keep an old one for weeks otherwise.
import { writeFileSync } from "node:fs";
import { ico, png } from "./make.mjs";
export const BOT = [
  "oo...........",
  ".#...........",
  "#############",
  "#############",
  "##x#x###x#x##",
  "###x#####x###",
  "##x#x###x#x##",
  "#############",
  "####xxxxx####",
  "######ooo####",
  "......ooo....",
];
export const INK = { "#": "#FFCE4A", x: "#14141A", o: "#FF6B6B" }, GROUND = "#14141A";
export const rects = () => BOT.flatMap((row, y) => { const out = []; for (let x = 0; x < row.length; ) { const c = row[x]; let n = 1; while (row[x + n] === c) n++; if (c !== ".") out.push(`<rect x="${x}" y="${y}" width="${n}" height="1" fill="${INK[c]}"/>`); x += n; } return out; }).join("");
if (process.argv[1]?.endsWith("bot.mjs")) {
  const here = new URL(".", import.meta.url).pathname.replaceAll("%20", " ");
  writeFileSync(here + "bot.svg", `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 13 11" shape-rendering="crispEdges" role="img" aria-label="Over My Dead Bot">${rects()}</svg>\n`);
  const at = (k, left, top, ground) => (x, y) => INK[BOT[Math.floor((y - top) / k)]?.[Math.floor((x - left) / k)]] ?? ground;
  const square = (size, k) => png(size, size, at(k, (size - 13 * k) / 2, (size - 11 * k) / 2, GROUND));
  writeFileSync(here + "bot-512.png", square(512, 30));
  // A tab gives it 16 dots. The bot is 13 wide, so each of its squares gets a whole dot and nothing blurs. No background: yellow shows on light and dark tabs.
  writeFileSync(here + "icon.svg", `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" shape-rendering="crispEdges" role="img" aria-label="Over My Dead Bot"><g transform="translate(1 2)">${rects()}</g></svg>\n`);
  writeFileSync(here + "favicon.ico", ico([1, 2, 3].map((k) => [16 * k, png(16 * k, 16 * k, at(k, k, 2 * k))])));
  writeFileSync(here + "apple-touch-icon.png", square(180, 10)); // a phone rounds the corners and fills see-through parts with black
}
