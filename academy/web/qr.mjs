// A QR code, from nothing: bytes in, squares out. Medium error correction, up to 106 letters, which is plenty for an address.
const BLOCKS = [, [10, 1, 16], [16, 1, 28], [26, 1, 44], [18, 2, 32], [24, 2, 43], [16, 4, 27]];
const EXP = [], LOG = [];
for (let i = 0, x = 1; i < 255; i++) { EXP[i] = x; LOG[x] = i; x = x & 128 ? (x << 1) ^ 285 : x << 1; }
const mul = (a, b) => (a && b ? EXP[(LOG[a] + LOG[b]) % 255] : 0);

function check(data, n) {
  let gen = [1];
  for (let i = 0; i < n; i++) gen = [...gen, 0].map((c, j) => c ^ (j ? mul(gen[j - 1], EXP[i]) : 0));
  const rest = [...data, ...Array(n).fill(0)];
  for (let i = 0; i < data.length; i++) { const f = rest[i]; if (f) gen.forEach((g, j) => (rest[i + j] ^= mul(g, f))); }
  return rest.slice(data.length);
}
/** Rows of true and false. */
export function qr(text) {
  const bytes = [...new TextEncoder().encode(text)], v = BLOCKS.findIndex((b) => b && b[1] * b[2] - 2 >= bytes.length);
  if (v < 0) throw new Error("Too long for a QR code");
  const [ec, blocks, each] = BLOCKS[v], room = blocks * each, size = 17 + 4 * v;
  const bits = [0, 1, 0, 0, ...[...bytes.length.toString(2).padStart(8, "0")].map(Number), ...bytes.flatMap((b) => [...b.toString(2).padStart(8, "0")].map(Number)), 0, 0, 0, 0].slice(0, room * 8);
  const data = Array.from({ length: Math.ceil(bits.length / 8) }, (_, i) => parseInt(bits.slice(i * 8, i * 8 + 8).join("").padEnd(8, "0"), 2));
  for (let i = 0; data.length < room; i++) data.push(i % 2 ? 17 : 236);
  const parts = Array.from({ length: blocks }, (_, i) => data.slice(i * each, (i + 1) * each)), fix = parts.map((p) => check(p, ec));
  const all = [...Array.from({ length: each }, (_, i) => parts.map((p) => p[i])).flat(), ...Array.from({ length: ec }, (_, i) => fix.map((p) => p[i])).flat()];

  const grid = Array.from({ length: size }, () => Array(size).fill(null)), kept = Array.from({ length: size }, () => Array(size).fill(false));
  const set = (x, y, on) => { if (x >= 0 && y >= 0 && x < size && y < size) grid[y][x] = on, (kept[y][x] = true); };
  for (const [a, b] of [[3, 3], [size - 4, 3], [3, size - 4]]) for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) { const d = Math.max(Math.abs(x), Math.abs(y)); set(a + x, b + y, d !== 2 && d !== 4); }
  for (let i = 8; i < size - 8; i++) set(i, 6, i % 2 === 0), set(6, i, i % 2 === 0);
  if (v > 1) for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) set(size - 7 + x, size - 7 + y, Math.max(Math.abs(x), Math.abs(y)) !== 1);
  const format = (mask) => {
    let rem = mask; for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >> 9) * 1335);
    const f = ((mask << 10) | rem) ^ 21522, bit = (i) => ((f >> i) & 1) === 1;
    for (let i = 0; i < 6; i++) set(8, i, bit(i)); set(8, 7, bit(6)); set(8, 8, bit(7)); set(7, 8, bit(8)); for (let i = 9; i < 15; i++) set(14 - i, 8, bit(i));
    for (let i = 0; i < 8; i++) set(size - 1 - i, 8, bit(i)); for (let i = 8; i < 15; i++) set(8, size - 15 + i, bit(i)); set(8, size - 8, true);
  };
  format(0);
  let n = 0;
  for (let right = size - 1; right > 0; right -= 2) { if (right === 6) right = 5; for (let k = 0; k < size; k++) for (const x of [right, right - 1]) { const up = ((right + 1) & 2) === 0, y = up ? size - 1 - k : k; if (!kept[y][x]) grid[y][x] = ((all[n >> 3] >> (7 - (n & 7))) & 1) === 1, n++; } }
  const MASKS = [(x, y) => (x + y) % 2, (_, y) => y % 2, (x) => x % 3, (x, y) => (x + y) % 3, (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2, (x, y) => ((x * y) % 2) + ((x * y) % 3), (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2, (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2];
  const flip = (mask) => grid.forEach((row, y) => row.forEach((_, x) => { if (!kept[y][x] && MASKS[mask](x, y) === 0) row[x] = !row[x]; }));
  const ugly = () => {
    let bad = 0;
    for (const at of [(a, b) => grid[a][b], (a, b) => grid[b][a]]) for (let a = 0; a < size; a++) { let run = 0, was = null, line = ""; for (let b = 0; b < size; b++) { const c = at(a, b); line += c ? 1 : 0; if (c === was) { run++; if (run === 5) bad += 3; else if (run > 5) bad++; } else (run = 1), (was = c); } for (const p of ["00001011101", "10111010000"]) for (let i = line.indexOf(p); i >= 0; i = line.indexOf(p, i + 1)) bad += 40; }
    for (let y = 1; y < size; y++) for (let x = 1; x < size; x++) if (grid[y][x] === grid[y - 1][x] && grid[y][x] === grid[y][x - 1] && grid[y][x] === grid[y - 1][x - 1]) bad += 3;
    return bad + Math.floor(Math.abs(grid.flat().filter(Boolean).length / (size * size) - 0.5) * 20) * 10;
  };
  let best = 0, low = Infinity;
  for (let m = 0; m < 8; m++) { format(m); flip(m); const u = ugly(); if (u < low) (low = u), (best = m); flip(m); }
  format(best); flip(best);
  return grid;
}
