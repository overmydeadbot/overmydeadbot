// What a server's tools were in each version we've seen, in integrations/<server>/history.json. It only grows.
//   node integrations/history.mjs add <server> <saved list.json> <version> <date> <server|source>
// Make the list with `npx overmydeadbot inspect --save`. "server" means the program told us, "source" means it was read from its code.
// A version that's in there is never written over: if the same version looks different now, this stops and says so.
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { mark, savedTools } from "./tools.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const guard = () => Promise.all(["changes.js", "classify.js"].map((f) => import(new URL(`../dist/guard/${f}`, import.meta.url))));
const parts = (v) => v.split(/[.-]/).map(Number);
export const newer = (a, b) => { const [x, y] = [parts(a), parts(b)]; for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i]; return 0; };
/** One short code for a whole list, whatever order the server sent it in. */
export const codeOf = (tools, canon) => createHash("sha256").update(tools.map((t) => canon({ name: t.name, title: t.title, description: t.description, annotations: t.annotations, inputSchema: t.inputSchema })).sort().join("\n")).digest("hex");

/** The history with one more version in it. `lists` has the full list of every version, because what changed is worked out from those. */
export function grow(history, { version, date, from, tools }, before, { compare, canon, readingTools }) {
  const code = codeOf(tools, canon), same = history.versions.find((v) => v.version === version);
  if (same) {
    if (same.code !== code) throw new Error(`${version} is in there already, and this list isn't the same one. Nothing was written over. Look at why it's different`);
    return history;
  }
  const last = history.versions.at(-1);
  if (last && newer(version, last.version) <= 0) throw new Error(`${version} is older than ${last.version}, the last one in there. Add them oldest first`);
  if (last && !before) throw new Error(`I need the full list of ${last.version} to see what changed`);
  if (last && codeOf(before, canon) !== last.code) throw new Error(`that list isn't the ${last.version} that's in there`);
  const c = compare(before ?? tools, tools), reads = readingTools(tools), at = new Map(tools.map((t) => [t.name, t]));
  const entry = { version, date, from, tools: tools.length, marked_reading: tools.filter((t) => mark(t) === "only reads").length, code };
  if (!last) entry.all = tools.map((t) => t.name).sort();
  else Object.assign(entry, {
    new: c.added.map((t) => ({ name: t.name, mark: mark(at.get(t.name)), reads: reads.has(t.name) })),
    gone: c.gone,
    // The server's own text stays out. It's long, and it's theirs. The full lists have it.
    changed: c.changed.map((t) => ({ name: t.name, what: t.what.filter((w) => !w.startsWith("  ")), ...(t.onlyWords ? { words: true } : {}), ...(t.stoppedReading ? { stopped_reading: true } : {}) })),
  });
  return { ...history, versions: [...history.versions, entry] };
}

export function readHistory(dir) {
  const p = join(dir, "history.json");
  return existsSync(p) ? JSON.parse(readFileSync(p, "utf8")) : undefined;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [what, id, file, version, date, from, previous] = process.argv.slice(2);
  try {
    if (what !== "add" || !["server", "source"].includes(from) || !/^\d{4}-\d\d-\d\d$/.test(date ?? "") || !/^\d+\.\d+\.\d+$/.test(version ?? "")) throw new Error("use: node integrations/history.mjs add <server> <list.json> <1.2.3> <2027-01-31> <server|source> [the version before, as a list]");
    const dir = join(HERE, id), path = join(dir, "history.json");
    if (!existsSync(dir)) throw new Error(`there's no folder integrations/${id}`);
    const [{ compare, canon, readSaved }, { readingTools }] = await guard();
    const old = readHistory(dir) ?? { format: 1, server: id, versions: [] };
    const now = grow(old, { version, date, from, tools: readSaved(file).tools }, previous ? readSaved(previous).tools : undefined, { compare, canon, readingTools });
    if (now === old) console.log(`${id} ${version} was in there already, and it's the same.`);
    else {
      writeFileSync(path, JSON.stringify(now, null, 1) + "\n");
      const v = now.versions.at(-1);
      console.log(`${id} ${version}: ${v.tools} tools${v.new ? `, ${v.new.length} new, ${v.gone.length} gone, ${v.changed.length} changed` : ", the first one"}`);
    }
  } catch (e) {
    console.error(e.message); process.exitCode = 1;
  }
}
export { savedTools };
