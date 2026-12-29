// Real @digitalocean/mcp 1.8.1, in front of a stand-in API. No DigitalOcean account, nothing real.
//   DO_MCP=/path/to/mcp-digitalocean-<platform> node integrations/digitalocean/check.mjs
import http from "node:http";
import { check, connect, done, guard, need, rulesFor } from "../check.mjs";

const bin = need(process.env.DO_MCP, "Set DO_MCP to the server's binary, in @digitalocean/mcp/dist.");
const rules = rulesFor(import.meta.url);
const LOGINS = ["doks-get-kubeconfig", "doks-get-credentials", "docr-docker-credentials", "vector-db-get-credentials", "db-cluster-get-user", "db-cluster-list-users"];

const droplets = new Map([[1, { id: 1, name: "made-up-web-1", status: "active" }]]);
let seen = [];
const api = http.createServer((req, res) => {
  const path = req.url.split("?")[0];
  seen.push(`${req.method} ${path}`);
  if (req.method === "DELETE") { droplets.delete(Number(path.split("/").pop())); res.writeHead(204); return res.end(); }
  res.writeHead(200, { "content-type": "application/json" });
  res.end(JSON.stringify(path === "/v2/droplets" ? { droplets: [...droplets.values()], links: {}, meta: { total: droplets.size } } : {}));
});
await new Promise((r) => api.listen(0, "127.0.0.1", r));
const env = { DIGITALOCEAN_API_TOKEN: "made-up", DIGITALOCEAN_API_ENDPOINT: `http://127.0.0.1:${api.address().port}` };

console.log("Straight to the server, every service on");
const bare = await connect([bin], env);
const { tools } = await bare.client.listTools();
const reads = tools.filter((t) => t.annotations?.readOnlyHint === true).map((t) => t.name);
check("every tool carries a mark", tools.every((t) => t.annotations?.readOnlyHint !== undefined), `${tools.length} tools, ${reads.length} marked read-only`);
await bare.call("droplet-delete", { ID: 1 });
check("control: droplet-delete deletes a droplet", droplets.size === 0, seen.join());
await bare.close();
const all = tools.map((t) => t.name);
droplets.set(1, { id: 1, name: "made-up-web-1", status: "active" });

console.log("\nThrough the guard, every service on");
const wide = await connect([...guard, "--config", rules.path, "--", bin], env);
const kept = await wide.names();
await wide.close();
check("the agent sees the marked reads, less the ones that hand over logins",
  kept.length === reads.length - LOGINS.length && kept.every((n) => reads.includes(n) && !LOGINS.includes(n)), `${kept.length} of ${all.length}`);

console.log("\nThrough the guard, with --services droplets,databases,doks");
const start = Date.now();
const on = await connect([...guard, "--config", rules.path, "--", bin, "--services", "droplets,databases,doks"], env);
const list = await on.call("droplet-list", {});
check("droplet-list works", !list.error && list.text.includes("made-up-web-1"), `first answer after ${((Date.now() - start) / 1000).toFixed(1)}s`);
const shown = await on.names();
const some = await connect([bin, "--services", "droplets,databases,doks"], env);
const offered = await some.names();
await some.close();
const hidden = offered.filter((n) => !shown.includes(n));
check("nothing it sees changes anything", shown.every((n) => reads.includes(n)), `${shown.length} of ${offered.length} tools`);
seen = [];
const answers = await Promise.all(hidden.map((n) => on.call(n, { ID: 1, DropletID: 1, ClusterID: "x", RegistryName: "x", ReadWrite: true })));
check("every other tool is refused when called by name", answers.every((a) => a.error), `${answers.filter((a) => a.error).length} of ${hidden.length}`);
check("none of those calls reached DigitalOcean's API", seen.length === 0, `${seen.length} requests`);
check("the droplet is still there", droplets.size === 1);
await on.close();
api.close();
done();
