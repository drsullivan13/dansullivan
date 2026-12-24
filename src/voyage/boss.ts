import { drawBoss } from "../game/gfx/boss";
import { SECTORS } from "../game/sim/data";
import type { Boss } from "../game/sim/types";
import { Canvas2DPen, Sparks, sprite } from "./pen";
import { sfx } from "./sound";
import { calm, every } from "./ticker";

/** What they say when you poke them. The last line is for when they've had enough. */
const LINES: Record<number, string[]> = {
  1: ["Hey. I'm liquid, not solid.", "That moved the price, you know.", "Filled. At a worse rate.", "Fine. Meet me in the dark pool."],
  2: ["Ow. And also ow.", "Pokes and pain: r = 0.98.", "We both saw that.", "This is causation now."],
  3: ["Please poke in triplicate.", "That is a material event.", "See Item 5.02: go away.", "You'll hear from every page of me."],
  4: ["Careful. Contents hot.", "Did you even mince the garlic?", "Stir, don't poke.", "Lid's coming off."],
  5: ["Don't touch that. Nobody knows what it does.", "It works. Leave it alone.", "Who approved this change?", "You broke prod."],
};
const SIZE = 150;

export function bosses(root: ParentNode, signal: AbortSignal) {
  root.querySelectorAll<HTMLButtonElement>("[data-boss]").forEach((btn) => {
    const n = +btn.dataset.boss!, cv = document.createElement("canvas"), say = btn.parentElement?.querySelector<HTMLElement>(".say"), still = calm();
    if (still) return;
    cv.width = cv.height = SIZE; const g = cv.getContext("2d"); if (!g) return;
    const pen = new Canvas2DPen(g), sparks = new Sparks(), at = { x: SIZE / 2, y: SIZE / 2 }, c = SIZE / 2;
    const b: Boss = { kind: n, x: c, y: c, px: c, py: c, hp: 1, maxHp: 1, phase: n === 5 ? 1 : 0, t: 1, age: 0, flash: 0, dying: 0, spin: 0, beam: 0, parts: [] };
    const parts = n === 2 ? 2 : n === 3 ? 9 : n === 5 ? 4 : 0;
    b.parts = Array.from({ length: parts }, () => ({ x: c, y: c, r: 8, hp: 1, flash: 0 }));
    let pokes = 0, gone = 0, kick = 0, vk = 0, shown = false, hush = 0, ticks = 0;
    addEventListener("pointermove", (e) => { const r = cv.getBoundingClientRect(); at.x = ((e.clientX - r.left) / r.width) * SIZE; at.y = ((e.clientY - r.top) / r.height) * SIZE; }, { signal, passive: true });
    const speak = (s: string) => { if (say) { say.textContent = s; say.classList.add("on"); hush = 3.2; } };
    btn.addEventListener("click", () => {
      if (gone > 0) return;
      const l = LINES[n]; b.flash = 14; vk += 150; sfx("bossPhase"); speak(l[Math.min(l.length - 1, pokes >> 1)]);
      sparks.burst(at.x > 0 && at.x < SIZE ? at.x : c, at.y > 0 && at.y < SIZE ? at.y : c, 14, 70);
      if (++pokes >= 8) { pokes = 0; gone = 2.6; sfx("bossDead"); for (let i = 0; i < 7; i++) sparks.burst(c + (Math.random() - 0.5) * 70, c + (Math.random() - 0.5) * 70, 40, 130); if (say) { say.textContent = `${SECTORS[n - 1].boss} will be back in a moment.`; } }
    }, { signal });
    every((dt, now) => {
      ticks = Math.min(4, ticks + dt * 60);
      while (ticks >= 1) { ticks--; b.age++; if (b.flash) b.flash--; }
      vk += -kick * 260 * dt - vk * 7 * dt; kick += vk * dt;
      b.x = b.px = c + Math.sin(now * 0.7) * 4; b.y = b.py = c + Math.sin(now * 1.1) * 5 + kick * 0.25 + (n === 1 ? -24 : n === 4 ? 14 : n === 3 ? -44 : 0);
      if (n === 2) b.parts.forEach((q, i) => { const a = now * 0.5 + i * Math.PI + 0.7; q.x = b.x + Math.cos(a) * (42 + kick * 0.2); q.y = b.y + Math.sin(a) * 34; });
      if (n === 3) b.parts.forEach((q, i) => { q.x = b.x + Math.sin(now * 1.3 - (i + 1) * 0.55) * (12 + i * 3.6); q.y = b.y + (i + 1) * 10.5; });
      if (n === 5) b.parts.forEach((q, i) => { const a = now * 0.45 + (i * Math.PI) / 2; q.x = b.x + Math.cos(a) * 56; q.y = b.y + Math.sin(a) * 46; });
      pen.clear();
      if (gone > 0) { gone -= dt; if (gone <= 0) { vk = 200; speak("Don't do that again."); sparks.burst(c, c, 30, 90, ["#b9dcff", "#6d9fe0", "#fff6e0"]); } } else drawBoss(pen, b, 0, now, at);
      sparks.draw(g, dt);
      if (hush > 0 && (hush -= dt) <= 0) say?.classList.remove("on");
      if (!shown && sprite(["", "jelly", "eyeA", "head8k", "pot", "core"][n])) { shown = true; btn.querySelector("img")?.replaceWith(cv); }
    }, signal, btn);
  });
}
