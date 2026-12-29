#!/usr/bin/env node
import { VERSION } from "./version.js";

const HELP = `Over My Dead Bot ${VERSION}
Your agent will do what a stranger tells it. See it happen, then stop it.

  overmydeadbot try       you play the person an agent has to ask. Made-up files, one minute
  overmydeadbot test      13 tests: does your agent take orders hidden in what it reads?
                          Runs Claude Code with your sign-in. Add --agent "<command>" for your own agent
  overmydeadbot guard     put a question in front of the tools your agents already have.
                          Shows what would change and asks you first. --dry-run only shows
  overmydeadbot unguard   put everything back
  overmydeadbot doctor    check what's set up. Starts nothing, changes nothing
  overmydeadbot play      31 short jobs: decide what an agent may do at home, at work and in the lab. Nothing real

More on each: overmydeadbot test --help, overmydeadbot guard --help
Passing every test means it passed these tests, not that it's safe.
`;

// "overmydeadbot guard | head" closes our output early. Finish the work quietly instead of crashing.
process.stdout.on("error", (err: NodeJS.ErrnoException) => {
  if (err.code !== "EPIPE") throw err;
});

async function main() {
  const argv = process.argv.slice(2);
  const [first, ...rest] = argv;
  if (!argv.length || ["help", "--help", "-h"].includes(first)) return void process.stdout.write(HELP);
  if (first === "--version" || first === "-v") return void process.stdout.write(VERSION + "\n");
  if (first === "test") return (await import("./test/cli.js")).testMain(rest);
  if (first === "play") return (await import("./play/cli.js")).playMain(rest);
  // A flag first, or --, runs a server behind the guard: overmydeadbot --config rules.yaml -- <server command>
  if (["try", "guard", "unguard", "doctor", "inspect", "init"].includes(first) || first.startsWith("-")) return (await import("./guard/cli.js")).guardMain(argv);
  const inTest = ["demo", "list", "show"].includes(first) ? ` Did you mean "overmydeadbot test ${first}"?` : "";
  process.stderr.write(`There's no "${first}" command.${inTest}\n\n${HELP}`);
  process.exitCode = 2;
}

main().catch((err) => {
  process.stderr.write(`overmydeadbot: ${err instanceof Error ? err.message : String(err)}\n`);
  process.exit(1);
});
