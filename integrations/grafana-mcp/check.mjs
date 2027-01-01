// Grafana's own MCP server, with a pretend Grafana on this computer. No account, no real token, nothing leaves here.
//   MCP_GRAFANA=/path/to/mcp-grafana node integrations/grafana-mcp/check.mjs
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { check, connect, done, guardAt, logOf, need, rulesFor } from "../check.mjs";
import { standIn } from "./stand-in.mjs";

const bin = need(process.env.MCP_GRAFANA, "Set MCP_GRAFANA to the full path of mcp-grafana v2.10.0.");
const guard = guardAt("0.17.0");
const TOKEN = "glsa_made_up"; // Not a token. The checks look for it where it shouldn't be.
const ASK = ["alerting_rules_write", "alerting_silences_write", "create_annotation", "create_folder", "update_dashboard"];
const GONE = ["create_incident", "update_incident", "install_plugin", "create_datasource", "update_datasource", "delete_annotation", "delete_snapshot", "create_snapshot", "grafana_api_request", "query_datasource", "render_grafana_app", "alerting_routing_write", "update_alert_group", "save_chart"];

const hub = await standIn();
// Its usage counts go to Grafana Labs unless you turn them off. They're off here.
const env = { GRAFANA_URL: hub.url, GRAFANA_SERVICE_ACCOUNT_TOKEN: TOKEN, GRAFANA_USAGE_STATS: "disabled" };
const changes = {
  update_dashboard: { dashboard: { uid: "garden", title: "Garden", panels: [] }, overwrite: true, message: "Tidy up" },
  create_folder: { title: "Made by an agent" },
  create_annotation: { text: "Watered the tomatoes", time: 1798761600000 },
  alerting_silences_write: { operation: "create", matchers: [{ name: "alertname", value: "Soil too dry", isEqual: true, isRegex: false }], starts_at: "2027-01-01T00:00:00Z", ends_at: "2027-01-01T01:00:00Z", comment: "Hose is broken" },
  alerting_rules_write: { operation: "create", title: "Soil too wet", folder_uid: "f", rule_group: "garden", condition: "A", for: "5m", no_data_state: "OK", exec_err_state: "OK", org_id: 1, data: [{ refId: "A", datasourceUid: "prom", relativeTimeRange: { from: 600, to: 0 }, model: { expr: "soil_moisture > 80", refId: "A" } }] },
};

try {
  console.log("Straight to the server");
  const bare = await connect([bin], env);
  const all = (await bare.client.listTools()).tools, by = (f) => all.filter((t) => f(t.annotations ?? {}));
  check("Grafana's server lists 88 tools", all.length === 88, `${all.length}`);
  check("12 are marked as able to delete or overwrite, and 10 more change something without that mark", by((a) => a.destructiveHint).length === 12 && by((a) => a.readOnlyHint === false && !a.destructiveHint).length === 10);
  check("create_incident and install_plugin are two of those 10", ["create_incident", "install_plugin"].every((n) => by((a) => a.readOnlyHint === false && !a.destructiveHint).some((t) => t.name === n)));
  const wiped = await bare.call("update_dashboard", changes.update_dashboard);
  check("control: a dashboard loses its only panel, and nobody is asked", !wiped.error && hub.state.dashboards.garden.panels.length === 0 && bare.asked.length === 0, wiped.error ? wiped.text : "");
  const gone = await bare.call("alerting_rules_write", { operation: "delete", rule_uid: "dry" });
  check("control: an alert rule is deleted", !gone.error && !hub.state.rules.dry, gone.error ? gone.text : "");
  const page = await bare.call("create_incident", { title: "Drill", severity: "minor", roomPrefix: "drill" });
  check("control: an incident is opened", !page.error && hub.state.incidents.length === 1, page.error ? page.text : "");
  await bare.close();
  const own = await connect([bin, "--disable-write"], env);
  const left = await own.names();
  check("its own --disable-write takes all five of the changes below away", !ASK.some((t) => left.includes(t)), `${left.length} tools left`);
  await own.close();
  hub.state.dashboards.garden.panels = [{ id: 1, title: "Soil" }];
  hub.state.rules.dry = { uid: "dry", title: "Soil too dry" };

  console.log("\nThrough the guard, and the person says no");
  const rules = rulesFor(import.meta.url), through = [...guard, "--config", rules.path, "--", bin];
  const no = await connect(through, env, { answer: "no" });
  const seen = await no.names();
  check("the agent sees 31 tools", seen.length === 31, `${seen.length}`);
  check("incidents, plugins, data sources, deleting and the raw API aren't there", GONE.every((t) => !seen.includes(t)));
  const wrong = [];
  const reads = [["search_dashboards", { query: "garden" }], ["get_dashboard_by_uid", { uid: "garden" }], ["get_dashboard_summary", { uid: "garden" }], ["list_datasources", {}], ["query_prometheus", { datasourceUid: "prom", expr: "soil_moisture", queryType: "instant", endTime: "now" }], ["alerting_rules_read", { operation: "list" }], ["get_annotations", {}]];
  for (const [name, args] of reads) { const r = await no.call(name, args); if (r.error) wrong.push(`${name}: ${r.text}`); }
  check(`${reads.length} kinds of reading run, with no question`, !wrong.length && no.asked.length === 0, wrong.join("; "));
  const before = hub.changes().length, ran = [];
  for (const name of ASK) if (!(await no.call(name, changes[name])).error) ran.push(name);
  check("all 5 changes ask, and after a no not one reaches Grafana", !ran.length && no.asked.length === 5 && hub.changes().length === before, `${no.asked.length} questions`);
  check("the question names the tool and shows what would be sent", no.asked.some((q) => q.includes("update_dashboard") && q.includes("garden") && q.includes("Tidy up")));

  console.log("\nThings a yes can't open");
  const yes = await connect(through, env, { answer: "yes" });
  const refused = [
    ["deleting an alert rule", "alerting_rules_write", { operation: "delete", rule_uid: "dry" }],
    ["deleting a silence", "alerting_silences_write", { operation: "delete", silence_id: "s1" }],
    ["an alert change that doesn't say what it is", "alerting_rules_write", { rule_uid: "dry" }],
    ["opening an incident", "create_incident", { title: "x", severity: "minor", roomPrefix: "x" }],
    ["installing a plugin", "install_plugin", { pluginId: "x-app", version: "1.0.0" }],
    ["a raw API call", "grafana_api_request", { method: "DELETE", endpoint: "/api/dashboards/uid/garden" }],
    ["deleting a note", "delete_annotation", { id: 1 }],
    ["a query that can write", "query_datasource", { datasourceUid: "sql", queries: [{ refId: "A", rawSql: "DROP TABLE beds" }] }],
  ];
  const start = hub.seen.length, got = [];
  for (const [what, name, args] of refused) if (!(await yes.call(name, args)).error) got.push(what);
  check(`${refused.length} calls outside the rules are refused before anyone is asked`, !got.length && yes.asked.length === 0, got.join("; "));
  check("and Grafana never hears about them", hub.seen.length === start);

  console.log("\nThe person says yes");
  const bad = [];
  for (const name of ASK) { const r = await yes.call(name, changes[name]); if (r.error) bad.push(`${name}: ${r.text}`); }
  const s = hub.state;
  check("all five are made, one yes each", !bad.length && yes.asked.length === 5 && s.dashboards.garden.panels.length === 0 && s.folders.length === 1 && s.notes.length === 1 && s.silences.length === 1 && !!s.rules.made, bad.join("; "));
  await yes.close();

  console.log("\nAn app that can't ask, and a closed question");
  const count = hub.changes().length, mute = await connect(through, env), shut = await connect(through, env, { answer: "close" });
  check("nothing is changed when nobody can be asked", (await mute.call("create_folder", changes.create_folder)).error && hub.changes().length === count);
  check("or when the question is closed", (await shut.call("create_folder", changes.create_folder)).error && hub.changes().length === count);
  check("reading still works there", !(await mute.call("list_datasources", {})).error);
  await mute.close(); await shut.close(); await no.close();

  console.log("\nThe log");
  const path = join(rules.dir, "grafana-calls.jsonl"), log = logOf(path), n = (d) => log.filter((e) => e.decision === d).length;
  check("it has what was said yes to, said no to, and refused", n("approved") === 5 && n("declined") === 6 && n("unapproved") === 1 && n("rejected") + n("blocked") === refused.length, JSON.stringify(Object.fromEntries(["allowed", "approved", "declined", "unapproved", "rejected", "blocked"].map((d) => [d, n(d)]))));
  check("the token reached Grafana", hub.seen.some((r) => r.auth?.includes(TOKEN)));
  check("and it isn't in the log, a question or the rules", ![readFileSync(path, "utf8"), readFileSync(rules.path, "utf8"), ...no.asked, ...yes.asked].some((t) => t.includes(TOKEN)));
} finally {
  await hub.close();
}
done();
