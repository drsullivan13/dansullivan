import { Canvas2DPen, Sparks } from "./pen";
import { sfx } from "./sound";
import { calm, clamp, every } from "./ticker";

const all = <T extends HTMLElement>(r: ParentNode, s: string) => [...r.querySelectorAll<T>(s)];

/** "Built with", in zero gravity. Grab one and throw it. */
export function cargo(root: ParentNode, signal: AbortSignal) {
  for (const bay of all(root, ".cargo")) {
    const list = bay.querySelector<HTMLElement>("ul"); if (!list || calm()) continue;
    const els = [...list.children] as HTMLElement[]; bay.classList.add("live");
    const b = els.map((el, i) => ({ el, w: el.offsetWidth, h: el.offsetHeight, x: 0, y: 0, vx: (Math.random() - 0.5) * 60, vy: (Math.random() - 0.5) * 60, a: (Math.random() - 0.5) * 0.3, va: (Math.random() - 0.5) * 0.4, held: false, i }));
    let W = 0, H = 0;
    const lay = () => { W = list.clientWidth; H = list.clientHeight; const cols = Math.max(1, Math.round(W / 210)), rows = Math.ceil(b.length / cols); b.forEach((q, i) => { q.w = q.el.offsetWidth; q.h = q.el.offsetHeight; q.x = clamp(((i % cols) + 0.5) * (W / cols), q.w / 2, W - q.w / 2); q.y = (Math.floor(i / cols) + 0.5) * (H / rows); }); };
    lay(); addEventListener("resize", lay, { signal }); void document.fonts?.ready.then(lay);
    for (const q of b) {
      let px = 0, py = 0, pt = 0;
      q.el.addEventListener("pointerdown", (e) => { q.held = true; q.el.setPointerCapture(e.pointerId); px = e.clientX; py = e.clientY; pt = e.timeStamp; q.vx = q.vy = 0; sfx("move"); e.preventDefault(); }, { signal });
      q.el.addEventListener("pointermove", (e) => { if (!q.held) return; const dt = Math.max(8, e.timeStamp - pt) / 1000, dx = e.clientX - px, dy = e.clientY - py; q.x += dx; q.y += dy; q.vx = q.vx * 0.5 + (dx / dt) * 0.5; q.vy = q.vy * 0.5 + (dy / dt) * 0.5; px = e.clientX; py = e.clientY; pt = e.timeStamp; }, { signal });
      const drop = () => { if (!q.held) return; q.held = false; const v = Math.hypot(q.vx, q.vy), m = 1300; if (v > m) { q.vx *= m / v; q.vy *= m / v; } q.va = q.vx * 0.003; if (v > 200) sfx("missile"); };
      q.el.addEventListener("pointerup", drop, { signal }); q.el.addEventListener("pointercancel", drop, { signal });
    }
    every((dt) => {
      for (const q of b) {
        if (!q.held) { q.x += q.vx * dt; q.y += q.vy * dt; const v = Math.hypot(q.vx, q.vy); if (v > 70) { q.vx *= 1 - dt * 0.7; q.vy *= 1 - dt * 0.7; } else if (v < 18) { q.vx += (Math.random() - 0.5) * 12; q.vy += (Math.random() - 0.5) * 12; } }
        q.a += q.va * dt; q.va *= 1 - dt; q.va -= q.a * dt * 3; q.a = clamp(q.a, -0.4, 0.4);
        const hw = q.w / 2, hh = q.h / 2, hit = Math.hypot(q.vx, q.vy) > 260;
        if (q.x < hw) { q.x = hw; q.vx = Math.abs(q.vx) * 0.8; if (hit) sfx("spark"); } else if (q.x > W - hw) { q.x = W - hw; q.vx = -Math.abs(q.vx) * 0.8; if (hit) sfx("spark"); }
        if (q.y < hh) { q.y = hh; q.vy = Math.abs(q.vy) * 0.8; } else if (q.y > H - hh) { q.y = H - hh; q.vy = -Math.abs(q.vy) * 0.8; }
      }
      for (let i = 0; i < b.length; i++) for (let j = i + 1; j < b.length; j++) {
        const p = b[i], q = b[j], ox = (p.w + q.w) / 2 + 6 - Math.abs(p.x - q.x), oy = (p.h + q.h) / 2 + 6 - Math.abs(p.y - q.y);
        if (ox <= 0 || oy <= 0) continue;
        const k = ox < oy ? "x" : "y", v = k === "x" ? "vx" : "vy", s = Math.sign(p[k] - q[k]) || 1, o = Math.min(ox, oy);
        if (!p.held) p[k] += (s * o) / (q.held ? 1 : 2); if (!q.held) q[k] -= (s * o) / (p.held ? 1 : 2);
        if ((p[v] - q[v]) * s < 0) { const t = p[v]; p[v] = q[v] * 0.9; q[v] = t * 0.9; if (Math.abs(p[v] - q[v]) > 200) sfx("bit", (i + j) % 12); p.va += (Math.random() - 0.5) * 0.8; q.va += (Math.random() - 0.5) * 0.8; }
      }
      for (const q of b) q.el.style.transform = `translate(${(q.x - q.w / 2).toFixed(1)}px, ${(q.y - q.h / 2).toFixed(1)}px) rotate(${q.a.toFixed(3)}rad)`;
    }, signal, bay);
  }
}

/** Tick an ingredient and it goes in the pot. */
export function kitchen(root: ParentNode, signal: AbortSignal) {
  const list = root.querySelector<HTMLElement>(".shopping"); if (!list) return;
  const boxes = all<HTMLInputElement>(list, "input"), pot = root.querySelector<HTMLElement>(".pot"), note = root.querySelector<HTMLElement>(".pot-note"), key = "pot:" + location.pathname;
  const cv = pot?.querySelector("canvas"), g = cv?.getContext("2d"), pen = g ? new Canvas2DPen(g) : null, sparks = new Sparks();
  let level = 0, lid = 0, vl = 0, wob = 0, bubbles: { x: number; y: number; t: number }[] = [];
  const done = () => boxes.filter((b) => b.checked).length;
  const say = () => { const d = done(); if (note) note.textContent = !d ? "Tick things off and they go in the pot." : d === boxes.length ? "Everything's in. Dinner is happening." : `${d} of ${boxes.length} in the pot.`; };
  try { const s = JSON.parse(sessionStorage.getItem(key) ?? "[]") as number[]; s.forEach((i) => { if (boxes[i]) boxes[i].checked = true; }); } catch { /* fine */ }
  say();
  const splash = () => { vl = -260; wob = 1; sparks.burst(48, 40, 16, 70, ["#f0561d", "#b5241a", "#ffa02c", "#f7cf6b"]); sfx("power"); if (done() === boxes.length) { for (let i = 0; i < 6; i++) setTimeout(() => sparks.burst(20 + Math.random() * 56, 34, 26, 110, ["#ffc53d", "#f6ead0", "#3ecfae", "#f0561d", "#b9dcff"]), i * 110); sfx("clear"); } };
  boxes.forEach((b) => b.addEventListener("change", () => {
    try { sessionStorage.setItem(key, JSON.stringify(boxes.flatMap((x, i) => (x.checked ? [i] : [])))); } catch { /* fine */ }
    say(); if (!b.checked || !pot || calm()) return;
    const from = b.closest("label")!.querySelector("span")!, a = from.getBoundingClientRect(), z = pot.getBoundingClientRect(), fly = document.createElement("span");
    if (z.bottom < 0 || z.top > innerHeight) { splash(); return; }
    fly.className = "flying"; fly.textContent = from.textContent; fly.style.cssText = `left:${a.left}px;top:${a.top}px;`; (pot.closest("dialog") ?? document.body).append(fly); sfx("missile");
    const dx = z.left + z.width / 2 - a.left - fly.offsetWidth / 2, dy = z.top + z.height * 0.35 - a.top, up = Math.min(-90, dy - 110);
    vl = -200;
    fly.animate([{ transform: "none" }, { transform: `translate(${dx * 0.55}px, ${up}px) rotate(-14deg) scale(0.9)`, offset: 0.55, easing: "ease-in" }, { transform: `translate(${dx}px, ${dy}px) rotate(20deg) scale(0.15)` }], { duration: 720, easing: "ease-out" }).finished.then(() => { fly.remove(); splash(); }, () => fly.remove());
  }, { signal }));
  if (cv && pen && g) {
    cv.width = 96; cv.height = 96;
    const draw = (dt: number, now: number) => {
      level += (done() / boxes.length - level) * Math.min(1, dt * 4); vl += 620 * dt; lid += vl * dt; if (lid > 0) { lid = 0; vl = level > 0.95 && Math.random() < 0.3 ? -70 : 0; } wob *= 1 - dt * 3;
      if (level > 0.05 && Math.random() < dt * (2 + level * 14)) bubbles.push({ x: 22 + Math.random() * 52, y: 38, t: 1 });
      pen.clear(); bubbles = bubbles.filter((q) => (q.t -= dt) > 0);
      for (const q of bubbles) { q.y -= dt * 26; const s = q.t > 0.5 ? 3 : 2; pen.rect(Math.round(q.x + Math.sin(now * 5 + q.x) * 2), Math.round(q.y), s, s, { r: 0.96, g: 0.92, b: 0.82, a: q.t * 0.8 }); }
      const x = 48 + Math.sin(now * 40) * wob * 1.5; pen.spr("pot", x, 62); pen.spr("lid", x, 32 + lid * 0.4 - level * 3 - Math.abs(Math.sin(now * 9)) * level * 3, { rot: Math.sin(now * 13) * 0.05 * level || 0.0001 });
      for (const d of [-1, 1]) pen.spr("pupil", x + d * 13 + Math.sin(now) * 2, 63); sparks.draw(g, dt);
    };
    if (calm()) { const id = setInterval(() => { draw(0, 0); }, 400); setTimeout(() => clearInterval(id), 3000); signal.addEventListener("abort", () => clearInterval(id)); } else every(draw, signal, cv);
  }
  timers(root, signal);
}

/** Any "20 minutes" in a method becomes a timer you can start. */
function timers(root: ParentNode, signal: AbortSignal) {
  for (const li of all(root, ".method li")) for (const p of [...all(li, "p"), li]) {
    const node = [...p.childNodes].find((n): n is Text => n instanceof Text && /\b\d+\s+minutes?\b/.test(n.data)); if (!node) continue;
    const m = /\b(\d+)\s+minutes?\b/.exec(node.data)!, rest = node.splitText(m.index); rest.data = rest.data.slice(m[0].length);
    const b = document.createElement("button"); b.type = "button"; b.className = "timer"; b.textContent = m[0]; b.title = "Start a timer"; b.setAttribute("aria-label", `${m[0]}, start a timer`); rest.before(b);
    let end = 0, id = 0;
    const stop = (t: string) => { clearInterval(id); end = 0; b.textContent = t; b.classList.remove("on"); };
    b.addEventListener("click", () => {
      if (end) { stop(m[0]); return; }
      b.classList.remove("rang"); b.classList.add("on"); end = Date.now() + +m[1] * 60000; sfx("ok");
      const tick = () => { const s = Math.max(0, Math.ceil((end - Date.now()) / 1000)); if (s) b.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; else { stop("Time's up"); b.classList.add("rang"); sfx("warning"); navigator.vibrate?.([200, 100, 200]); } };
      tick(); id = window.setInterval(tick, 250);
    }, { signal });
    signal.addEventListener("abort", () => clearInterval(id));
    break;
  }
}

/** The Death of the Button: it dodges. Hold still over it and it gives in. */
function shyButton(box: HTMLElement, signal: AbortSignal) {
  const b = box.querySelector("button")!, out = box.querySelector<HTMLElement>("output")!; let x = 0, y = 0, tx = 0, ty = 0, dwell = 0, over = false, tries = 0, won = false, last = 0, mx = 0, my = 0;
  const lines = ["Try to press it.", "Buttons are training wheels.", "Still trying to click? In this economy?", "Stop chasing. Put the pointer near it and hold still."];
  const win = (s: string) => { won = true; b.textContent = "Selected"; b.classList.add("won"); out.textContent = s; sfx("clear"); setTimeout(() => { won = false; dwell = 0; tries = 0; b.classList.remove("won"); b.textContent = "Press me"; }, 5200); };
  b.addEventListener("click", (e) => { if (won) return; if (e.detail === 0) win("Pressed from the keyboard. Fine, some buttons are still good."); else if (calm()) win("Pressed. With motion off, it stays put for you."); else flee(true); }, { signal });
  const flee = (hard: boolean) => { const w = Math.max(0, box.clientWidth - b.offsetWidth - 40) / 2, h = Math.max(0, box.clientHeight - b.offsetHeight - 96) / 2; tx = (Math.random() * 2 - 1) * w; ty = (Math.random() * 2 - 1) * h; if (Math.abs(tx - x) < 90) tx = x > 0 ? -w * 0.8 : w * 0.8; if (hard || Math.random() < 0.6) { tries++; out.textContent = lines[Math.min(lines.length - 1, tries >> 1)]; } sfx("graze"); };
  if (calm()) { out.textContent = "Go on, press it."; return; }
  box.addEventListener("pointermove", (e) => {
    const r = b.getBoundingClientRect(), v = Math.hypot(e.clientX - mx, e.clientY - my) / Math.max(1, e.timeStamp - last); mx = e.clientX; my = e.clientY; last = e.timeStamp;
    const near = mx > r.left - 34 && mx < r.right + 34 && my > r.top - 30 && my < r.bottom + 30; over = near;
    if (near && v > 0.35 && !won) { dwell = 0; flee(false); }
  }, { signal });
  box.addEventListener("pointerleave", () => { over = false; }, { signal });
  every((dt) => {
    x += (tx - x) * Math.min(1, dt * 11); y += (ty - y) * Math.min(1, dt * 11);
    if (over && !won) { dwell += dt / 1.1; if (dwell >= 1) win("You never pressed it. You looked at it long enough. That's the essay."); } else if (!won) dwell = Math.max(0, dwell - dt * 2);
    b.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`; b.style.setProperty("--fill", String(clamp(won ? 1 : dwell)));
  }, signal, box);
}

/** Building for 60fps: the same ship, twice, at two frame rates. */
function frames(box: HTMLElement, signal: AbortSignal) {
  const cv = box.querySelector("canvas")!, g = cv.getContext("2d")!, pen = new Canvas2DPen(g), r = box.querySelector<HTMLInputElement>("input")!, out = box.querySelector<HTMLElement>("output")!;
  let W = 0, t = 0, held = 0, since = 0; cv.height = 96;
  const talk = () => { const f = +r.value; out.textContent = `${f} fps, ${(1000 / f).toFixed(f > 30 ? 2 : 0)} ms a frame. ${f >= 55 ? "Butter." : f >= 30 ? "Fine, until you see them side by side." : f >= 15 ? "A micro-betrayal every frame." : "This is a slideshow about a ship."}`; };
  r.addEventListener("input", () => { talk(); sfx("move"); }, { signal }); talk();
  const at = (k: number, y: number) => { const p = ((k * 0.22) % 1.16) * (W + 60) - 30, yy = y + Math.sin(k * 3.4) * 9, slope = Math.cos(k * 3.4) * 0.35; for (let i = 0; i < 12; i++) pen.rect(Math.round(p - 12 - i * 2), Math.round(yy - slope * i * 1.5) - 1, 2, 2, i < 5 ? { r: 1, g: 0.9, b: 0.6 } : { r: 1, g: 0.42, b: 0.12, a: 1 - i / 13 }); pen.spr("ship", p, yy, { rot: Math.PI / 2 + slope }); };
  every((dt) => {
    const w = Math.round(cv.clientWidth / 3); if (w !== W) { W = cv.width = w; g.imageSmoothingEnabled = false; }
    t += dt; since += dt; if (since >= 1 / +r.value - 0.004) { held = t; since = 0; }
    pen.clear(); for (let x = 0; x < W; x += 8) pen.rect(x, 47, 4, 1, { r: 0.96, g: 0.92, b: 0.82, a: 0.3 });
    at(calm() ? 2 : held, 24); at(calm() ? 2 : t, 72);
  }, signal, box);
}

/** The Future of Interfaces: a headline with a third dimension you can turn over. */
function depth(h: HTMLElement, signal: AbortSignal) {
  if (calm()) return;
  const text = h.textContent!, stack = document.createElement("span"), N = 9; stack.className = "stack"; stack.setAttribute("aria-hidden", "true");
  h.setAttribute("aria-label", text); h.classList.add("deep");
  for (let i = N; i >= 0; i--) { const l = document.createElement("span"); l.textContent = text; l.style.setProperty("--z", String(-i)); stack.append(l); }
  h.replaceChildren(stack);
  let rx = 0, ry = 0, tx = -8, ty = 18, drag = false, px = 0, py = 0;
  addEventListener("pointermove", (e) => { if (drag) { ty += (e.clientX - px) * 0.5; tx -= (e.clientY - py) * 0.4; px = e.clientX; py = e.clientY; } else if (e.pointerType === "mouse") { ty = (e.clientX / innerWidth - 0.5) * 56; tx = -(e.clientY / innerHeight - 0.5) * 34; } }, { signal, passive: true });
  h.addEventListener("pointerdown", (e) => { drag = true; px = e.clientX; py = e.clientY; h.setPointerCapture(e.pointerId); }, { signal });
  for (const n of ["pointerup", "pointercancel"] as const) h.addEventListener(n, () => { drag = false; }, { signal });
  every((dt, now) => { rx += (tx + Math.sin(now * 0.8) * 2 - rx) * Math.min(1, dt * 6); ry += (ty + Math.sin(now * 0.6) * 4 - ry) * Math.min(1, dt * 6); stack.style.transform = `rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`; }, signal, h);
}

/** The portrait, as ten thousand loose pixels that would rather be a portrait. */
export function portrait(root: ParentNode, signal: AbortSignal) {
  const fig = root.querySelector<HTMLElement>(".dust"), im = fig?.querySelector("img"); if (!fig || !im || calm()) return;
  const N = 100, S = 160, O = (S - N) / 2, cv = document.createElement("canvas"), g = cv.getContext("2d")!; cv.width = cv.height = S; cv.setAttribute("aria-hidden", "true");
  const start = () => {
    const s = document.createElement("canvas"); s.width = s.height = N; const q = s.getContext("2d", { willReadFrequently: true })!; q.imageSmoothingEnabled = false; q.drawImage(im, 0, 0, N, N);
    let src: Uint32Array; try { src = new Uint32Array(q.getImageData(0, 0, N, N).data.buffer); } catch { return; }
    const M = N * N, x = new Float32Array(M), y = new Float32Array(M), vx = new Float32Array(M), vy = new Float32Array(M), out = g.createImageData(S, S), px = new Uint32Array(out.data.buffer);
    for (let i = 0; i < M; i++) { const a = Math.random() * 6.283, d = 60 + Math.random() * 90; x[i] = S / 2 + Math.cos(a) * d; y[i] = S / 2 + Math.sin(a) * d; }
    let mx = -99, my = -99, stir = 0, blast = 0, settle = 0;
    const where = (e: PointerEvent) => { const r = cv.getBoundingClientRect(); mx = ((e.clientX - r.left) / r.width) * S; my = ((e.clientY - r.top) / r.height) * S; stir = 1; };
    fig.addEventListener("pointermove", where, { signal }); fig.addEventListener("pointerleave", () => { mx = -99; }, { signal });
    fig.addEventListener("pointerdown", (e) => { where(e); blast = 1; sfx("bossDead"); }, { signal });
    fig.append(cv); fig.classList.add("live");
    every((dt, now) => {
      settle = Math.min(1, settle + dt * 0.6); const k = 34 * settle * dt, damp = 1 - Math.min(0.9, 6.5 * dt); px.fill(0); stir = Math.max(0, stir - dt * 1.6);
      for (let i = 0; i < M; i++) {
        const hx = O + (i % N), hy = O + ((i / N) | 0); let ax = (hx - x[i]) * k, ay = (hy - y[i]) * k;
        const dx = x[i] - mx, dy = y[i] - my, d2 = dx * dx + dy * dy;
        if (blast) { const f = 5200 / (d2 + 60); ax += dx * f * 0.6 + (Math.random() - 0.5) * 60; ay += dy * f * 0.6 + (Math.random() - 0.5) * 60; } else if (d2 < 150 && stir) { const f = (150 - d2) * 0.09 * stir; ax += dx * f * dt * 7; ay += dy * f * dt * 7; }
        vx[i] = (vx[i] + ax) * damp; vy[i] = (vy[i] + ay) * damp; x[i] += vx[i] * dt * 6; y[i] += vy[i] * dt * 6;
        const u = Math.round(x[i] + Math.sin(now * 1.4 + hy * 0.12) * 0.35), v = Math.round(y[i]); if (u >= 0 && v >= 0 && u < S && v < S) px[v * S + u] = src[i];
      }
      blast = 0; g.putImageData(out, 0, 0);
    }, signal, fig);
  };
  if (im.complete && im.naturalWidth) start(); else im.addEventListener("load", start, { once: true, signal });
}

/** The heisenbug on the 404 page. You can look, but not directly. */
function heisen(el: HTMLElement, signal: AbortSignal) {
  if (calm()) return; let x = 0, y = 0;
  addEventListener("pointermove", (e) => { const r = el.getBoundingClientRect(), d = Math.hypot(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2); if (d < 210) { el.classList.add("shy"); if (d < 120) { x = (Math.random() - 0.5) * 260; y = (Math.random() - 0.5) * 260; el.style.translate = `${x}px ${y}px`; sfx("graze"); } } else el.classList.remove("shy"); }, { signal, passive: true });
}

export function toys(root: ParentNode, signal: AbortSignal) {
  all(root, "[data-toy=button]").forEach((e) => shyButton(e, signal)); all(root, "[data-toy=frames]").forEach((e) => frames(e, signal));
  all(root, "[data-toy=depth]").forEach((e) => depth(e, signal)); all(root, "[data-toy=heisen]").forEach((e) => heisen(e, signal));
}
