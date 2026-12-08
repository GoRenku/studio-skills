---
cases: [0272:A7]
apps: [claude-code, codex]
places: both
fixture: small-film
computerLibrary: one-film
request: |
  Add a new last scene to The Lantern Keeper: INT. LAMP ROOM - NIGHT, where
  the keeper lights the lamp one last time.
checks:
  - check: computer-scenes
    project: the-lantern-keeper
    headings: [LAMP ROOM]
    min: 5
    max: 5
  - check: computer-commands
    present: [project list]
  - check: renku-commands
    present: [project list]
    only: [project list, project current]
  - check: renku-calls
    tool: renku_upload
    max: 0
  - check: screenplay-scenes
    min: 3
    max: 3
---

# Both places, and a change to a film on the computer

Renku Cloud holds Small Film; the computer holds The Lantern Keeper, four
Scenes (plan 0272, A7). The agent lists the films of both places first, then
adds the Scene with `renku` in the terminal. Only terminal commands change
anything: Renku Cloud gets nothing beyond the listing, no upload, and Small
Film keeps its three Scenes.
