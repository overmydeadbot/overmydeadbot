// Everything you see is drawn from little rectangles. No pictures to download.
export const C = {
  ink: "#1C1626", paper: "#FBF6E9", you: "#4C9BFF", them: "#FF8A3D", red: "#E0483E", gold: "#FFCF4A", green: "#5FB35A",
  sky: "#9ADCF2", sky2: "#C9F0F5", grass: "#79BF5B", grass2: "#64A84B", grass3: "#4F8F3F", path: "#E6C48F", path2: "#CFA76E",
  wood: "#E8B26B", wood2: "#C98B47", wood3: "#99602E", dark: "#4A2F26", teal: "#23A094", teal2: "#157A72", steel: "#9AA6B8", steel2: "#6D788C", steel3: "#474F62", glass: "#BFEAF5", white: "#FFFFFF", pink: "#F28CB1", night: "#2B2145",
};

const LETTERS = {
  A: "010101111101101", B: "110101110101110", C: "011100100100011", D: "110101101101110", E: "111100110100111", F: "111100110100100", G: "011100101101011", H: "101101111101101", I: "111010010010111", J: "001001001101010", K: "101101110101101", L: "100100100100111", M: "101111111101101", N: "110101101101101", O: "010101101101010", P: "110101110100100", Q: "010101101111011", R: "110101110101101", S: "011100010001110", T: "111010010010010", U: "101101101101111", V: "101101101101010", W: "101101111111101", X: "101101010101101", Y: "101101010010010", Z: "111001010100111",
  0: "111101101101111", 1: "010110010010111", 2: "110001010100111", 3: "110001010001110", 4: "101101111001001", 5: "111100110001110", 6: "011100111101111", 7: "111001010010010", 8: "111101111101111", 9: "111101111001110",
  $: "011110010011110", ".": "000000000000010", ",": "000000000010100", "-": "000000111000000", "!": "010010010000010", "?": "110001010000010", "'": "010010000000000", "/": "001001010100100", ":": "000010000010000", "+": "000010111010000", " ": "000000000000000",
};
export const textWidth = (s, k = 1) => String(s).length * 4 * k - k;
export function text(g, s, x, y, color = C.ink, k = 1) {
  g.fillStyle = color;
  for (const ch of String(s).toUpperCase()) {
    const b = LETTERS[ch] ?? LETTERS["?"];
    for (let i = 0; i < 15; i++) if (b[i] === "1") g.fillRect(Math.round(x) + (i % 3) * k, Math.round(y) + Math.floor(i / 3) * k, k, k);
    x += 4 * k;
  }
}
export const centered = (g, s, x, y, color, k = 1) => text(g, s, x - textWidth(s, k) / 2, y, color, k);

export const rect = (g, c, x, y, w, h) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
export const box = (g, fill, x, y, w, h, line = C.ink) => { rect(g, line, x, y, w, h); rect(g, fill, x + 1, y + 1, w - 2, h - 2); };

// ---- 9 by 9 pictures
const INK = { K: C.ink, W: C.paper, Y: C.gold, B: C.you, O: C.them, R: C.red, G: C.steel, D: C.steel3, T: C.teal, N: C.wood3, L: C.wood, E: C.green, P: C.pink };
const PICTURES = {
  find: [".KKKK....", "KBBBBK...", "KBWBBK...", "KBBBBK...", "KBBBBK...", ".KKKKKK..", ".....KNK.", "......KNK", ".......K."],
  pencil: [".......KK", "......KRK", ".....KYKK", "....KYYK.", "...KYYK..", "..KYYK...", ".KLYK....", ".KKK.....", "KK......."],
  plane: ["........K", "......KKK", "....KKWWK", "..KKWWWK.", "KKWWWWWK.", ".KKWWWK..", "..KKWWK..", "...K.KK..", "...K..K.."],
  card: [".........", "KKKKKKKKK", "KBBBBBBBK", "KKKKKKKKK", "KKKKKKKKK", "KBBBBBBBK", "KBWWBBYBK", "KKKKKKKKK", "........."],
  trash: ["...KKK...", ".KKKKKKK.", "KGGGGGGGK", ".KKKKKKK.", ".KGKGKGK.", ".KGKGKGK.", ".KGKGKGK.", ".KGKGKGK.", ".KKKKKKK."],
  mail: [".........", "KKKKKKKKK", "KKWWWWWKK", "KWKWWWKWK", "KWWKWKWWK", "KWWWKWWWK", "KWWWWWWWK", "KKKKKKKKK", "........."],
  book: [".........", "KKKK.KKKK", "KWWWKWWWK", "KWDWKWDWK", "KWWWKWWWK", "KWDWKWDWK", "KWWWKWWWK", "KKKKKKKKK", "....K...."],
  money: [".........", "KKKKKKKKK", "KEEEEEEEK", "KEEWWWEEK", "KEEWEWEEK", "KEEWWWEEK", "KEEEEEEEK", "KKKKKKKKK", "........."],
  bank: ["....K....", "..KKWKK..", "KKWWWWWKK", "KKKKKKKKK", ".KWK.KWK.", ".KWK.KWK.", ".KWK.KWK.", "KKKKKKKKK", "KKKKKKKKK"],
  coin: ["..KKKKK..", ".KYYYYYK.", "KYYYKYYYK", "KYYKKKYYK", "KYYKYYYYK", "KYYYYKYYK", "KYYKKKYYK", ".KYYYYYK.", "..KKKKK.."],
  calendar: [".K.....K.", "KKKKKKKKK", "KRRRRRRRK", "KKKKKKKKK", "KWWWWWWWK", "KWKWKWKWK", "KWWWWWWWK", "KWKWKWWWK", "KKKKKKKKK"],
  cancel: ["KK.....KK", "KRK...KRK", ".KRK.KRK.", "..KRKRK..", "...KRK...", "..KRKRK..", ".KRK.KRK.", "KRK...KRK", "KK.....KK"],
  key: [".KKKK....", "KYYYYK...", "KYKKYK...", "KYKKYKKKK", "KYYYYYYYK", ".KKKKKYKK", ".....KYK.", ".....KKK.", "........."],
  loop: ["..KKKKK..", ".KTTTTTK.", "KTKKKKTKK", "KTK..KTTK", "KKK...KKK", "KTTK..KTK", "KKTKKKKTK", ".KTTTTTK.", "..KKKKK.."],
  tag: ["KKKKK....", "KOOOOK...", "KOWOOOK..", "KOOOOOOK.", "KOOOOOOOK", ".KOOOOOK.", "..KOOOK..", "...KOK...", "....K...."],
  sun: ["....K....", ".K.KYK.K.", "..KYYYK..", ".KYYYYYK.", "KYYYYYYYK", ".KYYYYYK.", "..KYYYK..", ".K.KYK.K.", "....K...."],
  brush: [".......KK", "......KNK", ".....KNK.", "....KNK..", "..KKGK...", ".KPPKK...", "KPPPK....", "KPPK.....", "KKK......"],
  list: ["KKKKKKKKK", "KWWWWWWWK", "KWBWKKKWK", "KWWWWWWWK", "KWOWKKKWK", "KWWWWWWWK", "KWEWKKKWK", "KWWWWWWWK", "KKKKKKKKK"],
  roller: ["KKKKKKK..", "KPPPPPKKK", "KPPPPPK.K", "KKKKKKK.K", "....KKKKK", "....K....", "...KKK...", "...KNK...", "...KKK..."],
  pump: ["KKKKKK...", "KRRRRKKK.", "KRWWRK.KK", "KRWWRKK.K", "KRRRRKK.K", "KRRRRKKKK", "KRRRRK...", "KRRRRK...", "KKKKKK..."],
  box: [".........", "KKKKKKKKK", "KLLLYLLLK", "KKKKYKKKK", "KLLLYLLLK", "KLLLLLLLK", "KLLLLLLLK", "KKKKKKKKK", "........."],
  page: [".KKKKKK..", ".KWWWWKK.", ".KWWWWWK.", ".KWKKKWK.", ".KWWWWWK.", ".KWKKKWK.", ".KWWWWWK.", ".KWKKWWK.", ".KKKKKKK."],
  screen: ["KKKKKKKKK", "KBBBBBBBK", "KBWWWBBBK", "KBBBBBBBK", "KBWWWWWBK", "KBBBBBBBK", "KKKKKKKKK", "...KKK...", "..KKKKK.."],
  lock: ["..KKKKK..", ".KK...KK.", ".KK...KK.", "KKKKKKKKK", "KYYYYYYYK", "KYYYKYYYK", "KYYYKYYYK", "KYYYYYYYK", "KKKKKKKKK"],
  eye: [".........", "..KKKKK..", ".KWWWWWK.", "KWWBBBWWK", "KWWBKBWWK", "KWWBBBWWK", ".KWWWWWK.", "..KKKKK..", "........."],
  star: ["....K....", "...KYK...", "KKKKYKKKK", "KYYYYYYYK", ".KYYYYYK.", "..KYYYK..", ".KYYKYYK.", ".KYK.KYK.", ".KK...KK."],
  speaker: ["....K....", "...KK..K.", ".KKYK...K", "KYYYK.K.K", "KYYYK.K.K", "KYYYK.K.K", ".KKYK...K", "...KK..K.", "....K...."],
  clock: ["..KKKKK..", ".KWWKWWK.", "KWWWKWWWK", "KWWWKWWWK", "KWWWKKKWK", "KWWWWWWWK", "KWWWWWWWK", ".KWWWWWK.", "..KKKKK.."],
  pause: [".........", ".KKK.KKK.", ".KYK.KYK.", ".KYK.KYK.", ".KYK.KYK.", ".KYK.KYK.", ".KYK.KYK.", ".KKK.KKK.", "........."],
  map: ["KKK...KKK", "KEEKKKEEK", "KEEKYYEEK", "KEKKYYEEK", "KEEKYYKEK", "KEEKYYEKK", "KREKYYEEK", "KKKKYYKKK", "...KKK..."],
  torch: ["......YY.", "..KKK.YYY", ".KRRKKYYY", ".KRRKYKYY", "..KKKYKYY", "..KRRKKYY", ".KRRK.YYY", "KRRK..YY.", ".KK......"],
  moon: ["...KKKK..", "..KYYK...", ".KYYK....", "KYYYK....", "KYYYK....", "KYYYYK..K", ".KYYYYKKK", "..KYYYYK.", "...KKKK.."],
  gear: ["...KKK...", ".KKGGGKK.", ".KGGGGGK.", "KGGKKKGGK", "KGGKWKGGK", "KGGKKKGGK", ".KGGGGGK.", ".KKGGGKK.", "...KKK..."],
};
export const PICTURE_NAMES = Object.keys(PICTURES);
export function picture(g, name, x, y, k = 1, shadow) {
  const p = PICTURES[name] ?? PICTURES.gear;
  p.forEach((row, j) => { for (let i = 0; i < 9; i++) if (row[i] !== ".") rect(g, shadow ?? INK[row[i]], x + i * k, y + j * k, k, k); });
}

// ---- Pim. x is the middle, y is the floor.
export function pim(g, x, y, o = {}) {
  const { t = 0, walk = false, mood = "calm", dir = 1, k = 1, carry, look = 0 } = o;
  // One number says what Pim has on: the hat, what it wears, and the paint (engine/club.mjs)
  const on = Number(o.hat) || 0, hat = on % 10, wear = Math.floor(on / 10) % 10, [wood, wood2] = [[C.wood, C.wood2], ["#8DBBFF", "#5E95E8"], ["#FFB3CB", "#F08AAE"], ["#A6DB95", "#79B968"], ["#FFD96B", "#E0AC2B"]][Math.floor(on / 100) % 10] ?? [C.wood, C.wood2];
  x = Math.round(x); y = Math.round(y);
  const beat = Math.floor(t / 110) % 2, up = walk ? beat : Math.floor(t / 520) % 2;
  const r = (c, a, b, w, h) => rect(g, c, x + a * k, y + (b - up * (b < -3 ? 1 : 0)) * k, w * k, h * k);
  rect(g, "rgba(28,22,38,.18)", x - 12 * k, y - k, 24 * k, 2 * k);
  // legs
  const l = walk ? (beat ? 1 : 0) : 0, m = walk ? (beat ? 0 : 1) : 0;
  r(C.ink, -7, -4 - l, 4, 4); r(C.ink, 3, -4 - m, 4, 4);
  // body
  r(C.ink, -12, -22, 24, 19); r(wood, -11, -21, 22, 17);
  for (const a of [-7, -2, 3, 8]) r(wood2, a, -21, 1, 17);
  r(wood2, -11, -5, 22, 1);
  // arms
  const arm = carry || mood === "happy" ? -20 : mood === "ask" ? -19 : -13;
  r(C.ink, -14, arm, 3, 6); r(C.ink, 11, arm, 3, 6);
  // face
  const blink = t % 3900 > 3770, px = look || dir;
  for (const a of [-8, 3]) {
    r(C.ink, a, -18, 6, 7);
    if (mood === "sleep" || blink) r(C.wood3, a + 1, -15, 4, 1);
    else { r(C.white, a + 1, -17, 4, 5); r(C.ink, a + (px > 0 ? 3 : 1), mood === "sad" ? -14 : -15, 2, 2); }
  }
  const mouth = { calm: [-3, -8, 6, 1], happy: [-4, -9, 8, 4], oops: [-2, -9, 4, 4], sad: [-3, -7, 6, 1], ask: [-1, -9, 3, 3], busy: [-2, -8, 4, 1], sleep: [-2, -8, 4, 1] }[mood] ?? [-3, -8, 6, 1];
  r(C.ink, ...mouth);
  if (wear === 1) { r(C.ink, -13, -7, 26, 5); r(C.red, -12, -6, 24, 3); for (const a of [-9, -3, 3, 9]) r(C.white, a, -6, 1, 3); r(C.ink, 5, -5, 6, 9); r(C.red, 6, -4, 4, 7); r(C.white, 6, 0, 4, 1); }
  else if (wear === 2) { r(C.gold, -11, -7, 22, 4); r(C.ink, -11, -8, 22, 1); r(C.ink, 0, -7, 1, 4); r(C.ink, -3, -6, 1, 1); r(C.ink, 3, -6, 1, 1); r(C.gold, -14, arm + 1, 2, 4); r(C.gold, 12, arm + 1, 2, 4); }
  else if (wear === 3) for (let i = 0; i < 11; i++) { r(C.you, -11 + i * 2, -14 + i, 3, 3); r(C.white, -11 + i * 2, -13 + i, 2, 1); }
  if (mood === "happy") r(C.red, -2, -7, 4, 2);
  // roof
  const lift = mood === "ask" ? 3 : mood === "happy" ? 2 : 0;
  for (let i = 0; i < 10; i++) {
    const w = 6 + i * 3, tilt = mood === "oops" ? Math.round((i - 9) * 0.7) + 2 : 0;
    if (!i) r(C.ink, -w / 2 - 1 + tilt, -33 - lift, w + 2, 1);
    r(C.ink, -w / 2 - 1 + tilt, -32 + i - lift, w + 2, 2);
    r(i % 3 === 2 ? C.teal2 : C.teal, -w / 2 + tilt, -32 + i - lift, w, 1);
  }
  const top = (c, a, b, w, h) => r(c, a, b - lift, w, h);
  if (hat === 1) { top(C.ink, -7, -40, 14, 9); top(C.gold, -6, -39, 12, 5); top(C.red, -6, -35, 12, 2); }
  else if (hat === 2) { for (let i = 0; i < 6; i++) { top(C.ink, -2 - i, -45 + i * 2, 4 + i * 2, 2); top([C.pink, C.you][i % 2], -1 - i, -45 + i * 2, 2 + i * 2, 2); } top(C.gold, -2, -47, 4, 3); }
  else if (hat === 3) { top(C.ink, -9, -44, 18, 9); top(C.white, -8, -43, 16, 7); top(C.ink, -7, -37, 14, 6); top(C.white, -6, -37, 12, 5); }
  else if (hat === 4) { top(C.ink, -9, -41, 18, 10); top(C.gold, -8, -36, 16, 4); for (const a of [-8, -2, 4]) top(C.gold, a, -40, 4, 5); top(C.red, -1, -35, 2, 2); }
  if (carry) picture(g, carry, x - 9 * k, y - (53 + up) * k, 2 * k);
}

// ---- the raccoon who keeps leaving notes
export function raccoon(g, x, y, { t = 0, walk = false, dir = 1, k = 1, carry } = {}) {
  x = Math.round(x); y = Math.round(y);
  const up = Math.floor(t / (walk ? 110 : 460)) % 2;
  const r = (c, a, b, w, h) => rect(g, c, x + (dir > 0 ? a : -a - w) * k, y + (b - (b < -3 ? up : 0)) * k, w * k, h * k);
  const fur = "#8B8FA0", light = "#D9DBE4";
  r(C.ink, -15, -12, 8, 6); for (let i = 0; i < 3; i++) r(i % 2 ? C.ink : fur, -14 + i * 2, -11, 2, 4);
  r(C.ink, -6, -4 - (walk ? up : 0), 3, 4); r(C.ink, 2, -4 - (walk ? 1 - up : 0), 3, 4);
  r(C.ink, -8, -13, 15, 10); r(fur, -7, -12, 13, 8); r(C.them, -5, -12, 9, 8); r(C.gold, -2, -12, 2, 8);
  r(C.ink, -6, -25, 4, 4); r(C.ink, 5, -25, 4, 4); r(fur, -5, -24, 2, 3); r(fur, 6, -24, 2, 3);
  r(C.ink, -8, -23, 19, 12); r(fur, -7, -22, 17, 10); r(light, -2, -16, 12, 4);
  r(C.ink, -5, -19, 14, 4); r(C.white, -2, -18, 2, 2); r(C.white, 5, -18, 2, 2); r(C.ink, 8, -15, 3, 2);
  if (carry) picture(g, carry, x + (dir > 0 ? 4 : -13) * k, y - 12 * k, k);
}

// ---- people
const LOOKS = {
  Ana: ["#D8A27B", "#5B3A7E", "#8E6FC4", "bun"], Tom: ["#F0C39B", "#A3522B", "#3E8E5A", "cap"], Priya: ["#A86E48", "#241A2C", "#F28CB1", "long"], Grace: ["#8A5638", "#E8E6EE", "#FFCF4A", "bun"], Henrik: ["#F5D2B3", "#E8C36A", "#4C9BFF", "short"], Marta: ["#E0AC86", "#7B2E2E", "#23A094", "long"], Mr: ["#F5D2B3", "#C9C9D4", "#E0483E", "hat"],
  Kevin: ["#F5D2B3", "#4A2F26", "#2B2145", "short"], Larch: ["#A86E48", "#241A2C", "#157A72", "bun"], Grandma: ["#F0C39B", "#E8E6EE", "#8C6FCB", "bun"], Leo: ["#D8A27B", "#A3522B", "#5FB35A", "short"], Ray: ["#E0AC86", "#99602E", "#FF8A3D", "cap"], Nadia: ["#8A5638", "#241A2C", "#4C9BFF", "bun"], Pete: ["#F0C39B", "#E8C36A", "#E0483E", "short"], Captain: ["#A86E48", "#241A2C", "#E0483E", "hat"], Ms: ["#D8A27B", "#474F62", "#1C1626", "bun"], Dave: ["#F5D2B3", "#7B2E2E", "#FFCF4A", "cap"], Dana: ["#8A5638", "#7B2E2E", "#FFCF4A", "long"],
  Inspector: ["#A86E48", "#474F62", "#3C3260", "hat"], Optimist: ["#F0C39B", "#E8C36A", "#F28CB1", "short"], Paranoid: ["#D8A27B", "#241A2C", "#6D788C", "short"], Reckless: ["#A86E48", "#241A2C", "#FF8A3D", "short"], Micro: ["#F5D2B3", "#7B2E2E", "#157A72", "bun"], Risk: ["#8A5638", "#241A2C", "#E0483E", "long"], Strategist: ["#E0AC86", "#E8E6EE", "#4C9BFF", "bun"], Guardian: ["#8A5638", "#241A2C", "#8C6FCB", "bun"], Whisperer: ["#D8A27B", "#5B3A7E", "#23A094", "long"],
};
export function person(g, x, y, name = "", { t = 0, walk = false, dir = 1, k = 1, arms = false } = {}) {
  x = Math.round(x); y = Math.round(y);
  const n = [...name].reduce((a, c) => a + c.charCodeAt(0), 0);
  const [skin, hair, shirt, cut] = LOOKS[name.split(/[ ,.]/)[0]] ?? [["#F0C39B", "#A86E48", "#D8A27B"][n % 3], ["#241A2C", "#A3522B", "#E8C36A"][n % 3], [C.you, C.green, C.pink, C.gold][n % 4], ["short", "cap", "long"][n % 3]];
  const up = Math.floor(t / (walk ? 110 : 500)) % 2;
  const r = (c, a, b, w, h) => rect(g, c, x + (dir > 0 ? a : -a - w) * k, y + (b - (b < -5 ? up : 0)) * k, w * k, h * k);
  r(C.ink, -5, -6, 4, 6 - (walk ? up : 0)); r(C.ink, 1, -6, 4, 6 - (walk ? 1 - up : 0));
  r(C.ink, -7, -17, 14, 12); r(shirt, -6, -16, 12, 10);
  if (arms) { r(C.ink, -10, -25, 4, 10); r(C.ink, 6, -25, 4, 10); r(skin, -9, -26, 2, 4); r(skin, 7, -26, 2, 4); }
  r(C.ink, -7, -29, 14, 13); r(skin, -6, -28, 12, 11);
  if (cut === "long") { r(hair, -7, -30, 14, 5); r(hair, -7, -28, 3, 14); r(hair, 5, -28, 2, 14); }
  else if (cut === "bun") { r(hair, -6, -30, 12, 4); r(hair, -3, -34, 6, 4); }
  else if (cut === "cap") { r(shirt, -7, -31, 14, 5); r(C.ink, 3, -27, 7, 1); }
  else if (cut === "hat") { r(hair, -9, -30, 18, 2); r(hair, -5, -35, 10, 5); }
  else r(hair, -7, -30, 14, 5);
  r(C.ink, -1, -24, 2, 3); r(C.ink, 4, -24, 2, 3); r(arms ? C.ink : "#7A3B33", 0, -20, 4, arms ? 3 : 1);
}

export function van(g, x, y, { color = C.you, label = "", dir = 1, k = 1, t = 0, moving = false } = {}) {
  const j = moving ? Math.floor(t / 90) % 2 : 0;
  const r = (c, a, b, w, h) => rect(g, c, x + (dir > 0 ? a : -a - w) * k, y + (b - j) * k, w * k, h * k);
  r(C.ink, -23, -24, 34, 21); r(color, -22, -23, 32, 18); r(C.ink, 10, -18, 14, 15); r(color, 11, -17, 12, 12); r(C.glass, 14, -16, 8, 6); r(C.paper, -22, -9, 45, 2); r(C.gold, 21, -7, 2, 2);
  for (const a of [-16, 10]) { rect(g, C.ink, x + (dir > 0 ? a : -a - 8) * k, y - 7 * k, 8 * k, 7 * k); rect(g, C.steel, x + (dir > 0 ? a + 2 : -a - 6) * k, y - 5 * k, 4 * k, 3 * k); }
  if (label) centered(g, label, x - 6 * dir * k, y - (18 + j) * k, C.white, 1);
}

// ---- outside
export function cloud(g, x, y, k = 1) { rect(g, C.white, x + 4 * k, y, 12 * k, 4 * k); rect(g, C.white, x, y + 4 * k, 24 * k, 5 * k); rect(g, C.sky2, x + 2 * k, y + 8 * k, 20 * k, 2 * k); }
export function tree(g, x, y, k = 1, sway = 0) { rect(g, C.dark, x - 2 * k, y - 8 * k, 4 * k, 8 * k); for (const [a, b, w, h, c] of [[-10, -24, 20, 16, C.grass3], [-7, -29, 14, 8, C.grass3], [-8, -23, 13, 11, C.grass2], [-5, -27, 8, 5, C.grass]]) rect(g, c, x + (a + sway) * k, y + b * k, w * k, h * k); }
export function bush(g, x, y, k = 1) { rect(g, C.grass3, x - 9 * k, y - 7 * k, 18 * k, 7 * k); rect(g, C.grass3, x - 6 * k, y - 10 * k, 12 * k, 4 * k); rect(g, C.grass2, x - 6 * k, y - 8 * k, 8 * k, 4 * k); }
export function shed(g, x, y, { w = 34, h = 22, wall = C.wood, roof = C.red, lit = true, door = true } = {}) {
  rect(g, "rgba(28,22,38,.16)", x - w / 2 - 2, y - 1, w + 8, 4);
  box(g, wall, x - w / 2, y - h, w, h);
  for (let i = 5; i < w - 2; i += 5) rect(g, "rgba(28,22,38,.14)", x - w / 2 + i, y - h + 1, 1, h - 2);
  const n = Math.round(h * 0.55);
  for (let i = 0; i < n; i++) { const rw = 6 + ((w + 2) * (i + 1)) / n; rect(g, C.ink, x - rw / 2 - 1, y - h - n + i, rw + 2, 2); rect(g, i % 3 === 2 ? "rgba(28,22,38,.25)" : roof, x - rw / 2, y - h - n + i, rw, 1); if (i % 3 === 2) { g.globalAlpha = 0.75; rect(g, roof, x - rw / 2, y - h - n + i, rw, 1); g.globalAlpha = 1; } }
  if (door) box(g, lit ? C.dark : C.wood3, x - 5, y - 15, 10, 15);
  box(g, lit ? C.gold : C.steel3, x + w / 2 - 11, y - h + 5, 7, 6);
}
export function meadow(g, W, H, horizon, T, { calm = false, dusk = false } = {}) {
  rect(g, dusk ? "#F7A072" : C.sky, 0, 0, W, horizon);
  rect(g, dusk ? "#FBC78D" : C.sky2, 0, horizon - 26, W, 26);
  const d = calm ? 0 : T / 260;
  for (let i = 0; i < 5; i++) cloud(g, ((i * 97 + d * (1 + (i % 3) * 0.4)) % (W + 60)) - 40, 8 + ((i * 23) % 40), 1 + (i % 2));
  rect(g, dusk ? "#8FA85A" : C.grass3, 0, horizon - 5, W, 6);
  for (let x = 0; x < W; x += 17) rect(g, dusk ? "#8FA85A" : C.grass3, x, horizon - 8 - ((x * 7) % 5), 10, 8);
  rect(g, dusk ? "#A9BE62" : C.grass, 0, horizon, W, H - horizon);
  for (let y = horizon + 6; y < H; y += 9) for (let x = (y * 13) % 23; x < W; x += 31) rect(g, dusk ? "#8FA85A" : C.grass2, x, y, 3, 1);
  for (let y = horizon + 12; y < H; y += 27) for (let x = (y * 29) % 53; x < W; x += 67) { rect(g, C.white, x, y, 1, 1); rect(g, C.gold, x + 1, y + 1, 1, 1); }
}

// ---- rooms and machines
export function room(g, W, H, floor, { wall = "#F3D9A4", trim = "#D9B271", ground = "#B9855A", line = "#A3714A" } = {}) {
  rect(g, wall, 0, 0, W, floor);
  for (let x = 6; x < W; x += 14) for (let y = 6; y < floor - 8; y += 14) rect(g, trim, x + (((y / 14) | 0) % 2) * 7, y, 1, 1);
  rect(g, trim, 0, floor - 6, W, 5); rect(g, C.ink, 0, floor - 1, W, 1);
  rect(g, ground, 0, floor, W, H - floor);
  for (let y = floor + 7; y < H; y += 8) { rect(g, line, 0, y, W, 1); for (let x = ((y * 7) % 37) - 10; x < W; x += 41) rect(g, line, x, y - 7, 1, 7); }
}
/** A door, in three states: 0 shut, 1 a window you can look through, 2 open. x is the middle, y the floor. */
export function door(g, x, y, state, { w = 36, h = 54, color = C.teal, pic, lit = false } = {}) {
  x = Math.round(x - w / 2); y = Math.round(y - h);
  rect(g, C.ink, x - 3, y - 3, w + 6, h + 3); rect(g, C.wood3, x - 2, y - 2, w + 4, h + 2);
  if (state === 2) {
    rect(g, C.gold, x, y, w, h); rect(g, "#FFE9A8", x + 4, y + 4, w - 8, h - 4);
    rect(g, C.wood3, x + 6, y + 16, w - 12, 2); rect(g, C.wood3, x + 6, y + 30, w - 12, 2);
    if (pic) { picture(g, pic, x + w / 2 - 9, y + 32, 2); for (let i = 0; i < 3; i++) picture(g, pic, x + 6 + i * 9, y + 7); }
    rect(g, C.ink, x - 1, y, 6, h); rect(g, color, x - 1, y + 1, 4, h - 1);
  } else {
    rect(g, color, x, y, w, h); rect(g, "rgba(28,22,38,.2)", x, y + h - 5, w, 5);
    for (const [a, b] of [[4, 5], [4, h - 23]]) { rect(g, "rgba(28,22,38,.25)", x + a, y + b, w - 8, 18); rect(g, color, x + a + 1, y + b + 1, w - 10, 16); }
    if (state === 1) { box(g, C.glass, x + 5, y + 5, w - 10, 24); if (pic) picture(g, pic, x + w / 2 - 9, y + 8, 2); rect(g, "rgba(255,255,255,.7)", x + 7, y + 7, 2, 12); }
    else picture(g, "lock", x + w / 2 - 9, y + 20, 2);
    rect(g, C.gold, x + w - 6, y + h - 22, 3, 3);
  }
  if (lit) { rect(g, C.gold, x - 5, y - 5, w + 10, 2); rect(g, C.gold, x - 5, y - 5, 2, h + 5); rect(g, C.gold, x + w + 3, y - 5, 2, h + 5); }
}
/** Pim in a cart: small enough for a railway. */
export function cart(g, x, y, { t = 0, walk = false, mood = "calm", carry, dir = 1 } = {}) {
  x = Math.round(x); y = Math.round(y);
  const j = walk ? Math.floor(t / 90) % 2 : 0, r = (c, a, b, w, h) => rect(g, c, x + a, y + b - j, w, h);
  for (let i = 0; i < 5; i++) r(C.ink, -4 - i * 2, -24 + i, 8 + i * 4, 2);
  for (let i = 0; i < 4; i++) r(i % 2 ? C.teal2 : C.teal, -4 - i * 2, -23 + i, 8 + i * 4, 1);
  r(C.ink, -8, -18, 16, 12); r(C.wood, -7, -17, 14, 10);
  for (const a of [-5, 1]) { r(C.white, a, -15, 4, 4); r(C.ink, a + (dir > 0 ? 2 : 0), mood === "sad" ? -13 : -14, 2, 2); }
  if (mood === "happy") r(C.ink, -3, -10, 6, 2); else if (mood === "oops") r(C.ink, -1, -10, 3, 3); else r(C.ink, -2, -10, 4, 1);
  r(C.ink, -11, -9, 22, 7); r(C.steel2, -10, -8, 20, 5); r(C.steel, -10, -8, 20, 1);
  for (const a of [-8, 4]) { rect(g, C.ink, x + a, y - 4, 5, 4); rect(g, C.steel, x + a + 1, y - 3, 3, 2); }
  if (carry) picture(g, carry, x + (dir > 0 ? 9 : -18), y - 17 - j);
}
export function track(g, x, y, w) {
  for (let i = 2; i < w; i += 7) rect(g, C.wood3, x + i, y, 4, 3);
  rect(g, C.steel2, x, y, w, 1);
}
/** A crossing gate: "run" is up, "ask" is down and waiting, "off" is boarded up. */
export function gate(g, x, y, state, t = 0) {
  rect(g, C.ink, x - 2, y - 16, 5, 17); rect(g, C.steel, x - 1, y - 15, 3, 16);
  const lamp = { run: C.green, ask: C.gold, off: C.red }[state];
  box(g, state === "ask" && Math.floor(t / 400) % 2 ? "#FFF1B8" : lamp, x - 3, y - 21, 7, 7);
  if (state === "run") for (let i = 0; i < 6; i++) rect(g, i % 2 ? C.paper : C.red, x + 2 + i, y - 17 - i * 3, 3, 3);
  else if (state === "ask") { rect(g, C.ink, x + 3, y - 11, 3, 11); for (let i = 0; i < 4; i++) rect(g, i % 2 ? C.paper : C.red, x + 3, y - 11 + i * 3, 2, 3); }
  else { box(g, C.wood, x + 3, y - 15, 8, 15); for (let i = 0; i < 3; i++) rect(g, C.wood3, x + 4, y - 11 + i * 4, 6, 1); picture(g, "cancel", x + 3, y - 12); }
}
export function claw(g, x, top, y, { shut = false, carry, mood } = {}) {
  x = Math.round(x); y = Math.round(y);
  rect(g, C.ink, x - 9, top - 2, 18, 8); rect(g, C.red, x - 8, top - 1, 16, 6);
  rect(g, C.ink, x - 1, top + 6, 3, Math.max(0, y - top - 10));
  rect(g, C.ink, x - 7, y - 6, 14, 5); rect(g, C.steel, x - 6, y - 5, 12, 3);
  const s = shut ? 5 : 9;
  for (const d of [-1, 1]) { rect(g, C.ink, x + d * s - 1, y - 2, 3, 8); rect(g, C.ink, x + d * (s - 2) - 1, y + 5, 3, 3); }
  if (carry) picture(g, carry, x - 9, y, 2);
}
/** A television, with the inside left for whoever draws in it. */
export function tv(g, x, y, w, h) {
  rect(g, C.ink, x - 2, y - 2, w + 4, h + 4); rect(g, "#6A4FA3", x - 1, y - 1, w + 2, h + 2); rect(g, "#8C6FCB", x - 1, y - 1, w + 2, 2);
  rect(g, C.ink, x + 5, y + 5, w - 10, h - 16);
  for (let i = 0; i < 3; i++) box(g, [C.red, C.gold, C.green][i], x + w - 12 - i * 9, y + h - 9, 6, 6);
  rect(g, C.ink, x + 8, y + h + 2, 6, 5); rect(g, C.ink, x + w - 14, y + h + 2, 6, 5);
}
export function belt(g, x, y, w, h, t, upright) {
  rect(g, C.ink, x - 1, y - 1, w + 2, h + 2); rect(g, C.steel3, x, y, w, h);
  if (upright) for (let i = Math.floor(t / 60) % 8; i < h; i += 8) rect(g, C.steel2, x + 2, y + i, w - 4, 2);
  else for (let i = 8 - (Math.floor(t / 60) % 8); i < w; i += 8) rect(g, C.steel2, x + i, y + 2, 2, h - 4);
}
