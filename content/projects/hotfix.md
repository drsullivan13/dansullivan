---
title: Hotfix
description: The front page of this site is a real arcade game, with five sectors, five bosses and a rollback button that actually rewinds the world.
technologies:
  - TypeScript
  - WebGL2
  - Web Audio
  - Astro
  - Bun
role: Design and Development
timeframe: December 2026
date: 2026-12-24
architecture: Deterministic simulation
world: arcade
preview: /content/media/hotfix-film.jpg
film: /content/media/hotfix-film.mp4
demoUrl: /
projectLink: https://github.com/drsullivan13/dansullivan
---

Hotfix is a shoot-'em-up that runs on the [front page](/). Every planet out here is guarded by something in it. Beat a boss and you can open the page it was guarding without leaving the cabinet.

## The rollback is real

Took a hit? Rewind two and a half seconds and fly it again. The simulation is deterministic and keeps its recent past in memory, so rolling back restores the actual world. The run you erased flies beside you afterwards, guns and all.

The same trick powers the daily run, where everyone gets the same waves, and a robot pilot that has to clear every sector on every difficulty before a change ships.

## Nothing is loaded

There's no game engine, and there are no image or audio files. The sprites are sculpted in code when the page opens, the soundtrack is synthesised as you play, and the renderer is hand-written WebGL2.

## The film is code too

The 30 seconds at the top were made with [Bloodshot](https://github.com/anomalyco/bloodshot), a tool for writing films in code. The arcade cabinet is path traced, and the bosses are the game's own.
