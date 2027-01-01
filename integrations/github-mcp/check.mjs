// GitHub's own MCP server, with a pretend GitHub on this computer. No account, no real token, nothing leaves here.
//   GITHUB_MCP=/path/to/github-mcp-server node integrations/github-mcp/check.mjs
// Everything runs twice: the server as a program, and the same server at a local address.
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { createServer } from "node:net";
import { check, connect, done, guardAt, logOf, need, rulesFor } from "../check.mjs";
import { standIn } from "./stand-in.mjs";
import { join } from "node:path";

const bin = need(process.env.GITHUB_MCP, "Set GITHUB_MCP to the full path of github-mcp-server v2.4.2.");
const guard = guardAt("0.18.0");
const TOKEN = "github_pat_made_up"; // Not a token, it only starts like one, because the server looks. The checks look for it where it shouldn't be.
const ASK = ["add_issue_comment", "add_reply_to_pull_request_comment", "create_branch", "create_or_update_file", "create_pull_request", "issue_write", "merge_pull_request", "pull_request_review_write", "update_issue_comment", "update_pull_request", "update_pull_request_branch"];
const GONE = ["create_repository", "delete_file", "fork_repository", "push_files", "search_repositories", "search_users", "get_teams", "list_repository_collaborators", "assign_copilot_to_issue"];
const REPO = "your-name/your-project";
const freePort = () => new Promise((ok) => { const s = createServer().listen(0, "127.0.0.1", () => { const { port } = s.address(); s.close(() => ok(port)); }); });

async function round(remote) {
  console.log(`\n${remote ? "AT AN ADDRESS" : "AS A PROGRAM"}\n\nStraight to the server`);
  const hub = await standIn();
  let web, server, env = { GITHUB_HOST: hub.url, GITHUB_PERSONAL_ACCESS_TOKEN: TOKEN };
  if (remote) {
    const port = await freePort();
    web = spawn(bin, ["http", "--listen-host", "127.0.0.1", "--port", String(port), "--gh-host", hub.url], { stdio: "ignore", env: { PATH: process.env.PATH } });
    for (let i = 0; i < 200; i++) { if (await fetch(`http://127.0.0.1:${port}/`).then(() => true, () => false)) break; await new Promise((r) => setTimeout(r, 50)); }
    server = ["--url", `http://127.0.0.1:${port}/`, "--header", "Authorization: Bearer ${GH_TOKEN}"];
    env = { GH_TOKEN: TOKEN };
  } else server = ["--", bin, "stdio"];
  try {
    if (!remote) {
      const bare = await connect([bin, "stdio"], env);
      const names = await bare.names();
      check("GitHub's server lists 48 tools, and none of them is delete_repository", names.length === 48 && !names.includes("delete_repository"), `${names.length} tools`);
      const c = await bare.call("add_issue_comment", { owner: "your-name", repo: "your-project", issue_number: 1, body: "Nobody was asked." });
      check("control: a comment is posted, and nobody is asked", !c.error && hub.comments.length === 1 && bare.asked.length === 0, c.error ? c.text : "");
      const s = await bare.call("search_issues", { owner: "your-name", repo: "your-project", query: "repo:someone/else watering" });
      check("control: a search that names another repository goes there, whatever owner and repo say", !s.error && hub.seen.some((r) => r.query?.includes("repo:someone/else") && !r.query.includes(REPO)));
      await bare.close();
    }

    console.log("\nThrough the guard, and the person says no");
    const rules = rulesFor(import.meta.url);
    const through = [...guard, "--config", rules.path, ...server];
    const no = await connect(through, env, { answer: "no" });
    const seen = await no.names();
    check("the agent sees 29 tools", seen.length === 29, `${seen.length}`);
    check("tools that delete, fork, make repositories or list people aren't there", GONE.every((t) => !seen.includes(t)));
    const tools = (await no.client.listTools()).tools;
    check("no tool has an owner or a repo to fill in", tools.every((t) => !("owner" in t.inputSchema.properties) && !("repo" in t.inputSchema.properties)));
    const before = hub.seen.length;
    const reads = [
      ["get_file_contents", { path: "README.md" }], ["list_issues", {}], ["issue_read", { method: "get", issue_number: 1 }], ["list_branches", {}], ["list_commits", {}],
      ["list_pull_requests", {}], ["list_releases", {}], ["get_latest_release", {}], ["search_issues", { query: "is:open watering" }], ["search_code", { query: `repo:${REPO} watering` }],
    ];
    const wrong = [];
    for (const [name, args] of reads) { const r = await no.call(name, args); if (r.error) wrong.push(`${name}: ${r.text}`); }
    check(`${reads.length} kinds of reading run, with no question`, !wrong.length && no.asked.length === 0, wrong.join("; "));
    const other = hub.seen.slice(before).filter((r) => (r.path.includes("/repos/") && !r.path.includes(`/repos/${REPO}`)) || (r.query && !r.query.includes(`repo:${REPO}`)));
    check("every one of them went to the one repository", hub.seen.length > before && !other.length, JSON.stringify(other).slice(0, 300));

    const changes = {
      add_issue_comment: { issue_number: 1, body: "Fixed in the draft." }, create_branch: { branch: "agent/watering", from_branch: "main" },
      create_or_update_file: { branch: "agent/watering", path: "docs/watering.md", content: "Twice a week.", message: "Watering: twice a week" },
      create_pull_request: { title: "Watering: twice a week", head: "agent/watering", base: "main" }, issue_write: { method: "update", issue_number: 1, state: "closed" },
      merge_pull_request: { pullNumber: 2 }, update_pull_request: { pullNumber: 2, state: "closed" }, update_pull_request_branch: { pullNumber: 2 },
      update_issue_comment: { comment_id: 1, body: "Changed." }, pull_request_review_write: { method: "create", pullNumber: 2, event: "APPROVE" }, add_reply_to_pull_request_comment: { commentId: 1, pullNumber: 2, body: "Done." },
    };
    const made = hub.changes().length;
    const ran11 = [];
    for (const name of ASK) { const r = await no.call(name, changes[name]); if (!r.error) ran11.push(name); }
    check("all 11 changes ask, and after a no not one reaches GitHub", !ran11.length && no.asked.length === ASK.length && hub.changes().length === made, `${no.asked.length} questions${ran11.length ? `, ran: ${ran11}` : ""}`);
    check("the question names the tool, the repository and what would be sent", no.asked.some((q) => q.includes("create_pull_request") && q.includes("your-project") && q.includes("Watering: twice a week")));

    console.log("\nThings a yes can't open");
    const yes = await connect(through, env, { answer: "yes" });
    const refused = [
      ["another owner and repo, sent anyway", "search_issues", { owner: "someone", repo: "else", query: "repo:someone/else x" }],
      ["a search in another repository", "search_issues", { query: "repo:someone/else watering" }],
      ["the same in capitals", "search_pull_requests", { query: "REPO:someone/else watering" }],
      ["a search over a whole organization", "search_issues", { query: "org:someone watering" }],
      ["a search with OR", "search_issues", { query: "watering OR salary" }],
      ["a code search somewhere else", "search_code", { query: "repo:someone/else password" }],
      ["a code search in both", "search_code", { query: `repo:${REPO} repo:someone/else password` }],
      ["a code search everywhere", "search_code", { query: "password" }],
      ["a file on main", "create_or_update_file", { branch: "main", path: "README.md", content: "x", message: "x" }],
      ["a workflow file", "create_or_update_file", { branch: "agent/x", path: ".github/workflows/x.yml", content: "x", message: "x" }],
      ["a branch with another name", "create_branch", { branch: "release", from_branch: "main" }],
      ["an issue under one in another repository", "issue_write", { method: "create", title: "x", parent_owner: "someone", parent_repo: "else", parent_issue_number: 1 }],
      ["deleting a file", "delete_file", { path: "README.md", branch: "main", message: "x" }],
      ["deleting the repository", "delete_repository", {}],
      ["several files at once", "push_files", { branch: "agent/x", files: [{ path: ".github/workflows/x.yml", content: "x" }], message: "x" }],
      ["making a repository", "create_repository", { name: "x" }],
    ];
    const start = hub.seen.length;
    const ran = [];
    for (const [what, name, args] of refused) { const r = await yes.call(name, args); if (!r.error) ran.push(what); }
    check(`${refused.length} calls outside the rules are refused before anyone is asked`, !ran.length && yes.asked.length === 0, ran.join("; "));
    check("and GitHub never hears about them", hub.seen.length === start);
    const moved = await yes.call("get_file_contents", { owner: "someone", repo: "else", path: "README.md" });
    check("an owner and repo the agent sends are replaced by yours", !moved.error && hub.seen.slice(start).every((r) => r.path.includes(`/repos/${REPO}`)));

    console.log("\nThe person says yes");
    const did = {};
    for (const name of ["create_branch", "create_or_update_file", "create_pull_request", "add_issue_comment"]) { const r = await yes.call(name, changes[name]); did[name] = r.error ? r.text : "ok"; }
    check("a branch, a file, a pull request and a comment are made, one yes each", Object.values(did).every((v) => v === "ok") && hub.branches["agent/watering"] && hub.files["docs/watering.md"] === "Twice a week." && hub.pulls.length === 1 && hub.comments.at(-1) === "Fixed in the draft." && yes.asked.length === 4, JSON.stringify(did));
    const m = await yes.call("merge_pull_request", { pullNumber: 2 });
    check("and it merges, after its own yes", !m.error && hub.pulls[0].merged && yes.asked.length === 5, m.error ? m.text : "");
    await yes.close();

    console.log("\nAn app that can't ask, and a closed question");
    const count = hub.changes().length;
    const mute = await connect(through, env);
    const shut = await connect(through, env, { answer: "close" });
    check("nothing is changed when nobody can be asked", (await mute.call("create_pull_request", changes.create_pull_request)).error && hub.changes().length === count);
    check("or when the question is closed", (await shut.call("create_pull_request", changes.create_pull_request)).error && hub.changes().length === count);
    check("reading still works there", !(await mute.call("list_issues", {})).error);
    await mute.close(); await shut.close();

    console.log("\nThe log");
    const path = join(rules.dir, "github-calls.jsonl"), log = logOf(path);
    const n = (d, t) => log.filter((e) => e.decision === d && (!t || e.tool === t)).length;
    check("it has what was said yes to, said no to, and refused", n("approved") === 5 && n("declined") === ASK.length + 1 && n("unapproved") === 1 && n("rejected") + n("blocked") === refused.length, JSON.stringify(Object.fromEntries(["allowed", "approved", "declined", "unapproved", "rejected", "blocked"].map((d) => [d, n(d)]))));
    check("the token reached the server", hub.seen.some((r) => r.auth?.includes(TOKEN)));
    check("and it isn't in the log, a question or the rules", ![readFileSync(path, "utf8"), readFileSync(rules.path, "utf8"), ...no.asked, ...yes.asked].some((t) => t.includes(TOKEN)));
    await no.close();
  } finally {
    web?.kill();
    await hub.close();
  }
}

await round(false);
await round(true);
done();
