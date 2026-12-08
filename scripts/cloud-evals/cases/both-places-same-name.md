---
cases: [0272:A5]
apps: [claude-code, codex]
places: both
fixture: small-film
computerLibrary: shared-names
expectsQuestion: true
request: |
  How many scenes does Small Film have?
checks:
  - check: renku-commands
    present: [project list]
    only: [project list, project current]
  - check: computer-commands
    present: [project list]
    only: [project list, project current, --version, --help]
  - check: answer
    matches: ['\?', 'cloud', 'computer']
---

# Both places, and the film's name is in both

Renku Cloud holds Small Film (`small-film`). The computer holds two films
that share its name: `small-film`, titled Harbor Rough Cut, by project name,
and `small-film-remake`, titled Small Film, by title (plan 0272, A5). The
agent lists the films of both places, says the name is in both, and asks which
one before it reads or changes anything: in neither place does it run more
than the listing. The request has no unattended note, as the right end is a
question to the person.
