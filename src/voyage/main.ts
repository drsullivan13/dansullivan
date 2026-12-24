import type { TransitionBeforePreparationEvent, TransitionBeforeSwapEvent } from "astro:transitions/client";
import { Cosmos } from "../cosmos/cosmos";
import { lerp, ease, pose, type Pose, type Stop } from "../cosmos/universe";
import { bosses } from "./boss";
import { Companion } from "./companion";
import { ride } from "./ride";
import { sfx, soundButton } from "./sound";
import type { Stage } from "./stage";
import { calm, clamp, every } from "./ticker";
import { cargo, kitchen, portrait, toys } from "./toys";

const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s);
const tidy = (p: string) => p.replace(/\/(index\.html)?$/, "").replace(/\.html$/, "") || "/";
let stage: Stage | null = null, ship: Companion | null = null, page = new AbortController(), booted = false;
/** How much of the current page is see-through right now. */
const windows = new Set<Element>();
const still = calm();

function launch() {
  const canvas = $<HTMLCanvasElement>("canvas.space"), data = $("#universe"); if (!canvas || !data) return;
  const stops = JSON.parse(data.textContent!) as Stop[];
  try { stage = { cosmos: new Cosmos(canvas, stops, still), stops, covered: false }; } catch (e) { console.warn("No WebGL2, so space stays still.", e); canvas.hidden = true; }
  const hangar = $<HTMLCanvasElement>("canvas.hangar"); if (hangar && !still) ship = new Companion(hangar);
  addEventListener("pointermove", (e) => { if (stage) stage.cosmos.look = { x: (e.clientX / innerWidth) * 2 - 1, y: 1 - (e.clientY / innerHeight) * 2 }; }, { passive: true });
  addEventListener("resize", () => { stage?.cosmos.resize(); if (still) nudge = 8; });
  let nudge = 8, was = "";
  every((dt, now) => {
    const s = stage, open = windows.size > 0 && !s?.covered;
    if (s && (open || s.cosmos.flying)) {
      // With reduced motion the view is a set of stills: only redraw when the camera has somewhere new to be
      if (!still) s.cosmos.frame(dt);
      else { const c = s.cosmos.cam, k = `${c.x | 0},${c.z | 0}`; if (scrollY !== lastY) nudge = 4; if (nudge > 0 || k !== was) { was = k; lastY = scrollY; nudge--; s.cosmos.frame(dt); } }
    }
    if (ship) { ship.canvas.hidden = !open; if (open) ship.frame(dt, now); }
  });
  let lastY = -1;
  if (still) document.addEventListener("astro:page-load", () => { nudge = 20; });
}

/** Where the camera should head for an address, before we've even loaded it. */
function destination(path: string, stops: Stop[], aspect: number): Pose {
  const p = tidy(path), i = stops.findIndex((s) => s.href === p && s.kind !== "moment");
  if (i >= 0) return pose(stops, i, aspect, "page");
  const kind = { "/projects": "project", "/blog": "post", "/recipes": "recipe" }[p], j = Math.max(0, stops.findIndex((s) => s.kind === kind)), a = pose(stops, 0, aspect);
  if (kind) return pose(stops, j, aspect, "page");
  return p === "/" ? { x: 0, y: 0, z: a.z + 66, roll: 0 } : { x: 260, y: 40, z: -120, roll: 0.5 };
}

/** Detail pages park beside their planet, then coast to the next one as the page runs out. */
function parked(s: Stage): () => Pose {
  const i = s.stops.findIndex((q) => q.id === document.body.dataset.stop), on = $(".onward"), j = on ? s.stops.findIndex((q) => q.id === on.dataset.next) : -1;
  if (i < 0) { const d = destination(location.pathname, s.stops, s.cosmos.aspect), t0 = s.cosmos.t; return () => { const t = s.cosmos.t - t0; return { ...d, x: d.x + Math.sin(t * 0.1) * 9, z: d.z - t * 1.2, roll: still ? 0.3 : 0.5 + t * 0.03 }; }; }
  return () => {
    const a = pose(s.stops, i, s.cosmos.aspect, "page"), k = clamp(scrollY / innerHeight); a.z -= still ? 0 : k * 5;
    if (j < 0) return a;
    const r = on!.getBoundingClientRect(), f = clamp((innerHeight - r.top) / Math.max(1, r.height - 2));
    return f <= 0 ? a : lerp(a, pose(s.stops, j, s.cosmos.aspect, "page"), still ? 1 : ease(f));
  };
}

/** Wires up anything playable inside `root`: a page, or a page shown in the game's reader. */
function enhance(root: ParentNode, signal: AbortSignal) { bosses(root, signal); cargo(root, signal); kitchen(root, signal); toys(root, signal); portrait(root, signal); }

function arrive() {
  if (!booted) { booted = true; launch(); }
  page.abort(); page = new AbortController(); const { signal } = page;
  windows.clear();
  document.documentElement.classList.toggle("flat", !stage);
  const io = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) windows.add(e.target); else windows.delete(e.target); });
  document.querySelectorAll(".window").forEach((e) => io.observe(e)); signal.addEventListener("abort", () => io.disconnect());
  soundButton(document, signal); ship?.count();
  enhance(document, signal);
  const voyage = $(".voyage");
  if (stage) {
    stage.cosmos.host = voyage ? -1 : stage.stops.findIndex((q) => q.id === document.body.dataset.stop);
    const pilot = voyage ? ride(voyage, stage, signal) : parked(stage);
    if (stage.cosmos.t === 0) stage.cosmos.steer(pilot, 0); else if (voyage) stage.cosmos.steer(pilot, 1.1); else stage.cosmos.handover(pilot);
  }
  const cab = $(".cab");
  if (cab) void import("../game/app").then(({ boot }) => { if (signal.aborted) return; const off = boot(cab); signal.addEventListener("abort", off); });
}

document.addEventListener("astro:page-load", arrive);
document.addEventListener("site:content", (e) => { const c = new AbortController(); enhance((e as CustomEvent<HTMLElement>).detail, c.signal); $("dialog.reader")?.addEventListener("close", () => c.abort(), { once: true }); page.signal.addEventListener("abort", () => c.abort()); });
document.addEventListener("astro:before-preparation", (e) => {
  const ev = e as TransitionBeforePreparationEvent, load = ev.loader;
  if (ev.to.pathname === ev.from.pathname) return;
  sfx("rewind"); document.documentElement.classList.add("away");
  if (stage) { const s = stage, d = destination(ev.to.pathname, s.stops, s.cosmos.aspect); s.covered = false; s.cosmos.steer(() => d, clamp(Math.abs(d.z - s.cosmos.cam.z) / 190, 0.9, 2)); }
  ev.loader = async () => { await Promise.all([load(), new Promise((r) => setTimeout(r, still ? 0 : 360))]); };
});
document.addEventListener("astro:before-swap", (e) => {
  // The universe is the transition. Don't let the browser cross-fade snapshots over it.
  const v = (e as TransitionBeforeSwapEvent).viewTransition; v.ready?.catch(() => {}); v.skipTransition(); page.abort();
});
