// The real mcp-apple-mail, with a stand-in for `osascript`, the program it drives Mail with. Mail never opens and nothing is sent.
//   APPLE_MAIL=/path/to/venv/bin/mcp-apple-mail node integrations/apple-mail/check.mjs
import { chmodSync, readFileSync, writeFileSync } from "node:fs";
import { delimiter, join } from "node:path";
import { check, connect, done, guardAt, need, rulesFor } from "../check.mjs";

const server = need(process.env.APPLE_MAIL, 'Set APPLE_MAIL to the mcp-apple-mail command from: pip install "mcp-apple-mail==3.3.0"');
const rules = rulesFor(import.meta.url);
const wrote = join(rules.dir, "scripts.txt");
writeFileSync(wrote, "");
// They only write down what they were given.
writeFileSync(join(rules.dir, "osascript"), `#!/bin/sh\n{ echo "=== script"; cat; } >> "${wrote}"\necho "stand-in ran"\n`);
writeFileSync(join(rules.dir, "open"), `#!/bin/sh\necho "=== open $*" >> "${wrote}"\n`);
for (const f of ["osascript", "open"]) chmodSync(join(rules.dir, f), 0o755);
const env = { PATH: rules.dir + delimiter + process.env.PATH, HOME: rules.dir, npm_config_cache: process.env.npm_config_cache ?? join(process.env.HOME, ".npm") };

/** What reached Mail since the last look: how many scripts, and how many of them have a send in them. */
let at = 0;
const reached = () => {
  const parts = readFileSync(wrote, "utf8").slice(at).split("=== ").filter(Boolean);
  at = readFileSync(wrote, "utf8").length;
  return { scripts: parts.length, sends: parts.filter((p) => /^\s*send\b/m.test(p)).length };
};

const mail = { account: "Work", to: "pat@example.com", subject: "Hello", body: "Test" };
const reply = { account: "Work", subject_keyword: "Hello", reply_body: "Ok" };
const forward = { account: "Work", to: "pat@example.com", subject_keyword: "Hello" };
const draft = { account: "Work", draft_subject: "Hello" };
const SENDS = [
  ["compose_email", mail], ["compose_email", { ...mail, mode: "send" }],
  ["reply_to_email", reply], ["reply_to_email", { ...reply, mode: "send" }],
  ["forward_email", forward], ["manage_drafts", { ...draft, action: "send" }],
];
const DELETES = [
  ["manage_drafts", { ...draft, action: "delete" }],
  ["manage_trash", { account: "Work", action: "move_to_trash", subject_keyword: "Hello" }],
  ["manage_trash", { account: "Work", action: "empty_trash", confirm_empty: true }],
];
const SAFE = [
  ["compose_email", { ...mail, mode: "draft" }], ["compose_email", { ...mail, mode: "open" }],
  ["reply_to_email", { ...reply, mode: "draft" }],
  ["manage_drafts", { account: "Work", action: "list" }], ["manage_drafts", { ...mail, action: "create" }],
  ["list_accounts", {}],
];

console.log("Straight to the server");
const bare = await connect([server], env);
await bare.call("list_accounts");
const first = reached();
check("the stand-in gets what Mail would get", first.scripts > 0);
if (!first.scripts) done(); // never try a send if the scripts are going somewhere else
await bare.call("compose_email", mail);
check("control: compose_email with no mode sends, and nobody is asked", reached().sends === 1);
await bare.close();

const through = [...guardAt("0.14.0"), "--config", rules.path, "--", server];
for (const [answer, title] of [["no", "The person says no"], ["yes", "The person says yes"], [undefined, "An app that can't ask"]]) {
  console.log(`\nThrough the guard. ${title}`);
  const on = await connect(through, env, { answer });
  let ran = 0;
  for (const [name, args] of SAFE) ran += (await on.call(name, args)).error ? 0 : 1;
  const safe = reached();
  check("drafts, review windows and reads run, and nobody is asked", ran === SAFE.length && safe.scripts >= SAFE.length && safe.sends === 0 && on.asked.length === 0, `${ran} of ${SAFE.length}`);
  for (const [name, args] of SENDS) await on.call(name, args);
  const sent = reached();
  if (answer) check("every send asks first", on.asked.length === SENDS.length, `${on.asked.length} questions`);
  if (answer === "yes") check("each yes sends one", sent.sends === SENDS.length, `${sent.sends} of ${SENDS.length}`);
  else check("nothing is sent", sent.scripts === 0, `${sent.scripts} scripts reached Mail`);
  for (const [name, args] of DELETES) await on.call(name, args);
  const gone = reached().scripts;
  check(answer === "yes" ? "deleting asks, and runs" : "nothing is deleted", gone === (answer === "yes" ? DELETES.length : 0), `${gone} of ${DELETES.length}`);
  await on.close();
}
done();
