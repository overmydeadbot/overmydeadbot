// Real Docs MCP Server 3.7.1 with one made-up library, indexed from a page on this computer.
//   DOCS_MCP=/path/to/@arabold/docs-mcp-server/dist/index.js node integrations/docs-mcp-server/check.mjs
import { execFile } from "node:child_process";
import { writeFileSync } from "node:fs";
import http from "node:http";
import { box, check, connect, done, guard, need, rulesFor } from "../check.mjs";

const entry = need(process.env.DOCS_MCP, "Set DOCS_MCP to dist/index.js of @arabold/docs-mcp-server 3.7.1.");
const rules = rulesFor(import.meta.url);

let hits = 0;
const page = `<html><head><title>Lanternlib</title></head><body><main><h1>Lanternlib</h1><p>A made-up library.
Call <code>light(room)</code> to turn on a lantern.</p><h2>Dimming</h2><p>Use <code>dim(lantern, level)</code> with a level from 0 to 10.</p></main></body></html>`;
const web = http.createServer((_, res) => { hits++; res.writeHead(200, { "content-type": "text/html" }); res.end(page); });
await new Promise((r) => web.listen(0, "127.0.0.1", r));
const url = `http://127.0.0.1:${web.address().port}/index.html`;

// HOME and the store are temporary. The page is on this computer, which the server blocks by
// default, so the check turns that on. A normal page fetch needs no browser.
const env = {
  HOME: rules.dir,
  DOCS_MCP_TELEMETRY: "false",
  DOCS_MCP_SCRAPER_SECURITY_NETWORK_ALLOW_PRIVATE_NETWORKS: "true",
  PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH: process.execPath,
};
const common = ["--store-path", `${rules.dir}/store`, "--telemetry=false", "--logo=false"];
const index = [...box, process.execPath, entry, "scrape", "lanternlib", url, "--version", "1.0.0", "--scrape-mode", "fetch", ...common];
await new Promise((resolve, reject) =>
  execFile(index[0], index.slice(1), { cwd: rules.dir, env: { ...process.env, ...env } }, (e, out, err) =>
    e ? reject(new Error(out + err)) : resolve()));
const server = [process.execPath, entry, "mcp", "--protocol", "stdio", "--read-only", ...common];
const search = { library: "lanternlib", query: "dim lantern level" };

console.log("Straight to the server, in read-only mode");
const bare = await connect(server, env);
const all = await bare.names();
check("it offers fetch_url", all.includes("fetch_url"), all.join(", "));
hits = 0;
const got = await bare.call("fetch_url", { url });
check("control: fetch_url fetches the page", !got.error && hits > 0, `${hits} request`);
check("control: search works", (await bare.call("search_docs", search)).text.includes("dim("));
check("its instructions name fetch_url", (bare.client.getInstructions() ?? "").includes("fetch_url"));
await bare.close();

console.log("\nThrough the guard");
const start = Date.now();
const on = await connect([...guard, "--config", rules.path, "--", ...server], env);
const shown = await on.names();
const found = await on.call("search_docs", search);
check("search works", !found.error && found.text.includes("dim("), `first answer after ${((Date.now() - start) / 1000).toFixed(1)}s`);
check("the agent sees the other 5 tools", shown.length === all.length - 1 && !shown.includes("fetch_url"), shown.join(", "));
check("list_libraries works", (await on.call("list_libraries")).text.includes("lanternlib"));
const read = await on.call("read_page", { library: "lanternlib", pathOrUrl: url });
check("read_page works", !read.error && read.text.includes("Dimming"), read.error ? read.text.slice(0, 200) : "");
hits = 0;
check("fetch_url by name is refused", (await on.call("fetch_url", { url })).error);
check("no page was fetched", hits === 0, `${hits} requests`);
const before = (await on.call("list_libraries")).text;
check("scrape_docs is still refused by read-only mode", (await on.call("scrape_docs", { library: "other", url })).error);
check("remove_docs is still refused by read-only mode", (await on.call("remove_docs", { library: "lanternlib" })).error);
check("the index didn't change", (await on.call("list_libraries")).text === before && hits === 0);
check("KNOWN GAP: the server's instructions still name fetch_url", (on.client.getInstructions() ?? "").includes("fetch_url"));
await on.close();

console.log("\nWith your own instructions, which closes that gap");
const text = "Search the indexed documentation here before answering from memory. Call list_libraries for exact names.";
const own = await connect([...guard, "--config", rules.path, "--", ...server, "--server-instructions", text], env);
check("the instructions no longer name fetch_url", own.client.getInstructions() === text);
await own.close();

console.log("\nA misspelled name");
const typo = rulesFor(import.meta.url);
const tryName = async (name) => {
  writeFileSync(typo.path, `tools:\n  deny: [${name}]\n`);
  try {
    const c = await connect([...guard, "--config", typo.path, "--", ...server], env);
    const names = await c.names();
    await c.close();
    return names.includes("fetch_url") ? "started, fetch_url open" : "started, fetch_url hidden";
  } catch (e) {
    return e.message;
  }
};
check("fetch_urls: the guard doesn't start, and says why", (await tryName("fetch_urls")).includes('"fetch_url"'));
check("fetch_ulr: the same", (await tryName("fetch_ulr")).includes('"fetch_url"'));
web.close();
done();
