// A pretend GitHub for the check: one made-up repository on this computer. GitHub's own server is pointed at it.
// It keeps every request, so the check can tell what really got through.
import { createHash } from "node:crypto";
import { createServer } from "node:http";

const b64 = (s) => Buffer.from(s).toString("base64");
/** What git itself calls a file. The server checks it. */
const sha = (s) => createHash("sha1").update(`blob ${Buffer.byteLength(s)}\0${s}`).digest("hex");
const at = "2026-01-05T09:00:00Z";
const user = { login: "sample-gardener", id: 1, type: "User" };

export async function standIn(owner = "your-name", repo = "your-project") {
  const seen = [];
  const files = { "README.md": "# Garden planner\n\nThe watering page is out of date.\n" };
  const branches = { main: "a".repeat(40) };
  const issues = [{ id: 11, number: 1, node_id: "I_1", title: "The watering page is out of date", state: "open", body: "It still says every day.", user, labels: [], comments: 0, created_at: at, updated_at: at }];
  const pulls = [];
  const comments = [];
  const url = () => `http://127.0.0.1:${server.address().port}`;
  const R = `/api/v3/repos/${owner}/${repo}`;
  const page = (n, extra = {}) => ({ html_url: `${url()}/${owner}/${repo}/${n}`, url: `${url()}${R}/${n}`, ...extra });
  const pull = (b, n) => ({ id: 100 + n, number: n, node_id: `PR_${n}`, state: "open", title: b.title, body: b.body ?? "", draft: b.draft ?? false, user, merged: false, mergeable: true, created_at: at, updated_at: at, head: { ref: b.head, sha: branches[b.head] ?? "b".repeat(40), repo: { full_name: `${owner}/${repo}` } }, base: { ref: b.base, sha: branches.main, repo: { full_name: `${owner}/${repo}` } }, ...page(`pull/${n}`) });

  const answer = (method, path, q, body) => {
    const is = (m, p) => method === m && path === p;
    let m;
    if (is("GET", R)) return { id: 5, name: repo, full_name: `${owner}/${repo}`, default_branch: "main", private: true, owner: { login: owner } };
    if (is("GET", `${R}/issues`)) return issues;
    if (is("GET", `${R}/issues/1`)) return issues[0];
    if (is("GET", `${R}/branches`)) return Object.entries(branches).map(([name, sha]) => ({ name, commit: { sha }, protected: name === "main" }));
    if (is("GET", `${R}/commits`)) return [{ sha: branches.main, commit: { message: "Start", author: { name: "Sample Gardener", date: at } }, author: user, html_url: url() }];
    if (is("GET", `${R}/pulls`)) return pulls;
    if (is("GET", `${R}/releases`)) return [{ id: 1, tag_name: "v1", name: "First", html_url: url(), published_at: at, author: user }];
    if (is("GET", `${R}/releases/latest`)) return { id: 1, tag_name: "v1", name: "First", html_url: url(), published_at: at, author: user };
    if (path.startsWith(`${R}/git/ref/`) || path.startsWith(`${R}/git/refs/heads/`)) {
      const name = decodeURIComponent(path.split("/heads/")[1] ?? "");
      if (method === "GET" && branches[name]) return { ref: `refs/heads/${name}`, object: { type: "commit", sha: branches[name] } };
    }
    if (method === "GET" && path.startsWith(`${R}/git/blobs/`)) { const f = Object.values(files).find((x) => path.endsWith(sha(x))); if (f !== undefined) return { sha: sha(f), encoding: "base64", size: Buffer.byteLength(f), content: b64(f) }; }
    if (is("POST", `${R}/git/refs`)) { branches[body.ref.replace("refs/heads/", "")] = body.sha; return [201, { ref: body.ref, object: { type: "commit", sha: body.sha } }]; }
    if ((m = path.match(/\/contents\/(.*)$/)) && path.startsWith(R)) {
      const name = decodeURIComponent(m[1]);
      if (method === "GET" && files[name] !== undefined) return { type: "file", name, path: name, sha: sha(files[name]), size: Buffer.byteLength(files[name]), encoding: "base64", content: b64(files[name]), ...page(`blob/main/${name}`) };
      if (method === "PUT") { files[name] = Buffer.from(body.content, "base64").toString(); return { content: { name, path: name, sha: sha(files[name]), ...page(`blob/${body.branch}/${name}`) }, commit: { sha: "e".repeat(40), message: body.message, html_url: url() } }; }
    }
    if (is("POST", `${R}/pulls`)) { pulls.push(pull(body, 2 + pulls.length)); return [201, pulls.at(-1)]; }
    if ((m = path.match(/\/pulls\/(\d+)$/)) && method === "GET") { const p = pulls.find((x) => x.number === +m[1]); if (p) return p; }
    if ((m = path.match(/\/pulls\/(\d+)\/merge$/)) && method === "PUT") { const p = pulls.find((x) => x.number === +m[1]); if (p) { p.merged = true; p.state = "closed"; return { merged: true, message: "Merged", sha: "f".repeat(40) }; } }
    if (is("POST", `${R}/issues/1/comments`)) { comments.push(body.body); return [201, { id: comments.length, body: body.body, user, created_at: at, ...page("issues/1") }]; }
    if (is("GET", "/api/v3/search/issues")) return { total_count: 1, incomplete_results: false, items: issues };
    if (is("GET", "/api/v3/search/code")) return { total_count: 0, incomplete_results: false, items: [] };
    if (is("POST", "/api/graphql")) {
      if (/\bnodes\(ids:/.test(body.query ?? "")) return { data: { nodes: [] } };
      const page = { hasNextPage: false, hasPreviousPage: false, startCursor: "", endCursor: "" };
      return { data: { repository: { isPrivate: true, issues: { nodes: [{ number: 1, title: issues[0].title, state: "OPEN", databaseId: 11, body: issues[0].body, author: { login: user.login }, createdAt: at, updatedAt: at, labels: { nodes: [] }, comments: { totalCount: 0 } }], pageInfo: page, totalCount: 1 } } } };
    }
    return [404, { message: "Not Found" }];
  };

  const server = createServer(async (req, res) => {
    const parts = [];
    for await (const d of req) parts.push(d);
    const u = new URL(req.url, "http://x");
    let body;
    try { body = JSON.parse(Buffer.concat(parts).toString() || "{}"); } catch { body = {}; }
    // A GraphQL question is a POST and changes nothing, unless it says mutation.
    const changes = u.pathname === "/api/graphql" ? /^\s*mutation/.test(body.query ?? "") : !["GET", "HEAD"].includes(req.method);
    seen.push({ method: req.method, path: decodeURIComponent(u.pathname), query: u.searchParams.get("q") ?? undefined, body, changes, auth: req.headers.authorization });
    const out = answer(req.method, u.pathname, u.searchParams, body);
    const [status, json] = Array.isArray(out) && typeof out[0] === "number" ? out : [200, out];
    res.writeHead(status, { "content-type": "application/json" });
    res.end(JSON.stringify(json));
  });
  await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
  return { url: url(), seen, files, branches, issues, pulls, comments, changes: () => seen.filter((s) => s.changes), close: () => new Promise((ok) => { server.closeAllConnections(); server.close(ok); }) };
}
