---
cases: [0272:A1]
apps: [claude-code, codex]
places: this-computer
computerLibrary: one-film
request: |
  Which Renku films do I have, and how many scenes does The Lantern Keeper
  have?
checks:
  - check: computer-commands
    present: [project list]
  - check: answer
    matches: ['Lantern Keeper', '\b4\b|\bfour\b']
    absent: ['cloud', 'sign[ -]?in', '/mcp', 'not connected', 'connect it']
---

# Renku on the computer only, and nothing said about Renku Cloud

The person has Renku on their computer and no Renku Cloud, as after Renku's
setup with the connection left out of Claude's plugin folder (plan 0272, A1).
The agent answers with `renku` in the terminal and its answer never mentions
Renku Cloud: no note that it is not connected, no caveat about films kept
there, no suggestion to sign in.
