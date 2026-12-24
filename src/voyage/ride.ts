import { ease, lerp, pose, type Pose } from "../cosmos/universe";
import { sfx } from "./sound";
import type { Stage } from "./stage";
import { calm, clamp, every } from "./ticker";

const MONTHS = "JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC".split(" ");
const stamp = (ms: number) => { const d = new Date(ms); return `${MONTHS[d.getUTCMonth()]} ${String(d.getUTCDate()).padStart(2, "0")} ${d.getUTCFullYear()}`; };

/** Scroll the page to `y` like a tape deck would: fast in the middle, soft at the ends. Any touch of the controls lets go. */
let trip = 0;
export function travel(y: number, seconds?: number): Promise<boolean> {
  const id = ++trip, from = scrollY, d = y - from;
  if (calm() || Math.abs(d) < 4) { scrollTo({ top: y, behavior: "instant" }); return Promise.resolve(true); }
  const T = (seconds ?? clamp((Math.abs(d) / innerHeight) * 0.5, 0.7, 3.6)) * 1000, t0 = performance.now();
  return new Promise((done) => {
    const let_go = () => { trip++; }; const ev = ["wheel", "touchstart", "keydown", "pointerdown"] as const;
    ev.forEach((e) => addEventListener(e, let_go, { passive: true, once: true }));
    const end = (ok: boolean) => { ev.forEach((e) => removeEventListener(e, let_go)); done(ok); };
    const step = (now: number) => { if (id !== trip) return end(false); const k = clamp((now - t0) / T); scrollTo({ top: from + d * ease(k), behavior: "instant" }); if (k < 1) requestAnimationFrame(step); else end(true); };
    requestAnimationFrame(step);
  });
}

/** The scroll-driven flight: down is into the past. Used by the front page and by each section's index. */
export function ride(root: HTMLElement, stage: Stage, signal: AbortSignal) {
  const { cosmos, stops } = stage, items = [...root.querySelectorAll<HTMLElement>(".stop")], at = items.map((e) => stops.findIndex((s) => s.id === e.id));
  const cards = items.map((e) => e.querySelector<HTMLElement>(".stop-card")!), launch = document.querySelector<HTMLElement>(".launch"), cab = launch?.querySelector<HTMLElement>(".cab");
  const deck = root.querySelector<HTMLElement>(".deck")!, dial = deck.querySelector<HTMLElement>(".dial")!, cue = deck.querySelector<HTMLElement>(".cue")!, head = deck.querySelector<HTMLElement>(".head")!, play = deck.querySelector<HTMLButtonElement>(".play-tape")!, track = deck.querySelector<HTMLElement>(".track")!;
  const ticks = [...track.querySelectorAll<HTMLAnchorElement>("a")], still = calm(), n = items.length, today = Date.now();
  let mids: number[] = [], start = 0, raw = -1, near = -1, auto = false;

  const measure = () => { mids = items.map((e) => e.getBoundingClientRect().top + scrollY + e.offsetHeight / 2); start = Math.max(innerHeight / 2, mids[0] - innerHeight * 1.7); };
  const locate = () => {
    const f = scrollY + innerHeight / 2;
    if (f <= mids[0]) return clamp((f - start) / (mids[0] - start)) - 1;
    for (let i = 1; i < n; i++) if (f < mids[i]) return i - 1 + (f - mids[i - 1]) / (mids[i] - mids[i - 1]);
    return n - 1;
  };
  /** Hover at each stop, then make the jump between them quickly. */
  const dwell = (r: number) => { const i = Math.floor(r), f = r - i; return i + ease(i < 0 ? f / 0.8 : (f - 0.2) / 0.6); };
  const shot = (i: number): Pose => { if (i >= 0) return pose(stops, at[i], cosmos.aspect); if (!cab) return pose(stops, at[0], cosmos.aspect, "page"); const p = pose(stops, at[0], cosmos.aspect); return { x: 0, y: 0, z: p.z + 66, roll: 0 }; };
  const scrollFor = (i: number) => mids[i] - innerHeight / 2;
  measure(); raw = locate();
  new ResizeObserver(measure).observe(document.body); addEventListener("resize", measure, { signal });

  const flight = (): Pose => { const u = still ? Math.round(raw) : dwell(raw), i = Math.min(n - 1, Math.floor(u)); return i >= n - 1 ? shot(n - 1) : lerp(shot(i), shot(i + 1), u - i); };
  const go = (i: number, s?: number) => { sfx(i > near ? "rewind" : "start"); return travel(scrollFor(i), s); };

  every(() => {
    raw = locate();
    const u = dwell(raw), i = Math.floor(Math.min(u, n - 1)), k = clamp(u - i), a = i < 0 ? today : stops[at[i]].date, b = stops[at[Math.min(n - 1, i + 1)]].date;
    const stop = stops[at[Math.min(n - 1, k > 0.5 ? i + 1 : Math.max(0, i))]], blank = stop.kind === "origin" ? "TAPE START" : "TIMELESS";
    dial.textContent = i < 0 && k < 0.02 ? "NOW" : a !== undefined && b !== undefined ? stamp(a + (b - a) * k) : stop.date === undefined ? blank : stamp(stop.date);
    head.style.left = `${clamp(u / Math.max(1, n - 1)) * 100}%`;
    const v = cosmos.speed; cue.textContent = still || Math.abs(v) < 14 ? (auto ? "PLAY" : "") : v < 0 ? "<< REWIND" : ">> FAST FORWARD";
    cards.forEach((c, j) => { const d = raw - j, o = clamp((0.46 - Math.abs(d)) / 0.2); c.style.setProperty("--k", o.toFixed(3)); c.style.setProperty("--d", d.toFixed(3)); c.classList.toggle("off", o < 0.05); });
    const m = Math.round(raw); if (m !== near) { near = m; ticks.forEach((t, j) => t.toggleAttribute("aria-current", j === m)); items.forEach((t, j) => t.classList.toggle("here", j === m)); }
    if (cab && still) { stage.covered = scrollY < 8; deck.classList.toggle("up", scrollY > innerHeight * 0.6); }
    else if (cab) {
      // The cabinet itself falls away into the first planet
      const s = clamp(scrollY / (launch!.offsetHeight - innerHeight)), z = Math.pow(1 - s, 2.2), to = cosmos.screen(at[0]);
      cab.style.transform = s > 0 ? `translate(${to.x * s * s}px, ${to.y * s * s}px) scale(${Math.max(0.001, z)}) rotate(${s * -14}deg)` : "";
      cab.style.visibility = s > 0.97 ? "hidden" : ""; cab.classList.toggle("docked", s > 0.02); stage.covered = s <= 0;
      deck.classList.toggle("up", s > 0.8);
    } else deck.classList.toggle("up", true);
  }, signal);

  signal.addEventListener("abort", () => { stage.covered = false; trip++; });
  items.forEach((e, i) => e.addEventListener("focusin", () => { if (Math.abs(raw - i) > 0.4) void go(i); }, { signal }));
  // Drag the tape, or tap a stop on it
  let from = NaN, dragging = false;
  document.addEventListener("click", (e) => {
    const l = (e.target as Element).closest<HTMLAnchorElement>('a[href*="#"]'); if (!l || l.origin !== location.origin || l.pathname !== location.pathname) return;
    if (dragging) { e.preventDefault(); return; }
    const id = l.hash.slice(1), i = id === "journey" ? 0 : items.findIndex((x) => x.id === id);
    if (i >= 0) { e.preventDefault(); e.stopPropagation(); void go(i); } else if (id === "now") { e.preventDefault(); e.stopPropagation(); sfx("start"); void travel(0); }
  }, { signal, capture: true });

  const scrub = (e: PointerEvent) => { const r = track.getBoundingClientRect(), u = clamp((e.clientX - r.left) / r.width) * (n - 1), i = Math.min(n - 2, Math.floor(u)); scrollTo({ top: n < 2 ? scrollFor(0) : scrollFor(i) + (scrollFor(i + 1) - scrollFor(i)) * (u - i), behavior: "instant" }); };
  track.addEventListener("pointerdown", (e) => { from = e.clientX; dragging = false; }, { signal });
  track.addEventListener("pointermove", (e) => { if (Number.isNaN(from) || (!dragging && Math.abs(e.clientX - from) < 4)) return; if (!dragging) { dragging = true; trip++; auto = false; track.setPointerCapture(e.pointerId); } scrub(e); }, { signal });
  track.addEventListener("pointerup", (e) => { if (!dragging && !(e.target as Element).closest("a")) { trip++; scrub(e); sfx("move"); } from = NaN; }, { signal });
  track.addEventListener("pointercancel", () => { from = NaN; }, { signal });
  track.addEventListener("dragstart", (e) => e.preventDefault(), { signal });
  track.addEventListener("click", (e) => { if (dragging) { e.preventDefault(); e.stopPropagation(); dragging = false; } }, { signal, capture: true });

  const label = () => { play.textContent = auto ? "Stop" : "Play the tape"; play.setAttribute("aria-pressed", String(auto)); };
  play.hidden = n < 2; label();
  play.addEventListener("click", async () => {
    auto = !auto; label(); if (!auto) { trip++; return; }
    let i = raw > n - 1.1 ? -1 : Math.abs(raw - Math.round(raw)) < 0.35 ? Math.round(raw) : Math.floor(raw);
    if (i < 0 && raw > 1) await travel(scrollFor(0));
    while (auto && !signal.aborted && ++i < n) {
      if (!(await go(i, 2.4))) break;
      const id = trip; await new Promise((r) => setTimeout(r, 2600)); if (id !== trip) break;
    }
    auto = false; label();
  }, { signal });
  return flight;
}
