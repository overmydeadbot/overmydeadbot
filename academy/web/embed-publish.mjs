// The page where you get the code: pick, look, copy. The preview runs the same code you copy, only from this address.
import { starts, weekly, weekNo } from "../engine/weekly.mjs";
import { frameCode, letterCode, SITE, SIZES } from "./embed-code.mjs";
import things from "./things.mjs"; // written by embed-pages.mjs
import { copy } from "./ui.mjs";

const $ = (id) => document.getElementById(id), jobs = things.filter((x) => x.world);
const picked = (name) => document.querySelector(`[name=${name}]:checked`).value;
const day = (t) => new Date(t).toLocaleDateString("en-US", { month: "long", day: "numeric", timeZone: "UTC" });

const now = weekNo();
$("week").replaceChildren(...Array.from({ length: 6 }, (_, i) => new Option(`${i ? (i === 1 ? "Next week" : `In ${i} weeks`) : "This week"}, from ${day(starts(now + i))}`, String(i))));

let shown;
function paint() {
  const what = things.find((x) => x.id === $("what").value), size = picked("size"), look = picked("look"), phone = picked("on") === "phone", { w, h } = SIZES[size];
  $("about").textContent = what.about;
  $("code").value = frameCode({ what, size, look });
  $("preview").dataset.on = phone ? "phone" : "desk";
  $("size").textContent = `${phone ? "On a phone 375 pixels wide" : `Up to ${w} pixels wide`}, ${h} high.`;
  const code = frameCode({ what, size, look, site: location.origin });
  if (code !== shown) $("preview").innerHTML = shown = code;
  // A newsletter goes out once, so it gets the job of that week and not whatever's on when somebody opens it
  const place = ["home", "work", "lab"].includes(what.id) ? what.id : undefined, turns = place || what.id === "weekly";
  $("week-row").hidden = !turns;
  const job = turns ? jobs.find((x) => x.id === weekly(jobs, { at: starts(now + Number($("week").value)), place }).mission) : what, letter = letterCode(job);
  $("html").value = letter.html; $("text").value = letter.text;
  $("letter").innerHTML = letter.html.replaceAll(SITE, "");
}
document.querySelector(".choose").addEventListener("submit", (e) => e.preventDefault());
for (const e of [document.querySelector(".choose"), $("week")]) e.addEventListener("change", paint);
for (const b of document.querySelectorAll("[data-copy]")) {
  let back;
  b.addEventListener("click", async () => {
    const t = $(b.dataset.copy), ok = await copy(t.value);
    b.textContent = ok ? "Copied" : "Copy it by hand";
    if (!ok) t.focus(), t.select();
    clearTimeout(back); back = setTimeout(() => { b.textContent = "Copy"; }, 2200);
  });
}
for (const t of document.querySelectorAll("textarea[readonly]")) t.addEventListener("focus", () => t.select());
paint();
