// The real plugin and the real Career-Ops readers, with a made-up tracker in a temporary folder. Your own files aren't opened.
//   CAREER_OPS=/path/to/career-ops PLUGIN=/path/to/career-ops-plugin-workspace-mcp node integrations/career-ops/check.mjs
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { check, connect, done, guardAt, need, rulesFor } from "../check.mjs";

const base = need(process.env.CAREER_OPS, "Set CAREER_OPS to a clone of career-ops-hq/career-ops.");
const server = need(process.env.PLUGIN && join(process.env.PLUGIN, "bin", "server.mjs"), "Set PLUGIN to a clone of theridgerugby/career-ops-plugin-workspace-mcp.");
const rules = rulesFor(import.meta.url);

// Made up: two of the states are the usual ones, and one has an employer's name typed into it.
const data = mkdtempSync(join(tmpdir(), "omdb-tracker-"));
mkdirSync(join(data, "data"));
const row = (n, city, state) => `| ${n} | 2026-01-0${n - 9} | ZEBRACORP | QUOKKAROLE | ${city} | N/A | ${state} | no | — | PRIVATENOTE | — |`;
writeFileSync(join(data, "data", "applications.md"), [
  "| # | Date | Company | Role | Location | Score | Status | PDF | Report | Notes | URL |", "|---|---|---|---|---|---|---|---|---|---|---|",
  row(10, "Toronto", "Evaluated"), row(11, "Vancouver", "Applied"), row(12, "Vancouver", "Waiting on ZEBRACORP"), "",
].join("\n"));
const command = [process.execPath, server, "--code-root", base, "--data-root", data];
const HIDDEN = [["list_jobs", {}], ["get_job", { id: "application:10" }], ["get_application_files", { id: "application:10" }]];
/** The answer without the time it was asked, which is never the same twice. */
const body = (text) => { const { snapshot_at, ...rest } = JSON.parse(text); return JSON.stringify(rest); };

console.log("Straight to the plugin");
const bare = await connect(command);
check("the plugin offers its tools", (await bare.names()).length === 4);
const open = await bare.call("list_jobs");
check("control: list_jobs gives the employer and the role", /ZEBRACORP/.test(open.text) && /QUOKKAROLE/.test(open.text));
const counts = await bare.call("workspace_summary");
await bare.close();

console.log("\nThrough the guard");
const on = await connect([...guardAt("0.15.2"), "--config", rules.path, "--", ...command]);
const shown = await on.names();
check("the app sees one tool", shown.join() === "workspace_summary", shown.join(", "));
const same = await on.call("workspace_summary");
check("the counts are the same as without it", !same.error && body(same.text) === body(counts.text));
check("no role, note or path in the answer", !/QUOKKAROLE|PRIVATENOTE/.test(same.text) && !same.text.includes(data));
check("known limit: a state with an employer typed into it still shows", same.text.includes("Waiting on ZEBRACORP"));
let refused = 0;
for (const [name, args] of HIDDEN) {
  const r = await on.call(name, args);
  if (r.error && !/ZEBRACORP|QUOKKAROLE/.test(r.text)) refused++;
}
check("the other three are refused when called by name", refused === 3, `${refused} of 3`);
await on.close();
done();
