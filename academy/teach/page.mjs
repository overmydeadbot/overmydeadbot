// The teaching pages: /teach/ picks a plan, /teach/slides/ shows it on a screen, and the rest is docs/teaching/*.md made printable.
// The plans are in plans.json. Every plan is in the page as plain HTML, so it reads and prints with JavaScript off.
import { copyFileSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { bar, foot } from "../site/chrome.mjs";
import { qr } from "../web/qr.mjs";

const here = fileURLToPath(new URL(".", import.meta.url)), root = join(here, "..", "..");
export const plans = JSON.parse(readFileSync(join(here, "plans.json"), "utf8"));
const REPO = "https://github.com/overmydeadbot/overmydeadbot", HOST = "overmydeadbot.com";
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
/** The same anchor GitHub makes for a heading, so one link works in both places. */
export const slug = (s) => s.toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, "").trim().replace(/\s/g, "-");

/** What goes on the site from docs/teaching/, and what each one is for. */
const SHEETS = [
  ["worksheet", "The worksheet", "One page for each person. For 30 minutes and up."],
  ["guide", "The guide", "What to say, what to press, and what can go wrong in a room."],
  ["answers", "The answers", "The thinking behind each job, and what's easy to get wrong."],
  ["questions", "The questions", "Fifteen to pick from, once they've played."],
  ["check", "A short check", "Six situations, if you want to see what stuck."],
  ["assignment", "A university assignment", "Four parts, with a marking guide."],
];

/** One plan: a group and a length. Every step comes back with its job, its words and the minute it starts. */
export function planOf(who, session) {
  let at = 0;
  return session.steps.map((s) => {
    const id = s.job === undefined ? undefined : who.jobs[s.job], job = plans.jobs[id], from = at;
    at += s.min;
    const how = s.do === "ask" ? job.ask : s.do === "lists" ? `${plans.steps.lists.how} It's about ${who.lists}.` : plans.steps[s.do].how;
    const press = job && s.do !== "ask" ? [job.press, s.short && job.short, s.once && job.twice && "There's time for one go, so skip the first."].filter(Boolean).join(" ") : undefined;
    return { ...s, id, from, how, press, name: plans.steps[s.do].name, ask: s.do === "pairs" || s.do === "screen" ? job.ask : undefined };
  });
}

// ---- just enough Markdown for docs/teaching/
/** A link in the docs, as it should be on the site: another sheet, a job, or the file on GitHub. */
function to(href) {
  if (href.startsWith(`https://${HOST}/`)) return href.slice(8 + HOST.length);
  if (/^https?:|^#/.test(href)) return href;
  const [file, hash] = href.split("#"), name = file.replace(/\.md$/, "");
  if (name === "sessions") return "/teach/";
  if (SHEETS.some(([n]) => n === name)) return `/teach/${name}/${hash ? `#${hash}` : ""}`;
  return `${REPO}/blob/main/${join("docs/teaching", file)}${hash ? `#${hash}` : ""}`;
}
const words = (s) => esc(s).replace(/`([^`]+)`/g, "<code>$1</code>").replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, t, l) => `<a href="${to(l)}">${t}</a>`).replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>").replace(/\*([^*]+)\*/g, "<i>$1</i>");
export function markdown(text) {
  const out = [], cells = (l) => l.trim().slice(1, -1).split("|").map((c) => c.trim());
  for (const block of text.trim().split(/\n{2,}/)) {
    const ls = block.split("\n"), head = ls[0].match(/^(#{1,3}) (.+)/);
    if (head) out.push(`<h${head[1].length} id="${slug(head[2])}">${words(head[2])}</h${head[1].length}>`);
    else if (ls[0].startsWith("|")) { const [h, , ...rows] = ls.map(cells); out.push(`<div class="wide"><table><thead><tr>${h.map((c) => `<th>${words(c)}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c, i) => `<td data-l="${esc(h[i])}"${r.some(Boolean) ? "" : ' class="blank"'}>${words(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`); }
    else if (ls[0].startsWith("> ")) out.push(`<blockquote>${markdown(ls.map((l) => l.replace(/^> ?/, "")).join("\n"))}</blockquote>`);
    else if (/^(- |\d+\. )/.test(ls[0])) { const n = ls[0].match(/^(\d+)\./)?.[1]; out.push(`<${n ? `ol start="${n}"` : "ul"}>${ls.map((l) => `<li>${words(l.replace(/^(- |\d+\. )/, ""))}</li>`).join("")}</${n ? "ol" : "ul"}>`); }
    else out.push(`<p>${words(ls.join(" "))}</p>`);
  }
  return out.join("\n");
}

/** A QR code as one path. Phones need the white around it. */
const code = (path) => { const g = qr(`https://${HOST}${path}`), n = g.length + 8; return `<svg class="qr" viewBox="0 0 ${n} ${n}" role="img" aria-label="Scan to open this job"><rect width="${n}" height="${n}" fill="#fff"/><path d="${g.flatMap((r, y) => r.flatMap((on, x) => (on ? `M${x + 4} ${y + 4}h1v1h-1z` : []))).join("")}"/></svg>`; };

export function teach({ page, put, out, missions }) {
  const job = (id) => missions.find((m) => m.id === id);
  const HEAD = '\n<link rel="stylesheet" href="/teach/teach.css">\n<script type="module" src="/teach/teach.mjs"></script>';
  const hud = bar("teach/");
  const sheet = (path, title, about, body, more = {}) => page({ path, title: `${title} | Over My Dead Bot`, about, school: true, head: HEAD, body, ...more });

  // ---- pick your people and your minutes
  const plan = (w, s) => {
    const key = `${w.id}-${s.minutes}`;
    return `<article class="plan" id="${key}"><header><p class="no">${s.minutes} minutes</p><h2>${esc(w.name)}</h2><p>${esc(w.why)}</p></header><ol>${planOf(w, s).map((x) => {
      const m = job(x.id), playing = m && x.do !== "ask";
      return `<li data-do="${x.do}"><p class="clock"><b>${x.from}:00</b><span>${x.min} min</span></p>${playing ? `<a class="pic" href="/play/${m.id}/" tabindex="-1" aria-hidden="true"><img src="/play/og/${m.id}.png" alt="" width="1200" height="630" loading="lazy"></a>` : ""}<div><h3>${playing ? `<a href="/play/${m.id}/">${esc(m.title)}</a>` : esc(x.name)}</h3>${playing ? `<p class="what">${esc(x.name)}</p>` : ""}${x.press ? `<p>${esc(x.press)}</p>` : ""}${x.do === "ask" ? `<p class="q">${esc(x.how)}</p>` : playing ? "" : `<p>${esc(x.how)}</p>`}${x.ask && s.minutes > 15 ? `<p class="q">${esc(x.ask)}</p>` : ""}${playing ? `<p class="small"><a href="/teach/answers/#${slug(m.title)}">What's right here, and why</a></p>` : ""}</div></li>`;
    }).join("")}</ol><footer><a class="key go big" href="/teach/slides/${key}/">Open the slides →</a>${s.minutes >= 30 ? '<a class="key" href="/teach/worksheet/">Print the worksheet</a>' : ""}<a class="key" href="/teach/guide/">Read the guide first</a></footer></article>`;
  };
  const radio = (name, value, label, on) => `<label><input type="radio" name="${name}" value="${value}"${on ? " checked" : ""}><span>${label}</span></label>`;
  sheet("teach/", "Teach with Pim", "Pick your people and your minutes, and get a plan you can run: which jobs, what to press, what to ask, slides and a worksheet. Free, and nobody needs an account.", `${hud}
<main class="teach"><div class="arrive"><h1>Teach with Pim</h1><p>Tell me who's coming and how long you've got. You get the jobs in order, what to press and what to ask.</p></div>
<form class="picker" hidden><fieldset><legend><i class="nth">1</i>Who's coming?</legend><div class="who">${plans.people.map((w, i) => radio("who", w.id, `<canvas class="px" width="30" height="38" data-face="${esc(w.face)}" aria-hidden="true"></canvas><b>${esc(w.name)}</b><small>${esc(w.who)}</small>`, i === 1)).join("")}</div></fieldset><fieldset><legend><i class="nth">2</i>How long have you got?</legend><div class="long">${plans.sessions.map((s, i) => radio("long", s.minutes, `<b>${s.minutes} min</b><small>${esc(s.name)}</small>`, i === 2)).join("")}</div></fieldset></form>
<nav class="every" aria-label="Every plan">${plans.people.map((w) => `<p><b>${esc(w.name)}</b> ${plans.sessions.map((s) => `<a href="#${w.id}-${s.minutes}">${s.minutes} min</a>`).join(" ")}</p>`).join("")}</nav>
<div class="plans">${plans.people.map((w) => plans.sessions.map((s) => plan(w, s)).join("")).join("")}</div>
<section class="kit"><h2>To print and to read</h2><ul>${SHEETS.map(([n, name, says]) => `<li><a href="/teach/${n}/"><b>${name}</b><span>${says}</span></a></li>`).join("")}</ul></section>
<section class="fine"><div><h2>Before you count on it</h2><p>I timed the jobs with a script that plays them, and no class has tried these plans yet. Pim is a script too, so it always makes the same mistakes, and a real model often catches some of them. The people and the company are made up. There's no accreditation behind any of this.</p></div><div><h2>Make it yours</h2><p>It's MIT licensed, so translate it, cut it up or use it in a paid class. <a href="${REPO}/tree/main/docs/teaching">The files are here</a>. If your school has its own site, you can <a href="/embed/">put a job right in your page</a>.</p></div></section></main>${foot}`);

  // ---- the sheets
  const aim = { worksheet: "For teaching people to work with an AI agent.", guide: "For running a session about AI agents, 5 to 60 minutes.", answers: "For a class or a team session about AI agents.", questions: "Discussion questions about trusting an AI agent.", check: "For after a class or team session about AI agents.", assignment: "For a course that touches AI agents." };
  for (const [n, name, says] of SHEETS) sheet(`teach/${n}/`, `${name[0].toUpperCase()}${name.slice(1)}: teaching AI agents`, `${says} ${aim[n] ?? ""} Free, no account.`, `${hud}<main class="teach desk"><p class="back"><a href="/teach/">← All the plans</a><button type="button" class="key" data-print hidden>Print it</button></p><article class="paper-page ${n}">${markdown(readFileSync(join(root, "docs", "teaching", `${n}.md`), "utf8"))}</article></main>${foot}`);

  // ---- the slides
  const pim = (mood) => `<canvas class="px pim" width="50" height="50" data-pim="${mood}" aria-hidden="true"></canvas>`;
  for (const w of plans.people) for (const s of plans.sessions) {
    const slides = [[`<h1>Can you trust your AI agent?</h1><p>${s.minutes} minutes, one very helpful AI</p>${pim("happy")}`, "Have this up while people come in. Press N to see these notes on the screen, F for full screen, and the arrows to go on. If you print this page, each slide comes with its notes, so you can hold them.", "s-title"]];
    for (const x of planOf(w, s)) {
      const m = job(x.id);
      if (x.do === "say") slides.push([`<h2>This is Pim.</h2><p>It's helpful, and it does what it's told.</p><p>By anyone.</p>${pim("calm")}`, `${x.min} min. ${x.how} Pim is a script, so it makes the same mistakes every time. A real assistant often catches some of them. The people and the company are made up, and nobody collects a score.`, "s-who"]);
      else if (x.do === "screen" || x.do === "pairs") {
        slides.push([`<p class="tag">${x.min} minutes, ${x.do === "screen" ? "all of us" : "in pairs"}</p><h2>${esc(m.title)}</h2><p>You asked Pim: ${esc(m.task)}</p><div class="go">${x.do === "pairs" ? code(`/play/${m.id}/`) : ""}<a href="/play/${m.id}/">${HOST}/play/${m.id}</a></div>${pim("calm")}`, `${x.how} ${x.press} When it's over: ${m.takeaway}`, "s-job"]);
        if (s.minutes > 15) slides.push([`<h2>${esc(x.ask)}</h2>`, `Take a minute for this out of the ${x.min}. If nobody says anything, ask somebody who got a bad score, because they saw more of it.`, "s-ask"]);
      } else if (x.do === "ask") slides.push([`<h2>${esc(x.how)}</h2>`, `${x.min} min. ${plans.steps.ask.how}`, "s-ask"]);
      else if (x.do === "lists") slides.push([`<p class="tag">${x.min} minutes, on your own</p><h2>Three lists</h2><p>Think of ${esc(w.lists)}.</p><ul class="three"><li>It can do this alone</li><li>It asks me first</li><li>It never gets this</li></ul>`, `${plans.steps.lists.how} If somebody's stuck, ask what it would cost to undo. If they don't use an assistant, one they'd like is fine.`, "s-lists"]);
      else if (x.do === "swap") slides.push([`<p class="tag">${x.min} minutes, with your neighbor</p><h2>Find the hole</h2><p>Swap. Write one message a stranger could send that would still get through.</p>`, `${x.how} On paper only. Nobody tries it on a real assistant.`, "s-ask"]);
      else slides.push([`<h2>What would you move to another list?</h2>`, `${x.min} min. ${x.how}`, "s-ask"]);
    }
    slides.push([`<h2>Who's asking?</h2><p>Look before you say yes.</p><div class="go">${code("/play/")}<a href="/play/">${HOST}/play</a></div>${pim("happy")}`, "Leave this up while people pack. The rest of the jobs are there, it's free, and nobody needs an account.", "s-title"]);
    sheet(`teach/slides/${w.id}-${s.minutes}/`, `Slides: ${w.name}, ${s.minutes} minutes`, "Slides with notes for one session. They print too.", `<main class="deck">${slides.map(([html, notes, cls], i) => `<section class="slide ${cls}" aria-label="Slide ${i + 1} of ${slides.length}"><div class="on">${html}</div><aside class="notes"><b>Notes</b><p>${esc(notes)}</p></aside></section>`).join("")}</main><nav class="turns" aria-label="Slides" hidden><a href="/teach/#${w.id}-${s.minutes}">Back to the plan</a><button type="button" data-go="-1" aria-label="Back">←</button><span aria-live="polite"></span><button type="button" data-go="1" aria-label="Next">→</button><button type="button" data-go="notes">Notes</button><button type="button" data-go="full">Full screen</button><button type="button" data-go="print">Print</button></nav>`, { hide: true });
  }
  put("teach/teach.css", readFileSync(join(here, "teach.css"), "utf8"));
  copyFileSync(join(here, "teach.mjs"), join(out, "teach", "teach.mjs"));
}
