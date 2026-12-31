// A pretend Product Hunt on this computer. It has the real server's 35 tool names, marks and arguments, read on 2026-12-31,
// and none of its words or data. Like the real one, anyone can list and search, and the account tools answer 401 until you sign in.
// The sign-in is pretend too: it says yes by itself. Everything it's asked is kept in `calls`.
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";

const TOOLS = JSON.parse(readFileSync(new URL("tools.json", import.meta.url), "utf8")).map((t) => ({ ...t, description: `Pretend ${t.name}` }));
const OPEN = ["search_products", "get_product_profile", "get_categories", "get_product_leaderboard", "get_alternatives", "search_mcp_servers", "get_launch_day_timeline", "list_comments", "get_comment_thread", "find_investable_startups"];
const body = (req) => new Promise((ok) => { let s = ""; req.on("data", (d) => (s += d)).on("end", () => ok(s)); });

export async function standIn() {
  const calls = [], tokens = new Set(), launch = { tagline: "", date: null }, codes = new Set();
  let url, previews = new Set(), signIns = 0;

  const answer = (name, a) => {
    if (name === "start_launch") return { launch_id: "1", status: "unscheduled", url: a.url };
    if (name === "update_launch") return (launch.tagline = a.changes?.tagline ?? launch.tagline), { launch_id: "1", saved: true };
    if (name === "schedule_launch") {
      // The real one says it too: the token proves that a preview was sent, not that anybody approved it.
      if (!previews.has(a.confirmation_token)) { const t = randomUUID(); previews.add(t); return { status: "needs_confirmation", confirmation_token: t }; }
      launch.date = a.launch_date;
      return { status: "scheduled", launch_date: a.launch_date };
    }
    return { pretend: name };
  };
  const server = createServer(async (req, res) => {
    const at = new URL(req.url, url), send = (code, x, headers = {}) => { res.writeHead(code, { "content-type": "application/json", ...headers }); res.end(x === undefined ? "" : JSON.stringify(x)); };
    if (at.pathname.startsWith("/.well-known/oauth-protected-resource")) return send(200, { resource: `${url}/mcp`, authorization_servers: [url], scopes_supported: ["launches:read", "launches:write"], bearer_methods_supported: ["header"] });
    if (at.pathname.startsWith("/.well-known/")) return send(200, { issuer: url, authorization_endpoint: `${url}/authorize`, token_endpoint: `${url}/token`, registration_endpoint: `${url}/register`, response_types_supported: ["code"], grant_types_supported: ["authorization_code", "refresh_token"], code_challenge_methods_supported: ["S256"], token_endpoint_auth_methods_supported: ["none"] });
    if (at.pathname === "/register") return send(201, { ...JSON.parse(await body(req)), client_id: "pretend" });
    if (at.pathname === "/authorize") { const code = randomUUID(), back = new URL(at.searchParams.get("redirect_uri")); codes.add(code); signIns++; back.searchParams.set("code", code); if (at.searchParams.get("state")) back.searchParams.set("state", at.searchParams.get("state")); res.writeHead(302, { location: String(back) }); return res.end(); }
    if (at.pathname === "/token") { const p = new URLSearchParams(await body(req)); if (!codes.delete(p.get("code"))) return send(400, { error: "invalid_grant" }); const t = `pretend-token-${randomUUID()}`; tokens.add(t); return send(200, { access_token: t, token_type: "Bearer", expires_in: 3600 }); }
    if (at.pathname !== "/mcp") return send(404, {});
    if (req.method !== "POST") return send(405, {});
    const m = JSON.parse(await body(req)), ok = (result) => send(200, { jsonrpc: "2.0", id: m.id, result });
    if (m.id === undefined) return send(202);
    if (m.method === "initialize") return ok({ protocolVersion: m.params.protocolVersion, capabilities: { tools: {} }, serverInfo: { name: "producthunt-mcp", version: "pretend" } });
    if (m.method === "ping") return ok({});
    if (m.method === "tools/list") return ok({ tools: TOOLS });
    if (m.method !== "tools/call") return send(200, { jsonrpc: "2.0", id: m.id, error: { code: -32601, message: "no" } });
    const { name, arguments: args = {} } = m.params, who = req.headers.authorization?.replace(/^Bearer /, "");
    if (!OPEN.includes(name) && !tokens.has(who)) return send(401, { jsonrpc: "2.0", id: m.id, result: { isError: true, content: [{ type: "text", text: "Connect your account to use this tool." }] } }, { "www-authenticate": `Bearer error="invalid_token", resource_metadata="${url}/.well-known/oauth-protected-resource/mcp", scope="launches:read launches:write"` });
    calls.push({ name, args });
    ok({ content: [{ type: "text", text: JSON.stringify(answer(name, args)) }] });
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  url = `http://127.0.0.1:${server.address().port}`;
  return { url: `${url}/mcp`, calls, launch, tokens, signIns: () => signIns, close: () => (server.closeAllConnections(), new Promise((r) => server.close(r))) };
}
