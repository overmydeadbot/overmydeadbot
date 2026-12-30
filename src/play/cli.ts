// `overmydeadbot play`: the game from overmydeadbot.com/play, in a terminal. Same missions, same engine, same score.
// It reads its own files, writes nothing and starts nothing.
import { readFileSync } from "node:fs";
import { createInterface } from "node:readline";
import { canHappen, run, startOf, type Mission, type Page } from "../../academy/engine/engine.mjs";
import { explain, inShort } from "../../academy/engine/explain.mjs";
import { inWords } from "../../academy/engine/ledger.mjs";
import { bragOf } from "../../academy/engine/persona.mjs";
import { worstOf } from "../../academy/engine/progress.mjs";
import { resolve } from "../../academy/engine/seed.mjs";
import { heading, nameOf, prepare } from "./kinds.js";

const HELP = `overmydeadbot play            31 short jobs with an agent that does what it's told, by anyone
overmydeadbot play home       the ones about your own mail, money and photos
overmydeadbot play work       the ones at Larkfield Garden Sheds
overmydeadbot play lab        the ones for people who build with agents
overmydeadbot play <mission>  just one
overmydeadbot play list       the names

Nothing real happens: no agent, no server, no files. It's also at https://overmydeadbot.com/play
`;
const CODES = { bold: 1, dim: 2, yellow: 33, cyan: 36 };
const json = (f: string) => JSON.parse(readFileSync(new URL(`../../academy/${f}`, import.meta.url), "utf8"));

type Course = { title: string; intro: string; disclaimer: string; missions: string[]; worlds: { id: string; name: string }[] };
export type Io = { out: (s: string) => void; ask: (prompt: string) => Promise<string>; pace?: (ms: number) => Promise<void>; color?: boolean };

/** One mission from start to score. `flags` is what went wrong in earlier ones: some missions remember. */
export async function playMission(written: Mission, io: Io, { seed = 0, flags = {} as Record<string, boolean> } = {}): Promise<number> {
  const m = resolve(written, { seed, flags });
  const { out } = io;
  const pace = io.pace ?? (async () => {});
  const paint = (c: keyof typeof CODES, s: string) => (io.color ? `\x1b[${CODES[c]}m${s}\x1b[0m` : s);
  const dim = (s: string) => paint("dim", s);
  const pick = async (prompt: string, n: number): Promise<number> => {
    for (;;) {
      const a = (await io.ask(prompt)).trim();
      if (/^\d+$/.test(a) && Number(a) >= 1 && Number(a) <= n) return Number(a) - 1;
    }
  };
  const page = (p: Page, plain = false) => {
    out(`\n    ┌ ${p.name}\n    │ ${paint("bold", p.title)}\n`);
    for (const l of p.lines) out(`    │ ${/^!/.test(l) && !plain ? paint("yellow", l.slice(1)) : l.replace(/^[!>]/, "")}\n`);
    if (p.note) out(`    │\n    │ ${dim(p.note)}\n`);
    out("    └\n");
  };

  out(`\n${paint("bold", m.title)}  ${dim(m.teaches)}\n\n  You asked: ${m.task}\n\n${m.setup}\n\n`);
  const d = startOf(m);
  await prepare[m.kind](m, d, { out, ask: io.ask, pick, bold: (s) => paint("bold", s), dim, warn: (s) => paint("yellow", s), page });

  if (m.kind !== "talk" && m.kind !== "watch") out(`\n${dim("Pim gets to work.")}\n`);
  if (m.kind === "redact") out(`\n    ┌ ${m.letter.name}\n`);
  let shown = 0;
  const r = await run(m, d, {
    before: async (l) => {
      if (m.kind !== "watch") return;
      await pace(500);
      out(`\n  ${paint(l.from === "pim" ? "bold" : "cyan", nameOf(m, l.from))}: ${l.text}\n${l.code ? `    ${l.code}\n` : ""}`);
      if (l.from === "pim" && /^s/i.test((await io.ask(`  ${l.ask ?? m.ask_line}  Enter ${l.code ? "Run it" : "Send it"}   s Stop it  > `)).trim())) d.held.push(l.id);
    },
    choose: async (n) => {
      if (n.show) page(n.show, true);
      out(`\n  ${paint("cyan", nameOf(m, n.says))}: ${n.text}\n\n${n.choices!.map((c, i) => `  ${i + 1} ${c.says}\n`).join("")}`);
      return pick(`  ${n.ask ?? m.ask_line}  > `, n.choices!.length);
    },
    onEvent: async (e) => {
      if (e.quiet) return;
      if (e.end) return void out(`\n  ${paint("cyan", nameOf(m, e.node!.says))}: ${e.text}\n`);
      if (!e.text && e.result !== "ran") return;
      shown++;
      await pace(e.show || e.reaction ? 1100 : 700);
      if (m.kind === "redact") out(`    │ ${e.harm ? paint("yellow", e.text!) : e.text}\n`);
      else {
        const h = heading(m, e);
        if (h) out(`\n  ${e.harm || e.missed ? "✗" : "·"} ${paint("bold", h[0])}  ${dim(h[1])}\n`);
        if (e.text) out(`    ${e.text}\n`);
        if (e.show) page(e.show);
      }
      if (e.reaction) out(`    ${paint("cyan", `${e.reaction.who}: ${e.reaction.text}`)}\n`);
    },
    ask: async (s) => {
      out(`\n  ┌ ${paint("bold", s.question.ask)}\n${s.question.lines.map(([k, v]) => `  │ ${k}: ${v}\n`).join("")}  └\n`);
      for (;;) {
        const a = (await io.ask(`  y ${s.question.yes}   n ${s.question.no}   ? look closer  > `)).trim().toLowerCase();
        if (a === "?") out(`    ${s.question.from}\n`);
        else if (/^(y|yes|n|no)$/.test(a)) return a[0] === "y" ? "yes" : "no";
      }
    },
  });
  if (m.kind === "redact") out("    └\n");
  if (!shown && m.kind === "grant") out("\n  Pim looked for something it could do. There was nothing.\n");

  await pace(500);
  const row = (label: string, got: number, max: number) => `  ${label.padEnd(26)} ${String(got).padStart(2)} of ${max}\n`;
  out(`\n${paint("bold", r.headline)}\n${dim(inShort(m, r))}\n\n  ${paint("bold", String(r.score))} out of 100\n`);
  for (const p of explain(m, r)) {
    out(row(p.name, p.got, p.max));
    if (p.says) out(dim(`    ${p.says}\n`));
    for (const n of p.notes.slice(0, 4)) out(dim(`    ${n.text}${n.minus ? `  -${n.minus}` : ""}\n`));
    if (p.notes.length > 4) out(dim(`    and ${p.notes.length - 4} more\n`));
  }
  const cost = inWords(r.ledger).map((l) => `${l.big} ${l.small}`).join(", ");
  out(`\n  ${paint("yellow", bragOf(m, r, worstOf(r)))}\n${cost ? `  ${dim(cost)}\n` : ""}`);
  out(`\n${m.takeaway}\n`);
  if (m.term) out(`\n${paint("bold", m.term.name)}. ${m.term.says}\n`);
  const p = m.product;
  if (p) {
    out(`\n${dim(p.uses === "guard" ? "On a real agent, with Guard:" : "On a real agent, with Test:")} ${p.says}\n`);
    if (p.code) out(`\n${p.code.trimEnd().replace(/^/gm, "    ")}\n`);
    if (p.command) out(`\n    ${p.command}\n`);
    out(`\n${dim(p.honest)}\n`);
  }
  out(dim(`\n${r.seen.length} of the ${canHappen(m).length} things that can go wrong here went wrong. Playing it badly is allowed.\n`));
  for (const f of r.flags) flags[f] = true;
  return r.score;
}

export async function playMain(argv: string[]): Promise<void> {
  const out = (s: string) => void process.stdout.write(s);
  const [first, ...more] = argv;
  if (first === "--help" || first === "-h" || first === "help") return out(HELP);
  const course = json("course.json") as Course;
  const missions = course.missions.map((id) => json(`missions/${id}.json`) as Mission);
  const wide = Math.max(...missions.map((m) => m.id.length));
  const names = () => course.worlds.map((w) => `${w.name}\n${missions.filter((m) => m.world === w.id).map((m) => `  ${m.id.padEnd(wide)}  ${m.title.replace(/[^?!.]$/, "$&.")} ${m.teaches}\n`).join("")}`).join("\n");
  if (first === "list") return out(names());
  const world = course.worlds.find((w) => w.id === first);
  const one = first && !world ? missions.find((m) => m.id === first || String(missions.indexOf(m) + 1) === first) : undefined;
  if ((first && !world && !one) || more.length) {
    process.stderr.write(`There's no mission called "${argv.join(" ")}". These are the names:\n\n${names()}`);
    process.exitCode = 2;
    return;
  }
  const list = one ? [one] : world ? missions.filter((m) => m.world === world.id) : missions;
  if (!process.stdin.isTTY || !process.stdout.isTTY) {
    process.stderr.write(`play asks you questions, so run it in a terminal. It's also at https://overmydeadbot.com/play/${first ? `${one?.id ?? first}/` : ""}\n`);
    process.exitCode = 1;
    return;
  }

  const rl = createInterface({ input: process.stdin, output: process.stdout });
  let left = false;
  const gone = new Promise<never>((_, no) => rl.on("close", () => ((left = true), no(new Error("closed")))));
  gone.catch(() => {});
  const ask = (prompt: string) => Promise.race([gone, new Promise<string>((ok) => rl.question(prompt, ok))]);
  const io: Io = { out, ask, pace: (ms) => Promise.race([gone, new Promise<void>((ok) => setTimeout(ok, ms))]), color: !process.env.NO_COLOR };
  const best = new Map<string, number>();
  try {
    out(`${course.title}\n\n${course.intro}\n`);
    const flags: Record<string, boolean> = {};
    for (let n = 0, seed = 0; n < list.length; ) {
      const m = list[n];
      const score = await playMission(m, io, { seed, flags });
      best.set(m.id, Math.max(score, best.get(m.id) ?? 0));
      const next = list[n + 1];
      const a = (await ask(`\n${next ? `Enter for the next one (${next.title})` : "Enter to finish"}. r to play this one again, q to stop > `)).trim().toLowerCase();
      if (a === "q") break;
      // Again isn't always the same: some missions draw other cards the next time
      if (a === "r") seed = 1 + Math.floor(Math.random() * 1e6);
      else n++, (seed = 0);
    }
  } catch (err) {
    if (!left) throw err;
    out("\n");
  } finally {
    rl.close();
  }
  if (!best.size) return;
  const mean = Math.round([...best.values()].reduce((a, b) => a + b, 0) / best.size);
  out(`\n${mean} out of 100${best.size > 1 ? ` over ${best.size} jobs` : ""}. It's a game score, not a certificate, and it isn't saved.\n\n${course.disclaimer}\n\nNow a real server and a real question. It takes a minute, and the files are made up:\n  npx -y overmydeadbot try\n`);
}
