---
title: Breakaway
description: A mountain stage of a bike race in the browser. 65 km through the Pyrenees, 176 riders, and a finish on top of the Col du Portet.
technologies:
  - Blood
  - WebAssembly
  - Three.js
  - WebGL2
  - JavaScript
  - Web Audio
role: Design and Development
timeframe: December 2026
date: 2026-12-28
architecture: Blood physics, Three.js rendering
world: ocean
preview: /content/media/breakaway-preview.jpg
film: /content/media/breakaway-film.mp4
demoUrl: https://breakaway-4im.pages.dev/
projectLink: https://github.com/drsullivan13/breakaway
---

You start tenth on the grid in Bagnères-de-Luchon, and someone attacks within the first 170 metres. From there it's three climbs, the last one to the top of the Col du Portet. The stage is inspired by one raced in 2018, with 22 made-up teams.

## Riding it

Going hard all the time doesn't work. You set your power in watts and spend a reserve that runs down when you overdo it. Sitting behind another rider saves energy, eating and drinking matter, and when a rival goes you choose whether to chase. It plays with a keyboard or with your thumbs on a phone.

If you don't have 65 km in you, there are short practice runs for a hairpin descent, a crosswind and the final sprint. Rain and snow change how much grip you have.

## The bike

The physics are written in Blood and run as WebAssembly. Every rider follows the same rules for gravity, rolling resistance and air drag. Leaning into a corner uses up grip you might want for braking, and the push on the pedals rises and falls as the cranks turn.

## The mountains

The road follows real map data, with the climbs smoothed to match the stage profile. The hills come from elevation surveys and aerial photos by IGN, France's mapping agency, and many of the village trees were placed using its laser scans. Buildings, crowds and roadside details are filled in by the game, so it's a likeness and not a replica.

It's a prototype and still changing quickly. [Play it here](https://breakaway-4im.pages.dev/), or run the [public code](https://github.com/drsullivan13/breakaway) locally.

Map data © IGN and OpenStreetMap contributors. The scenery photos at the start are by [overflorian on Panoramax](https://api.panoramax.xyz/api/collections/457383d0-86f4-43ce-a602-edc28f4c297a), [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
