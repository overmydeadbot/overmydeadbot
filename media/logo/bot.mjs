// Over My Dead Bot's logo. The same drawing greets you in the terminal (src/bot.ts), and a test keeps the two alike.
//   node media/logo/bot.mjs       writes bot.svg (no background) and bot-512.png (a square, for profile pictures)
import { writeFileSync } from "node:fs";
import { png } from "./make.mjs";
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
  const size = 512, k = 30, left = (size - 13 * k) / 2, top = (size - 11 * k) / 2;
  writeFileSync(here + "bot-512.png", png(size, size, (x, y) => INK[BOT[Math.floor((y - top) / k)]?.[Math.floor((x - left) / k)]] ?? GROUND));
}
