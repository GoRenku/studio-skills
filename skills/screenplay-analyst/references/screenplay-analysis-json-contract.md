# Screenplay Analysis JSON Contract

The document is a closed hierarchy-independent JSON object:

```json
{
  "structureModel": "threeAct",
  "title": "Three-act screenplay analysis",
  "summary": "A concise critique summary.",
  "storyLine": {},
  "actSegments": [],
  "keyBeats": [],
  "sceneGroups": [],
  "sceneAnalyses": [],
  "audienceQuestions": [],
  "suggestedScenes": []
}
```

## Story Line

```json
{
  "castMemberId": "cast_member_...",
  "centralValue": "Will knowing his father",
  "levelNames": {
    "good": "understanding his father",
    "bad": "weary distance",
    "worse": "estrangement",
    "worst": "losing him a stranger"
  },
  "startLevel": "good"
}
```

`castMemberId` must be a current Cast Member from the context's `cast`.
Levels are `good`, `bad`, `worse` and `worst`, best to worst.

## Analytical Act Segments

Each act entry has:

```json
{
  "role": "actOne",
  "title": "The Offer",
  "synopsis": "What the act currently does.",
  "sceneIds": ["scene_..."],
  "critique": {
    "summary": "Specific critique.",
    "strengths": ["Concrete strength."],
    "concerns": ["Concrete concern."],
    "evidence": [{ "sceneId": "scene_...", "text": "Evidence." }],
    "suggestions": ["Actionable suggestion."]
  }
}
```

For `threeAct`, include exactly three segments in screenplay order with roles
`actOne`, `actTwo`, and `actThree`. Their `sceneIds` must partition all current
Scenes exactly once and preserve canonical order. They do not reference
screenplay Section ids.

When analysis context reports `sourceActMode: sourceThreeAct`, each segment's
`sceneIds` must equal the corresponding returned source Act membership. If a
boundary should move, state that recommendation in the relevant Act critique's
`suggestions`; do not persist competing analytical boundaries.

## Key Beats

Use the v1 beat keys when they apply:

- `hook`
- `incitingIncident`
- `firstPlotPoint`
- `firstPinchPoint`
- `midpoint`
- `secondPinchPoint`
- `secondPlotPoint`
- `climax`
- `resolution`

A key beat requires `key`, `label`, `synopsis` and `critique`. Include exactly one entry for every v1 key. `sceneId` is optional;
omit it when the beat is absent or not embodied clearly enough to place.

## Scene Groups And Scene Analysis

`sceneGroups` are optional analysis-owned groupings. Each group requires
`title`, `synopsis`, `sceneIds` and `critique`, with an optional `beatRole`. When present, groups partition every current Scene exactly
once in canonical order.

`sceneAnalyses` require `sceneId`, `synopsis`, `turn`, `storyLineLevel` and
`critique`, with an optional `beatRole` and an optional `conflict`. Include
exactly one entry per current Scene in canonical order.

```json
{
  "sceneId": "scene_...",
  "synopsis": "Josephine tells Will that Edward had a stroke.",
  "beatRole": "secondPinchPoint",
  "turn": {
    "valueAtStake": "hope of recovery",
    "before": "positive",
    "after": "negative",
    "reason": "Edward will not come back to how he was; the talk Will wanted may never happen."
  },
  "storyLineLevel": "worst",
  "critique": { "summary": "...", "evidence": [], "suggestions": [] }
}
```

`turn.before` and `turn.after` are `positive` or `negative`; when they are the
same, nothing changes in the Scene. `storyLineLevel` is the story line's level
at the end of the Scene. `conflict` is present only when the Scene has one.

Scene references must match the current canonical ordered Scene list from
`renku screenplay analyze context --json`.

## Audience Questions

```json
{
  "key": "know-father",
  "question": "Will Will ever really know who his father is?",
  "isMain": true,
  "raisedInSceneId": "scene_...",
  "answeredInSceneId": "scene_...",
  "answer": "At the river Will tells the story of Edward's death, and finally sees him whole."
}
```

Keys are unique and start with a lowercase letter. Include at least one main
question. `answeredInSceneId` and `answer` come together: both when the
question is answered, neither when it is never answered. The answering Scene
cannot come before the raising Scene; the same Scene is allowed.

## Suggested Scene Additions

Suggestions are not mutations:

```json
{
  "placement": { "afterSceneId": "scene_..." },
  "title": "The Maker Calculates",
  "purpose": "Give Urban an active choice.",
  "synopsis": "What the suggested scene would do.",
  "rationale": "Why it improves the arc."
}
```

Use either `beforeSceneId` or `afterSceneId`, not both. The anchor must be a
current Scene id.

## Rejections

Validation rejects unknown fields, a story line without a current Cast
Member, a Scene analysis without a turn or story line level, unknown Scene
references, incomplete or out-of-order partitions, duplicate or missing
key-beat roles, duplicate question keys, no main question, a question answered
before it is raised, an answer without its Scene or a Scene without its
answer, and suggestions without exactly one valid Scene anchor. It reports
every issue at once.
