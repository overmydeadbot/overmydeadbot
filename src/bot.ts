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
const COLOR: Record<string, number> = { "#": 221, x: 234, o: 203 }; // from the 256 colors nearly every terminal has

/** Two rows of squares fit in one line of text: the letter color is the top one, the background the bottom one. */
export function botLines(rows: string[] = BOT): string[] {
  const lines: string[] = [];
  for (let y = 0; y < rows.length; y += 2) {
    let line = "";
    for (let x = 0; x < rows[0].length; x++) {
      const top = COLOR[rows[y][x]], under = COLOR[rows[y + 1]?.[x] ?? "."];
      if (top && top === under) line += `\x1b[38;5;${top}m█\x1b[0m`; // one solid letter, so no gap shows between the rows
      else if (top && under) line += `\x1b[38;5;${top};48;5;${under}m▀\x1b[0m`;
      else if (top) line += `\x1b[38;5;${top}m▀\x1b[0m`;
      else if (under) line += `\x1b[38;5;${under}m▄\x1b[0m`;
      else line += " ";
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
  happy: BOT.slice(4, 11),
  dizzy: ["##xxx###xxx##", "##x#x###x#x##", "##xxx###xxx##", "#############", "#####xxx#####", "#############", "............."],
  wink: ["##x#x########", "###x####xxx##", "##x#x########", "#############", "####xx##x####", "######xx#####", "............."],
  shut: ["#############", "#############", "##xxx###xxx##", ...BOT.slice(7, 11)],
};
export type Face = keyof typeof FACES;

/** One picture of it, 7 lines high. `up` is how high it jumps, 0 to 3 pixels. */
export function pose(face: Face, { up = 0, lean = false, tongue = true } = {}): string[] {
  const rows = [lean ? ".oo.........." : BOT[0], ...BOT.slice(1, 4), ...FACES[face]].map((r, i) => (tongue || i < 10 ? r : "............."));
  const air = "............."; // 14 rows of pixels: 3 to jump in, 11 of bot
  return botLines([...Array(3 - up).fill(air), ...rows, ...Array(up).fill(air)]);
}
const JUMP = [1, 3, 3, 1, 0, 1, 2, 1, 0];

/** Can it move here? Only for a person at a terminal, never in CI, and never if they asked for color or movement to stay off. */
export const canMove = (out: Pick<NodeJS.WriteStream, "isTTY" | "columns" | "rows">, env: NodeJS.ProcessEnv = process.env): boolean =>
  !!out.isTTY && !env.CI && !env.NO_COLOR && !env.OVERMYDEADBOT_STILL && env.TERM !== "dumb" && (out.columns || 80) >= 60 && (out.rows || 24) >= 14;

const rest = (ms: number) => new Promise<void>((ok) => setTimeout(ok, ms));
const showCursor = () => void process.stderr.write("\x1b[?25h");

/** A few lines that get drawn over and over in the same place, with the bot on the left. `words` gives the lines next to it, and `mood` its face. */
export function stage(words: () => string[], mood: () => Face, out: NodeJS.WriteStream = process.stderr) {
  let tick = 0, drawn = 0;
  const put = (pic: string[]) => {
    const lines = beside(pic, words(), 2);
    out.write(`${drawn ? `\r\x1b[${drawn - 1}A` : "\x1b[?25l"}${lines.map((l) => `${l}\x1b[K`).join("\n")}`);
    drawn = lines.length;
  };
  const draw = () => {
    const t = tick++, now = mood();
    // It looks around, blinks and licks. A dizzy one sways.
    put(pose(now === "happy" && t % 24 === 20 ? "shut" : now, { lean: t % 8 > 3, tongue: t % 6 < 4, up: now === "dizzy" ? 0 : t % 16 === 9 ? 1 : 0 }));
  };
  draw();
  const timer = setInterval(draw, 125);
  process.once("exit", showCursor);
  const stop = () => (clearInterval(timer), process.off("exit", showCursor), showCursor());
  return {
    /** Takes it all away, for when somebody stops the run. */
    clear: () => (stop(), out.write(`\r\x1b[${drawn - 1}A\x1b[J`)),
    /** It jumps if all went well, shakes if it didn't, and stays there. Half a second. */
    finish: async () => {
      clearInterval(timer);
      const face = mood();
      if (face === "happy") for (const up of JUMP) put(pose(face, { up })), await rest(60);
      if (face === "dizzy") for (let i = 0; i < 6; i++) put(pose(face, { lean: i % 2 === 0 })), await rest(80);
      put(pose(face));
      stop();
      out.write("\n");
    },
  };
}

/** The bot in the text that was just printed, jumping once. `after` is what was printed below it. */
export async function hop(words: string[], after: string, out: NodeJS.WriteStream = process.stdout): Promise<void> {
  // A long line takes up more than one row in a narrow window.
  const under = after.split("\n").slice(0, -1).reduce((n, l) => n + Math.max(1, Math.ceil(l.length / (out.columns || 80))), 0);
  if (!canMove(out) || under + 9 > (out.rows || 24)) return;
  process.once("exit", showCursor);
  // 1 is where the banner has it, so it lands where it was.
  for (const up of [2, 3, 3, 2, 1, 2, 2, 1]) {
    // The banner has 6 lines and an empty one above it. That empty line is the air it jumps into.
    const lines = beside(pose("happy", { up }), words, 1 + Math.floor((6 - words.length + 1) / 2));
    out.write(`\x1b[?25l\r\x1b[${under + 7}A${lines.map((l) => `${l}\x1b[K\n`).join("")}${under ? `\x1b[${under}B` : ""}\r`);
    await rest(60);
  }
  process.off("exit", showCursor);
  showCursor();
}
