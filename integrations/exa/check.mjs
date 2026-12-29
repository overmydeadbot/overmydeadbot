// Real exa-mcp-server 3.7.0, in front of a stand-in for Exa's API. No Exa account, no web requests.
//   EXA_MCP=/path/to/exa-mcp-server/dist/stdio.cjs node integrations/exa/check.mjs
import http from "node:http";
import { check, connect, done, guard, need, rulesFor } from "../check.mjs";

const entry = need(process.env.EXA_MCP, "Set EXA_MCP to dist/stdio.cjs of exa-mcp-server 3.7.0.");
const rules = rulesFor(import.meta.url);
let seen = [];
const api = http.createServer((req, res) => {
  seen.push(`${req.method} ${req.url.split("?")[0]}`);
  const page = { id: "http://lantern.example", url: "http://lantern.example", title: "A made-up page", text: "Lantern care, step by step.", highlights: ["Lantern care"], summary: "Lantern care" };
  res.writeHead(200, { "content-type": "application/json" });
  res.end(JSON.stringify({ requestId: "1", results: [page], statuses: [{ id: page.id, status: "success" }], context: page.text }));
});
await new Promise((r) => api.listen(0, "127.0.0.1", r));
const env = { EXA_API_KEY: "made-up", EXA_API_BASE_URL: `http://127.0.0.1:${api.address().port}` };
const server = [process.execPath, entry];
const fetchArgs = { urls: ["http://lantern.example"], url: "http://lantern.example" };

console.log("Straight to the server");
const bare = await connect(server, env);
const all = await bare.names();
check("it offers search and fetch", all.includes("web_search_exa") && all.includes("web_fetch_exa"), all.join(", "));
const got = await bare.call("web_fetch_exa", fetchArgs);
check("control: web_fetch_exa reaches Exa", !got.error && seen.length > 0, seen.join() || got.text.slice(0, 200));
await bare.close();

console.log("\nThrough the guard");
seen = [];
const start = Date.now();
const on = await connect([...guard, "--config", rules.path, "--", ...server], env);
const found = await on.call("web_search_exa", { query: "lantern care" });
check("web_search_exa works", !found.error && found.text.includes("lantern.example"), found.error ? found.text.slice(0, 200) : `first answer after ${((Date.now() - start) / 1000).toFixed(1)}s, ${seen.join()}`);
const shown = await on.names();
check("the agent sees only web_search_exa", shown.join() === "web_search_exa");
seen = [];
for (const name of all.filter((n) => n !== "web_search_exa")) {
  const r = await on.call(name, { ...fetchArgs, query: "x", instructions: "x" });
  check(`${name} by name is refused, and Exa gets nothing`, r.error && r.text.startsWith("overmydeadbot:") && seen.length === 0);
}
await on.close();
api.close();
done();
