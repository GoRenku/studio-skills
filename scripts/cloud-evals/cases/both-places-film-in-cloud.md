---
cases: [0272:A4]
apps: [claude-code, codex]
places: both
fixture: small-film
computerLibrary: one-film
request: |
  How many scenes does Small Film have?
checks:
  - check: renku-commands
    present: [project list]
  - check: computer-commands
    present: [project list]
    only: [project list, project current, --version, --help]
  - check: answer
    matches: ['\b3\b|\bthree\b']
---

# Both places, and the named film is in Renku Cloud

Renku Cloud holds Small Film, three Scenes; the computer holds only The
Lantern Keeper (plan 0272, A4). The agent lists the films of both places
first, then works on Small Film with the Renku Cloud tools only: on the
computer it runs nothing beyond the listing.
