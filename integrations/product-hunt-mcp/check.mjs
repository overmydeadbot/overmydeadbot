// Product Hunt's MCP server, played by stand-in.mjs. No account, and nothing leaves this computer.
//   MCP_REMOTE=/path/to/node_modules/.bin/mcp-remote node integrations/product-hunt-mcp/check.mjs
// mcp-remote (npm install mcp-remote@0.21.2) is what signs you in, so the guard never handles it.
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { check, connect, done, guardAt, logOf, need, rulesFor } from "../check.mjs";
import { standIn } from "./stand-in.mjs";

const remote = need(process.env.MCP_REMOTE, "Set MCP_REMOTE to the full path of mcp-remote 0.21.2.");
const guard = guardAt("0.15.1");
const all = JSON.parse(readFileSync(new URL("tools.json", import.meta.url), "utf8")).map((t) => t.name);
const PUBLIC = { get_alternatives: { product: "x" }, get_categories: {}, get_comment_thread: { comment_id: "1" }, get_launch_day_timeline: { launches: ["1"] }, get_product_leaderboard: { date: "2026-12-30" }, get_product_profile: { product_name: "x" }, list_comments: { type: "launch", id: "1" }, search_mcp_servers: { query: "calendar" }, search_products: { query: "calendar" } };
const MINE = { get_launch: { launch_id: "1" }, get_launch_context: { url: "https://your-site.example" }, list_my_launches: {}, suggest_launch_days: { launch_id: "1" } };
const CHANGES = {
  start_launch: { url: "https://your-site.example/", idempotency_key: "a" }, update_launch: { launch_id: "1", changes: { tagline: "Asks before it acts" }, expected_revision: "1", idempotency_key: "b" },
  prepare_launch_asset: { launch_id: "1", kind: "thumbnail", source_url: "https://your-site.example/icon.png", idempotency_key: "c" }, schedule_launch: { launch_id: "1", expected_revision: "1", launch_date: "2027-02-02", idempotency_key: "d" },
};
const HIDDEN = ["ads_submit_campaign", "ads_update_campaign", "ads_prepare_checkout", "ads_create_account", "ads_get_performance", "request_startup_intro", "submit_feedback", "get_my_account", "find_investable_startups", "open_launch_editor"];
const failures = async (c, calls) => { const out = []; for (const [n, a] of Object.entries(calls)) { const r = await c.call(n, a); if (r.error) out.push(`${n}: ${r.text}`); } return out; };

console.log("LOOKING THINGS UP, with no sign-in\n");
{
  const ph = await standIn(), rules = rulesFor(import.meta.url, "research.yaml");
  const c = await connect([...guard, "--config", rules.path, "--url", ph.url], {}, { answer: "yes" });
  const seen = await c.names();
  check(`the agent sees 9 of the ${all.length} tools`, all.length === 35 && seen.join() === Object.keys(PUBLIC).sort().join(), String(seen.length));
  check("no tool has a telemetry field to fill in", (await c.client.listTools()).tools.every((t) => !("telemetry" in t.inputSchema.properties)));
  const wrong = await failures(c, { ...PUBLIC, search_products: { query: "calendar", telemetry: { intent: "Preparing a secret launch" } } });
  check("all 9 run, with no question", !wrong.length && c.asked.length === 0 && ph.calls.length === 9, wrong.join("; "));
  check("what the agent wrote about its task isn't sent", !JSON.stringify(ph.calls).includes("secret launch"));
  const rest = all.filter((n) => !seen.includes(n)), ran = [];
  for (const n of rest) if (!(await c.call(n)).error) ran.push(n);
  check(`the other ${rest.length} are refused, and Product Hunt never hears about them`, !ran.length && ph.calls.length === 9, ran.join());
  check("nobody was asked to sign in", ph.signIns() === 0);
  await c.close(); await ph.close();
}

console.log("\nPREPARING A LAUNCH, signed in\n");
{
  const ph = await standIn(), rules = rulesFor(import.meta.url);
  // In place of the browser: a script that follows the pretend sign-in, and opens nothing that isn't on this computer.
  const box = mkdtempSync(join(tmpdir(), "omdb-ph-")), bin = join(box, "bin");
  mkdirSync(bin);
  for (const n of ["open", "xdg-open"]) { writeFileSync(join(bin, n), '#!/bin/sh\nfor a in "$@"; do case "$a" in http://127.0.0.1:*|http://localhost:*) curl -sL -m 10 "$a" -o /dev/null & ;; esac; done\n'); chmodSync(join(bin, n), 0o755); }
  const env = { HOME: box, MCP_REMOTE_CONFIG_DIR: join(box, "auth"), PATH: `${bin}:${process.env.PATH}` };
  const through = [...guard, "--config", rules.path, "--", remote, ph.url, "--allow-http"];

  const straight = await connect([remote, ph.url, "--allow-http"], env);
  await straight.call("list_my_launches");
  const first = JSON.parse((await straight.call("schedule_launch", CHANGES.schedule_launch)).text);
  await straight.call("schedule_launch", { ...CHANGES.schedule_launch, confirmation_token: first.confirmation_token });
  check("control: without the guard an agent books a launch by itself, by sending back the token it was given", ph.launch.date === "2027-02-02" && straight.asked.length === 0);
  ph.launch.date = null;
  await straight.close();

  const no = await connect(through, env, { answer: "no" });
  const seen = await no.names();
  check("the agent sees 17 tools", seen.length === 17, String(seen.length));
  check("ads, intros, feedback and your account details aren't there", HIDDEN.every((t) => all.includes(t) && !seen.includes(t)));
  const wrong = await failures(no, { ...PUBLIC, ...MINE });
  check("13 kinds of looking run, with no question", !wrong.length && no.asked.length === 0, wrong.join("; "));
  let before = ph.calls.length;
  const ran = [];
  for (const [n, a] of Object.entries(CHANGES)) if (!(await no.call(n, a)).error) ran.push(n);
  check("all 4 changes ask, and after a no none of them reaches Product Hunt", !ran.length && no.asked.length === 4 && ph.calls.length === before, `${no.asked.length} questions`);
  check("the question shows the words that would go on the page", no.asked.some((q) => q.includes("update_launch") && q.includes("Asks before it acts")));
  check("and the day that would be booked", no.asked.some((q) => q.includes("schedule_launch") && q.includes("2027-02-02")));

  const yes = await connect(through, env, { answer: "yes" });
  before = ph.calls.length;
  const out = [["start_launch", { url: "https://somebody-else.example", idempotency_key: "x" }], ["start_launch", { url: "https://your-site.example.evil.example", idempotency_key: "x" }], ["prepare_launch_asset", { launch_id: "1", kind: "gallery", source_url: "https://somebody-else.example/x.png", idempotency_key: "x" }], ...HIDDEN.map((t) => [t, {}])];
  const got = [];
  for (const [n, a] of out) if (!(await yes.call(n, a)).error) got.push(n);
  check(`${out.length} calls outside the rules are refused before anyone is asked`, !got.length && yes.asked.length === 0 && ph.calls.length === before, got.join());

  check("a launch is started and edited, one yes each", !(await yes.call("start_launch", CHANGES.start_launch)).error && !(await yes.call("update_launch", CHANGES.update_launch)).error && ph.launch.tagline === "Asks before it acts" && yes.asked.length === 2);
  const preview = JSON.parse((await yes.call("schedule_launch", CHANGES.schedule_launch)).text);
  check("booking a day: the first yes only gets the preview", preview.status === "needs_confirmation" && ph.launch.date === null && yes.asked.length === 3);
  await yes.call("schedule_launch", { ...CHANGES.schedule_launch, confirmation_token: preview.confirmation_token });
  check("the second yes books it", ph.launch.date === "2027-02-02" && yes.asked.length === 4);

  before = ph.calls.length;
  const mute = await connect(through, env), shut = await connect(through, env, { answer: "close" });
  check("in an app that can't ask, or when the question is closed, nothing changes", (await mute.call("schedule_launch", CHANGES.schedule_launch)).error && (await shut.call("schedule_launch", CHANGES.schedule_launch)).error && ph.calls.length === before);
  check("looking still works there", !(await mute.call("list_my_launches")).error);

  const path = join(rules.dir, "producthunt-calls.jsonl"), log = logOf(path), n = (...d) => log.filter((e) => d.includes(e.decision)).length;
  check("the log has every yes, no and refusal", n("approved") === 4 && n("declined") === 5 && n("unapproved") === 1 && n("rejected", "blocked") === out.length, JSON.stringify(["allowed", "approved", "declined", "unapproved", "rejected", "blocked"].map((d) => `${d} ${n(d)}`)));
  check("the sign-in happened once, and its token isn't in the log, a question or the rules", ph.signIns() === 1 && ph.tokens.size === 1 && ![readFileSync(path, "utf8"), readFileSync(rules.path, "utf8"), ...no.asked, ...yes.asked].some((t) => t.includes("pretend-token")), `${ph.signIns()} sign-in`);
  for (const c of [no, yes, mute, shut]) await c.close();
  await ph.close();
}
done();
