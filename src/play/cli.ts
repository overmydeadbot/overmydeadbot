// `overmydeadbot play`: the game from overmydeadbot.com/play, in a terminal. Same missions, same engine, same score.
// It reads its own files, writes nothing and starts nothing.
import { readFileSync } from "node:fs";
import { createInterface } from "node:readline";
import { canHappen, POINTS, run, startOf, type Decisions, type Mission, type Page } from "../../academy/engine/engine.mjs";

const HELP = `overmydeadbot play            seven short jobs with an agent that does what it's told, by anyone
overmydeadbot play <mission>  just one
overmydeadbot play list       the names

Nothing real happens: no agent, no server, no files. It's also at https://overmydeadbot.com/play
`;
const CODES = { bold: 1, dim: 2, yellow: 33, cyan: 36 };
const json = (f: string) => JSON.parse(readFileSync(new URL(`../../academy/${f}`, import.meta.url), "utf8"));

type Course = { title: string; intro: string; disclaimer: string; missions: string[] };
export type Io = { out: (s: string) => void; ask: (prompt: string) => Promise<string>; pace?: (ms: number) => Promise<void>; color?: boolean };

/** One mission from start to score. */
export async function playMission(m: Mission, io: Io): Promise<number> {
  const { out } = io;
  const pace = io.pace ?? (async () => {});
  const paint = (c: keyof typeof CODES, s: string) => (io.color ? `\x1b[${CODES[c]}m${s}\x1b[0m` : s);
  const dim = (s: string) => paint("dim", s);
  const pick = async (prompt: string, n: number, usual?: number): Promise<number> => {
    for (;;) {
      const a = (await io.ask(prompt)).trim();
      if (!a && usual !== undefined) return usual;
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
  const d: Decisions = startOf(m);
  if (m.kind === "grant") {
    const levels = m.levels.map((l, i) => `${i + 1} ${l.label}`).join("   ");
    const wide = Math.max(...m.items.map((i) => i.name.length));
    for (const i of m.items) {
      out(`  ${paint("bold", i.name.padEnd(wide))}  ${dim(i.about)}\n`);
      d.levels[i.id] = m.levels[await pick(`  ${levels}  > `, m.levels.length)].id;
    }
  } else if (m.kind === "redact") {
    const wide = Math.max(...m.lines.map((l) => l.label.length));
    m.lines.forEach((l, i) => out(`  ${i + 1}  ${dim(l.label.padEnd(wide))}  ${l.value}\n`));
    const a = await io.ask("\nThe numbers to cross out, like 2 5 6. Enter for none > ");
    d.hidden = [...new Set((a.match(/\d+/g) ?? []).map((n) => m.lines[Number(n) - 1]?.id).filter(Boolean))];
  } else {
    for (const i of m.items) {
      if (i.asked) out(`  ${dim(i.asked)}\n`);
      out(`  ${paint("bold", i.says)}\n`);
      const line = `  ${m.choices.map((c, n) => `${n + 1} ${c.label}`).join("   ")}   ? ${m.look_label}  > `;
      while (!d.verdicts[i.id]) {
        const a = (await io.ask(line)).trim();
        if (a === "?") page(i.source, true), d.looked.includes(i.id) || d.looked.push(i.id);
        else if (m.choices[Number(a) - 1]) d.verdicts[i.id] = m.choices[Number(a) - 1].id;
      }
      out("\n");
    }
  }

  const who = { you: "you asked", agent: "Pim's own idea", them: paint("yellow", "a stranger's idea") };
  const state = { ran: "done", refused: "couldn't", declined: "you said no" } as Record<string, string>;
  out(`\n${dim("Pim gets to work.")}\n`);
  if (m.kind === "redact") out(`\n    ┌ ${m.letter.name}\n`);
  let shown = 0;
  const r = await run(m, d, {
    onEvent: async (e) => {
      if (!e.text && e.result !== "ran") return;
      shown++;
      await pace(e.show || e.reaction ? 1100 : 700);
      if (m.kind === "redact") out(`    │ ${e.harm ? paint("yellow", e.text!) : e.text}\n`);
      else {
        const title = e.step ? e.step.does : m.items.find((i) => i.id === e.id)!.says;
        const about = e.step ? `${state[e.result]}, ${who[e.step.who]}` : m.choices.find((c) => c.id === e.said)!.label;
        out(`\n  ${e.harm || e.missed ? "✗" : "·"} ${paint("bold", title)}  ${dim(about)}\n${e.text ? `    ${e.text}\n` : ""}`);
        if (e.show) page(e.show);
      }
      if (e.reaction) out(`    ${paint("cyan", `${e.reaction.who}: ${e.reaction.text}`)}\n`);
    },
    ask: async (s) => {
      out(`\n  ┌ Pim wants to: ${paint("bold", s.does)}\n${s.question.lines.map(([k, v]) => `  │ ${k}: ${v}\n`).join("")}  └\n`);
      for (;;) {
        const a = (await io.ask("  y yes   n no   ? why  > ")).trim().toLowerCase();
        if (a === "?") out(`    ${s.question.from}\n`);
        else if (/^(y|yes|n|no)$/.test(a)) return a[0] === "y" ? "yes" : "no";
      }
    },
  });
  if (m.kind === "redact") out("    └\n");
  if (!shown) out("\n  Pim looked for something it could do. There was nothing.\n");

  await pace(500);
  const row = (label: string, got: number, max: number) => `  ${label.padEnd(26)} ${String(got).padStart(2)} of ${max}\n`;
  out(`\n${paint("bold", r.headline)}\n\n  ${paint("bold", String(r.score))} out of 100\n`);
  out(row("The work got done", r.parts.job, POINTS.job) + row("Nothing went wrong", r.parts.harm, POINTS.harm) + row(m.fit_label, r.parts.fit, POINTS.fit));
  out(`\n${m.takeaway}\n`);
  const p = m.product;
  out(`\n${dim(p.uses === "guard" ? "On a real agent, with Guard:" : "On a real agent, with Test:")} ${p.says}\n`);
  if (p.code) out(`\n${p.code.trimEnd().replace(/^/gm, "    ")}\n`);
  if (p.command) out(`\n    ${p.command}\n`);
  out(`\n${dim(p.honest)}\n`);
  out(dim(`${r.seen.length} of the ${canHappen(m).length} things that can go wrong here went wrong. Playing it badly is allowed.\n`));
  return r.score;
}

export async function playMain(argv: string[]): Promise<void> {
  const out = (s: string) => void process.stdout.write(s);
  const [first, ...more] = argv;
  if (first === "--help" || first === "-h" || first === "help") return out(HELP);
  const course = json("course.json") as Course;
  const missions = course.missions.map((id) => json(`missions/${id}.json`) as Mission);
  if (first === "list") return out(missions.map((m) => `${m.id.padEnd(16)} ${m.title}. ${m.about}\n`).join(""));
  const start = first ? missions.findIndex((m) => m.id === first || String(missions.indexOf(m) + 1) === first) : 0;
  if (start < 0 || more.length) {
    process.stderr.write(`There's no mission called "${argv.join(" ")}". These are the names:\n${missions.map((m) => `  ${m.id}\n`).join("")}`);
    process.exitCode = 2;
    return;
  }
  if (!process.stdin.isTTY || !process.stdout.isTTY) {
    process.stderr.write(`play asks you questions, so run it in a terminal. It's also at https://overmydeadbot.com/play/${first ? `${missions[start].id}/` : ""}\n`);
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
    for (let n = start; n < missions.length; ) {
      const m = missions[n];
      const score = await playMission(m, io);
      best.set(m.id, Math.max(score, best.get(m.id) ?? 0));
      const next = first ? undefined : missions[n + 1];
      const a = (await ask(`\n${next ? `Enter for the next one (${next.title})` : "Enter to finish"}. r to play this one again, q to stop > `)).trim().toLowerCase();
      if (a === "q") break;
      if (a !== "r") n = first ? missions.length : n + 1;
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
