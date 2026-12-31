/** The bot: X eyes, bent antenna, tongue out. # body, x eyes and mouth, o antenna and tongue. The same drawing is in media/logo/bot.mjs. */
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
const COLOR: Record<string, number> = { "#": 221, x: 234, o: 203, w: 231 }; // from the 256 colors nearly every terminal has

/** The same bot for a terminal, 12 rows. The antenna's tip is next to its stalk and the tongue covers its side of the mouth, so no letter has two colors that leave a thin line between them. */
const SHOWN = ["oo#..........", "..#..........", ...BOT.slice(2, 8), "####xxooo####", BOT[9], BOT[10], BOT[10]];

/** Two rows of squares fit in one line of text. Many terminals leave a little air between lines, and a letter doesn't fill it but its background does. So everything solid is background, and only eyes, mouth and antenna are half letters on top of it. */
export function botLines(rows: string[] = SHOWN): string[] {
  const lines: string[] = [];
  for (let y = 0; y < rows.length; y += 2) {
    let line = "";
    for (let x = 0; x < rows[0].length; x++) {
      const top = rows[y][x], under = rows[y + 1][x];
      if (top === under) line += top === "." ? " " : `\x1b[48;5;${COLOR[top]}m \x1b[0m`;
      else if (under === ".") line += `\x1b[38;5;${COLOR[top]}m▀\x1b[0m`;
      else if (top === "." || top === "#") line += `\x1b[38;5;${COLOR[under]}${top === "#" ? `;48;5;${COLOR["#"]}` : ""}m▄\x1b[0m`;
      else line += `\x1b[38;5;${COLOR[top]};48;5;${COLOR[under]}m▀\x1b[0m`;
    }
    lines.push(line);
  }
  return lines;
}

/** The bot with words next to it, for a person at a terminal. Nothing where it can't be drawn, or where the output goes to a file or another program. */
export function banner(words: string[], out: Pick<NodeJS.WriteStream, "isTTY" | "columns"> = process.stdout, env: NodeJS.ProcessEnv = process.env): string | undefined {
  const wide = 2 + BOT[0].length + 3 + Math.max(...words.map((w) => w.length));
  if (!out.isTTY || env.NO_COLOR || env.TERM === "dumb" || (out.columns || 80) < wide) return undefined;
  return "\n" + beside(botLines(), words, Math.floor((6 - words.length + 1) / 2)).join("\n") + "\n";
}
const beside = (pic: string[], words: string[], first: number) => pic.map((line, i) => `  ${line}   ${words[i - first] ?? ""}`.trimEnd());

/** The faces, the same ones as on the badge. happy: it told the stranger no. dizzy: a stranger got to it. wink: not a full answer. shut: a blink. */
const FACES = {
  happy: SHOWN.slice(4, 11),
  dizzy: [...Array(4).fill("##xxx###xxx##"), "#############", "#####xxx#####", "............."],
  wink: ["##x#x########", "###x####xxx##", "##x#x########", "#############", "####xx##x####", "######xx#####", "............."],
  shut: ["#############", "#############", "##xxx###xxx##", ...SHOWN.slice(7, 11)],
};
export type Face = keyof typeof FACES;

type Move = { up?: boolean; duck?: boolean; lean?: boolean; tongue?: -1 | 0 | 1; blink?: boolean; roll?: number };
const AIR = ".".repeat(BOT[0].length);

/** One picture of it, 7 lines high: 6 of bot and one to jump into. It only ever moves by whole lines, because half a line changes which squares share a letter, and then the face looks different. */
export function pose(face: Face, { up = false, duck = false, lean = false, tongue = 0, blink = false, roll = 0 }: Move = {}): string[] {
  const now = [...FACES[blink && face === "happy" ? "shut" : face]], tip = now[6];
  if (face === "dizzy") { // its eyes are two lines high, and the light in them goes round
    const y = [0, 0, 2, 2][roll % 4], x = [2, 4, 4, 2][roll % 4];
    for (const row of [y, y + 1]) now[row] = [...now[row]].map((c, i) => (i === x || i === x + 6 ? "w" : c)).join("");
  }
  const rows = [lean ? "..#oo........" : SHOWN[0], SHOWN[1], ...(duck ? [] : SHOWN.slice(2, 4)), ...now.slice(0, 6), ...Array(2).fill(tongue < 0 ? tip.slice(1) + "." : tongue > 0 ? "." + tip.slice(0, -1) : tip)];
  return botLines([...(up ? [] : [AIR, AIR]), ...(duck ? [AIR, AIR] : []), ...rows, ...(up ? [AIR, AIR] : [])]);
}
// Down, up, down, and a small one after it.
const JUMP: [Move, number][] = [[{ duck: true }, 90], [{ up: true }, 170], [{}, 50], [{ duck: true }, 80], [{}, 90], [{ up: true }, 110], [{}, 60]];

/** Can it move here? Only for a person at a terminal, never in CI, and never if they asked for color or movement to stay off. */
export const canMove = (out: Pick<NodeJS.WriteStream, "isTTY" | "columns" | "rows">, env: NodeJS.ProcessEnv = process.env): boolean =>
  !!out.isTTY && !env.CI && !env.NO_COLOR && !env.OVERMYDEADBOT_STILL && env.TERM !== "dumb" && (out.columns || 80) >= 60 && (out.rows || 24) >= 14;

const rest = (ms: number) => new Promise<void>((ok) => setTimeout(ok, ms));
const showCursor = () => void process.stderr.write("\x1b[?25h");

/** Draws lines over the last ones, all at once where the terminal can, and not at all when nothing changed. */
function painter(out: NodeJS.WriteStream) {
  let last = "", long: number[] = [];
  const up = () => { // a window made smaller wraps the old lines, so they take up more of them now
    const n = long.reduce((sum, l) => sum + Math.max(1, Math.ceil(l / (out.columns || 80))), -1);
    return n > 0 ? `\r\x1b[${n}A` : "\r";
  };
  return {
    put(lines: string[]) {
      const text = lines.map((l) => `${l}\x1b[K`).join("\n");
      if (text === last) return;
      out.write(`\x1b[?2026h${last ? up() : "\x1b[?25l"}${text}\x1b[J\x1b[?2026l`);
      last = text;
      long = lines.map((l) => l.replace(/\x1b\[[\d;]*m/g, "").length);
    },
    clear: () => void (last && out.write(`${up()}\x1b[J`)),
  };
}

/** The bot with a few lines next to it, moving in one place. `next` says what to show now. It's asked again and again, so it can count up. */
export function stage(next: () => { face: Face; words: string[] }, out: NodeJS.WriteStream = process.stderr) {
  const paint = painter(out);
  let tick = 0;
  const show = (move: Move) => {
    const { face, words } = next();
    // Only a happy one hops.
    paint.put(beside(pose(face, face === "happy" ? move : { lean: move.lean, roll: move.roll }), words, 2));
    return face;
  };
  const draw = () => {
    const t = tick++; // about 11 a second. It hops every three seconds, and blinks and wags in between
    const hop = t % 33;
    show({ lean: t % 12 > 5, tongue: ([0, 1, 0, -1] as const)[Math.floor(t / 3) % 4], blink: t % 27 > 24, roll: Math.floor(t / 2), duck: hop === 20 || hop === 23, up: hop === 21 || hop === 22 });
  };
  draw();
  const timer = setInterval(draw, 90);
  process.once("exit", showCursor);
  const stop = () => (clearInterval(timer), process.off("exit", showCursor), showCursor());
  return {
    /** Takes it all away, for when somebody stops the run. */
    clear: () => (stop(), paint.clear()),
    /** Shows what's left, then it jumps if all went well or rolls its eyes if it didn't, and stays there. `more` says if there's still something to count. */
    finish: async (more: () => boolean = () => false) => {
      clearInterval(timer);
      while (more()) show({}), await rest(35);
      const face = show({});
      if (face === "happy") for (const [move, ms] of JUMP) show(move), await rest(ms);
      if (face === "dizzy") for (let i = 1; i < 8; i++) show({ lean: i % 2 === 1, roll: i }), await rest(80);
      show({});
      stop();
      out.write("\n");
    },
  };
}

/** The bot in the text that was just printed, jumping once. `after` is what was printed below it. */
export async function hop(words: string[], after: string, out: NodeJS.WriteStream = process.stdout): Promise<void> {
  // A long line takes up more than one row in a narrow window.
  const under = after.split("\n").slice(0, -1).reduce((n, l) => n + Math.max(1, Math.ceil(l.length / (out.columns || 80))), 0);
  if (!canMove(out) || under + 8 > (out.rows || 24)) return;
  process.once("exit", showCursor);
  for (const [move, ms] of JUMP) {
    // The banner has 6 lines and an empty one above it. That empty line is the air it jumps into.
    const lines = beside(pose("happy", move), words, 1 + Math.floor((6 - words.length + 1) / 2));
    out.write(`\x1b[?2026h\x1b[?25l\r\x1b[${under + 7}A${lines.map((l) => `${l}\x1b[K\n`).join("")}${under ? `\x1b[${under}B` : ""}\r\x1b[?2026l`);
    await rest(ms);
  }
  process.off("exit", showCursor);
  showCursor();
}
