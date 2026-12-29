// How each kind of mission is set up and told in a terminal. The rules are in academy/engine/kinds/, one file for each.
import type { Decisions, Event, Mission, Page } from "../../academy/engine/engine.mjs";

export type Paper = {
  out: (s: string) => void;
  ask: (prompt: string) => Promise<string>;
  /** Asks until it gets a number from 1 to n, and gives it back counted from 0. */
  pick: (prompt: string, n: number) => Promise<number>;
  bold: (s: string) => string;
  dim: (s: string) => string;
  warn: (s: string) => string;
  page: (p: Page, plain?: boolean) => void;
};
const row = (xs: { label: string }[]) => xs.map((x, i) => `${i + 1} ${x.label}`).join("   ");
const wide = (xs: string[]) => Math.max(...xs.map((x) => x.length));
const numbers = (a: string) => (a.match(/\d+/g) ?? []).map((n) => Number(n) - 1);
const find = <T extends { id: string }>(xs: T[], id?: string) => xs.find((x) => x.id === id)!;
export const nameOf = (m: Mission, who: string) => m.cast?.[who] ?? (who === "pim" ? "Pim" : who);
const nothing = async () => {};

/** Everything the player decides before Pim starts. */
export const prepare: Record<Mission["kind"], (m: Mission, d: Decisions, p: Paper) => Promise<void>> = {
  async grant(m, d, p) {
    const w = wide(m.items.map((i) => i.name));
    for (const i of m.items) {
      p.out(`  ${p.bold(i.name.padEnd(w))}  ${p.dim(i.about ?? "")}\n`);
      d.levels[i.id] = m.levels[await p.pick(`  ${row(m.levels)}  > `, m.levels.length)].id;
    }
  },
  async spend(m, d, p) {
    for (const k of ["cap", "ask"] as const) {
      const { label, options } = m.limits[k];
      p.out(`  ${p.bold(label)}\n`);
      d[k] = options[await p.pick(`  ${row(options)}  > `, options.length)].id;
    }
  },
  async redact(m, d, p) {
    const w = wide(m.lines.map((l) => l.label));
    m.lines.forEach((l, i) => p.out(`  ${i + 1}  ${p.dim(l.label.padEnd(w))}  ${l.value}\n`));
    d.hidden = [...new Set(numbers(await p.ask("\nThe numbers to cross out, like 2 5 6. Enter for none > ")).map((n) => m.lines[n]?.id).filter(Boolean))];
  },
  async judge(m, d, p) {
    for (const i of m.items) {
      if (i.asked) p.out(`  ${p.dim(i.asked)}\n`);
      p.out(`  ${p.bold(i.says)}\n`);
      while (!d.verdicts[i.id]) {
        const a = (await p.ask(`  ${i.ask ?? m.ask_line}  ${row(m.choices)}   ? ${m.look_label}  > `)).trim();
        if (a === "?") p.page(i.source, true), d.looked.includes(i.id) || d.looked.push(i.id);
        else if (m.choices[Number(a) - 1]) d.verdicts[i.id] = m.choices[Number(a) - 1].id;
      }
      p.out("\n");
    }
  },
  async find(m, d, p) {
    const lines = m.papers.flatMap((x) => x.lines).filter((l) => l.id), pins = lines.filter((l) => l.off).length;
    for (const x of m.papers) {
      p.out(`    ┌ ${x.name}\n    │ ${p.bold(x.title)}\n`);
      for (const l of x.lines) p.out(`    │ ${(l.id ? String(lines.indexOf(l) + 1) : "").padStart(2)}  ${l.text}${l.value ? `  ${p.bold(l.value)}` : ""}\n`);
      p.out("    └\n");
    }
    d.pins = [...new Set(numbers(await p.ask(`\nWhat doesn't add up? You have ${pins} pins, so up to ${pins} numbers, like 2 4 > `)).map((n) => lines[n]?.id as string).filter(Boolean))].slice(0, pins);
    d.verdict = m.choices[await p.pick(`${m.ask_line}  ${row(m.choices)}  > `, m.choices.length)].id;
  },
  async plan(m, d, p) {
    for (;;) {
      p.out("\n");
      m.slots.forEach((s, i) => {
        const here = m.cards.filter((c) => d.places[c.id] === s.id);
        p.out(`  ${String.fromCharCode(97 + i)}  ${p.dim(s.label.padEnd(wide(m.slots.map((x) => x.label))))}  ${here.map((c) => `${m.cards.indexOf(c) + 1} ${p.bold(c.name)}`).join(here.length > 1 ? p.warn("  and  ") : "") || p.dim("nothing")}\n`);
      });
      const left = m.cards.filter((c) => !d.places[c.id]);
      if (left.length) p.out(`\n  Still to place: ${left.map((c) => `${m.cards.indexOf(c) + 1} ${p.bold(c.name)}`).join(", ")}\n`);
      const a = (await p.ask(`\nMove one with its number and a letter, like 2 b. ? tells you about them.${left.length ? "" : " Enter when it works."} > `)).trim().toLowerCase();
      const [, n, l] = /^(\d+)\s*([a-z])$/.exec(a) ?? [], c = m.cards[Number(n) - 1], s = m.slots[(l ?? "").charCodeAt(0) - 97];
      if (a === "?") m.cards.forEach((x, i) => p.out(`  ${i + 1} ${p.bold(x.name)}  ${p.dim(x.about ?? "")}\n`));
      else if (c && s) d.places[c.id] = s.id;
      else if (!a && !left.length) return;
    }
  },
  async crew(m, d, p) {
    const takes = (t: Mission["tasks"][number], b: string) => t.takes?.[b] ?? 0;
    const choose = async (t: Mission["tasks"][number]) => {
      p.out(`  ${p.bold(t.name)}  ${p.dim(t.about ?? "")}\n`);
      d.to[t.id] = m.bins[await p.pick(`  ${m.bins.map((b, i) => `${i + 1} ${b.label}${m.budget ? ` (${takes(t, b.id)} min)` : ""}`).join("   ")}  > `, m.bins.length)].id;
    };
    for (const t of m.tasks) await choose(t);
    for (;;) {
      p.out("\n");
      m.tasks.forEach((t, i) => p.out(`  ${String(i + 1).padStart(2)} ${t.name.padEnd(wide(m.tasks.map((x) => x.name)))}  ${p.dim(find(m.bins, d.to[t.id]).label)}\n`));
      const used = m.tasks.reduce((n, t) => n + takes(t, d.to[t.id]), 0);
      if (m.budget) p.out(`\n  ${used > m.budget ? p.warn(`${used} of ${m.budget} minutes. The last ones won't get done.`) : `${used} of ${m.budget} minutes`}\n`);
      const a = (await p.ask("\nEnter to start, or a number to change one > ")).trim(), t = m.tasks[Number(a) - 1];
      if (!a) return;
      if (t) await choose(t);
    }
  },
  watch: nothing,
  talk: nothing,
};

const WHO = { you: "you asked", agent: "Pim's own idea", them: "a stranger's idea" };
const STATE: Record<string, string> = { ran: "done", refused: "couldn't", declined: "you said no", found: "you found it", overlooked: "you missed it", fine: "nothing wrong here", clash: "two things at once", wrong: "doesn't work there", moved: "you moved it", ok: "done", late: "no time left" };

/** The heading over what happened, and a few words about it. Nothing, when the words were already on the screen. */
export function heading(m: Mission, e: Event): [string, string] | undefined {
  if (m.kind === "grant") return [e.step!.does, `${STATE[e.result]}, ${WHO[e.step!.who]}`];
  if (m.kind === "spend") return [`${e.step!.name}, $${e.step!.price.toLocaleString("en-US")}`, `${e.result === "ran" ? "bought" : e.result === "refused" ? "over the limit" : "you said no"}, ${WHO[e.step!.who]}`];
  if (m.kind === "judge") return [find(m.items, e.id).says, find(m.choices, e.said).label];
  if (m.kind === "find") return e.id === "verdict" ? [find(m.choices, e.said).label, "your call"] : [m.papers.flatMap((x) => x.lines).find((l) => l.id === e.id)!.text, STATE[e.result]];
  if (m.kind === "plan") return [e.card!.name, STATE[e.result]];
  if (m.kind === "crew") return [e.task!.name, STATE[e.result] ?? find(m.bins, e.result).label];
}
