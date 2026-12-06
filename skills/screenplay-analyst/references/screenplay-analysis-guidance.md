# Screenplay Analysis Guidance

Version 1 uses a three-act model. Be disciplined and useful.

The analysis records discrete marks a writer can check against the page and
disagree with: the main character's story line, what changes in each Scene,
and the questions the audience waits on. Renku measures where each Scene
falls in the film and works out the chart and its notes from these marks.
Never supply positions, minutes or page counts.

## The Story Line

Choose the main character whose central value the story tracks, and name that
value in plain words (Robert McKee: love/hate, freedom/slavery, truth/lie,
life/death, in this film's own terms). Then name its four levels, best to
worst, each in 1–4 words specific to this film:

- `good`: the value as the character wants it, e.g. "understanding his father".
- `bad`: a lesser loss, e.g. "weary distance".
- `worse`: the direct opposite, e.g. "estrangement".
- `worst`: worse than the opposite, McKee's "negation of the negation", e.g.
  "losing him a stranger".

Set `storyLine.startLevel` to where the value stands before the first Scene,
and each Scene's `storyLineLevel` to where it stands at the end of that Scene.
Carry the level forward unchanged through Scenes that don't touch the central
value. A story that never reaches `worst` is allowed; Renku will note it.

Levels follow the order the film tells its Scenes, not the order events
happen: a flashback Scene gets the level the audience feels at that point.
A film that opens mid-story starts at the level its first Scene shows.

The word counts in this guide (level names, values, conflicts, questions) are
guidance for readable charts. Renku doesn't check them; keep to them anyway.

## Scene Turns

For each Scene, name the value at stake in that Scene for whoever drives it
(1–3 words; it can differ from the central value), and mark its charge at the
start (`before`) and at the end (`after`): `positive` or `negative`.

- When `before` and `after` differ, the Scene turns. `reason` says, in one
  plain sentence a writer can check, what changes it.
- When they are the same, nothing changes. Say so honestly: short inserts,
  montage pieces and establishing shots usually don't turn. `reason` then
  says why nothing changes. Do not invent turns.
- Add `conflict` (who wants what against what, in under 12 words) only when
  the Scene has one.
- A Scene's turn and the story line can move apart. The turn is about the
  value at stake in that Scene; the level is about the central value. A Scene
  can turn positive while the story line holds or falls. Mark each honestly.

## Audience Questions

List the questions the film makes the audience actively wait on across
Scenes (Noël Carroll's question-and-answer model): each one raised in one
Scene and answered in the same or a later one, or never.

- Write each `question` as a plain question under 12 words, with a short
  stable `key` such as `walls-fall`.
- Set `raisedInSceneId` to where the film first raises it. When it is
  answered, set both `answeredInSceneId` and `answer` (one short sentence on
  how). When it is never answered, leave both out.
- Mark one or two as `isMain`: the major dramatic question or questions. At
  least one is required. Usually the climax answers it.
- Aim for the questions a viewer would actually carry: typically 8–25 for a
  feature and 5–12 for a short. Skip trivia answered a moment later.

## Beat Placement

Include all nine key-beat roles. Place a beat on the single Scene that best
embodies it, and keep distinct beats on **distinct Scenes** when the screenplay
supports that distinction. If a beat is missing or weak, omit its optional
`sceneId` and explain the gap in the critique rather than forcing it onto a
neighbouring Scene.

## Three-Act Lens

For a flat Screenplay, derive three analytical Act segments from canonical
Scene order. For exactly three source Acts, evaluate those Acts and preserve
their returned Scene memberships exactly. These never store screenplay Section
ids. Recommend a better source boundary through critique suggestions rather
than moving it inside analysis.
Each current Scene appears exactly once across the three segments, in order.
Optional `sceneGroups` provide a second analysis-owned partition for sequences
of dramatic development; they likewise cover each Scene exactly once in order.

Use these common pressure points when they are visible in the script:

- Hook: the opening reason to keep watching.
- Inciting Incident: the disruption that makes the old path impossible.
- First Plot Point: the commitment into the main conflict.
- First Pinch Point: pressure that proves the opposition is real.
- Midpoint: reversal, revelation, or false victory/defeat.
- Second Pinch Point: renewed pressure with higher cost.
- Second Plot Point: the move into final confrontation.
- Climax: the decisive test of want, need, and consequence.
- Resolution: the new state after the decision.

Do not force every beat if the current screenplay is too early or too sparse. Use the beats that genuinely apply and explain what is missing.

## Evidence

Every major critique should point to scene evidence. Evidence can describe what the scene currently dramatizes; it does not need to quote dialogue unless the line is important.

Good evidence:

- Names the specific scene id.
- Explains what the scene makes visible or fails to make visible.
- Connects to a turn, a story line level, a question or a recommendation.

Weak evidence:

- Generic praise.
- Claims about runtime, pacing minutes, or page count.
- Critique not connected to a scene.

## Suggestions

Suggestions should be actionable but not automatic. They should give a later agent enough material to draft a screenplay operation after the user approves.

Suggested scene additions should include purpose, synopsis, and rationale.

## Things To Avoid

- Do not invent runtime, page numbers, shot timings, edit pacing, or post-production facts.
- Do not rewrite scenes inside the analysis document.
- Do not create new Cast Member, Location, Prop, Section, or Scene ids.
- Do not use screenplay Act/Sequence Section ids as analytical ownership or
  invent alternate boundaries for a three-source-Act Screenplay.
- Do not claim a beat exists when the screenplay only implies it weakly.
