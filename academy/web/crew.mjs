// Other people: who played because of you, and boards where a group does the same job.
// Both are off until you ask. Neither one changes a score, a medal or a certificate.
import { dress, earned, look, nextUp, PAINTS, STEPS, WEARS } from "../engine/club.mjs";
import { cleanName } from "../engine/progress.mjs";
import { open, setup } from "../engine/share.mjs";
import { ask, club, ON, quiet, tell, wave } from "./api.mjs";
import { pim, rect, room } from "./art.mjs";
import { crewDeed } from "./deeds.mjs";
import { medal } from "./medals.mjs";
import { mission, versus } from "./mission.mjs";
import { course, missions } from "./missions.mjs";
import { frame, home, link, progress, S, save, settingsButton, sheetOver, sound, soundButton, stars, visit } from "./shell.mjs";
import { share } from "./share.mjs";
import { starsOf } from "../engine/progress.mjs";
import { typeOfRun } from "../engine/persona.mjs";
import { img } from "./stage.mjs";
import { button, choice, copier, h } from "./ui.mjs";

const people = (n) => (n === 1 ? "1 person" : `${n} people`);
/** Pim, dressed as it would be with this on. */
const model = (hat, size = 2) => { const c = h("canvas", { width: 40, height: 56, class: "model", "aria-hidden": "true", style: `--s:${size}` }), g = c.getContext("2d"); rect(g, "#BFE3DC", 0, 0, 40, 56); rect(g, "#A5D3C9", 0, 50, 40, 6); pim(g, 20, 52, { mood: "happy", hat }); return c; };
const badge = (s, got) => medal(h("canvas", { class: "medal", "aria-hidden": "true" }), { ...s, color: "#FF8A3D" }, got);

/** The window: what you'd get, what you have, and what Pim has on. */
export function crew() {
  const leaf = h("div", { class: "leaf crew" }), told = h("p", { class: "told", role: "status", hidden: true });
  const busy = async (b, f) => { b.disabled = true; try { await f(); } catch (e) { told.hidden = false; told.textContent = e.message; sound("bad"); } finally { b.disabled = false; } };
  const paint = () => {
    const c = progress.club, mine = earned(c), next = c && nextUp(c), on = look(progress.hat);
    const row = (s) => { const got = mine.includes(s); return h("li", { "data-got": got ? "1" : undefined }, s.badge ? badge(s, got) : model(dress({ hat: on.hat, wear: s.wear ?? 0, paint: s.paint?.[0] ?? 0 }), 1), h("div", {}, h("b", {}, s.name), h("p", {}, s.says)), got ? (s.badge ? button([img("plane", 2), "Show somebody"], "key", () => share({ a: crewDeed(s, c.n), path: "/play/", what: `crew-${s.id}`, file: `pim-${s.id}`, says: "Your link starts the game. The number on the picture is real: it only counts people who finished a job." }), { "data-do": `show-${s.id}` }) : h("em", {}, "Yours")) : h("em", {}, s.opened ? "1 visit" : people(s.n))); };
    const wear = (v) => { save({ ...progress, hat: dress({ ...look(progress.hat), ...v }) }); sound("tap"); paint(); };
    const wears = WEARS.map((n, i) => ({ id: String(i), label: n })).filter((w) => w.id === "0" || mine.some((s) => s.wear === Number(w.id))), paints = PAINTS.map((n, i) => ({ id: String(i), label: n })).filter((w) => w.id === "0" || mine.some((s) => s.paint?.includes(Number(w.id))));
    const join = button("Yes, tell me", "key go big", () => busy(join, async () => { await club("join"); tell("crew", "joined"); sound("win"); paint(); }), { "data-do": "join" });
    const leave = button("Stop counting", "text", () => { if (!leave.dataset.sure) { leave.dataset.sure = "1"; leave.textContent = "It forgets everything about it. Press again"; return; } busy(leave, async () => { await club("leave"); sound("paper"); paint(); }); }, { "data-do": "leave" });
    leaf.replaceChildren(...[
      c ? h("div", { class: "crowd" }, model(progress.hat, 3), h("div", {}, h("p", { class: "big-n" }, h("b", {}, String(c.n)), ` ${c.n === 1 ? "person has" : "people have"} finished a job because of you.`), h("p", {}, next ? (next.person && c.n >= next.n ? "A hundred! Somebody at the studio is having a look, and then the last one is yours." : next.opened ? "The first thing is a scarf. It comes when somebody opens a link of yours." : `${people(next.n - c.n)} more, and it's ${next.badge ? `the ${next.name} badge` : next.name.toLowerCase()}.`) : "That's all of them. Pim has nothing left to give you."), c.held > 0 && h("p", { class: "small" }, `${people(c.held)} came in all at once, so a person checks that first.`)))
        : h("div", { class: "crowd" }, model(11, 3), h("div", {}, h("p", { class: "how" }, "When somebody finishes a job because you sent it, Pim gets something to wear."), h("p", {}, "Say yes and we count how many people finish a job from your links. Only how many, never who. If you don't, your links work just the same."), h("div", { class: "row" }, join))),
      told,
      c && (wears.length > 1 || paints.length > 1) && h("section", {}, h("h3", {}, "Pim's wardrobe"), wears.length > 1 && choice("wear", "Pim wears", wears, String(on.wear), (v) => wear({ wear: Number(v) })), paints.length > 1 && choice("paint", "Pim's color", paints, String(on.paint), (v) => wear({ paint: Number(v) }))),
      h("section", {}, h("h3", {}, "What there is"), h("ul", { class: "steps-to" }, STEPS.map(row))),
      h("section", {}, h("p", { class: "small" }, "One person counts once, and only when they finish a job. Your own visits don't count, and sending the same link a hundred times doesn't either. It's only for looks: no points, no money, nothing on a certificate."), c && leave),
    ].filter(Boolean));
  };
  sheetOver("book crew-book", "People you brought", "People you brought", leaf);
  paint();
  if (progress.club) club().then(paint).catch(() => {});
}
/** After somebody sends a link for the first time. Once, and then not for a month. */
export function crewOffer() {
  if (!ON || progress.club || quiet("club", 30)) return;
  wave("club");
  const c = h("div", { class: "own offer", "data-offer": "club" }, h("b", {}, "Want to know if they play it?"), h("p", {}, "Pim can count the people who finish a job because of you, and it gets a scarf out of it. Not who they are, only how many."), h("div", { class: "row" }, button("Show me", "key go", crew), button("No thanks", "key", () => c.remove())));
  return c;
}
/** On the trophy shed. */
export const crewLink = () => ON && h("button", { type: "button", class: "filelink", onclick: crew, "data-do": "crew" }, model(progress.hat || 11, 1), h("span", {}, h("b", {}, "People you brought"), progress.club ? `${people(progress.club.n)} finished a job because of you.` : "Send somebody a job. If they finish it, Pim gets a scarf."));

// ---- boards
const GROUPS = [{ id: "friends", label: "Friends" }, { id: "coworkers", label: "Coworkers" }, { id: "family", label: "Family" }], FOR = { friends: "For friends", coworkers: "For the people you work with", family: "For the family" };
const when = (d) => new Date(`${d}T12:00`).toLocaleDateString("en-US", { month: "long", day: "numeric" });
const keep = (b) => save({ ...progress, boards: [...progress.boards.filter((x) => x.g !== b.g), b].slice(-12) });
const nickField = (v = progress.name) => { const n = h("input", { type: "text", maxlength: "16", value: v, id: "nick", autocomplete: "off", spellcheck: "false", required: true, oninput: () => { const c = cleanName(n.value); if (c !== n.value) n.value = c; } }); return [n, h("label", { class: "field", for: "nick" }, h("b", {}, "Your name on the board"), n, h("small", {}, "Everybody with the link sees it. A nickname is fine."))]; };
const showBox = () => { const c = h("input", { type: "checkbox" }); return [c, h("label", { class: "show-it" }, c, "The others may see what I did, not only my score")]; };

/** Put up a new one, with the job you just finished. */
export function newBoard({ m, code, done }) {
  let group = "friends";
  const [nick, field] = nickField(), [seen, box] = showBox(), told = h("p", { class: "told", role: "status", hidden: true }), go = h("button", { class: "key go big", "data-do": "put-up" }, "Put it up");
  const d = sheetOver("book account-book", "A board", "Put up a board", h("div", { class: "leaf account" }, h("p", {}, `The job is ${m.title.replace(/[?!.]+$/, "")}, with exactly the same things in it for everybody. The scores go on one board, and you're on it first.`),
    h("form", { onsubmit: async (e) => { e.preventDefault(); go.disabled = true; try { const b = await ask("POST", "board", { m: m.id, code, group, nick: nick.value, show: seen.checked }); keep({ g: b.g, m: m.id, key: b.key, nick: b.nick, own: true }); tell("board", group); sound("win"); d.close(); done(b.g, group); } catch (x) { told.hidden = false; told.textContent = x.message; sound("bad"); go.disabled = false; } } },
      choice("group", "Who's it for?", GROUPS, group, (v) => { group = v; }), field, box, h("div", { class: "row" }, go)), told, h("p", { class: "small" }, "Only people with the link can find it. It takes itself down after 30 days, and you can take it down sooner.")));
}
/** Right after you finished the job on somebody's board. */
export function onBoard({ g, code }) {
  const had = progress.boards.find((b) => b.g === g), [nick, field] = nickField(had?.nick), [seen, box] = showBox(), told = h("p", { class: "told", role: "status", hidden: true }), go = h("button", { class: "key go", "data-do": "on-board" }, had ? "Put this one up" : "Put me on it");
  if (had) nick.readOnly = true;
  const c = h("div", { class: "own board-in" }, h("h2", {}, had ? "Better than last time?" : "Go on the board?"), h("form", { onsubmit: async (e) => { e.preventDefault(); go.disabled = true; try { const b = await ask("PUT", "board", { g, nick: nick.value, code, show: seen.checked, ...(had ? { key: had.key } : {}) }); keep({ ...had, g, m: missions.find((m) => location.pathname.includes(`/${m.id}/`)).id, key: b.key, nick: b.nick }); if (!had) tell("board", "joined"); sound("win"); c.replaceChildren(h("h2", {}, "You're on it."), h("div", { class: "row" }, link("See the board →", `/play/board/#g=${g}`, "key go"))); } catch (x) { told.hidden = false; told.textContent = x.message; sound("bad"); go.disabled = false; } } }, field, box, h("div", { class: "row" }, go, link("Only look", `/play/board/#g=${g}`, "key"))), told);
  return c;
}
/** The job on a board, with the same things in it for everybody. */
export async function boardGame(m, g) {
  const mine = `${location.pathname}${location.hash}`;
  let b; try { b = await ask("GET", `board?g=${g}`); } catch { return mission(m); }
  if (`${location.pathname}${location.hash}` !== mine) return;
  mission(m, b.m === m.id ? { board: { g, set: setup(m, b.d) } } : {});
}
/** The board itself. */
export async function board(g) {
  const { box, talk } = frame(`The board | ${course.title}`, { cls: "trophies", bar: [home(), h("span", { class: "mt" }, h("span", {}, "The board")), h("span", { class: "grow" }), settingsButton(), soundButton()] }), at = S;
  const p = S.add({ kind: "pim", x: 0, y: 0, mood: "happy", hat: progress.hat });
  S.scene = { layout() { Object.assign(p, { x: S.W - 24, y: S.H - 4, gone: (S.W * S.k - 860) / 2 < 48 * S.k }); }, back(c) { room(c, S.W, S.H, S.H - 18); }, tap() {} };
  S.fit();
  const panel = h("div", { class: "panel standings" }), show = (...kids) => panel.replaceChildren(...kids.flat().filter(Boolean));
  box.append(h("div", { class: "over case" }, panel));
  const list = () => { const bs = progress.boards.filter((b) => missions.some((m) => m.id === b.m)); show(h("h1", { tabindex: "-1" }, "Boards"), h("p", { class: "how" }, bs.length ? "The ones you're on." : "Finish a job, then press Put up a board. Everybody you send it to gets the same job."), bs.length > 0 && h("ul", { class: "mine" }, bs.reverse().map((b) => h("li", {}, link(`${missions.find((m) => m.id === b.m).title} (${b.nick})`, `/play/board/#g=${b.g}`, "text")))), h("div", { class: "row" }, link("Pick a job", "/play/", "key go big"))); talk.pim("I like boards. I'm on none of them."); };
  if (!ON || !g) return list();
  show(h("p", {}, "One moment."));
  const draw = async () => {
    let b; try { b = await ask("GET", `board?g=${g}`); } catch (e) { if (S === at) { show(h("h1", { tabindex: "-1" }, "It's not here."), h("p", { class: "how" }, e.message), h("div", { class: "row" }, link("Play anyway", "/play/", "key go big"))); save({ ...progress, boards: progress.boards.filter((x) => x.g !== g) }); talk.pim("It was up a minute ago. I think."); } return; }
    if (S !== at) return;
    const m = missions.find((x) => x.id === b.m), me = progress.boards.find((x) => x.g === g), mine = me && b.people.find((x) => x.nick === me.nick), url = `${location.origin}/g/${g}`, rank = (i) => b.people.findIndex((x) => x.score === b.people[i].score) + 1;
    const off = async (body) => { try { await ask("DELETE", "board", { g, key: me.key, ...body }); if (body.all || body.nick === me.nick) save({ ...progress, boards: progress.boards.filter((x) => x.g !== g || (me.own && !body.all)) }); sound("paper"); draw(); } catch (e) { talk.pim(e.message); } };
    const sure = (label, says, f, more) => { const x = button(label, "text", () => { if (x.dataset.sure) return f(); x.dataset.sure = "1"; x.textContent = says; }, more); return x; };
    const side = async (x) => { const a = await open(m, mine.code), t = await open(m, x.code); if (a && t) sheetOver("book account-book", "Side by side", `You and ${x.nick}`, h("div", { class: "leaf" }, versus(a.mission, a.theirs, t.theirs, typeOfRun(course, a.theirs), x.nick))); };
    show(h("p", { class: "small" }, `${FOR[b.group]}. Up until ${when(b.until)}.`), h("h1", { tabindex: "-1" }, m.title), h("p", { class: "how" }, `${m.about} Everybody gets exactly the same one.`),
      h("ol", { class: "places-on" }, b.people.map((x, i) => h("li", { "data-me": x === mine ? "1" : undefined }, h("i", {}, String(rank(i))), h("span", {}, h("b", {}, x.nick), x === mine && h("small", {}, "That's you")), stars(starsOf(x.score)), h("strong", {}, String(x.score)), x !== mine && mine?.code && x.code ? button("Compare", "key", () => side(x)) : me?.own && x !== mine ? sure("Remove", "Sure?", () => off({ nick: x.nick }), { "aria-label": `Remove ${x.nick}` }) : h("span", {})))),
      !b.people.length && h("p", {}, "Nobody's on it. Go first."),
      h("div", { class: "row" }, link(mine ? "Go again" : "Take your turn", `/play/${m.id}/#g=${g}`, "key go big"), copier("Copy the link", "key", url, { more: { "data-do": "board-link" } })),
      h("p", { class: "small" }, "Comparing only works when you both said the others may see what you did."),
      me && h("div", { class: "row texts" }, mine && sure("Take me off", "Off the board? Press again", () => off({ nick: me.nick }), { "data-do": "off" }), me.own && sure("Take the board down", "For everybody? Press again", () => off({ all: true }), { "data-do": "down" })));
    talk.pim(b.people.length < 2 ? "Room for more." : b.people[0].score === b.people[1].score ? "It's a tie at the top. I did both." : `${b.people[0].nick} is on top. For now.`, "happy");
    if (location.hash.includes(g)) panel.querySelector("h1").focus({ preventScroll: true });
  };
  draw();
}
/** Both of you played it and both of you sent it. So here's the two of you, side by side, without playing it again. */
export async function reply(m, theirs, mine) {
  const a = await open(m, mine), t = await open(m, theirs);
  if (!a || !t) return mission(m, { dare: theirs });
  const { box, talk } = frame(`You and your friend | ${course.title}`, { cls: "trophies", bar: [home(`/play/${m.world}/`), h("span", { class: "mt" }, h("span", {}, m.title)), h("span", { class: "grow" }), settingsButton(), soundButton()] });
  S.scene = { layout() {}, back(c) { room(c, S.W, S.H, S.H - 18); }, tap() {} };
  S.fit();
  box.append(h("div", { class: "over case" }, h("div", { class: "panel standings" }, h("p", { class: "small" }, "You sent this one, and they sent theirs back"), h("h1", { tabindex: "-1" }, m.title), versus(a.mission, a.theirs, t.theirs, typeOfRun(course, a.theirs)), h("div", { class: "row" }, link("Rematch", `/play/${m.id}/`, "key go big", { "data-do": "rematch" }), link("Back to the map", `/play/${m.world}/`, "key")), h("p", { class: "small" }, "A rematch is the same job with different things in it, where the job has them. Send it to them when you're done."))));
  talk.pim(a.theirs.score === t.theirs.score ? "Same score. I was the same shed both times." : a.theirs.score > t.theirs.score ? "I helped you. Not them." : "I helped them more. Sorry. They asked nicely.", "happy");
}
