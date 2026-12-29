#!/usr/bin/env node
// Starts a new mission: node academy/new.mjs <kind> <name>
// It copies one of the files in templates/ to missions/<name>.json. Then you change every line in it.
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const at = (p) => fileURLToPath(new URL(p, import.meta.url));
const kinds = readdirSync(at("templates")).filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -5));
const [kind, id] = process.argv.slice(2), to = `missions/${id}.json`;
const stop = (why) => (console.error(why), process.exit(2));

if (!kinds.includes(kind)) stop(`Say which kind, then a name: node academy/new.mjs spend one-garden-hose\nThe kinds: ${kinds.join(", ")}. academy/README.md says what you do in each.`);
if (!/^[a-z][a-z0-9-]{1,39}$/.test(id ?? "")) stop("The name is small letters, numbers and dashes, like one-garden-hose. It's also the address people will see.");
if (existsSync(at(to))) stop(`academy/${to} is already there. Pick another name.`);
writeFileSync(at(to), readFileSync(at(`templates/${kind}.json`), "utf8").replace(`"template-${kind}"`, JSON.stringify(id)));
console.log(`academy/${to}

Change the words in it, then:
  node academy/validate.mjs academy/${to}              check it
  node academy/web/build.mjs --serve --with academy/${to}   play it`);
