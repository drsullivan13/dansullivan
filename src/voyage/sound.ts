import type { Synth } from "../game/audio/synth";

/** Off until asked. The game's own synth plays the pages too. */
let synth: Synth | null = null, on = false;
try { on = localStorage.getItem("sound") === "on"; } catch { /* private mode */ }

async function start() {
  if (!synth) { const { Synth } = await import("../game/audio/synth"); synth = new Synth(); synth.volumes(0.3, 0.55); synth.play("title"); synth.muffle(true); }
  synth.unlock(); synth.resume();
}
export function sfx(name: string, v = 0) { if (on) synth?.fx(name, v); }

export function soundButton(root: ParentNode, signal: AbortSignal) {
  const b = root.querySelector<HTMLButtonElement>("[data-sound]");
  if (!b) { synth?.suspend(); return; }
  const paint = () => { b.setAttribute("aria-pressed", String(on)); b.textContent = on ? "Sound on" : "Sound off"; };
  b.hidden = false; paint();
  b.addEventListener("click", async () => {
    on = !on; paint(); try { localStorage.setItem("sound", on ? "on" : "off"); } catch { /* fine */ }
    if (on) { await start(); synth?.fx("power"); } else synth?.suspend();
  }, { signal });
  if (on) { if (synth) synth.resume(); else addEventListener("pointerdown", () => { if (on) void start(); }, { once: true, signal }); }
}
document.addEventListener("visibilitychange", () => { if (document.hidden) synth?.suspend(); else if (on && document.querySelector("[data-sound]")) synth?.resume(); });
