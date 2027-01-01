// What we know about one server, for another site or a program: /integrations/<server>/facts.json.
// "declared" is what the server says about itself. "ran" is what happened in our check, and with what behind it.
// There's no score in here on purpose, and nothing about the guard in `own_controls`.
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { facts } from "./tools.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));

export function serverFacts(e, site) {
  const dir = join(HERE, e.id), t = facts(dir), h = join(dir, "history.json");
  const [own] = Object.keys(e.versions).filter((k) => k !== "overmydeadbot");
  return {
    format: 1,
    id: e.id,
    name: e.name,
    page: `${site}/integrations/${e.id}/`,
    independent: "Not made, checked or endorsed by the people who make this server.",
    version: e.versions[own],
    checked: e.verified,
    declared: { from: e.page.tools, tools: t.map((x) => ({ name: x.name, mark: x.mark })) },
    own_controls: Object.fromEntries(Object.entries(e.page.controls).map(([k, c]) => [k, { has: c.has, says: c.says, from: c.from, ...(c.url ? { url: c.url } : {}) }])),
    ran: { guard: e.versions.overmydeadbot, status: e.guard.status, result: e.guard.note, stand_ins: e.page.stand_ins, rules: `${site}/integrations/${e.id}/overmydeadbot.yaml`, with_these_rules: Object.fromEntries(["runs", "asks you", "hidden"].map((k) => [k, t.filter((x) => x.ours === k).map((x) => x.name)])) },
    limits: e.limits,
    ...(existsSync(h) ? { history: `${site}/integrations/${e.id}/history.json`, versions_seen: JSON.parse(readFileSync(h, "utf8")).versions.map((v) => v.version) } : {}),
    wrong: "https://github.com/overmydeadbot/overmydeadbot/issues/new?template=integration.yml",
  };
}
