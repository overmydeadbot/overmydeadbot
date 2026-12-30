// A copy button on every block of code on the plain pages. Without JavaScript there's no button, and the text can still be selected.
for (const pre of document.querySelectorAll("pre[data-copy]")) {
  const b = document.createElement("button");
  const say = (t) => (b.textContent = t);
  b.type = "button";
  b.className = "copy";
  b.setAttribute("aria-live", "polite");
  say("Copy");
  b.addEventListener("click", async () => {
    const text = pre.innerText.trimEnd();
    try {
      await navigator.clipboard.writeText(text);
      say("Copied");
    } catch {
      // Not allowed here, so select it: one key press is left.
      const r = document.createRange();
      r.selectNodeContents(pre);
      getSelection().removeAllRanges();
      getSelection().addRange(r);
      say("Selected");
    }
    setTimeout(() => say("Copy"), 2000);
  });
  pre.before(b);
}
