import { W, idle, type Input } from "./sim/types";

const KEYS: Record<string, "l" | "r" | "u" | "d" | "fire" | "focus" | "roll"> = {
  ArrowLeft: "l", KeyA: "l", ArrowRight: "r", KeyD: "r", ArrowUp: "u", KeyW: "u", ArrowDown: "d", KeyS: "d",
  Space: "fire", KeyZ: "fire", KeyJ: "fire", ShiftLeft: "focus", ShiftRight: "focus", KeyX: "roll", KeyK: "roll", KeyR: "roll",
};

/** Keyboard, gamepad, touch and mouse drag, folded into one Input per tick. */
export class Controls {
  private down = new Set<string>();
  private rolled = false;
  private drag: { id: number; x: number; y: number } | null = null;
  private dx = 0; private dy = 0; private padRoll = false; private padWas: boolean[] = [];
  active = false;
  /** Menu presses from a gamepad. */
  onPad: (b: "up" | "down" | "left" | "right" | "ok" | "back" | "start") => void = () => {};

  constructor(surface: HTMLElement, tube: HTMLElement, private autofire: () => boolean, signal: AbortSignal) {
    addEventListener("keydown", (e) => {
      const k = KEYS[e.code];
      if (!k || !this.active || e.metaKey || e.ctrlKey || e.altKey) return;
      e.preventDefault();
      if (k === "roll" && !e.repeat) this.rolled = true;
      this.down.add(k + e.code);
    }, { signal });
    addEventListener("keyup", (e) => { const k = KEYS[e.code]; if (k) this.down.delete(k + e.code); }, { signal });
    addEventListener("blur", () => this.release(), { signal });
    surface.addEventListener("pointerdown", (e) => {
      if (!this.active || (e.target as HTMLElement).closest("button, a")) return;
      if (this.drag) { this.rolled = true; return; } // second finger anywhere: roll back
      if (e.pointerType === "mouse" && e.button === 2) { this.rolled = true; return; }
      this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
      surface.setPointerCapture(e.pointerId);
      e.preventDefault();
    });
    surface.addEventListener("pointermove", (e) => {
      if (!this.drag || this.drag.id !== e.pointerId) return;
      const k = (W / tube.clientWidth) * 1.15;
      this.dx += (e.clientX - this.drag.x) * k; this.dy += (e.clientY - this.drag.y) * k;
      this.drag.x = e.clientX; this.drag.y = e.clientY;
    });
    const up = (e: PointerEvent) => { if (this.drag?.id === e.pointerId) this.drag = null; };
    surface.addEventListener("pointerup", up); surface.addEventListener("pointercancel", up);
    surface.addEventListener("contextmenu", (e) => { if (this.active) e.preventDefault(); });
  }
  roll() { this.rolled = true; }
  release() { this.down.clear(); this.drag = null; this.dx = this.dy = 0; this.rolled = false; }
  private has(k: string) { for (const d of this.down) if (d.startsWith(k)) return true; return false; }

  /** Poll once per frame, for menus as well as flight. */
  pollPad(): { x: number; y: number; fire: boolean; focus: boolean } | null {
    const p = navigator.getGamepads?.().find((g) => g?.connected);
    if (!p) return null;
    const b = (i: number) => !!p.buttons[i]?.pressed, edge = (i: number) => b(i) && !this.padWas[i];
    const dz = (v: number) => (Math.abs(v) < 0.2 ? 0 : v);
    const x = dz(p.axes[0] ?? 0) + (b(15) ? 1 : 0) - (b(14) ? 1 : 0), y = dz(p.axes[1] ?? 0) + (b(13) ? 1 : 0) - (b(12) ? 1 : 0);
    if (edge(1) || edge(2) || edge(5)) this.padRoll = true;
    const flick = (i: number, on: boolean) => { const was = this.padWas[i]; this.padWas[i] = on; return on && !was; };
    if (flick(30, y < -0.6)) this.onPad("up"); if (flick(31, y > 0.6)) this.onPad("down"); if (flick(32, x < -0.6)) this.onPad("left"); if (flick(33, x > 0.6)) this.onPad("right");
    if (edge(9)) this.onPad("start"); if (edge(0)) this.onPad("ok"); if (edge(1)) this.onPad("back");
    for (let i = 0; i < 16; i++) this.padWas[i] = b(i);
    return { x, y, fire: b(0) || b(7), focus: b(6) || b(4) };
  }
  private pad: ReturnType<Controls["pollPad"]> = null;
  frame() { this.pad = this.pollPad(); if (!this.active) this.padRoll = false; }

  read(): Input {
    const i = idle();
    i.mx = (this.has("r") ? 1 : 0) - (this.has("l") ? 1 : 0); i.my = (this.has("d") ? 1 : 0) - (this.has("u") ? 1 : 0);
    i.fire = this.has("fire") || !!this.drag || this.autofire(); i.focus = this.has("focus"); i.roll = this.rolled || this.padRoll;
    if (this.pad) { if (this.pad.x || this.pad.y) { i.mx = this.pad.x; i.my = this.pad.y; } i.fire ||= this.pad.fire; i.focus ||= this.pad.focus; }
    // Spend at most 7px of drag per tick and keep the rest, so quick swipes aren't lost
    const c = (v: number) => Math.max(-7, Math.min(7, v));
    i.dx = c(this.dx); i.dy = c(this.dy); this.dx -= i.dx; this.dy -= i.dy;
    this.rolled = this.padRoll = false;
    return i;
  }
}
export function rumble(ms: number, strong: number) {
  const p = navigator.getGamepads?.().find((g) => g?.connected);
  void p?.vibrationActuator?.playEffect?.("dual-rumble", { duration: ms, strongMagnitude: strong, weakMagnitude: strong * 0.6 }).catch(() => {});
  if (matchMedia("(pointer: coarse)").matches) navigator.vibrate?.(Math.min(60, ms / 3));
}
