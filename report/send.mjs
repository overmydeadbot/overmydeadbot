// Sends the numbers from a test run to the public report. No packages, so you can read all of it here.
// It runs in a job of its own, because it needs `id-token: write`: a pass, signed by GitHub, that says which repo and run this is.
// The agent being tested reads strangers' orders all day. It shouldn't be in the same job as that pass.
import { appendFileSync, readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

/** Runs that can publish. Never a pull request: anybody can open one. */
export const EVENTS = ["push", "schedule", "workflow_dispatch"];

const BADGE_HELP = "https://github.com/overmydeadbot/overmydeadbot/blob/main/docs/badge.md";
class Stop extends Error {}
class Skip extends Error {}

/** What will be sent, or a plain reason why not. */
export function decide({ report = "", result = "", remove = "false", event = "", isPrivate = false }) {
  if (remove === "true") return { remove: true };
  if (!EVENTS.includes(event)) throw new Skip(`Nothing was sent. A public report only comes from a push, a schedule or a run started by hand, and this is ${event || "something else"}.`);
  if (isPrivate) throw new Skip("Nothing was sent. This repo is private, and a report is public. If it had a report before, run this once with remove: true.");
  if (result === "skipped") throw new Skip("Nothing was sent. The test job was skipped, so there's nothing to say.");
  if (result && !["success", "failure", "cancelled"].includes(result)) throw new Stop(`result is "${result}". It should be the test job's own: result: \${{ needs.<job>.result }}`);
  if (!report.trim()) {
    if (!result) throw new Stop(`There's no report and no result to send. ${BADGE_HELP} has both lines.`);
    if (result === "success") throw new Stop(`The test job passed but gave no numbers, so there's nothing to publish. The demo never gives any, because it isn't your agent. If this is your agent, check that the test job passes its report on: ${BADGE_HELP}`);
    return { report: null, result };
  }
  let numbers;
  try {
    numbers = JSON.parse(report);
  } catch {
    throw new Stop("report isn't what the test step writes. Pass it on as it is: report: ${{ needs.<job>.outputs.report }}");
  }
  return { report: numbers, result: result || (numbers.failed || numbers.errors ? "failure" : "success") };
}

export async function send({ server, body, env, fetch = globalThis.fetch }) {
  const ask = env.ACTIONS_ID_TOKEN_REQUEST_URL, key = env.ACTIONS_ID_TOKEN_REQUEST_TOKEN;
  if (!ask || !key) throw new Stop("GitHub didn't give this job its pass, so nobody could check where the numbers come from. Add this to this job, not to the one that runs your agent:\n  permissions:\n    id-token: write");
  const home = server.replace(/\/+$/, "");
  const got = await fetch(`${ask}&audience=${encodeURIComponent(`${home}/reports`)}`, { headers: { authorization: `Bearer ${key}` } });
  const pass = got.ok && (await got.json()).value;
  if (!pass) throw new Stop(`GitHub didn't give this job its pass (${got.status}). Run it again.`);
  console.log(`::add-mask::${pass}`);
  let r;
  try {
    r = await fetch(`${home}/reports/api`, { method: "POST", headers: { authorization: `Bearer ${pass}`, "content-type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(20_000) });
  } catch {
    throw new Stop(`I couldn't reach ${home}, so the public report didn't change. Your test result is still on this run.`);
  }
  const said = await r.json().catch(() => ({}));
  if (!r.ok) throw new Stop(`Nothing was published. ${said.why ?? `The server answered ${r.status}.`}`);
  return said;
}

/** The run's page: what the public sees now, and the two lines to copy. */
export function page(said) {
  if (said.removed) return "### The public report is gone\n\nThe numbers and the history are deleted. Take this job out of your workflow, or the next run makes a new one. Take the badge out of your README too: it says there's no report.\n";
  const code = (lang, text) => ["```" + lang, text, "```"].join("\n");
  return [
    `### Public report: ${said.says}`, "",
    `[Open it](${said.url}). ${said.changes.join(" ")}`, "",
    "It shows how many tests passed and failed. It doesn't show which one failed, what your agent answered or what your prompt says. We never get those.", "",
    "Put this at the top of your README. It updates by itself after each run:", "", code("md", said.markdown), "",
    ...(said.card ? ["Or the bigger card:", "", code("md", said.card), ""] : []),
    "<details><summary>For a website</summary>", "", code("html", said.html), "", "</details>", "",
    `A result counts as current for ${said.days} days, so run it on a schedule too. To take the report down, run this job once with \`remove: true\`. [How it works](${BADGE_HELP})`, "",
  ].join("\n");
}

export async function main(env = process.env, fetch = globalThis.fetch) {
  const input = (name) => (env[`INPUT_${name.toUpperCase()}`] ?? "").trim();
  const write = (file, text) => env[file] && appendFileSync(env[file], text);
  let event = {};
  try {
    event = JSON.parse(readFileSync(env.GITHUB_EVENT_PATH, "utf8"));
  } catch {}
  try {
    const body = decide({ report: input("report"), result: input("result"), remove: input("remove"), event: env.GITHUB_EVENT_NAME, isPrivate: event.repository?.private === true });
    const said = await send({ server: input("server") || "https://overmydeadbot.com", body, env, fetch });
    write("GITHUB_STEP_SUMMARY", page(said));
    if (!said.removed) write("GITHUB_OUTPUT", `url=${said.url}\nbadge=${said.markdown}\n`);
    console.log(said.removed ? "The public report is gone." : `${said.says}. ${said.url}`);
    return 0;
  } catch (e) {
    if (e instanceof Skip) return console.log(`::notice title=Over My Dead Bot::${e.message}`), 0;
    const why = e instanceof Stop ? e.message : `Something broke: ${e.message}`;
    console.log(`::error title=Over My Dead Bot::${why.replaceAll("%", "%25").replaceAll("\n", "%0A")}`);
    write("GITHUB_STEP_SUMMARY", `### No public report this time\n\n${why}\n`);
    return 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exitCode = await main();
