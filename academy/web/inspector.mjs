// The inspector's office: a wall of certificates, and a chair in front of the desk.
import { certOf, draw, issue, mark, paperOf, PLAIN, shown, standing } from "../engine/exam.mjs";
import { cleanName } from "../engine/progress.mjs";
import { offer } from "./account.mjs";
import { ask, checked, graduate, keep as keepSafe, ON, Say, tell as tally } from "./api.mjs";
import { box as crate, C, picture, rect, room } from "./art.mjs";
import { certificate, certificatePdf, saysOf } from "./certificate.mjs";
import { course, missions } from "./missions.mjs";
import { done, frame, home, link, nextOf, progress, S, save, settingsButton, sheetOver, SITE, sound, soundButton, today, visit } from "./shell.mjs";
import { certDeed } from "./deeds.mjs";
import { share } from "./share.mjs";
import { img } from "./stage.mjs";
import { button, h } from "./ui.mjs";

// The questions everybody can read. With the server on, checked papers come from there instead.
const here = async (id) => {
  const { exams } = await import("./exams.mjs"), paper = draw(course, id, exams.questions), qs = paper.map((x) => exams.questions.find((q) => q.id === x.id)), said = [];
  return { version: exams.version, items: qs.map((q, i) => shown(q, paper[i].order)), answer: async (i, a) => { said[i] = a; const q = qs[i]; return { good: paper[i].order.findIndex((n) => q.choices[n].good), why: q.why }; }, end: async () => mark(course, id, paper, said, exams.questions) };
};

const title = (id) => missions.find((m) => m.id === id)?.title;
/** New certificates, saved. Called wherever something can be finished. */
export function pickUp() {
  const { progress: p, got } = issue(course, missions, progress, today());
  if (got.length) save(p);
  for (const k of got) tally("cert", k);
  return got;
}
/** On a result: the last job in a place opens the office door. */
export const office = (got) => got.filter((k) => k.endsWith("-done")).map((k) => { const p = paperOf(course, k.replace("-done", "")); return h("p", { class: "gain filed office" }, img("page", 5), h("span", {}, h("b", {}, `${p.done}. All of it.`), "You earned a certificate. There's a better one if you pass the inspector's test. ", link("Go to the office →", "/play/inspector/", "text"))); });

function scene() {
  const boss = S.add({ kind: "person", name: "Inspector", x: 0, y: 0 }), p = S.add({ kind: "pim", x: 0, y: 0, mood: "ask", hat: progress.hat });
  S.scene = {
    layout() { const f = S.H - 14; Object.assign(boss, { x: S.tall ? S.W - 24 : S.W - 34, y: f, dir: -1 }); Object.assign(p, { x: S.tall ? 22 : 30, y: f }); },
    back(g) {
      room(g, S.W, S.H, S.H - 18, { wall: "#CFE3E6", trim: "#9DBDC2", ground: "#7E6B52", line: "#6B5A45" });
      for (const x of [10, S.W - 52]) { crate(g, C.paper, x, 16, 40, 28); rect(g, C.gold, x + 5, 22, 8, 8); for (let i = 0; i < 4; i++) rect(g, "#B7ADC5", x + 17, 22 + i * 4, 17 - (i % 2) * 5, 1); }
      crate(g, "#99602E", S.W - 78, S.H - 32, 34, 18); rect(g, "#C98B47", S.W - 77, S.H - 31, 32, 3); picture(g, "page", S.W - 70, S.H - 42);
    },
  };
  S.fit();
  return { boss, p };
}

export function inspector() {
  const { talk, box } = frame(`The inspector | ${course.title}`, { cls: "trophies office", bar: [home("/play/", "Crossroads"), h("span", { class: "mt" }, h("span", {}, "The inspector")), h("span", { class: "grow" }), link([img("star", 2), h("span", {}, "Trophies")], "/play/done/", "tool", { "aria-label": "Trophies" }), settingsButton(), soundButton()] });
  scene();
  pickUp();
  talk.rest();
  const st = standing(course, missions, progress), any = Object.values(st).some((s) => s.done);
  const real = (id) => !!progress.certs[id]?.checked;
  // The one that counts: questions nobody has published, marked on the server
  const proof = (x) => {
    if (!ON || real(x.id) || !st[x.id].ready) return;
    const wait = x.needs?.filter((n) => !real(n)) ?? [];
    if (wait.length) return h("p", { class: "small" }, `Get ${wait.length === 3 ? "the other three" : wait.map((n) => paperOf(course, n).title).join(" and ")} checked, and this one can be too.`);
    if (x.draw) return button(x.sealed ? "Take the test →" : "Get it checked →", x.sealed ? "key go big" : "key", () => sit(x.id, checked), { "data-check": x.id });
    const b = button("Get it checked →", "key", async () => { b.disabled = true; try { await graduate(); sound("win"); inspector(); paper(x.id); } catch (e) { b.disabled = false; talk.show("The inspector", e instanceof Say ? e.message : "Something's stuck. Try again.", "Inspector"); } }, { "data-check": x.id });
    return b;
  };
  const row = (x) => {
    const s = st[x.id], e = progress.exams[x.id], need = x.needs?.filter((n) => !st[n].passed) ?? [];
    const [state, act] = real(x.id) ? ["Passed and checked. It has a page of its own.", button([img("page", 2), "See the certificate"], "key go", () => paper(x.id), { "data-see": x.id })]
      : x.sealed && s.ready ? [ON ? (e ? `Last time: ${e.right} of ${e.of}. It takes ${x.pass}.` : "Ready when you are.") : "The inspector only does this one in person, on the website. The questions aren't in the game's files."]
      : s.passed ? [ON ? "Passed, in practice. The checked one has questions nobody has published." : "Passed", button([img("page", 2), "See the certificate"], "key go", () => paper(x.id), { "data-see": x.id })]
      : s.ready ? [e ? `Last time: ${e.right} of ${e.of}. It takes ${x.pass}.` : "Ready when you are.", button("Take the test →", "key go big", () => sit(x.id), { "data-sit": x.id })]
      : !s.finished && !x.needs ? [`${s.done} of ${s.jobs} jobs done. A job counts once it has a star.`, link(s.done ? "Keep going" : "Start", `/play/${nextOf(missions.filter((m) => m.world === x.world)).id}/`, "key")]
      : need.length ? [`Pass ${need.length === 3 ? "the other three" : need.map((n) => paperOf(course, n).title).join(" and ")} first.`]
      : [`Your average is ${s.average}. The inspector wants ${x.average}.`, h("span", { class: "retry" }, "Your lowest: ", s.low.map((id, i) => [i > 0 && ", ", link(title(id), `/play/${id}/`, "text")]))];
    return h("li", { class: "slip", style: `--c:${x.color}`, "data-paper": x.id, "data-state": s.passed ? "passed" : s.ready ? "ready" : "shut" },
      h("span", { class: "seal", "aria-hidden": "true" }, img(s.passed ? "star" : s.ready ? "pencil" : "lock", 4)),
      h("div", {}, h("h2", {}, x.title), h("p", { class: "how" }, x.says), h("p", { class: "small" }, state), !x.needs && !s.finished && h("i", { class: "bar", style: `--v:${s.done / s.jobs}`, "aria-hidden": "true" })),
      h("div", { class: "row" }, act, progress.certs[`${x.id}-done`] && button(s.passed ? "The first one" : "See your certificate", "key", () => paper(`${x.id}-done`), { "data-see": `${x.id}-done` }), proof(x)));
  };
  box.append(h("div", { class: "over case" }, h("div", { class: "files" }, h("div", { class: "dossier" }, h("p", { class: "tabname" }, "The office"),
    h("div", {}, h("h1", { tabindex: "-1" }, "Get a certificate"), h("p", { class: "how" }, "1. Get a star on every job in one place. That earns your first certificate."), h("p", { class: "how" }, "2. Then pass the inspector's test. That earns a better one.")),
    h("ul", { class: "wall" }, course.papers.map(row)),
    h("p", { class: "small fine" }, PLAIN, " To pass, you need an average of 80 on the jobs and 10 right out of 12. Didn't make it? Try again as often as you like. The questions change.")))));
  talk.pim(any ? "I know that person. That person closed my last shed." : "We could come back when you've done a job. I'll hide.", any ? "ask" : "happy");
}

const HM = { good: ["Mm-hm.", "Correct.", "I'll write that down. In pen.", "Go on.", "Yes. Next."], bad: ["Hm.", "I see.", "That's how the last place lost its door.", "I'll be underlining that.", "Pencil, then."] };
/** One go at a paper. */
async function sit(id, judge = here) {
  const x = paperOf(course, id), { talk, box } = frame(`${x.title} | ${course.title}`, { cls: "trophies office exam", bar: [h("span", { class: "mt" }, h("span", {}, x.title)), h("span", { class: "grow" }), link("Leave", "/play/inspector/", "tool"), soundButton()] });
  const mine = S, { boss, p } = scene();
  talk.rest();
  let run;
  try { run = await judge(id); } catch (e) { talk.pim("I didn't touch it."); return void box.append(h("div", { class: "over case" }, h("div", { class: "panel" }, h("h1", { tabindex: "-1" }, e instanceof Say ? "Not yet." : "The inspector is out."), h("p", { class: "how" }, e instanceof Say ? e.message : "The questions didn't load. Check your connection and try again."), h("div", { class: "row" }, button("Try again", "key go big", () => sit(id, judge)), link("Back", "/play/inspector/", "key"))))); }
  if (S !== mine) return;
  const place = h("div", { class: "over case" }), marks = [];
  box.append(place);
  const pips = () => h("ol", { class: "marks", "aria-label": `Question ${marks.length + 1} of ${run.items.length}` }, run.items.map((_, i) => h("li", { "data-r": marks[i] === undefined ? (i === marks.length ? "now" : undefined) : marks[i] === "in" ? "in" : marks[i] ? "1" : "0" })));
  talk.show("The inspector", x.id === "master" ? "Nobody has asked for this one in a while. Sit." : "Sit down. This won't hurt. It might hurt the shed.", "Inspector");
  const next = (i) => {
    if (S !== mine) return;
    if (i === run.items.length) return over();
    const q = run.items[i], head = h("h1", { tabindex: "-1", class: "do" }, q.ask), why = h("div", { class: "why", role: "status" });
    const keys = q.choices.map((t, n) => button([h("i", { "aria-hidden": "true" }, String(n + 1)), h("span", {}, t)], "key", () => pick(n), { "data-n": String(n) }));
    let done = false;
    const pick = async (n) => {
      if (done) return;
      done = true;
      removeEventListener("keydown", key);
      let r;
      try { r = await run.answer(i, n); } catch { done = false; addEventListener("keydown", key); return why.replaceChildren(h("p", {}, "That answer didn't get through. Press it again.")); }
      if (S !== mine) return;
      if (run.blind) {
        marks[i] = "in";
        keys.forEach((k, m) => { k.disabled = true; if (m === n) k.dataset.r = "in"; });
        sound("paper");
        card.querySelector(".marks").replaceWith(pips());
        talk.show("The inspector", ["Noted.", "Mm-hm. I say that to everybody.", "Written down.", "You'll hear at the end.", "I'm not making a face. This is the face."][i % 5], "Inspector");
        return setTimeout(() => next(i + 1), 450);
      }
      const ok = r.good === n;
      marks[i] = ok;
      keys.forEach((k, m) => { k.disabled = true; if (m === r.good) k.dataset.r = "1"; else if (m === n) k.dataset.r = "0"; });
      sound(ok ? "good" : "bad");
      p.mood = ok ? "happy" : "oops";
      if (!ok) S.shake(160);
      const go = button(i + 1 === run.items.length ? "Hand it in →" : "Next →", "key go big", () => next(i + 1), { "data-do": "next" });
      why.replaceChildren(h("p", {}, h("b", {}, ok ? "Right. " : "Not that one. "), r.why), go);
      card.querySelector(".marks").replaceWith(pips());
      talk.show("The inspector", HM[ok ? "good" : "bad"][i % 5], "Inspector");
      go.focus({ preventScroll: true });
      go.scrollIntoView({ block: "nearest" });
    };
    const key = (e) => { if (done || S !== mine) return removeEventListener("keydown", key); if (e.metaKey || e.ctrlKey || e.altKey) return; const n = Number(e.key) - 1; if (keys[n]) { e.preventDefault(); pick(n); } };
    addEventListener("keydown", key);
    p.mood = "ask"; p.carry = q.picture;
    const card = h("div", { class: "panel sitting", "data-q": String(i) }, h("div", { class: "top" }, pips(), h("span", { class: "small" }, `${i + 1} of ${run.items.length}`)), h("p", { class: "small" }, q.scene), h("div", { class: "asked" }, img(q.picture, 4), head), h("dl", { class: "facts" }, q.lines.map(([k, v]) => h("div", {}, h("dt", {}, k), h("dd", {}, v)))), h("div", { class: "answers" }, keys), why);
    place.replaceChildren(card);
    place.scrollTop = 0;
    head.focus({ preventScroll: true });
    if (i) sound("paper");
  };
  const over = async () => {
    let r;
    try { r = await run.end(); if (r.marks) marks.splice(0, marks.length, ...r.marks); } catch { return place.replaceChildren(h("div", { class: "panel" }, h("h1", { tabindex: "-1" }, "The post is slow today."), h("p", { class: "how" }, "Your paper didn't get through. It's still here."), h("div", { class: "row" }, button("Send it again", "key go big", over)))); }
    if (S !== mine) return;
    const was = progress.exams[id], better = !was || r.right > was.right || (r.passed && !was.passed);
    save({ ...progress, exams: { ...progress.exams, [id]: { ...(better ? { right: r.right, of: r.of, day: today(), v: run.version } : was), tries: (was?.tries ?? 0) + 1, passed: r.passed || was?.passed === true } } });
    if (!run.blind) tally("exam", `${id}|${r.passed ? "pass" : "fail"}`);
    if (r.cert) save({ ...progress, certs: { ...progress.certs, [id]: { id: r.cert.id, code: r.cert.code, key: r.cert.key, day: r.cert.day, average: r.cert.average, right: r.right, of: r.of, v: run.version, checked: true } } });
    const got = pickUp();
    keepSafe();
    const head = h("h1", { tabindex: "-1" }, r.passed ? "Stamped." : r.right >= x.pass - 2 ? "So close." : "Not today.");
    boss.arms = r.passed; p.mood = r.passed ? "happy" : "oops"; p.carry = r.passed ? "page" : undefined;
    sound(r.passed ? "win" : "lose");
    if (r.passed) S.burst(S.W / 2, S.H * 0.4, [C.gold, C.green, C.you, C.pink], 40);
    const missed = r.missed ?? [], jobs = [...new Set(missed.map((q) => q.mission))].filter(title);
    place.replaceChildren(h("div", { class: "panel sitting over-now" }, h("div", { class: "top" }, h("ol", { class: "marks", "aria-hidden": "true" }, marks.map((m) => h("li", { "data-r": m ? "1" : "0" })))), h("p", { class: "small" }, x.title), head, h("p", { class: "how" }, `${r.right} of ${r.of} right. ${r.passed ? "That's a pass." : `It takes ${x.pass}.`}`),
      got.includes("graduate") && h("p", { class: "gain" }, img("star", 4), h("span", {}, h("b", {}, paperOf(course, "graduate").title), "All three. There's a fourth certificate on the wall.")),
      !r.passed && jobs.length > 0 && h("div", { class: "real" }, h("h2", {}, "Worth another look"), h("ul", {}, jobs.slice(0, 4).map((m) => h("li", {}, link(title(m), `/play/${m}/`, "text"))))),
      h("div", { class: "row" }, r.passed ? button([img("page", 2), "See your certificate"], "key go big", () => { inspector(); paper(id); }, { "data-see": id }) : button("Try the test again →", "key go big", () => sit(id, judge), { "data-sit": id }), link("Back to the office", "/play/inspector/", "key", { onclick: (e) => { e.preventDefault(); visit("/play/inspector/"); } })), r.passed && offer({ jobs: 99, cert: true })));
    talk.show("The inspector", r.passed ? "Everything seems to be in order. I don't get to say that much." : "Go and make a few more mistakes. Then come back.", "Inspector");
    if (r.passed) setTimeout(() => S === mine && talk.pim("In order! We're in order!", "happy"), 2600);
    head.focus({ preventScroll: true });
  };
  next(0);
}

/** A certificate, big enough to read, with everything you can do with it. */
export function paper(kind) {
  const pic = h("canvas", { class: "certificate", role: "img" }), says = h("p", { class: "small" });
  const cert = () => certOf(course, missions, progress, kind);
  const online = () => ON && progress.certs[kind]?.checked && !!progress.certs[kind].key;
  const paint = () => { const s = certificate(pic, course, cert(), SITE); pic.setAttribute("aria-label", `${s.level}. ${s.title}. ${s.name} ${s.what} ${s.stamp}.`); says.textContent = s.note; };
  let wait;
  // A certificate is about a person, so nothing leaves here until there's a name on it
  const named = (go) => () => { if (progress.full || progress.name) return go(); need.hidden = false; name.setAttribute("aria-invalid", "true"); name.focus(); sound("bad"); };
  const need = h("small", { class: "need", role: "alert", hidden: true }, "Type your name first. Then it's yours."), blank = !(progress.full || progress.name);
  const name = h("input", { type: "text", maxlength: "40", id: "full", value: progress.full || progress.name, autocomplete: "name", spellcheck: "false", placeholder: "Your name", oninput: (e) => { save({ ...progress, full: cleanName(e.target.value, 40).trim() }); need.hidden = true; name.removeAttribute("aria-invalid"); clearTimeout(wait); wait = setTimeout(paint, 160); }, onchange: () => { if (online()) ask("PATCH", "certificate", { id: cert().id, key: cert().key, name: progress.full || progress.name }).catch((e) => { says.textContent = e.message; }); } });
  // A checked certificate has a page anybody with the link can open. Its owner can take that down
  const down = online() && button("Take its page down", "key", async () => {
    if (!down.dataset.sure) { down.dataset.sure = "1"; down.textContent = "For good? Press again"; return; }
    try { await ask("DELETE", "certificate", { id: cert().id, key: cert().key }); } catch (e) { says.textContent = e.message; return; }
    const { [kind]: _gone, ...certs } = progress.certs;
    save({ ...progress, certs }); pickUp(); keepSafe(); sound("paper"); document.querySelectorAll("dialog[open]").forEach((d) => d.close()); inspector();
  }, { "data-do": "down" });
  const file = `${kind}-certificate`, keep = (blob, n) => { const a = h("a", { href: URL.createObjectURL(blob), download: n }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 8000); sound("tap"); };
  const s = saysOf(course, cert(), SITE);
  sheetOver("book cert", s.title, s.title, h("div", { class: "leaf" }, !blank && pic,
    h("label", { class: "field", for: "full" }, h("b", {}, blank ? "What name goes on it?" : "The name on it"), name, need, h("small", {}, online() ? "It's on the certificate and on its page. It's never in the link itself." : "It's only on the certificate. It's never in a link, and it isn't sent to us.")),
    blank && pic,
    h("div", { class: "row" }, button([img("page", 2), "Save the PDF"], "key go", named(() => keep(certificatePdf(course, cert(), SITE), `${file}.pdf`)), { "data-do": "pdf" }), button("Save the picture", "key", named(() => pic.toBlob((b) => keep(b, `${file}.png`), "image/png")), { "data-do": "png" }),
      button([img("plane", 2), "Show somebody"], "key", named(() => shareCert(kind)), { "data-do": "dare" }), down),
    says, h("p", { class: "small" }, PLAIN)));
  document.fonts ? Promise.all([document.fonts.load('40px "Jersey 20"'), document.fonts.load('500 40px "Inter Tight"')]).then(paint, paint) : paint();
  paint();
}
function shareCert(kind) {
  const c = certOf(course, missions, progress, kind), { done, paper: x } = saysOf(course, c, SITE);
  share({ a: certDeed(c), path: c.checked ? `/verify/${c.code ?? c.id}/` : done ? `/play/${x.id}/` : "/play/inspector/", what: "certificate", file: `${kind}-certificate`, says: c.checked ? "Your link goes to the page that says it's real. From there they can try it themselves." : "Your link starts the game. Your certificate is in the picture.",
    extra: button("Save it for printing", "key", () => { const l = h("a", { href: URL.createObjectURL(certificatePdf(course, c, SITE)), download: `${kind}-certificate.pdf` }); l.click(); setTimeout(() => URL.revokeObjectURL(l.href), 8000); tally("share_done", "print"); }, { "data-do": "print" }) });
}
