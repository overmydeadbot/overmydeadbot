// Who may put a page of ours in a frame. The site is plain files on Cloudflare, so this goes in the _headers file next to them.
// Every rule that fits an address counts, in the order of their letters: /* first, then /embed/*. A header that's set twice
// is joined with a comma, and two policies would both apply, so /embed/* takes the first one off instead of adding a wider one.
// What's under /embed/ brings its own policy in its <head>. The last line is for sites that put frames in a stricter box than ours.
// Read on December 30, 2026: https://developers.cloudflare.com/workers/static-assets/headers/
export const RULES = `/*
  Content-Security-Policy: frame-ancestors 'self'
/embed/*
  ! Content-Security-Policy
  Access-Control-Allow-Origin: *
`;

/** What Cloudflare makes of a _headers file, for the tests and the demo: only the parts we use, a path with at most one star. */
export function headersFor(text, path) {
  const rules = new Map(), out = {};
  let at;
  for (const line of text.split("\n")) {
    if (!line.trim() || line.trim().startsWith("#")) continue;
    if (!/^\s/.test(line)) { at = line.trim(); if (!rules.has(at)) rules.set(at, { off: [], on: [] }); continue; }
    const t = line.trim();
    if (t.startsWith("! ")) rules.get(at).off.push(t.slice(2).trim().toLowerCase());
    else rules.get(at).on.push([t.slice(0, t.indexOf(":")).trim().toLowerCase(), t.slice(t.indexOf(":") + 1).trim()]);
  }
  for (const [rule, { off, on }] of [...rules].sort(([a], [b]) => Buffer.compare(Buffer.from(a), Buffer.from(b)))) {
    const [head, tail] = rule.split("*");
    if (tail === undefined ? rule !== path : !(path.startsWith(head) && path.endsWith(tail) && path.length >= head.length + tail.length)) continue;
    for (const k of off) delete out[k];
    for (const [k, v] of on) out[k] = k in out ? `${out[k]}, ${v}` : v;
  }
  return out;
}
