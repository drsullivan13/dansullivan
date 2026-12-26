---
title: NPORT Terminal
description: A keyboard-first terminal for seeing what funds really hold, straight from SEC filings, with the analytics running inside your browser.
technologies:
  - DuckDB-Wasm
  - React
  - TypeScript
  - Vite
  - Express
  - Model Context Protocol
  - Supabase
  - Bun
  - Vercel
role: Full Stack Development
timeframe: October 2026
architecture: Browser-local SQL analytics
preview: /content/media/nport-terminal-preview.jpg
demoUrl: https://nport-terminal.vercel.app
projectLink: https://github.com/drsullivan13/nport-terminal
---

Type a fund's ticker and get its latest public N-PORT filing: every holding, its value and weight, what changed since the previous filing, and the original SEC record behind each row. Put two funds side by side to see where they overlap. No sign-in needed.

## The database is in the tab

The server fetches the filing from SEC EDGAR and parses it. After that, DuckDB runs in a web worker inside your browser. Sorting, search, concentration, changes between periods and fund overlap are all SQL on your own machine, so they don't wait on a server. Filings are saved locally where the browser allows it, so a reload picks up where you left off.

## Ask it a question

"What is the biggest holding?" or "Show me holdings over $1B sorted by weight" compiles to fixed, read-only SQL, and you can see the query it ran. There's deliberately no language model in that step. The data has a small, known shape, so a parser gives the same answer every time and says so when it doesn't understand.

## Bring your own AI

The same research tools are open to ChatGPT, Claude and other clients through a public, read-only MCP server at `https://nport-terminal.vercel.app/api/mcp`. Results carry the filing they came from, so an assistant can point back to the source.

## Honest about the data

These are historical holdings, published about 60 days after the reporting month ends. The terminal shows the reporting date on everything, and when the SEC can't be reached it says that instead of quietly showing sample data.
