# dansullivan

My personal site: a small universe you fly through, guarded by **Hotfix**, a pixel shoot-'em-up that runs on the front page.

![Hotfix title screen](docs/title.png)

## The voyage

Scroll down and the arcade cabinet falls away into space. Every project, post and recipe is a planet, and distance is time: keep scrolling and you rewind through what I've been up to, back to where it starts.

![Planets on the timeline](docs/voyage.jpg)

- **Fly it** by scrolling, dragging the tape, or pressing *Play the tape*. Following a link flies you to that planet; reaching the end of a page carries you to the next one.
- **Play with it.** Your ship follows the pointer and shoots bugs. Bosses talk back when poked. Tech stacks float in zero gravity. Ingredients jump into the pot. Each essay comes with a toy that argues its point.
- **It's just a website underneath.** Real links and headings, no scripts needed to read it, and `prefers-reduced-motion` turns the flight into stills.

## The game

Five sectors, five bosses, and each sector is built around something real on the site. Beat SLIPPAGE and you can open the ReguTrade write-up without leaving the cabinet.

- **Rollback.** Got hit? Rewind the world 2.5 seconds before it lands. The timeline you erased keeps flying beside you, guns and all.
- **Upgrades** between sectors, three difficulties, a daily run with the same waves for everyone, looping after the credits, and local high scores.
- **Keyboard, gamepad, touch and mouse.** Arrows or WASD to fly, Space to fire, Shift to focus, X to roll back, Esc to pause.
- **Nothing is loaded.** Sprites are sculpted in code, the soundtrack is synthesised live, and the renderer is hand-written WebGL2.

Pages can link straight to a fight with `/?sector=1` to `/?sector=5`. Add `?pilot` to watch a robot play.

![Five sectors](docs/sectors.jpg)

## Run it

Needs [Bun](https://bun.sh).

```bash
bun install
bun run dev      # http://localhost:4321
bun run test     # flies every sector on every difficulty, headless
bun run check    # types
bun run build && bun run preview
```

## Deploy

The site is static and runs on Vercel, set up by `vercel.json`. Import the repo there once and every push to `main` goes live, with a preview for each pull request.

Canonical links, RSS, the sitemap and the social card use the project's production domain. Set `SITE_URL` to override it.

## Add content

Drop a markdown file in `content/projects`, `content/blog` or `content/recipes`, and media in `content/media`. It takes its place on the timeline by date. A project can also set `world` to pick its planet, `film` to show a video, and `date` when its `timeframe` is too vague to put it in order. For a moment with no page of its own, such as a new job or a move, add a few lines to `content/journey`:

```md
---
title: Moved to a new city
date: 2023-06-01
world: moon   # arcade, ocean, eye, paper, pasta, words, star, moon or city
---

One or two sentences about it.
```

Frontmatter is checked at build time against `src/content.config.ts`. To make a sector guard a new page, change its `href` in `src/game/sim/data.ts`.

## How it fits together

| Path | What it does |
| --- | --- |
| `src/game/sim` | The whole simulation. Deterministic, no DOM, one input per tick. |
| `src/game/art` | Palette, pixel-art sculptor, sprites, font. Also rendered to PNG for the pages. |
| `src/game/gfx` | WebGL2 renderer, sector backdrops, CRT pass, particles and HUD. |
| `src/game/audio` | Sequencer, tunes and sound effects. |
| `src/game/app.ts` | Menus, saves, and the loop that ties it together. |
| `src/cosmos` | The universe: planets, stars, tape effects and the camera, in one shader-driven canvas. |
| `src/voyage` | The flight, page transitions, your ship and everything playable. |
| `src/pages` | The Astro site. Fully static. |

MIT licensed.
