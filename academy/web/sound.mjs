// Little square-wave sounds and a short tune. Off until you turn it on. No files.
let ctx, playing;
const on = () => (ctx ??= new AudioContext(), ctx.state === "suspended" && ctx.resume(), ctx);
function note(f, at, len, vol = 0.035, type = "square", slide) {
  const c = on(), o = c.createOscillator(), g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, at);
  if (slide) o.frequency.exponentialRampToValueAtTime(slide, at + len);
  g.gain.setValueAtTime(vol, at);
  g.gain.exponentialRampToValueAtTime(0.0001, at + len);
  o.connect(g).connect(c.destination);
  o.start(at);
  o.stop(at + len);
}
const SOUNDS = {
  tap: [[620, 0, 0.05]], step: [[330, 0, 0.09]], gate: [[180, 0, 0.12], [140, 0.06, 0.12]], ask: [[523, 0, 0.1], [784, 0.1, 0.16]], paper: [[900, 0, 0.03], [700, 0.04, 0.03]],
  good: [[523, 0, 0.08], [659, 0.08, 0.08], [784, 0.16, 0.16]], bad: [[220, 0, 0.16], [155, 0.13, 0.28]], star: [[784, 0, 0.09], [1047, 0.09, 0.22]],
  win: [[523, 0, 0.12], [659, 0.12, 0.12], [784, 0.24, 0.12], [1047, 0.36, 0.34]], lose: [[392, 0, 0.16], [330, 0.16, 0.16], [262, 0.32, 0.4]],
};
export function play(name) {
  const now = on().currentTime;
  for (const [f, at, len] of SOUNDS[name] ?? []) note(f, now + at, len);
}
// Eight bars, easy to ignore
const TUNE = [392, 0, 494, 587, 0, 494, 440, 0, 392, 0, 330, 392, 0, 0, 294, 0, 330, 0, 392, 494, 0, 440, 392, 0, 330, 0, 294, 330, 0, 0, 392, 0];
const BASS = [98, 98, 131, 98, 82, 82, 110, 73];
export function music(yes) {
  clearInterval(playing);
  playing = undefined;
  if (!yes) return;
  let n = 0, at = on().currentTime + 0.1;
  playing = setInterval(() => {
    if (document.hidden) { at = ctx.currentTime + 0.1; return; }
    while (at < ctx.currentTime + 0.4) {
      if (TUNE[n % 32]) note(TUNE[n % 32], at, 0.15, 0.011);
      if (n % 4 === 0) note(BASS[(n / 4) % 8], at, 0.3, 0.022, "triangle");
      n++;
      at += 0.19;
    }
  }, 120);
}
