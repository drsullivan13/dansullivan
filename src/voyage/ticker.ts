/** One requestAnimationFrame for the whole site. Work tied to an element only runs while that element is on screen. */
type Fn = (dt: number, now: number) => void;
const jobs = new Set<{ fn: Fn; on: boolean }>();
let last = 0, running = false;

function frame(now: number) {
  if (!jobs.size) { running = false; return; }
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (!document.hidden) for (const j of jobs) if (j.on) j.fn(dt, now / 1000);
}
export function every(fn: Fn, signal?: AbortSignal, el?: Element) {
  const j = { fn, on: !el }; jobs.add(j);
  let io: IntersectionObserver | undefined;
  if (el) { io = new IntersectionObserver((e) => { j.on = e[e.length - 1].isIntersecting; }, { rootMargin: "40px" }); io.observe(el); }
  signal?.addEventListener("abort", () => { jobs.delete(j); io?.disconnect(); });
  if (!running) { running = true; last = performance.now(); requestAnimationFrame(frame); }
}
export const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
export const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
