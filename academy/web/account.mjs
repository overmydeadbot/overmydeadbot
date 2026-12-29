// An account, if you want one: the same game on your phone and your computer, and a page you can show. The game never needs it.
import { cleanName } from "../engine/progress.mjs";
import { ask, ON, quiet, setCounting, setIn, signedIn, sync, wave } from "./api.mjs";
import { progress, sheetOver, SITE, sound } from "./shell.mjs";
import { img } from "./stage.mjs";
import { button, copier, h } from "./ui.mjs";

const SHOWS = [["level", "Your level and XP"], ["kind", "The kind of boss you are"], ["medals", "Medals"], ["tracks", "How far you are in each place"], ["night", "Your best night shift"], ["certs", "Checked certificates"]];
/** The window. It asks for one thing at a time. */
export function account() {
  const leaf = h("div", { class: "leaf account" }), told = h("p", { class: "told", role: "status", hidden: true }), tell = (t) => { told.hidden = !t; told.textContent = t ?? ""; };
  const step = (...kids) => { tell(); leaf.replaceChildren(...kids.flat().filter(Boolean), told); leaf.querySelector("input:not([type=checkbox])")?.focus(); };
  const busy = async (b, f) => { b.disabled = true; try { await f(); } catch (e) { tell(e.message); sound("bad"); } finally { b.disabled = false; } };
  const door = () => {
    const mail = h("input", { type: "email", id: "mail", autocomplete: "email", required: true, inputmode: "email", maxlength: "200" }), go = h("button", { class: "key go big" }, "Send me a code");
    step(h("p", {}, "Play on your phone, carry on at your computer. You get a code by email, and there's no password to forget."),
      h("form", { onsubmit: (e) => { e.preventDefault(); busy(go, async () => { await ask("POST", "code", { email: mail.value }); code(mail.value); }); } }, h("label", { class: "field", for: "mail" }, h("b", {}, "Your email"), mail), h("div", { class: "row" }, go)),
      h("p", { class: "small" }, "It's only for the code. We don't keep the address, only a scrambled form of it, and nobody will write to you. What you've played so far comes with you."));
  };
  const code = (email) => {
    const c = h("input", { type: "text", id: "code", inputmode: "numeric", autocomplete: "one-time-code", pattern: "\\d{6}", maxlength: "6", required: true }), go = h("button", { class: "key go big" }, "That's me");
    step(h("p", {}, `A code is on its way to ${email}. It has six numbers and lasts ten minutes.`),
      h("form", { onsubmit: (e) => { e.preventDefault(); busy(go, async () => { await ask("POST", "in", { email, code: c.value.trim() }); setIn(true); await sync(); sound("win"); home(); }); } }, h("label", { class: "field", for: "code" }, h("b", {}, "The code"), c), h("div", { class: "row" }, go, button("Use another email", "key", door))));
  };
  const home = async () => {
    step(h("p", {}, "One moment."));
    let me; try { me = await ask("GET", "me"); } catch (e) { step(h("p", {}, e.message), h("div", { class: "row" }, button("Try again", "key", home))); return; }
    if (!me.in) { setIn(false); return door(); }
    const p = me.page, handle = h("input", { type: "text", id: "handle", value: p?.handle ?? "", maxlength: "20", autocomplete: "off", spellcheck: "false", autocapitalize: "none" }), name = h("input", { type: "text", id: "shown", value: p?.name ?? progress.name, maxlength: "24", autocomplete: "off" }), ticks = SHOWS.map(([id, l]) => { const c = h("input", { type: "checkbox", value: id }); c.checked = p ? p.show.includes(id) : id !== "tracks"; return [c, h("label", { class: "show-it" }, c, l)]; });
    const url = `${location.origin}/u/${p?.handle}/`, put = (b, open) => busy(b, async () => { await ask("PUT", "page", { handle: handle.value, name: cleanName(name.value, 24), open, show: ticks.filter(([c]) => c.checked).map(([c]) => c.value) }); sound("good"); home(); });
    const gone = button("Delete my account", "key", () => { if (!gone.dataset.sure) { gone.dataset.sure = "1"; gone.textContent = "All of it? Press again"; return; } busy(gone, async () => { await ask("DELETE", "me", { sure: true }); setIn(false); sound("paper"); step(h("p", {}, "It's gone, and so is everything we had: the save, the page and the checked certificates. What's in this browser is still yours.")); }); }, { "data-do": "delete" });
    const save = button(p?.open ? "Save the page" : "Put it up", "key go", () => put(save, true), { "data-do": "publish" }), hide = p?.open && button("Take it down", "key", () => put(hide, false), { "data-do": "unpublish" });
    step(h("p", {}, h("b", {}, "You're signed in."), " Your game follows you to any device where you use the same email."),
      h("section", {}, h("h3", {}, "A page you can show"), h("p", {}, p?.open ? "It's up. Anybody with the link can see it." : "Nobody can see anything until you put it up."), p?.open && h("div", { class: "link" }, h("a", { class: "text", href: url, target: "_blank" }, url.replace(/^https?:\/\//, "")), copier("Copy link", "key", url, { more: { "data-do": "link" } })),
        h("label", { class: "field", for: "handle" }, h("b", {}, "Its address"), h("span", { class: "handle" }, `${SITE.replace("https://", "")}/u/`, handle)), h("label", { class: "field", for: "shown" }, h("b", {}, "The name on it"), name), h("fieldset", { class: "ticks" }, h("legend", {}, "What's on it"), ticks.map(([, l]) => l)), h("div", { class: "row" }, save, hide)),
      h("section", {}, h("h3", {}, "Your things"), h("div", { class: "row" }, h("a", { class: "key", href: "/api/takeout", download: "over-my-dead-bot.json" }, "Download everything"), button("Sign out", "key", async (e) => busy(e.currentTarget, async () => { await ask("POST", "out", {}); setIn(false); door(); }), { "data-do": "out" }), gone), h("p", { class: "small" }, "Deleting takes the save, the page and your checked certificates with it. It can't be undone.")));
  };
  sheetOver("book account-book", "Your game on two devices", "Your game on two devices", leaf);
  signedIn() ? home() : door();
}

/** At most one question on a result, and not every time. */
export function offer({ jobs, cert }) {
  // Without an account there's one thing worth knowing, and it's said twice at most
  if (!ON) return jobs === 2 || jobs === 6 ? h("p", { class: "small kept-here" }, "Your stars and medals are saved in this browser, on this device. No sign-up needed.") : undefined;
  // Showing it once is asking. It stays away for a while after that, whatever you press
  const card = (k, title, says, ...bs) => { wave(k); const c = h("div", { class: "own offer", "data-offer": k }, h("b", {}, title), h("p", {}, says), h("div", { class: "row" }, bs)); return c; };
  if (!progress.counting && jobs >= 2 && !quiet("count", 30)) {
    const c = card("count", "Can Pim count you?", "It would remember in this browser that you've been here, so we know if people come back. No name, no number of yours, no cookies. Just one more.", button("Count me", "key go", () => { setCounting("yes"); c.replaceChildren(h("p", {}, "One! That's as far as Pim got.")); }), button("No thanks", "key", () => { setCounting("no"); c.replaceChildren(h("p", {}, "Fine. Nothing from this browser gets counted. You can change that in Settings.")); }));
    return c;
  }
  if (!signedIn() && (jobs >= 4 || cert) && !quiet("account", 14)) {
    const c = card("account", "Want this on your phone too?", "It's all in this browser right now, and only here.", button([img("page", 2), "Save it with an email"], "key", account), button("Not now", "key", () => c.remove()));
    return c;
  }
}
