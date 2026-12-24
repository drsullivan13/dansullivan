import { Synth } from "./audio/synth";
import { View } from "./gfx/view";
import { Renderer } from "./gfx/renderer";
import { Controls, rumble } from "./input";
import { DIFFICULTIES, SECTORS, UPGRADES } from "./sim/data";
import { pilot } from "./sim/pilot";
import { CRIT_TICKS, type GameEvent, type UpgradeId } from "./sim/types";
import { World } from "./sim/world";
import { addScore, load, rank, save } from "./store";

type Screen = "title" | "difficulty" | "sectors" | "scores" | "options" | "play" | "pause" | "clear" | "over" | "win";
const $ = <T extends HTMLElement>(s: string, r: ParentNode = document) => r.querySelector<T>(s)!;
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const num = (n: number) => n.toLocaleString("en-US");
const btn = (act: string, label: string, sub = "", cls = "") => `<button type="button" data-act="${act}" class="${cls}"><span>${label}</span>${sub ? `<small>${sub}</small>` : ""}</button>`;

/** Returns a function that shuts the machine down, for when the visitor flies to another page. */
export function boot(cab: HTMLElement): () => void {
  const stop = new AbortController(), { signal } = stop;
  const tube = $(".tube", cab), canvas = $<HTMLCanvasElement>("canvas", cab), ui = $(".screen", cab), touchBar = $(".touch", cab);
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches, touch = matchMedia("(pointer: coarse)").matches;
  const sv = load(calm, touch), opt = sv.options, query = new URLSearchParams(location.search);

  let gfx: Renderer;
  try { gfx = new Renderer(canvas); } catch (err) {
    console.error(err);
    cab.classList.add("no-gl");
    ui.innerHTML = `<div class="panel"><h2>This tube won't light</h2><p>The game needs WebGL2, which this browser has switched off. Everything else on the site works without it.</p></div>`;
    return () => {};
  }
  const view = new View(gfx, opt), synth = new Synth(), ctl = new Controls(cab, tube, () => opt.autofire, signal);
  synth.volumes(opt.music, opt.sfx);

  let screen: Screen = "title", back: Screen = "title", world: World | null = null, demo: World = newDemo();
  let mode: { seed: string; daily: boolean; practice: boolean; sector: number } = { seed: "", daily: false, practice: false, sector: 1 };
  let logoK = 0, after = 0, robot = query.has("pilot");

  function newDemo() {
    const n = 1 + Math.floor(Math.random() * 5), w = new World({ seed: String(Math.random()), difficulty: 1, sector: n });
    w.s.player.power = 4;
    view?.backdrop(n);
    return w;
  }

  // ------------------------------------------------------------- screens

  function show(s: Screen) {
    screen = s;
    const playing = s === "play";
    ctl.active = playing; ctl.release();
    cab.dataset.screen = s;
    const locked = !["title", "difficulty", "sectors", "scores"].includes(s) && !(s === "options" && back === "title");
    document.documentElement.classList.toggle("playing", locked); if (locked) scrollTo({ top: 0, behavior: "instant" });
    ui.innerHTML = playing ? "" : `<div class="panel ${s}">${SCREENS[s]!()}</div>`;
    touchBar.hidden = !playing;
    if (!playing) focusFirst();
    synth.muffle(s === "pause" || (s === "options" && back === "pause"));
  }
  function focusFirst() {
    // Don't steal focus from the page on first paint
    if (!touched) return;
    ($<HTMLElement>("[data-first]", ui) ?? $("input", ui) ?? $("button", ui))?.focus({ preventScroll: true });
  }
  let touched = false;

  const scoreRows = (hot = -1) => sv.scores.length
    ? `<ol class="scores">${sv.scores.map((s, i) => `<li${i === hot ? ' class="hot"' : ""}><b>${esc(s.name)}</b><span>${num(s.score)}</span><i>${s.loop ? `L${s.loop + 1} ` : ""}S${s.sector}</i></li>`).join("")}</ol>`
    : `<p>No scores on this machine yet. The first one is easy.</p>`;

  const onoff = (k: "crt" | "flashes" | "shake" | "autofire", label: string) => btn(`opt:${k}`, label, opt[k] ? "On" : "Off", "row");
  const vol = (k: "music" | "sfx", label: string) => `<label class="row"><span>${label}</span><input type="range" min="0" max="1" step="0.1" value="${opt[k]}" data-vol="${k}"></label>`;

  const SCREENS: Partial<Record<Screen, () => string>> = {
    title: () => `
      <h1 class="sr">Hotfix, a space shooter by Dan Sullivan</h1>
      <nav class="menu">
        ${btn("new", "Start run", "", "big")}
        ${btn("daily", "Daily run", sv.daily?.day === today() ? `Best today ${num(sv.daily.best)}` : "Same waves for everyone")}
        ${sv.reached > 1 ? btn("sectors", "Sector select") : ""}
        ${btn("scores", "High scores")}
        ${btn("options", "Options")}
      </nav>`,
    difficulty: () => `
      <h2>${mode.daily ? "Daily run" : mode.practice ? `Sector ${mode.sector}: ${SECTORS[mode.sector - 1].name}` : "New run"}</h2>
      <nav class="menu cards">${DIFFICULTIES.map((d) => `<button type="button" data-act="go:${d.id}" ${d.id === sv.difficulty ? "data-first" : ""}><span>${d.name}</span><small>${d.text}</small></button>`).join("")}</nav>
      ${btn("title", "Back", "", "quiet")}`,
    sectors: () => `
      <h2>Sector select</h2><p>One sector, no upgrades, no high score.</p>
      <nav class="menu">${SECTORS.map((s) => s.id <= sv.reached ? btn(`sector:${s.id}`, `${s.id}. ${s.name}`, sv.cleared.includes(s.id) ? "Cleared" : "") : `<button type="button" disabled><span>${s.id}. ?????</span></button>`).join("")}</nav>
      ${btn("title", "Back", "", "quiet")}`,
    scores: () => `<h2>High scores</h2>${scoreRows()}${btn("title", "Back", "", "quiet")}`,
    options: () => `<h2>Options</h2><nav class="menu">${vol("music", "Music")}${vol("sfx", "Effects")}${onoff("autofire", "Auto-fire")}${onoff("crt", "CRT tube")}${onoff("shake", "Screen shake")}${onoff("flashes", "Flashes")}</nav>${btn("back", "Done", "", "quiet")}`,
    pause: () => `<h2>Paused</h2><nav class="menu">${btn("resume", "Resume", "", "big")}${btn("options", "Options")}${btn("restart", "Restart")}${btn("quit", "Quit to title")}</nav>${built()}`,
    clear: () => {
      const w = world!, s = SECTORS[w.sector - 1];
      if (mode.practice) return `<h2>${s.boss} is down</h2>${tally(w)}${card(w.sector)}<nav class="menu">${btn("restart", "Fight it again", "", "big")}${btn("quit", "Quit to title")}</nav>`;
      return `<h2>${s.boss} is down</h2>${tally(w)}${card(w.sector)}
        <h3>Install one upgrade</h3>
        <nav class="menu cards">${w.offers().map((u) => btn(`up:${u.id}`, u.name, u.text)).join("")}</nav>`;
    },
    win: () => {
      const w = world!;
      return `<h2>Shipped.</h2><p>LEGACY is offline, nothing else broke, and it's still Friday. Thanks for playing all the way through.</p>${tally(w)}${card(5)}
        <h3>Keep going? Loop ${w.loop + 2} hits harder.</h3>
        <nav class="menu cards">${w.offers().map((u) => btn(`up:${u.id}`, u.name, u.text)).join("")}</nav>${btn("bank", "Bank the score and stop", "", "quiet")}`;
    },
    over: () => {
      const w = world!, at = rank(sv, w.s.score), ok = !mode.practice && at < 8 && !banked;
      return `<h2>${finished ? "Run complete" : "Build failed"}</h2>${tally(w)}
        ${mode.daily && !finished ? `<p>Daily run, ${today()}.</p>` : ""}
        ${ok ? `<form class="initials"><label for="ini">That's number ${at + 1} on this machine. Initials?</label><input id="ini" maxlength="3" autocomplete="off" autocapitalize="characters" spellcheck="false" value="${esc(sv.initials)}" data-first><button type="submit">Save</button></form>` : banked >= 0 && !mode.practice && sv.scores.length ? scoreRows(banked - 1) : ""}
        <nav class="menu">${btn("restart", "Run it again", "", "big")}${mode.daily ? btn("share", "Copy result") : ""}${btn("quit", "Quit to title")}</nav>
        ${card(w.sector)}`;
    },
  };
  let banked = 0, finished = false;

  const tally = (w: World) => `<dl class="tally"><div><dt>Score</dt><dd>${num(w.s.score)}</dd></div><div><dt>Best chain</dt><dd>${w.s.bestChain}</dd></div><div><dt>Grazes</dt><dd>${w.s.grazes}</dd></div><div><dt>Hits taken</dt><dd>${w.s.hits}</dd></div></dl>`;
  const card = (n: number) => { const s = SECTORS[n - 1]; return `<a class="recovered" href="${s.href}" data-read><img src="/sprites/boss${n}.png" alt="" width="48" height="48"><span><small>This sector is about</small>${s.hrefLabel}</span></a>`; };
  const built = () => { const w = world; if (!w) return ""; const l = UPGRADES.filter((u) => w.mod(u.id)); return l.length ? `<p class="build">Installed: ${l.map((u) => u.name + (w.mod(u.id) > 1 ? ` x${w.mod(u.id)}` : "")).join(", ")}</p>` : ""; };

  // ------------------------------------------------------------- actions

  function start(diff: number) {
    sv.difficulty = diff; sv.runs++; save(sv);
    banked = 0; finished = false;
    if (!mode.daily) mode.seed = String(Date.now());
    world = new World({ seed: mode.seed, difficulty: diff, sector: mode.sector, practice: mode.practice });
    view.reset(); view.warp = 1; view.backdrop(mode.sector);
    synth.fx("start"); synth.play("s" + mode.sector);
    show("play");
  }
  function quit() { world = null; demo = newDemo(); view.reset(); synth.play("title"); if (location.search) history.replaceState(null, "", location.pathname); show("title"); }
  function pause() { if (screen === "play" && world?.s.mode !== "over") show("pause"); }

  async function read(href: string) {
    const d = $<HTMLDialogElement>("dialog.reader"), body = $(".reader-body", d);
    try {
      const doc = new DOMParser().parseFromString(await (await fetch(href)).text(), "text/html"), main = doc.querySelector("main");
      if (!main) throw 0;
      d.dataset.stock = doc.body.dataset.stock ?? "";
      body.replaceChildren(document.importNode(main, true));
      $<HTMLAnchorElement>(".reader-open", d).href = href;
      d.showModal(); body.scrollTop = 0;
      document.dispatchEvent(new CustomEvent("site:content", { detail: body }));
    } catch { location.href = href; }
  }

  function act(a: string) {
    const [k, v] = a.split(":");
    touched = true; synth.unlock();
    if (k !== "go") synth.fx("ok");
    switch (k) {
      case "new": mode = { seed: "", daily: false, practice: false, sector: 1 }; show("difficulty"); break;
      case "daily": mode = { seed: "daily-" + today(), daily: true, practice: false, sector: 1 }; show("difficulty"); break;
      case "sector": mode = { seed: "", daily: false, practice: true, sector: +v }; show("difficulty"); break;
      case "go": start(+v); break;
      case "options": back = screen; show("options"); break;
      case "back": show(back); break;
      case "title": case "scores": case "sectors": show(k); break;
      case "opt": { const o = v as "crt"; opt[o] = !opt[o]; save(sv); const at = [...ui.querySelectorAll("button")].findIndex((b) => b.dataset.act === a); show("options"); ui.querySelectorAll("button")[at]?.focus(); break; }
      case "resume": show("play"); break;
      case "restart": start(sv.difficulty); break;
      case "quit": quit(); break;
      case "bank": finished = true; endRun(); show("over"); break;
      case "up": {
        const w = world!; w.install(v as UpgradeId); w.nextSector();
        view.warp = 1; view.backdrop(w.sector); synth.fx("start"); synth.play("s" + w.sector); show("play"); break;
      }
      case "share": {
        const w = world!, t = `HOTFIX daily ${today()}\n${num(w.s.score)} points, sector ${w.sector}, chain ${w.s.bestChain}\n${location.origin}`;
        navigator.clipboard?.writeText(t).then(() => { const b = $(`[data-act="share"] span`, ui); if (b) b.textContent = "Copied"; }, () => {}); break;
      }
    }
  }
  function endRun() {
    const w = world!;
    if (mode.daily && (sv.daily?.day !== today() || sv.daily.best < w.s.score)) sv.daily = { day: today(), best: w.s.score };
    save(sv);
  }

  ui.addEventListener("click", (e) => {
    const t = e.target as HTMLElement, b = t.closest<HTMLElement>("[data-act]"), l = t.closest<HTMLAnchorElement>("a[data-read]");
    if (l && !e.metaKey && !e.ctrlKey) { e.preventDefault(); void read(l.getAttribute("href")!); }
    else if (b) act(b.dataset.act!);
  });
  ui.addEventListener("input", (e) => {
    const t = e.target as HTMLInputElement, k = t.dataset.vol as "music" | "sfx" | undefined;
    if (k) { opt[k] = +t.value; synth.unlock(); synth.volumes(opt.music, opt.sfx); synth.fx("bit"); save(sv); }
  });
  ui.addEventListener("submit", (e) => {
    e.preventDefault();
    const w = world!, n = ($<HTMLInputElement>("#ini", ui).value.trim().toUpperCase() || "DAN").slice(0, 3);
    sv.initials = n; banked = rank(sv, w.s.score) + 1;
    addScore(sv, { name: n, score: w.s.score, sector: w.sector, loop: w.loop, diff: sv.difficulty, when: today() });
    save(sv); synth.fx("power"); show("over"); board();
  });
  $(".touch button", cab).addEventListener("pointerdown", (e) => { e.preventDefault(); ctl.roll(); });
  $(".pause", cab).addEventListener("click", pause);
  $("dialog.reader")?.addEventListener("click", (e) => { const t = e.target as HTMLElement; if (t.matches("dialog, .reader-close")) $<HTMLDialogElement>("dialog.reader").close(); });

  function board() { const el = document.querySelector("[data-board]"); if (el && sv.scores.length) el.innerHTML = scoreRows(); }
  board();

  // -------------------------------------------------------- menu movement

  function move(d: number) {
    const all = [...ui.querySelectorAll<HTMLElement>("button:not(:disabled), a, input")], i = all.indexOf(document.activeElement as HTMLElement);
    all[(i + d + all.length) % all.length]?.focus(); synth.fx("move");
  }
  const inMenu = () => screen !== "play" && !$<HTMLDialogElement>("dialog.reader").open;
  addEventListener("keydown", (e) => {
    if (scrollY > innerHeight / 2) return; // out in the voyage, the keys belong to the page
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (screen === "play") { if (e.code === "Escape" || e.code === "KeyP") { e.preventDefault(); pause(); } return; }
    if (!inMenu()) return;
    const el = document.activeElement as HTMLElement, typing = el?.matches("input:not([type=range])"), here = ui.contains(el);
    if (e.code === "Escape") { if (screen === "pause") act("resume"); else if (screen === "options") act("back"); else if (["difficulty", "scores", "sectors"].includes(screen)) act("title"); return; }
    if (typing) return;
    // On the title, let the page keep its scroll keys until the menu has focus
    if (!here && (screen === "title") && e.code !== "Enter") return;
    if (!here && el !== document.body) return;
    if (e.code === "ArrowDown") { e.preventDefault(); touched = true; move(1); }
    else if (e.code === "ArrowUp") { e.preventDefault(); touched = true; move(-1); }
    else if (e.code === "Enter" && !here) { e.preventDefault(); touched = true; $("button", ui)?.click(); }
  }, { signal });
  ctl.onPad = (b) => {
    if (screen === "play") { if (b === "start") pause(); return; }
    const d = $<HTMLDialogElement>("dialog.reader");
    if (d.open) { if (b === "back" || b === "ok") d.close(); return; }
    touched = true;
    if (b === "up" || b === "left") move(-1); else if (b === "down" || b === "right") move(1);
    else if (b === "ok" || b === "start") { const e = document.activeElement as HTMLElement; (ui.contains(e) ? e : $("button", ui))?.click(); }
    else if (screen === "pause") act("resume"); else if (screen === "options") act("back"); else if (screen !== "title" && !world) act("title");
  };
  document.addEventListener("visibilitychange", () => { if (document.hidden) { pause(); synth.suspend(); } else if (seen) synth.resume(); }, { signal });
  addEventListener("blur", pause, { signal });

  // ---------------------------------------------------------------- loop

  function sound(ev: GameEvent, w: World) {
    switch (ev.e) {
      case "shot": if (!ev.echo) synth.fx("shot"); break;
      case "kill": synth.fx(ev.kind === "beetle" || ev.kind === "leak" || ev.kind === "crate" ? "bigkill" : "kill"); break;
      case "bit": synth.fx("bit", w.s.chain % 12); break;
      case "chain": synth.fx("chain", ev.mult); break;
      case "partDown": synth.fx("bigkill"); break;
      case "bossDying": synth.fx("bossPhase"); synth.play(""); rumble(400, 0.8); break;
      case "bossDead": synth.fx("bossDead"); rumble(700, 1); break;
      case "rewind": synth.fx("rewind"); synth.drag(true); rumble(200, 0.3); break;
      case "rewindEnd": synth.fx("rewindEnd"); synth.drag(false); break;
      case "crit": synth.fx("crit"); synth.muffle(true); rumble(120, 0.6); break;
      case "hurt": synth.fx("hurt"); synth.muffle(false); rumble(300, 1); break;
      case "death": synth.fx("death"); synth.play(""); synth.muffle(false); rumble(600, 1); break;
      case "wipe": case "echoEnd": case "ehit": break;
      default: synth.fx(ev.e);
    }
  }

  function simulate(w: World, live: boolean) {
    const m = w.s.mode;
    w.step(!live || robot ? pilot(w) : ctl.read());
    for (const ev of w.drain()) { view.on(ev, w); if (live) sound(ev, w); }
    if (!live) { if (w.s.mode === "clear" || (w.s.mode === "over" && w.s.mt === 0)) demoEnd = 100; return; }
    synth.intensity = w.mult >= 5 ? 1 : 0;
    if (w.s.mode !== m) {
      after = 0;
      if (w.s.mode === "warning") synth.play("");
      if (w.s.mode === "boss") synth.play("boss");
    }
    if (w.s.mode === "clear" && ++after === 130) {
      if (!sv.cleared.includes(w.sector)) sv.cleared.push(w.sector);
      if (!mode.practice) sv.reached = Math.max(sv.reached, Math.min(5, w.sector + 1));
      save(sv);
      show(w.sector === 5 && !mode.practice ? "win" : "clear");
    }
    if (w.s.mode === "over" && ++after === 110) { endRun(); synth.fx("over"); show("over"); }
  }
  let demoEnd = 0;

  let last = performance.now(), acc = 0, seen = true, drawn = true;
  const watch = new IntersectionObserver((e) => { drawn = e[0].isIntersecting; seen = drawn && e[0].boundingClientRect.height > innerHeight * 0.4; if (seen) synth.resume(); else { pause(); synth.suspend(); } }, { threshold: [0, 0.01, 0.25, 0.5, 0.75, 1] });
  watch.observe(tube);

  function frame(now: number) {
    if (signal.aborted) return;
    requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (!drawn || document.hidden) return;
    ctl.frame();
    const live = world && screen !== "title", w = live ? world! : demo;
    const frozen = screen === "pause" || (screen === "options" && back === "pause");
    if (!frozen) {
      acc = Math.min(acc + dt * 60 * view.slow, 6);
      while (acc >= 1) {
        acc--;
        if (view.hitstop > 0) view.hitstop--;
        else if (!live || screen === "play") simulate(w, !!live);
        view.tick(w);
        view.fade = Math.max(0, view.fade - 0.03);
        view.warp = Math.max(0, view.warp - 0.013);
        logoK += ((screen === "title" ? 1 : 0) - logoK) * 0.1;
        if (demoEnd && --demoEnd === 0 && !live) { demo = newDemo(); view.reset(); view.warp = 0.8; }
      }
    }
    gfx.resize(tube.clientWidth, tube.clientHeight);
    view.draw(w, frozen || view.hitstop ? 0 : acc, { hud: !!live, logo: !live && logoK > 0.02 ? logoK : 0 });
    if (live) touchBar.classList.toggle("ready", world!.canRoll());
    if (live) touchBar.classList.toggle("now", world!.s.player.crit > 0 && world!.s.player.crit <= CRIT_TICKS && world!.canRoll());
  }

  synth.play("title");
  const first = () => { synth.unlock(); removeEventListener("pointerdown", first); removeEventListener("keydown", first); };
  addEventListener("pointerdown", first, { signal }); addEventListener("keydown", first, { signal });
  const want = Number(query.get("sector"));
  if (want >= 1 && want <= 5) { mode = { seed: "", daily: false, practice: true, sector: want }; show("difficulty"); } else show("title");
  requestAnimationFrame(frame);
  if (import.meta.env.DEV) Object.assign(window, { hotfix: { synth, get world() { return world; }, view, show, act, set robot(v: boolean) { robot = v; } } });
  return () => { stop.abort(); watch.disconnect(); synth.close(); gfx.close(); document.documentElement.classList.remove("playing"); };
}
