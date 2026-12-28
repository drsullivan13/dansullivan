---
title: LGTM
description: A daily coding puzzle that keeps engineers sharp in the age of coding agents. Think Wordle, but for algorithms.
technologies:
  - Blood
  - Rune
  - WebAssembly
  - JavaScript
  - Rust
  - Python
  - Service Worker
role: Design and Development
timeframe: December 2026
date: 2026-12-26
architecture: One engine, web and iPhone
world: arcade
preview: /content/media/lgtm-preview.png
demoUrl: https://drsullivan13.github.io/lgtm/
projectLink: https://github.com/drsullivan13/lgtm
---

Every morning there's one new puzzle, the same for everyone, and you get one go at it. An app is struggling, and you have a coding agent to help fix it.

## How a day goes

1. **Read the signs.** From a few measurements, work out how the code scales in time or memory.
2. **Work it out.** Do the key step of a better algorithm by hand, then watch the slow and fast ways race.
3. **Brief your agent.** Give it the idea, a time and space budget, and the proof you want to see.
4. **Merge it?** The agent sends code. Sometimes it's ready. Sometimes there's a bug, and you get two tries to tap the line it's on.

Each week is about one pattern, such as sliding window. Monday is gentle and Saturday isn't. On Sundays you build it yourself: five lines of code, five tries. Every puzzle ends with a prompt to try the idea on your own code.

It's built to stick, too. Older puzzles come back later as one quick question, and each pattern has a card that fills up on your strong days.

## One set of rules, two apps

The rules live in one engine written in Blood: marking, scoring, streaks, which lesson comes next and tile order. The web app runs it as WebAssembly, with no dependencies and no bundler, and it works offline from a phone's home screen. The iPhone app uses the same engine, with its screens drawn in Rune.

## Checking the puzzles

A daily puzzle with two right answers would be a bad morning. A script checks every puzzle before it goes out, and another runs all 6,720 arrangements of each library lesson to make sure only one of them works. New puzzles are plain data the apps download, so they reach players without an app update.
