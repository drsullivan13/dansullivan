# dansullivan

My personal site: projects, writing and recipes, guarded by **Hotfix**, a pixel shoot-'em-up that runs on the front page.

![Hotfix title screen](docs/title.png)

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
bun run dev      # http://localhost:5000
bun run test     # flies every sector on every difficulty, headless
bun run check    # types
bun run build && bun run start
```

Set `SITE_URL` when building if the site moves. It is used for canonical links, RSS, the sitemap and the social card.

## Add content

Drop a markdown file in `content/projects`, `content/blog` or `content/recipes`, and media in `content/media`. Frontmatter is checked at build time against `src/content.config.ts`. To make a sector guard a new page, change its `href` in `src/game/sim/data.ts`.

## How it fits together

| Path | What it does |
| --- | --- |
| `src/game/sim` | The whole simulation. Deterministic, no DOM, one input per tick. |
| `src/game/art` | Palette, pixel-art sculptor, sprites, font. Also rendered to PNG for the pages. |
| `src/game/gfx` | WebGL2 renderer, sector backdrops, CRT pass, particles and HUD. |
| `src/game/audio` | Sequencer, tunes and sound effects. |
| `src/game/app.ts` | Menus, saves, and the loop that ties it together. |
| `src/pages` | The Astro site. Fully static. |
| `scripts/serve.ts` | Small production server for the build. |

MIT licensed.
