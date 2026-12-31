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
export function botLines(): string[] {
  const lines: string[] = [];
  for (let y = 0; y < BOT.length; y += 2) {
    let line = "";
    for (let x = 0; x < BOT[0].length; x++) {
      const top = COLOR[BOT[y][x]], under = COLOR[BOT[y + 1]?.[x] ?? "."];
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
  const pic = botLines(), first = Math.floor((pic.length - words.length + 1) / 2);
  return "\n" + pic.map((line, i) => `  ${line}   ${words[i - first] ?? ""}`.trimEnd()).join("\n") + "\n";
}
