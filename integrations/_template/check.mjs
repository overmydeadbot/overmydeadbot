// What ran, against what, in one line. No key, no account, made-up data.
//   node integrations/_template/check.mjs
// Works as it is, on the made-up file server next door. Swap in the real server or app, and keep the shape:
// something allowed still works, and the refused call never reaches the tool.
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { check, done, filesServer, guard, newHome, start } from "../settings.mjs";

const { home, env } = newHome(); // a temporary home folder, so nobody's settings are touched
const folder = join(home, "files");
const reached = join(home, "reached.jsonl"); // the made-up server writes down every call it gets
const rules = join(home, "overmydeadbot.yaml");
mkdirSync(folder);
writeFileSync(join(folder, "notes.txt"), "The launch is on May 4.\n");
writeFileSync(reached, "");
copyFileSync(fileURLToPath(new URL("overmydeadbot.yaml", import.meta.url)), rules);

const server = ["node", filesServer, folder, reached];
const [command, ...args] = [...guard, "--config", rules, "--", ...server];
const calls = () => readFileSync(reached, "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l).name);

const app = await start({ command, args }, env, "no"); // a stand-in for an app, with a person who says no
const read = await app.call("read_file", { path: "notes.txt" });
const write = await app.call("write_file", { path: "new.txt", content: "hi" });
const hidden = await app.call("delete_file", { path: "notes.txt" });
await app.close();

check("reading works", !read.refused && read.text.includes("May 4"));
check("the write asked first, and a no stopped it", app.asked() === 1 && write.refused);
check("the hidden tool was refused by name", hidden.refused);
check("only the read reached the server", calls().join() === "read_file", calls().join(", "));
done();
