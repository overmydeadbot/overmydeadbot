// The eight kinds of boss, each caught in the act. 96 by 64, drawn like everything else.
import { box, C, cloud, meadow, person, picture, pim, raccoon, rect, room, tree } from "./art.mjs";

export const BW = 96, BH = 64;
const lamp = (g, x) => { rect(g, C.ink, x, 0, 1, 9); for (let i = 0; i < 4; i++) rect(g, C.ink, x - 2 - i * 2, 9 + i, 5 + i * 4, 1); rect(g, C.gold, x - 6, 13, 13, 1); };
const safe = (g, x, y) => { box(g, C.steel2, x, y, 24, 24); rect(g, C.steel, x + 2, y + 2, 20, 1); box(g, C.steel3, x + 7, y + 7, 10, 10); rect(g, C.gold, x + 11, y + 8, 2, 8); rect(g, C.gold, x + 8, y + 11, 8, 2); };

export const BOSSES = {
  // Hands up, eyes shut, and the money is leaving behind them
  "naive-optimist"(g, t) {
    meadow(g, BW, BH, 34, t, { calm: true });
    picture(g, "sun", 5, 4, 1);
    for (const [x, c, i] of [[42, C.red, 0], [51, C.you, 1], [59, C.pink, 2]]) { const y = 6 + i * 2 + (Math.floor(t / 500 + i) % 2); rect(g, C.ink, x + 3, y + 9, 1, 24 - y); rect(g, C.ink, x, y, 8, 9); rect(g, c, x + 1, y + 1, 6, 7); rect(g, C.white, x + 2, y + 2, 1, 2); }
    person(g, 48, 61, "Optimist", { t, arms: true });
    pim(g, 76, 61, { t, mood: "happy" });
    raccoon(g, 17, 61, { t, walk: true, dir: -1, carry: "money" });
  },
  // Three locks, no window, and somebody outside with your order
  "paranoid-boss"(g, t) {
    rect(g, C.night, 0, 0, BW, BH); room(g, 60, BH, 50, { wall: "#4A3F7A", trim: "#5B4D8C", ground: "#3C3260", line: "#2B2145" });
    rect(g, C.sky, 63, 0, 33, 50); cloud(g, 68, 8); rect(g, C.grass, 63, 50, 33, 14);
    rect(g, C.ink, 58, 0, 6, BH); rect(g, C.steel2, 59, 0, 3, BH); for (let i = 0; i < 3; i++) picture(g, "lock", 49, 12 + i * 12);
    lamp(g, 24);
    person(g, 26, 59, "Paranoid", { t });
    for (let i = 0; i < 5; i++) { rect(g, C.ink, 25 - i * 2, 24 + i * 2, 4 + i * 4, 2); rect(g, i % 2 ? C.steel : C.white, 26 - i * 2, 24 + i * 2, 2 + i * 4, 2); }
    rect(g, C.ink, 25, 21, 3, 4);
    pim(g, 80, 60, { t, mood: "sad", dir: -1 });
  },
  // Off to the beach. Pim has the crown, the keys and the card
  "reckless-delegator"(g, t) {
    rect(g, C.sky, 0, 0, BW, 30); picture(g, "sun", 74, 3, 2); rect(g, C.you, 0, 30, BW, 9); for (let i = 0; i < 9; i++) rect(g, C.sky2, (i * 13 + Math.floor(t / 400) * 2) % BW, 32 + (i % 3) * 2, 6, 1);
    rect(g, C.path, 0, 39, BW, 25); for (let i = 0; i < 20; i++) rect(g, C.path2, (i * 29) % BW, 42 + ((i * 7) % 20), 2, 1);
    rect(g, C.ink, 72, 22, 2, 36); for (let i = 0; i < 7; i++) rect(g, i % 2 ? C.paper : C.red, 60 + i * 4, 18 + Math.abs(3 - i), 4, 6);
    person(g, 78, 60, "Reckless", { t, dir: 1 });
    rect(g, C.ink, 74, 36, 13, 3); rect(g, C.ink, 76, 37, 4, 3); rect(g, C.ink, 82, 37, 4, 3);
    pim(g, 30, 61, { t, mood: "happy", hat: 4 }); picture(g, "key", 4, 40); picture(g, "card", 45, 40); picture(g, "money", 48, 52);
  },
  // One small shed, one very large magnifying glass
  micromanager(g, t) {
    room(g, BW, BH, 48); lamp(g, 30);
    picture(g, "clock", 78, 5, 1); picture(g, "list", 62, 5, 1);
    pim(g, 28, 61, { t, mood: "oops", dir: 1 });
    person(g, 70, 62, "Micro", { t, dir: -1 });
    rect(g, C.ink, 57, 47, 8, 3); rect(g, C.wood3, 57, 48, 8, 1);
    for (const [x, y, w, h] of [[39, 34, 14, 3], [39, 53, 14, 3], [36, 37, 3, 16], [53, 37, 3, 16]]) rect(g, C.ink, x, y, w, h);
    rect(g, "rgba(191,234,245,.75)", 39, 37, 14, 16); rect(g, C.white, 41, 39, 2, 6);
    rect(g, C.white, 42, 43, 8, 8); rect(g, C.ink, 46, 45, 4, 4);
  },
  // The sign is right there. They read it
  "risk-taker"(g, t) {
    rect(g, "#F7A072", 0, 0, BW, BH); rect(g, "#FBC78D", 0, 22, BW, 20); cloud(g, 58, 7); cloud(g, 76, 20);
    rect(g, C.wood3, 0, 46, 58, 18); rect(g, C.grass3, 0, 44, 60, 4); rect(g, C.grass, 0, 44, 58, 2); for (let i = 0; i < 6; i++) rect(g, C.dark, 6 + i * 9, 51 + (i % 3) * 4, 5, 2);
    rect(g, C.ink, 14, 28, 2, 17); box(g, C.gold, 5, 14, 20, 15); picture(g, "cancel", 10, 17);
    const j = Math.floor(t / 300) % 2; rect(g, C.wood, 46, 42, 32, 3); rect(g, C.ink, 46, 45, 32, 1);
    person(g, 70, 42 - j, "Risk", { t, arms: true });
    pim(g, 38, 45, { t, mood: "ask" });
    for (let i = 0; i < 3; i++) rect(g, C.white, 84 + i * 3, 48 + i * 5, 6, 1);
  },
  // A map, some pins, and a lunch
  strategist(g, t) {
    room(g, BW, BH, 46, { wall: "#CFE3E6", trim: "#A9C9CE" });
    box(g, C.paper, 26, 5, 44, 27); rect(g, C.grass, 29, 8, 18, 12); rect(g, C.you, 47, 17, 20, 12); for (let i = 0; i < 7; i++) rect(g, C.red, 33 + i * 4, 12 + (i % 3) * 4, 2, 1);
    for (const [x, y, c] of [[34, 10, C.red], [48, 14, C.gold], [61, 21, C.teal]]) { rect(g, C.ink, x, y, 4, 4); rect(g, c, x + 1, y + 1, 2, 2); }
    person(g, 16, 61, "Strategist", { t });
    pim(g, 80, 61, { t, mood: "happy", dir: -1 });
    box(g, C.wood, 32, 50, 32, 4); rect(g, C.ink, 35, 54, 2, 9); rect(g, C.ink, 59, 54, 2, 9); rect(g, C.ink, 38, 46, 12, 4); rect(g, C.gold, 39, 47, 10, 1); rect(g, C.green, 39, 48, 10, 1); rect(g, C.ink, 54, 43, 5, 7); rect(g, C.red, 55, 45, 3, 4);
  },
  // Nobody is getting past that shield
  guardian(g, t) {
    room(g, BW, BH, 48, { wall: "#D9CDEF", trim: "#BBAADF" });
    safe(g, 66, 34); picture(g, "card", 72, 23); picture(g, "eye", 60, 24);
    person(g, 48, 61, "Guardian", { t, dir: -1 });
    rect(g, C.ink, 29, 36, 17, 14); for (let i = 0; i < 8; i++) rect(g, C.ink, 29 + i, 50 + i, 17 - i * 2, 1);
    rect(g, C.you, 30, 37, 15, 13); for (let i = 0; i < 6; i++) rect(g, C.you, 31 + i, 50 + i, 13 - i * 2, 1);
    picture(g, "star", 33, 39);
    raccoon(g, 13, 61, { t, dir: 1 });
    pim(g, 80, 34, { t, mood: "happy", dir: -1 });
  },
  // Pim on their shoulder, and nobody knows how
  "ai-whisperer"(g, t) {
    rect(g, C.night, 0, 0, BW, BH); for (let i = 0; i < 26; i++) if ((Math.floor(t / 600) + i) % 6) rect(g, i % 4 ? "#8C7FC0" : C.gold, (i * 37) % BW, (i * 23) % 44, 1, 1);
    rect(g, "#3C3260", 0, 50, BW, 14); rect(g, "#4A3F7A", 0, 50, BW, 1); tree(g, 9, 54); tree(g, 88, 53);
    for (let r = 0; r < 3; r++) for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283 + r, d = 25 + r * 5; rect(g, [C.gold, C.teal, C.pink][r], 48 + Math.cos(a) * d, 32 + Math.sin(a) * d * 0.8, 1, 1); }
    person(g, 48, 62, "Whisperer", { t });
    pim(g, 48, 34, { t, mood: "happy" });
  },
};
/** Draw one into a canvas, at its own small size. The page makes it bigger. */
export function boss(canvas, id, t = 900) {
  canvas.width = BW; canvas.height = BH;
  BOSSES[id]?.(canvas.getContext("2d"), t);
}
