// The certificate: letter paper on its side, drawn like the rest of the game but with its good shoes on.
import { paperOf, PLAIN, skillsOf } from "../engine/exam.mjs";
import { C, picture, pim, rect } from "./art.mjs";
import { fit, PX, SIZES, write } from "./card.mjs";
import { bytesOf, pdf } from "./pdf.mjs";
import { qr } from "./qr.mjs";

export const CW = 2200, CH = 1700;
const SANS = '"Inter Tight","Helvetica Neue",Arial,sans-serif';
const date = (d) => new Date(`${d}T12:00`).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
export const addressOf = (cert, site) => (cert.checked ? `${site}/c/${cert.id}/` : `${site}/play/inspector/`);

/** Everything the certificate says, as words. `cert` is { kind, name, id, day, checked, right, of, average, jobs, version }. */
export function saysOf(course, cert, site) {
  const done = cert.kind.endsWith("-done"), p = paperOf(course, cert.kind.replace("-done", "")), skills = Object.values(skillsOf(course, p.id));
  const what = done ? `finished all ${cert.jobs} jobs in ${course.worlds.find((w) => w.id === p.world).name}.` : p.id === "graduate" ? "finished every job and passed the inspector's paper in all three places." : `finished ${cert.jobs} jobs with an average of ${cert.average} out of 100, and got ${cert.right} of ${cert.of} questions right${p.id === "master" ? " on situations nobody had seen before" : " in front of the inspector"}.`;
  return {
    paper: p, done, skills: done ? [] : skills, title: done ? p.done : p.title, level: done ? "Certificate of completion" : p.id === "master" ? "With distinction" : "Certificate of proficiency", name: cert.name || "Somebody careful", what,
    facts: [["Date", date(cert.day)], ["Number", cert.id], ...(cert.version && !done ? [["Questions", `set ${cert.version}`]] : []), ["Issued by", "Over My Dead Bot"]],
    stamp: cert.checked ? "Checked" : "Not verified",
    note: cert.checked ? `The jobs were played again on our side and the paper was marked there. Check it at ${addressOf(cert, site).replace("https://", "")}` : "Made on the player's own computer. Nobody checked it.",
    plain: PLAIN,
  };
}

export function certificate(canvas, course, cert, site = "https://overmydeadbot.com") {
  canvas.width = CW; canvas.height = CH;
  const s = saysOf(course, cert, site), c = canvas.getContext("2d"), color = s.paper.color;
  c.imageSmoothingEnabled = false;
  const at = (x, y, k, fn) => { c.save(); c.translate(x, y); c.scale(k, k); fn(c); c.restore(); };
  const sans = (t, x, y, size, col = "#3B3348", w = 500) => { c.font = `${w} ${size}px ${SANS}`; c.fillStyle = col; c.textBaseline = "top"; c.fillText(t, x, y); return c.measureText(t).width; };
  const wrap = (t, w, size) => { c.font = `500 ${size}px ${SANS}`; const out = [""]; for (const x of t.split(" ")) { const n = out.at(-1) ? `${out.at(-1)} ${x}` : x; if (c.measureText(n).width > w) out.push(x); else out[out.length - 1] = n; } return out; };
  // Paper, and a border of little squares
  rect(c, C.paper, 0, 0, CW, CH); rect(c, color, 0, 0, CW, 60); rect(c, color, 0, CH - 60, CW, 60); rect(c, color, 0, 0, 60, CH); rect(c, color, CW - 60, 0, 60, CH);
  for (let x = 60; x < CW - 60; x += 40) for (const y of [60, CH - 80]) rect(c, (x / 20) % 4 < 2 ? color : C.paper, x, y, 20, 20);
  for (let y = 60; y < CH - 60; y += 40) for (const x of [60, CW - 80]) rect(c, color, x, y, 20, 20);
  for (const [x, y] of [[0, 0], [CW - 120, 0], [0, CH - 120], [CW - 120, CH - 120]]) { rect(c, C.ink, x, y, 120, 120); picture(c, "star", x + 15, y + 15, 10); }
  // The seal, with Pim in it
  const sx = 370, sy = 620, disc = (col, r, k = 10) => { for (let y = -r; y <= r; y++) { const w = Math.floor(Math.sqrt(r * r + r * 0.8 - y * y)); rect(c, col, sx - w * k, sy + y * k, (w * 2 + 1) * k, k); } };
  for (const d of [-1, 1]) for (let i = 0; i < 24; i++) { rect(c, C.ink, sx + d * (50 + i * 3) - 55, sy + 150 + i * 10, 110, 10); if (i < 23) rect(c, i % 8 > 5 ? C.paper : color, sx + d * (50 + i * 3) - 45, sy + 150 + i * 10, 90, 10); }
  disc(C.ink, 21); disc(color, 20); disc(C.ink, 17); disc(s.done ? "#E9E2D2" : s.paper.id === "master" ? "#CFE3E6" : C.gold, 16);
  at(sx, sy + 105, 5, (g) => pim(g, 0, 0, { mood: "happy", t: 900, hat: s.paper.id === "master" ? 4 : undefined }));
  // The words
  const x = 720, w = CW - x - 170;
  write(c, { size: 50, lines: [s.level] }, x, 200, color === C.gold ? C.ink : color);
  let y = write(c, fit(c, s.title, w, 300, 150, 70), x, 262) + 40;
  sans("This says that", x, y, 38, "#5B5268"); y += 54;
  const nm = fit(c, s.name, w, 130, 120, 50); y = write(c, nm, x, y) + 6; rect(c, C.ink, x, y, w, 8); y += 34;
  for (const l of wrap(s.what, w, 44)) { sans(l, x, y, 44); y += 60; }
  if (s.skills.length) { y += 24; sans("What it was about", x, y, 32, "#5B5268"); y += 50; const two = s.skills.length > 4; const size = two ? 29 : 38; s.skills.forEach((k, i) => { const xx = x + (two ? (i % 2) * (w / 2) : 0), yy = y + Math.floor(two ? i / 2 : i) * (two ? 44 : 56); rect(c, color, xx, yy + size * 0.28, 16, 16); sans(k, xx + 34, yy, size); }); }
  // Facts along the bottom, the stamp, and the code
  const fy = 1330; rect(c, C.ink, 170, fy - 40, CW - 340, 6);
  let fx = 170; for (const [k, v] of s.facts) { sans(k, fx, fy, 28, "#6B627A"); const vw = write2(c, v, fx, fy + 38); fx += Math.max(vw, 120) + 64; }
  const grid = qr(addressOf(cert, site)), q = Math.floor(230 / grid.length), qx = CW - 170 - q * grid.length, qy = fy - 6; rect(c, "#fff", qx - q * 2, qy - q * 2 + 6, q * (grid.length + 4), q * (grid.length + 4)); grid.forEach((r, j) => r.forEach((on, i) => on && rect(c, C.ink, qx + i * q, qy + 6 + j * q, q, q)));
  c.save(); c.translate(sx, 1010); c.rotate(-0.12); c.font = `54px ${PX}`; const st = c.measureText(s.stamp).width, sc = cert.checked ? "#1E7A3C" : "#B3261E"; c.strokeStyle = sc; c.lineWidth = 9; c.strokeRect(-st / 2 - 30, -12, st + 60, 82); write(c, { size: 54, lines: [s.stamp] }, -st / 2, 0, sc); c.restore();
  let ny = fy + 110; for (const l of wrap(s.note, 1500, 30)) { sans(l, 170, ny, 30, "#3B3348"); ny += 42; } sans(s.plain, 170, ny + 4, 27, "#5B5268");
  return s;
}
const write2 = (c, t, x, y) => { write(c, { size: 44, lines: [t] }, x, y); c.font = `44px ${PX}`; return c.measureText(t).width; };

/** The same certificate, on a card for wherever it's going. */
export function certificateCard(canvas, course, cert, format, site) {
  const { w, h } = SIZES[format], big = document.createElement("canvas"), s = certificate(big, course, cert, site), c = canvas.getContext("2d");
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  rect(c, C.ink, 0, 0, w, h);
  const k = Math.min((w - 70) / CW, (h - 130) / CH), cw = CW * k, ch = CH * k, wide = format === "wide";
  c.imageSmoothingEnabled = true; c.imageSmoothingQuality = "high";
  const y = wide ? 24 : (h - ch) / 2; c.drawImage(big, (w - cw) / 2, y, cw, ch);
  if (!wide) { const top = format === "tall" ? 230 : 40, f = fit(c, s.done ? "I did every single job." : s.paper.id === "graduate" ? "I passed the inspector. Three times." : "I passed the inspector.", w - 128, y - top - 40, format === "tall" ? 130 : 96); write(c, f, 64, top, C.gold); }
  const line = { size: wide ? 34 : 46, lines: ["A game about AI assistants. overmydeadbot.com/play"] }; c.font = `${line.size}px ${PX}`; write(c, line, (w - c.measureText(line.lines[0]).width) / 2, h - (wide ? 54 : format === "tall" ? 240 : 84), C.paper);
}
export function certificatePdf(course, cert, site = "https://overmydeadbot.com") {
  const canvas = document.createElement("canvas"), s = certificate(canvas, course, cert, site);
  return pdf({ jpeg: bytesOf(canvas.toDataURL("image/jpeg", 0.93)), width: CW, height: CH, title: `${s.title}, ${s.name}`, day: cert.day, link: { url: addressOf(cert, site), box: [640, 470, 100, 100] }, lines: [s.level, s.title, `This says that ${s.name} ${s.what}`, ...(s.skills.length ? [`What it was about: ${s.skills.join(". ")}.`] : []), ...s.facts.map(([k, v]) => `${k}: ${v}`), s.stamp, s.note, addressOf(cert, site), s.plain] });
}
