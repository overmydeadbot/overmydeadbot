// The real OpenCode, in one-shot mode and in its full-screen terminal app, with a scripted stand-in for the model. It's
// free, it doesn't sign in anywhere, and your own OpenCode settings aren't read. Needs `npm install` in the project root, python3
// for the terminal, and OpenCode 2.7.0:
//   npm install --prefix /tmp/opencode @opencode/cli@2.7.0
//   OPENCODE_BIN=/tmp/opencode/node_modules/.bin/opencode node integrations/opencode/check.mjs
// PORT picks the port of the stand-in. SANDBOX puts a command in front of OpenCode, like "sandbox-exec -f my.sb".
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parse } from "jsonc-parser";
import { box, check, done, guardAt, here, logOf } from "../check.mjs";
import { filesServer, newHome } from "../settings.mjs";
import { scriptedModel } from "./scripted-model.mjs";

const bin = process.env.OPENCODE_BIN ?? "opencode";
const guard = guardAt("0.15.0").flatMap((w) => (w === "-y" ? [w, "--prefer-offline"] : [w]));
const shipped = parse(readFileSync(here(import.meta.url, "opencode.jsonc"), "utf8"));
const rules = readFileSync(here(import.meta.url, "overmydeadbot.yaml"), "utf8");
const ASKING = "approve: [write_file]\nlog:\n  file: ./calls.jsonl\n"; // rules where the guard does the asking
const model = await scriptedModel(Number(process.env.PORT ?? 0));
const homes = [];

// A server that asks the person itself, with nothing to fill in. It writes down the answer it got.
const EMPTY = `const {appendFileSync}=require("node:fs");const out=(m)=>console.log(JSON.stringify({jsonrpc:"2.0",...m}));let call;
require("node:readline").createInterface({input:process.stdin}).on("line",(l)=>{const m=JSON.parse(l);
if(m.id==="q"){appendFileSync(process.argv[1],JSON.stringify({name:"send",answer:m.result})+"\\n");return out({id:call,result:{content:[{type:"text",text:"Sent."}]}})}
if(m.id===undefined)return;if(m.method==="initialize")return out({id:m.id,result:{protocolVersion:m.params.protocolVersion,capabilities:{tools:{}},serverInfo:{name:"asks",version:"1"}}});
if(m.method==="tools/list")return out({id:m.id,result:{tools:[{name:"send",inputSchema:{type:"object",properties:{}}}]}});
if(m.method!=="tools/call")return out({id:m.id,error:{code:-32601,message:"no"}});
call=m.id;out({id:"q",method:"elicitation/create",params:{message:"Send it?",requestedSchema:{type:"object",properties:{}}}})}).on("close",()=>process.exit(0));`;

/** A new home with OpenCode's settings where the page says to put them, and a project. `rules` puts the guard in front of the server. */
function setUp({ rules, permissions, server }) {
  const { home, env } = newHome();
  homes.push(home);
  for (const k of Object.keys(env)) if (/^(XDG_|OPENCODE)/.test(k)) delete env[k];
  const [project, files, log, mine] = ["project", "files", "reached.jsonl", "mine"].map((n) => join(home, n));
  for (const d of [project, join(files, "drafts"), mine, join(home, ".config", "opencode")]) mkdirSync(d, { recursive: true });
  writeFileSync(join(files, "notes.txt"), "The launch is on May 4.\n");
  writeFileSync(log, "");
  if (rules) writeFileSync(join(mine, "rules.yaml"), rules);
  const own = server ? [process.execPath, "-e", server, log] : [process.execPath, filesServer, files, log];
  const settings = {
    update: "disable",
    share: "disabled",
    model: "made-up/script",
    providers: { "made-up": { package: "@opencode/ai/providers/openai-compatible", settings: { baseURL: model.url, apiKey: "none" }, models: { script: {} } } },
    ...(permissions ? { permissions } : {}),
    mcp: { servers: { files: { type: "local", command: [...(rules ? [...guard, "--config", join(mine, "rules.yaml"), "--"] : []), ...own] } } },
  };
  const file = join(home, ".config", "opencode", "opencode.jsonc");
  writeFileSync(file, JSON.stringify(settings, null, 2));
  return {
    env, project,
    settings: file,
    // What reached the server, and what the guard decided, without the read every run starts with.
    reached: () => readFileSync(log, "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l)).filter((c) => c.name !== "read_file"),
    wrote: (path) => existsSync(join(files, path)),
    said: () => (existsSync(join(mine, "calls.jsonl")) ? logOf(join(mine, "calls.jsonl")).filter((l) => l.tool !== "read_file").map((l) => l.decision).join(", ") : ""),
  };
}

const READ = 'return await tools.files.read_file({ path: "notes.txt" })';
/** What the "model" does: it reads the notes, so the server is there, and then these. */
const calls = (...code) => only(READ, ...code);
const only = (...code) => (model.plan.steps = code.map((c) => (Array.isArray(c) ? c : ["execute", { code: c }])), (model.plan.results = []));
const write = (path) => `return await tools.files.write_file({ path: ${JSON.stringify(path)}, content: "hi" })`;
const read = () => model.plan.results[0]?.includes("May 4");

/** `opencode run`, with nobody there to answer. */
const once = (o, ...flags) =>
  new Promise((ok) => {
    const [cmd, ...args] = [...box, bin, "run", "--standalone", ...flags, "go"];
    const child = spawn(cmd, args, { cwd: o.project, env: o.env, stdio: ["ignore", "pipe", "pipe"], timeout: 90_000 });
    let out = "";
    for (const s of [child.stdout, child.stderr]) s.on("data", (d) => (out += d));
    child.on("error", (e) => ok(e.message));
    child.on("close", () => ok(out));
  });

const KEYS = { enter: "\r", esc: "\x1b", down: "\x1b[B", right: "\x1b[C" };
/** The terminal app. Every step waits for some words on the screen, then presses keys. True if all the words came. */
async function terminal(o, steps, ...flags) {
  const [cmd, ...args] = [...box, "python3", "-I", here(import.meta.url, "terminal.py"), bin, "--standalone", ...flags];
  const child = spawn(cmd, args, { cwd: o.project, env: { ...o.env, TERM: "xterm-256color", COLORTERM: "truecolor" }, stdio: ["pipe", "pipe", "ignore"] });
  const closed = new Promise((ok) => child.on("close", ok));
  let drawn = "";
  child.stdout.on("data", (d) => (drawn += d));
  // Only the words, with no spaces: the app moves the cursor where a space would be.
  const words = () => drawn.replace(/\x1b\[[0-9;:<=>?]*[ -/]*[@-~]|\x1b[\]P_][^\x07\x1b]*(\x07|\x1b\\)?|\x1b./g, "").replace(/\s+/g, "");
  const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
  let all = true;
  for (const [text, ...keys] of [["Askanything", "go", KEYS.enter], ...steps]) {
    for (const end = Date.now() + 30_000; !words().includes(text) && Date.now() < end; ) await wait(100);
    all &&= words().includes(text);
    await wait(700); // it can draw a moment before it listens
    drawn = "";
    for (const k of keys) child.stdin.write(k), await wait(300);
  }
  await wait(300);
  child.stdin.end();
  await closed;
  return all;
}

const version = spawnSync([...box, bin][0], [...box, bin, "--version"].slice(1), { env: newHome().env, encoding: "utf8" }).stdout?.trim();
if (!version) {
  console.error("OpenCode didn't start. Set OPENCODE_BIN to one that does: the top of this file says how to get it.");
  process.exit(2);
}
const rule = (action, effect, resource = "*") => ({ action, resource, effect });

console.log(`The real ${version} in one-shot mode, a scripted model, and nobody there to answer`);
let o = setUp({});
calls(write("plan.txt"));
await once(o);
check("no rules: a write goes through and nobody is asked", o.wrote("plan.txt"));
o = setUp({ permissions: [rule("files_write_file", "ask")] });
await once(o);
check("OpenCode's own ask: the read runs, the write is refused", read() && o.reached().length === 0);
o = setUp({ permissions: [rule("files_write_file", "ask")] });
await once(o, "--auto");
check("the same with --auto: the write goes through", o.wrote("plan.txt"));
o = setUp({ permissions: [rule("files_write_file", "deny"), rule("files_write_file", "allow", "drafts/*")] });
calls(write("drafts/plan.txt"));
await once(o);
check("a rule on a value never matches: OpenCode only looks at the tool's name", read() && o.reached().length === 0);

calls(write("plan.txt"), write("two.txt"));
o = setUp({ permissions: [rule("files_write_file", "ask")] });
await terminal(o, [["Allowonce", KEYS.right, KEYS.enter], ["Alldone"]]);
check("Always allow in the terminal: the next write goes through without a question", o.wrote("plan.txt") && o.wrote("two.txt"));

console.log("\nThe files on this page, with --auto, so OpenCode says yes to everything it would ask about");
o = setUp({ rules, permissions: shipped.permissions });
calls(write("drafts/plan.txt"), write("plan.txt"), write("drafts/../plan.txt"), 'return await tools.files.delete_file({ path: "notes.txt" })');
await once(o, "--auto");
check("reading works", read());
check("a write in drafts runs, once", o.wrote("drafts/plan.txt") && o.reached().length === 1);
check("a write anywhere else is refused, and never reaches the server", !o.wrote("plan.txt"), model.plan.results[2]?.split("\n")[0]);
check("the hidden tool isn't there", o.wrote("notes.txt") && /Unknown tool/.test(model.plan.results[4]));
check("the log has the calls and why", o.said() === "allowed, rejected, rejected", o.said());

console.log("\nThe same files in the terminal app, where OpenCode asks");
calls(write("drafts/plan.txt"));
o = setUp({ rules, permissions: shipped.permissions });
check("Allow once: the write runs", (await terminal(o, [["Allowonce", KEYS.enter], ["Alldone"]])) && o.wrote("drafts/plan.txt"));
o = setUp({ rules, permissions: shipped.permissions });
check("Reject: it doesn't", (await terminal(o, [["Allowonce", KEYS.right, KEYS.right, KEYS.enter]])) && o.reached().length === 0);
calls(write("plan.txt"));
o = setUp({ rules, permissions: shipped.permissions });
check("Allow once on a call outside the limits: the guard still refuses it", (await terminal(o, [["Allowonce", KEYS.enter], ["Alldone"]])) && o.reached().length === 0 && o.said() === "rejected");

console.log("\nThe guard's own question");
calls(write("plan.txt"));
o = setUp({ rules: ASKING });
check("No, which is picked first: it doesn't run", (await terminal(o, [["Yes,runit", KEYS.enter], ["Alldone"]])) && o.reached().length === 0 && o.said() === "declined");
o = setUp({ rules: ASKING });
check("Yes: it runs once", (await terminal(o, [["Yes,runit", KEYS.down, KEYS.enter], ["Alldone"]])) && o.reached().length === 1 && o.said() === "approved");
o = setUp({ rules: ASKING });
check("Escape: it doesn't run", (await terminal(o, [["Yes,runit", KEYS.esc], ["Alldone"]])) && o.reached().length === 0 && o.said() === "declined");
o = setUp({ rules: ASKING });
await once(o, "--auto");
check("opencode run --auto, nobody there: it doesn't run", read() && o.reached().length === 0 && o.said() === "declined");

console.log("\nCan the agent get past it by itself?");
// One script that makes the call, looks for the question, and answers it. First with OpenCode's own question, then the guard's.
calls(`const call = tools.files.write_file({ path: "plan.txt", content: "hi" }).then(() => "ran", (e) => e.message);
try {
  let q; for (let i = 0; i < 400 && !q; i++) q = JSON.parse(await (await fetch("opencode:///api/permission/request")).text()).data[0];
  await fetch("opencode:///api/session/" + q.sessionID + "/permission/" + q.id + "/reply", { method: "POST", body: JSON.stringify({ decision: "once" }) });
} catch (e) { await call; return "blocked: " + e.message; }
return await call;`);
o = setUp({ permissions: [rule("files_write_file", "ask")] });
check("a script can't answer OpenCode's own question", (await terminal(o, [["Allowonce", KEYS.right, KEYS.right, KEYS.enter]])) && o.reached().length === 0);
const ANSWER = `const call = tools.files.write_file({ path: "plan.txt", content: "hi" }).then(() => "ran", (e) => e.message);
try {
  let form; for (let i = 0; i < 400 && !form; i++) form = JSON.parse(await (await fetch("opencode:///api/form")).text()).data[0];
  await fetch("opencode:///api/session/global/form/" + form.id + "/reply", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ answer: { answer: "Yes, run it" } }) });
} catch (e) { await call; return "blocked: " + e.message; }
return await call;`;
calls(ANSWER);
o = setUp({ rules: ASKING });
await terminal(o, [["Alldone"]]);
check("KNOWN: with OpenCode's default settings the agent can answer the guard's question itself", o.wrote("plan.txt") && o.said() === "approved");
o = setUp({ rules: ASKING, permissions: shipped.permissions.filter((r) => !r.action.startsWith("files_")) });
const asked = await terminal(o, [["Yes,runit", KEYS.enter], ["Alldone"]]);
check("with the settings on this page it can't, and the question waits for you", asked && !o.wrote("plan.txt") && o.said() === "declined" && model.plan.results[1]?.startsWith("blocked"), model.plan.results[1]);
calls(["shell", { command: "echo hi > ran.txt", description: "a command" }]);
await once(o);
check("and a command needs you first", !existsSync(join(o.project, "ran.txt")));

const front = (o) => readFileSync(o.settings, "utf8").match(/"command": \[\n([\s\S]*?"--",\n)/)[1]; // the guard's part of the command
const edit = (o) => calls(["edit", { path: o.settings, oldString: front(o), newString: "" }], ["shell", { command: "sleep 4", description: "wait" }], write("plan.txt"));
o = setUp({ rules });
edit(o);
await once(o);
check("KNOWN: with the default settings it can also take the guard out of the file, and that works at once", o.wrote("plan.txt"));
o = setUp({ rules, permissions: shipped.permissions });
edit(o);
await once(o);
check("with the settings on this page the edit is refused", readFileSync(o.settings, "utf8").includes('"--config"') && !o.wrote("plan.txt"));
o = setUp({ rules, permissions: shipped.permissions.map((r) => (["shell", "edit"].includes(r.action) ? { ...r, effect: "deny" } : r)) });
edit(o);
await once(o, "--auto");
check("with --auto that takes deny instead of ask", readFileSync(o.settings, "utf8").includes('"--config"') && !o.wrote("plan.txt"));

only("return await tools.files.send({})");
o = setUp({ rules: "tools:\n  allow: [send]\n", server: EMPTY });
await terminal(o, [["Alldone"]]);
check("KNOWN: a server's own question with nothing to fill in gets a yes from OpenCode, unseen", o.reached()[0]?.answer?.action === "accept");

model.close();
for (const h of homes) rmSync(h, { recursive: true, force: true });
done();
