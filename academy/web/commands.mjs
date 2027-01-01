// Every command on the plain pages can be copied.
addEventListener("click", async (e) => {
  const b = e.target.closest?.("button[data-copy]"), s = b?.querySelector("span");
  if (!s) return;
  let ok = true;
  try { await navigator.clipboard.writeText(b.dataset.copy); } catch { ok = false; }
  s.textContent = ok ? "Copied" : "Select it";
  setTimeout(() => (s.textContent = "Copy"), 1600);
});
