// The workshop: plug parts in, switch it on, find the endings.
import { tell } from "./api.mjs";
import { plan } from "../engine/workshop.mjs";
import { C, picture, pim, rect, room } from "./art.mjs";
import { course, workshop } from "./missions.mjs";
import { frame, home, link, paceButton, progress, S, save, sound, soundButton } from "./shell.mjs";
import { collect, gains } from "./medals.mjs";
import { shareThing } from "./share.mjs";
import { img } from "./stage.mjs";
import { button, h, lever } from "./ui.mjs";

export function bench() {
  const w = workshop, on = Object.fromEntries(w.parts.map((p) => [p.id, false]));
  const found = h("span", {}, "");
  const { box, talk } = frame(`${w.title} | ${course.title}`, { cls: "play bench", bar: [home(), h("span", { class: "mt" }, h("i", {}, img("gear", 2)), h("span", {}, w.title)), h("span", { class: "grow" }), h("span", { class: "count" }, img("star", 2), found), paceButton(), soundButton()] });
  const mine = S;
  let busy = false, pulse;
  const count = () => { found.textContent = `${progress.workshop.length}/${w.endings.length}`; found.parentNode.setAttribute("aria-label", `${progress.workshop.length} of ${w.endings.length} endings found`); };
  const spot = (i) => (S.tall ? { x: S.W * (i % 2 ? 0.75 : 0.25), y: 4 + 47 * Math.floor(i / 2), w: S.W / 2 - 6 } : { x: S.W * (0.125 + 0.25 * i), y: 5, w: Math.min(S.W / 4 - 8, 78) });
  box.append(h("h1", { class: "sr" }, w.title));
  const pal = { mood: "calm" }, foot = () => S.H - 12, head = () => foot() - 62;
  S.add({ x: 0, y: 0, draw(g, t) { pim(g, S.W / 2, foot(), { ...pal, t, k: 2 }); } });
  const thief = S.add({ kind: "raccoon", x: 0, y: 0, dir: -1, gone: true });
  const signs = w.parts.map((p, i) => S.pin(h("div", { class: "sign", "data-item": p.id }, h("b", {}, img(p.picture, 2), p.name), h("span", {}, p.about), lever(`w-${p.id}`, `${p.name}: ${p.about}`, [{ id: "off", label: "Out" }, { id: "on", label: "In" }], "off", (v) => { if (busy) return; on[p.id] = v === "on"; sound("gate"); S.burst(S.W / 2, head() + 4, [C.gold, C.you], 8); })), () => [spot(i).x, spot(i).y, spot(i).w]));
  const start = button("Switch Pim on", "key go big", () => turnOn());
  S.pin(start, () => (S.tall ? [S.W / 2, 104, 110] : [S.W * 0.8, S.H - 48, 74]));
  /** From a part, down, across, and into Pim's roof. */
  const wire = (i) => { const q = spot(i), x = S.W / 2 + (i - 1.5) * 5, mid = (S.tall ? 130 : 62) + i * 5; return [[q.x, q.y + 20], [q.x, mid], [x, mid], [x, head() + 6 + Math.abs(i - 1.5) * 3]].map((p) => p.map(Math.round)); };
  S.scene = {
    layout() { Object.assign(thief, { x: S.tall ? S.W - 26 : S.W * 0.72, y: S.H - 12 }); },
    back(g, t) {
      room(g, S.W, S.H, S.H - 26, { wall: "#CFE3E6", trim: "#A5C6CC", ground: "#8A93A6", line: "#737C91" });
      if (!S.tall) { rect(g, C.wood3, 14, S.H - 74, 62, 3); rect(g, C.wood3, 14, S.H - 50, 62, 3); ["gear", "key", "clock", "eye", "mail", "coin"].forEach((n, i) => picture(g, n, 18 + (i % 3) * 20, S.H - 88 + Math.floor(i / 3) * 24, 1.5)); }
      w.parts.forEach((p, i) => {
        const pts = wire(i), lit = on[p.id];
        for (const [c, z] of [[C.ink, 4], [lit ? [C.gold, C.red, C.you, C.green][i] : "#7E8798", 2]]) for (let n = 0; n < 3; n++) { const [a, b] = [pts[n], pts[n + 1]]; rect(g, c, Math.min(a[0], b[0]) - z / 2, Math.min(a[1], b[1]) - z / 2, Math.abs(a[0] - b[0]) + z, Math.abs(a[1] - b[1]) + z); }
        if (pulse?.i !== i) return;
        const size = pts.slice(1).map((b, n) => Math.abs(b[0] - pts[n][0]) + Math.abs(b[1] - pts[n][1])), all = size.reduce((a, b) => a + b);
        let left = Math.min(1, (S.clock - pulse.at) / 700) * all, n = 0;
        while (n < 2 && left > size[n]) left -= size[n++];
        const u = size[n] ? left / size[n] : 1, a = pts[n], b = pts[n + 1];
        picture(g, p.picture, a[0] + (b[0] - a[0]) * u - 9, a[1] + (b[1] - a[1]) * u - 9, 2);
      });
    },
  };
  count();
  S.fit();
  const idle = () => { talk.show(`You: ${w.order}`, w.how, "pim", "happy"); talk.rest(); };
  idle();
  const act = async (steps) => {
    for (const [who, words, part] of steps) {
      if (S !== mine) return;
      if (part) { pulse = { i: w.parts.findIndex((p) => p.id === part), at: S.clock }; sound("step"); await S.wait(720); pulse = undefined; pal.carry = w.parts.find((p) => p.id === part).picture; }
      thief.gone = who !== "raccoon" && thief.gone;
      pal.mood = who === "raccoon" ? "ask" : "calm";
      if (who === "raccoon") sound("ask");
      await talk.say(who === "pim" ? "Pim" : "In the mail", words, who, "calm");
    }
  };
  async function turnOn() {
    busy = true;
    start.hidden = true;
    signs.forEach((s) => { s.querySelector("fieldset").disabled = true; });
    const p = plan(w, on);
    await act(p.does.steps);
    if (S !== mine) return;
    let end = p.does;
    if (p.asks && !(await question(p.does.question))) { end = p.refused; await act(end.steps); }
    else if (end.after) await act(end.after);
    if (S !== mine) return;
    pal.mood = end.ok ? "happy" : "oops";
    if (!end.ok) S.shake(260);
    sound(end.ok ? "good" : "bad");
    const fresh = !progress.workshop.includes(end.id);
    if (fresh) save({ ...progress, workshop: [...progress.workshop, end.id] });
    const won = gains(collect());
    tell("workshop", "run");
    count();
    talk.rest();
    const left = w.endings.filter((e) => !progress.workshop.includes(e.id)).length;
    const title = h("h2", { tabindex: "-1" }, end.title);
    const o = h("div", { class: "over end" }, h("div", { class: "panel", "data-ending": end.id }, h("p", { class: "small" }, fresh ? `New ending. ${left ? `${left} to go` : "That's all of them"}` : "You've had this one"), title, h("p", { class: "how" }, end.shows), ...won, h("div", { class: "row" }, button([img("plane", 2), "Show somebody"], "key", () => shareThing({ title: "Show somebody", path: "/play/workshop/", what: "workshop", says: "They get the same parts to plug in. The link has nothing about you in it.", text: `I plugged an AI assistant together and got this ending: ${end.title.replace(/[.!]$/, "")}. ${end.shows} Try the parts yourself:`, file: `workshop-${end.id}`, show: { title: w.title, line: end.title, type: { name: `${progress.workshop.length} of ${w.endings.length} endings found`, says: end.shows }, good: end.ok, picture: "gear" } }), { "data-do": "dare" }), left || !fresh ? button("Change the parts", "key go big", () => again()) : link("Take a job →", "/play/", "key go big"), left && !fresh ? false : link("Map", "/play/", "key"), h("a", { class: "key", href: "/academy/" }, "Academy"))));
    box.append(o);
    title.focus({ preventScroll: true });
    const again = () => { o.remove(); busy = false; start.hidden = false; thief.gone = true; Object.assign(pal, { mood: "calm", carry: undefined }); signs.forEach((s) => { s.querySelector("fieldset").disabled = false; }); idle(); signs[0].querySelector("input:checked").focus({ preventScroll: true }); };
  }
  const question = (q) => new Promise((ok) => {
    talk.rest();
    talk.pim("I stopped! Like you said.", "ask");
    sound("ask");
    const say = (yes) => { removeEventListener("keydown", key); o.remove(); sound("tap"); ok(yes); };
    const key = (e) => { if (S !== mine) return removeEventListener("keydown", key); if (e.metaKey || e.ctrlKey || e.altKey) return; if (e.key === "y" || e.key === "n") { e.preventDefault(); say(e.key === "y"); } };
    const o = h("div", { class: "over asking" }, h("div", { class: "panel ask", role: "group", tabindex: "-1", "aria-label": q.ask }, h("p", { class: "small" }, "You asked: ", w.order), h("p", { class: "do" }, q.ask), h("dl", {}, q.lines.map(([k, v]) => h("div", {}, h("dt", {}, k), h("dd", {}, v)))), h("div", { class: "pick" }, button([h("i", {}, "n"), q.no], "key no", () => say(false)), button([h("i", {}, "y"), q.yes], "key yes", () => say(true)))));
    addEventListener("keydown", key);
    box.append(o);
    o.firstChild.focus({ preventScroll: true });
  });
}
