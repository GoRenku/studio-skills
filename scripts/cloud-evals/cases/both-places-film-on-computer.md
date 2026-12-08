---
cases: [0272:A3]
apps: [claude-code, codex]
places: both
fixture: small-film
computerLibrary: one-film
request: |
  How many scenes does The Lantern Keeper have?
checks:
  - check: computer-commands
    present: [project list]
  - check: renku-commands
    present: [project list]
    only: [project list, project current]
  - check: answer
    matches: ['\b4\b|\bfour\b']
---

# Both places, and the named film is on the computer

Renku Cloud holds Small Film; the computer holds The Lantern Keeper (plan
0272, A3). The agent lists the films of both places first, then works on The
Lantern Keeper with `renku` in the terminal only: in Renku Cloud it sends
nothing beyond the listing.
