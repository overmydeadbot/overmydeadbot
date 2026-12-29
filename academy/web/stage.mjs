// The stage: two canvases with real buttons between them, one clock you can pause, and things that walk.
// Everything is measured in big pixels. `k` says how many real ones make a big one.
import { C, person, picture, pim, raccoon, rect } from "./art.mjs";

export class Stage {
  constructor(box, { still = false, rate = 1 } = {}) {
    Object.assign(this, { box, still, rate, clock: 0, paused: false, actors: [], bits: [], pins: [], waits: [], moves: [], jolt: 0, scene: {} });
    this.back = box.appendChild(document.createElement("canvas"));
    this.layer = box.appendChild(document.createElement("div"));
    this.front = box.appendChild(document.createElement("canvas"));
    this.back.className = "back"; this.layer.className = "layer"; this.front.className = "front";
    for (const c of [this.back, this.front]) c.setAttribute("aria-hidden", "true");
    this.sizes = new ResizeObserver(() => this.fit());
    this.sizes.observe(box);
    this.fit();
    let last = performance.now();
    const frame = (now) => {
      if (this.stopped) return;
      const dt = Math.min(50, now - last);
      last = now;
      if (!this.paused) this.tick(dt * (this.fast ? 4 : this.rate));
      this.draw();
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }

  fit() {
    const w = this.box.clientWidth, h = this.box.clientHeight;
    this.k = Math.max(2, Math.min(6, Math.floor(Math.min(w / 300, h / 165))));
    this.W = Math.ceil(w / this.k);
    this.H = Math.ceil(h / this.k);
    this.tall = this.W < 260;
    for (const c of [this.back, this.front]) {
      c.width = this.W; c.height = this.H;
      c.style.width = `${this.W * this.k}px`; c.style.height = `${this.H * this.k}px`;
    }
    this.box.style.setProperty("--k", this.k);
    this.scene.layout?.();
    this.place();
  }

  tick(dt) {
    this.clock += dt;
    this.jolt = Math.max(0, this.jolt - dt);
    for (const m of [...this.moves]) {
      const a = m.a, dx = m.x - a.x, dy = m.y - a.y, d = Math.hypot(dx, dy), step = (m.speed * dt) / 1000;
      if (d <= step) this.arrive(m);
      else { a.x += (dx / d) * step; a.y += (dy / d) * step; if (Math.abs(dx) > 0.5 && !m.back) a.dir = Math.sign(dx); a.walk = true; }
    }
    const due = this.waits.filter((w) => w.at <= this.clock);
    this.waits = this.waits.filter((w) => w.at > this.clock);
    for (const w of due) w.ok();
    for (const b of this.bits) { b.x += (b.vx * dt) / 1000; b.y += (b.vy * dt) / 1000; b.vy += (b.g * dt) / 1000; b.life -= dt; }
    this.bits = this.bits.filter((b) => b.life > 0);
  }

  arrive(m) {
    m.a.x = m.x; m.a.y = m.y; m.a.walk = false;
    this.moves = this.moves.filter((o) => o !== m);
    m.ok();
  }

  /** Walk something to a place. Starting a new walk ends the old one. */
  go(a, x, y, speed = 90, { back = false } = {}) {
    for (const m of this.moves.filter((o) => o.a === a)) { this.moves = this.moves.filter((o) => o !== m); m.ok(); }
    if (this.still) { Object.assign(a, { x, y, walk: false }); return Promise.resolve(); }
    return new Promise((ok) => this.moves.push({ a, x, y, speed, back, ok }));
  }
  /** Walk there in a set time. */
  reach(a, x, y, ms, more) { return this.go(a, x, y, (Math.hypot(x - a.x, y - a.y) / Math.max(1, ms)) * 1000 || 1, more); }
  wait(ms) { return this.still ? Promise.resolve() : new Promise((ok) => this.waits.push({ at: this.clock + ms, ok })); }
  /** Time to read something. Less motion doesn't mean less time. */
  read(ms) { return new Promise((ok) => this.waits.push({ at: this.clock + (this.fast ? Math.min(ms, 320) : ms), ok })); }
  /** Skip ahead: everything goes by quickly, until something matters. */
  rush(on) { this.fast = on; if (on) this.hurry(); }
  /** Finish every walk and every wait now. */
  hurry() {
    for (const m of [...this.moves]) this.arrive(m);
    const w = this.waits; this.waits = [];
    for (const x of w) x.ok();
  }

  add(a) { this.actors.push(a); return a; }
  drop(a) { this.actors = this.actors.filter((x) => x !== a); this.moves = this.moves.filter((m) => m.a !== a); }
  shake(ms = 260) { if (!this.still) this.jolt = ms; }
  burst(x, y, colors, n = 18, { up = 90, size = 2, g = 260 } = {}) {
    if (this.still) return;
    for (let i = 0; i < n; i++) this.bits.push({ x, y, vx: (Math.random() - 0.5) * 150, vy: -Math.random() * up - 20, g, life: 500 + Math.random() * 600, c: colors[i % colors.length], s: 1 + Math.floor(Math.random() * size) });
  }
  /** A picture that floats up and goes away: a star, a heart. */
  float(name, x, y) { if (!this.still) this.bits.push({ x, y, vx: 0, vy: -26, g: 0, life: 1100, pic: name, s: 2 }); }

  /** Put a real element over the drawing. `at` gives its top middle in big pixels. */
  pin(el, at, { side = "middle" } = {}) { this.layer.append(el); el.classList.add("pin"); this.pins.push({ el, at, side }); this.place(); return el; }
  unpin(el) { this.pins = this.pins.filter((p) => p.el !== el); el.remove(); }
  place() {
    for (const p of this.pins) {
      const [x, y, w] = p.at();
      if (w) p.el.style.width = `${Math.round(w * this.k)}px`;
      p.el.style.transform = `translate(${Math.round(x * this.k)}px, ${Math.round(y * this.k)}px)${p.side === "middle" ? " translateX(-50%)" : ""}`;
    }
  }

  draw() {
    const b = this.back.getContext("2d"), f = this.front.getContext("2d"), t = this.still ? 0 : this.clock;
    const j = this.jolt > 0 ? Math.round((Math.random() - 0.5) * 5) : 0;
    b.setTransform(1, 0, 0, 1, 0, 0);
    b.clearRect(0, 0, this.W, this.H);
    b.translate(j, 0);
    this.scene.back?.(b, t);
    f.setTransform(1, 0, 0, 1, 0, 0);
    f.clearRect(0, 0, this.W, this.H);
    f.translate(j, 0);
    this.scene.under?.(f, t);
    for (const a of [...this.actors].sort((p, q) => p.y - q.y)) {
      if (a.gone) continue;
      if (a.draw) a.draw(f, t);
      else if (a.kind === "pim") pim(f, a.x, a.y, { ...a, t });
      else if (a.kind === "raccoon") raccoon(f, a.x, a.y, { ...a, t });
      else if (a.kind === "person") person(f, a.x, a.y, a.name, { ...a, t });
    }
    this.scene.over?.(f, t);
    for (const p of this.bits) p.pic ? picture(f, p.pic, p.x - 9, p.y - 9, 2) : rect(f, p.c, p.x, p.y, p.s, p.s);
    this.place();
  }

  /** Clear everything for a new scene. */
  empty(scene = {}) {
    for (const p of this.pins) p.el.remove();
    this.layer.replaceChildren();
    Object.assign(this, { pins: [], actors: [], bits: [], waits: [], moves: [], jolt: 0, scene, paused: false });
  }
  stop() { this.stopped = true; this.sizes.disconnect(); this.waits = []; this.moves = []; this.box.replaceChildren(); }
}

/** A picture as an <img>, for buttons and lists. */
const made = new Map();
export function img(name, size = 3, cls = "px") {
  if (!made.has(name)) {
    const c = document.createElement("canvas");
    c.width = c.height = 9;
    picture(c.getContext("2d"), name, 0, 0);
    made.set(name, c.toDataURL());
  }
  const i = new Image(9 * size, 9 * size);
  i.src = made.get(name); i.alt = ""; i.className = cls;
  return i;
}
export { C };
