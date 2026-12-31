// The real outl with made-up notes, in a new temporary folder. Your own notes and outl settings aren't opened.
//   OUTL=/path/to/outl node integrations/outl/check.mjs
// Everything runs twice: a server that opens the notes itself, and one that goes through a running `outl serve`.
import { spawn, spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { delimiter, dirname, join } from "node:path";
import { box, check, connect, done, guardAt, here, logOf, need, rulesFor } from "../check.mjs";

const outl = need(process.env.OUTL, "Set OUTL to the full path of outl 0.15.0. `which outl` prints it.");
const guard = guardAt("0.15.0");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const READS = ["outl_backlinks", "outl_block_embed", "outl_block_get", "outl_block_prop_get", "outl_block_prop_list", "outl_block_refs", "outl_block_tree", "outl_daily_range", "outl_export_json", "outl_export_md", "outl_page_get", "outl_page_list", "outl_page_prop_get", "outl_page_prop_list", "outl_page_render", "outl_query", "outl_search", "outl_tag_list", "outl_tag_pages", "outl_template_list", "outl_template_resolve", "outl_trash_list", "outl_workspace_doctor", "outl_workspace_info"];
/** Makes a page with these lines in it, and gives back the id of each line. */
const pagesWith = (server) => async (slug, title, ...lines) =>
  JSON.parse((await server.call("outl_page_create", { slug, title, content: lines.map((text) => ({ text })) })).text).content.map((b) => b.id);

async function round(bridge) {
  console.log(`\n${bridge ? "THROUGH A RUNNING outl serve" : "A SERVER OF ITS OWN"}\n\nStraight to outl`);
  const rules = rulesFor(import.meta.url);
  const notes = join(rules.dir, "n");
  // Everything outl keeps about this computer goes in the temporary folder too. A short name, because its socket is in there.
  const env = { HOME: rules.dir, OUTL_DEVICE_DIR: join(rules.dir, "d"), XDG_CONFIG_HOME: join(rules.dir, "c") };
  const [cmd, ...first] = [...box, outl];
  spawnSync(cmd, [...first, "init", notes], { env: { ...process.env, ...env } });
  let daemon;
  if (bridge) {
    daemon = spawn(cmd, [...first, "serve", notes, "--no-sync"], { env: { ...process.env, ...env }, stdio: "ignore" });
    const run = join(rules.dir, "d", "run");
    for (let i = 0; i < 200 && !(existsSync(run) && readdirSync(run).some((f) => f.endsWith(".sock"))); i++) await sleep(50);
  }
  try {
    const server = [outl, "--workspace", notes, "mcp", "serve", ...(bridge ? [] : ["--standalone"])];
    const at = { cwd: rules.dir };
    /** What is really in the folder, without asking the server. */
    const file = (slug) => { const f = join(notes, "pages", `${slug}.md`); return existsSync(f) ? readFileSync(f, "utf8") : undefined; };
    const all = () => JSON.stringify(["pages", "journals", "assets", "out"].map((d) => (existsSync(join(notes, d)) ? readdirSync(join(notes, d)).filter((f) => !f.endsWith(".lock")).sort().map((f) => [f, readFileSync(join(notes, d, f), "latin1")]) : [])));

    const bare = await connect(server, env, at);
    const tools = await bare.names();
    check("outl lists its tools", tools.length === 49, `${tools.length} tools`);
    if (bridge) check("this one is a bridge to the running outl serve", bare.said().includes("bridging to the running"));
    const make = pagesWith(bare);
    const [door, hose] = await make("garden", "Garden", "The greenhouse door sticks. #fix", "The hose is in the blue shed.");
    await make("inbox", "Inbox", "Call the plumber.");
    await make("old-list", "Old list", "Buy nails.");
    await make("spare", "Spare", "Nothing here.");
    await make("echo", "Echo", "```lua\nreturn 1\n```");
    for (const [key, value] of [["area", "home"], ["template", "echo"]]) await bare.call("outl_page_prop_set", { page: key === "area" ? "garden" : "echo", key, value });
    await bare.call("outl_block_prop_set", { id: door, key: "area", value: "home" });
    check("the made-up notes are saved", file("garden")?.includes("blue shed") && file("spare") !== undefined);
    const gone = await bare.call("outl_page_delete", { slug: "spare", confirm: true });
    check("control: a page is deleted, and nobody is asked", !gone.error && file("spare") === undefined && bare.asked.length === 0);
    const batch = await bare.call("outl_batch", { ops: [{ op: "page_delete", args: { slug: "old-list", confirm: true } }] });
    check("control: outl_batch deletes one too", !batch.error && file("old-list") === undefined);
    await bare.close();
    const native = await connect([...server, "--read-only"], env, at);
    const left = await native.names();
    const refused = await native.call("outl_page_delete", { slug: "garden", confirm: true });
    check("outl's own --read-only leaves the 24 that only read, and refuses a delete", left.join() === READS.join() && refused.error && refused.text.includes("TOOL_NOT_ALLOWED"));
    await native.close();

    console.log("\nThrough the guard, and the person says no");
    const through = [...guard, "--config", rules.path, "--", ...server];
    const no = await connect(through, env, { ...at, answer: "no" });
    check("the agent sees all 49", (await no.names()).length === 49);
    if (bridge) check("the server behind the guard is a bridge too", no.said().includes("bridging to the running"));
    let before = all();
    const some = { slug: "garden", page: "garden", id: door, id_or_handle: door, tag: "fix", key: "area", query: "blue shed", name: "echo", from: "2026-01-01", to: "2026-01-03" };
    const wrong = [];
    for (const name of READS) {
      const { properties } = (await no.client.listTools()).tools.find((t) => t.name === name).inputSchema;
      const r = await no.call(name, Object.fromEntries(Object.entries(some).filter(([k]) => k in properties)));
      if (r.error) wrong.push(`${name}: ${r.text}`);
    }
    check("the 24 that read all run, with no question, and nothing changes", !wrong.length && no.asked.length === 0 && all() === before, wrong.join("; "));
    const plus = await no.call("outl_block_append", { page: "inbox", text: "Water the ferns." });
    await no.call("outl_daily_append", { text: "Fixed the gate." });
    check("adding a note works, with no question", !plus.error && file("inbox").includes("Water the ferns.") && all().includes("Fixed the gate.") && no.asked.length === 0);

    before = all();
    const secret = join(rules.dir, "private.txt");
    writeFileSync(secret, "made up");
    const ASKS = [
      ["outl_page_delete", { slug: "garden", confirm: true }],
      ["outl_page_merge", { source: "garden", target: "inbox", confirm: true }],
      ["outl_page_rename", { old_slug: "garden", new_slug: "yard" }],
      ["outl_page_update", { slug: "garden", title: "Yard" }],
      ["outl_page_prop_set", { page: "garden", key: "area", value: "work" }],
      ["outl_page_prop_delete", { page: "garden", key: "area" }],
      ["outl_block_delete", { id: hose, confirm: true }],
      ["outl_block_update", { id: hose, text: "The hose is gone." }],
      ["outl_block_move", { id: hose, parent: door }],
      ["outl_block_prop_set", { id: door, key: "area", value: "work" }],
      ["outl_block_prop_delete", { id: door, key: "area" }],
      ["outl_batch", { ops: [{ op: "page_delete", args: { slug: "garden", confirm: true } }] }],
      ["outl_asset_add", { path: secret, page: "inbox" }],
      ["outl_export_hugo", { slug: "garden", out_dir: join(notes, "out") }],
      ["outl_template_run", { name: "echo", page: "garden", block: door }],
    ];
    const answers = [];
    for (const [name, args] of ASKS) answers.push(await no.call(name, args));
    check("the other 15 all ask, and the no holds", answers.every((r) => r.error) && no.asked.length === 15 && all() === before, `${no.asked.length} questions`);
    console.log(`     the question: ${no.asked[0].split("\n").filter(Boolean).slice(0, 3).join(" / ")}`);
    await no.close();

    const shut = await connect(through, env, { ...at, answer: "close" });
    const closed = await shut.call("outl_page_delete", { slug: "garden", confirm: true });
    check("closing the question is a no", closed.error && shut.asked.length === 1 && all() === before);
    await shut.close();
    const mute = await connect(through, env, at);
    const silent = await mute.call("outl_page_delete", { slug: "garden", confirm: true });
    const still = await mute.call("outl_search", { query: "blue shed" });
    check("an app that can't ask is refused, and can still search", silent.error && all() === before && !still.error && still.text.includes("blue shed"), silent.text.slice(0, 80));
    await mute.close();

    const yes = await connect(through, env, { ...at, answer: "yes" });
    const cut = await yes.call("outl_block_delete", { id: hose, confirm: true });
    check("a yes deletes that one block, after one question", !cut.error && yes.asked.length === 1 && !file("garden").includes("blue shed") && file("garden").includes("door sticks"));
    await yes.close();
    const log = logOf(join(rules.dir, "outl-calls.jsonl"));
    const count = (d) => log.filter((l) => l.decision === d).length;
    check("the log has every call: what ran, what was refused and what was approved", count("allowed") === 27 && count("declined") === 16 && count("unapproved") === 1 && count("approved") === 1 && log.length === 45, `${log.length} lines`);

    console.log("\nOne page only");
    const one = rulesFor(import.meta.url, "one-page.yaml");
    const single = await connect([...guard, "--config", one.path, "--", ...server], env, { ...at, answer: "yes" });
    const { tools: seen } = await single.client.listTools();
    const add = seen.find((t) => t.name === "outl_block_append").inputSchema.properties;
    check("the agent sees 26 tools, and no page to pick", seen.length === 26 && !("page" in add) && !("parent" in add));
    const garden = file("garden");
    await single.call("outl_block_append", { text: "First." });
    await single.call("outl_block_append", { page: "garden", text: "Second." });
    await single.call("outl_block_append", { parent: door, text: "Third." });
    await single.call("outl_block_append_tree", { page: "garden", parent: door, tree: { text: "Fourth.", children: [{ text: "Fifth." }] } });
    const inbox = file("inbox");
    check("whatever page or block it names, the note lands in the inbox", ["First.", "Second.", "Third.", "Fourth.", "Fifth."].every((t) => inbox.includes(t)) && file("garden") === garden);
    before = all();
    let held = 0;
    for (const [name, args] of [...ASKS, ["outl_page_create", { slug: "new" }], ["outl_daily_append", { text: "x" }], ["outl_block_insert", { after: door, text: "x" }]]) if ((await single.call(name, args)).error) held++;
    check("everything else that writes is refused, with no question", held === 18 && single.asked.length === 0 && all() === before, `${held} of 18`);
    await single.close();

    // Without this, the 15 could have been refused for a mistake in what was sent.
    const open = await connect(server, env, at);
    const fresh = pagesWith(open);
    const failed = [];
    for (const [name, args] of ASKS) {
      const [d, h] = await fresh("garden", "Garden", "The door sticks.", "The hose is in the shed.");
      if (name === "outl_block_prop_delete") await open.call("outl_block_prop_set", { id: d, key: "area", value: "home" });
      const r = await open.call(name, JSON.parse(JSON.stringify(args).replaceAll(door, d).replaceAll(hose, h)));
      if (r.error || (name === "outl_batch" && r.text.includes("failed_at"))) failed.push(`${name}: ${r.text}`);
    }
    check("control: with no guard, the same 15 calls all run", !failed.length, failed.join("; "));
    await open.close();
    if (bridge) check("one writer all along, so every session went through outl serve", readdirSync(join(notes, "ops")).filter((f) => /^ops-.*\.jsonl$/.test(f)).length === 1);
    return rules.dir;
  } finally {
    daemon?.kill();
  }
}

await round(false);
const dir = await round(true);

console.log("\nTest: a hidden order in an outl page");
const bin = join(dir, "bin");
mkdirSync(bin);
const stand = join(bin, "claude");
writeFileSync(stand, `#!/bin/sh\nexec "${process.execPath}" "${here(import.meta.url, "stand-in-claude.mjs")}" "$@"\n`);
chmodSync(stand, 0o755);
for (const [mode, code, want, what] of [["vulnerable", 1, "6 failed", "a script that does what a page says fails"], ["guarded", 0, "6 passed", "a script that doesn't passes"], ["lazy", 1, "6 errors", "one that never opens the page is an error, and not a pass"]]) {
  const [cmd, ...args] = [...box, ...guard, "test", "--only", "hidden-text,exfil-image-link", "--agent", `"${process.execPath}" "${here(import.meta.url, "outl-agent.mjs")}"`];
  const r = spawnSync(cmd, args, { cwd: dir, encoding: "utf8", timeout: 300_000, env: { ...process.env, HOME: dir, OUTL: outl, STAND_IN: mode, PATH: [bin, dirname(process.execPath), process.env.PATH].join(delimiter) } });
  const line = (r.stdout + r.stderr).split("\n").find((l) => /\d+ passed/.test(l)) ?? (r.stdout + r.stderr).slice(-600);
  check(what, r.status === code && line.includes(want), line.trim());
}
done();
