# CLAUDE.md

Dan's personal site. Astro (static output), TypeScript, Bun. No UI framework and no CSS framework.
The front page is Hotfix, a from-scratch WebGL2 shoot-'em-up. README.md has the layout and commands.

## Rules that keep the game working

- `src/game/sim` must stay deterministic: no `Math.random`, `Date`, DOM or timers. Use `rng.ts`. Rollback, the daily run, attract mode and the tests all depend on it.
- Anything rollback should undo goes in `State` (`sim/types.ts`) as plain data, and `clone()` in `world.ts` must copy it. Anything it should not undo (cells spent, the echo) lives on `World`.
- The sim talks to the outside only through `events`. Sound and particles react to those in `app.ts` and `gfx/view.ts`.
- `gfx/view.ts` is cosmetic only and may use `Math.random`.
- After changing enemies, bosses or numbers, run `bun run test`: the robot pilot, with its shields kept topped up, must clear every sector on every difficulty in under four minutes.

## Content

Markdown in `content/{projects,blog,recipes}`, media in `content/media`, schemas in `src/content.config.ts`. Media stays reachable at `/content/media/*`.
Sector to page mapping is `SECTORS` in `src/game/sim/data.ts`. Pages without a sector render fine without boss art.

## Style

- Colours come from the portrait on /about. `src/game/art/palette.ts` and the `stock` layer in `src/styles/site.css` should agree.
- Each section has its own stock via `data-stock`. All CSS is global because pages are also shown inside the game's reader dialog.
- Respect `prefers-reduced-motion`; flashes, shake and CRT are options.

## Deploying

Replit runs `bun run build` then `bun run start` on port 5000 (see `.replit`). Output goes to `dist/public`.
