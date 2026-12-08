---
name: replicate-media-provider
description: Author and execute supported Replicate image, video, or audio requests when selected by user direction or a saved Project provider preference. Do not choose it automatically as a replacement for another provider.
---

# Replicate Media Provider

## Where Renku Runs

Renku runs in one of two places, and a person may use both:

- **Renku Cloud**, when the Renku Cloud tools `renku_command`,
  `renku_upload`, `renku_download`, `renku_view` and `renku_guide` are
  present. An app may show them with a prefix, such as
  `mcp__plugin_renku_renku-cloud__renku_command`. For a film in Renku Cloud,
  follow the Renku Cloud section below and never run a `renku` command on the
  computer.
- **This computer**, when the `renku` command runs in the terminal.

With one place available, use it and say nothing about the other: no note that
it is not connected, no caveat that films kept there are not shown, and no
suggestion to sign in. A person with one place has only that one.

With both, first list the films in each place with `project list --json` and
read each place's current film with `project current --json`, through
`renku_command` for Renku Cloud and in the terminal for this computer. Do this
before any other command, also when the person names a film. The named film is
in one place: work there, and never run its commands in the other place. It is
in both places, by title or project name: say so and ask which one before
reading or changing anything. No film is named: show the films of both places,
labelled Renku Cloud and This computer with each current film marked, and ask
which one. Keep that place for the rest of the task. In Codex, open review
panels from the connection of the film's place: `renku-cloud` for Renku Cloud,
`renku` for this computer.

While working on this computer, don't bring up Renku Cloud unless the person
asks for it, even when the app reports that its connection needs sign-in.

When the person asks for Renku Cloud and its tools are missing:

- If `renku` runs here, run `renku cloud sign-in`. It signs Renku in, turns
  Renku Cloud on in Codex and opens Codex's and Claude Code's Renku Cloud
  sign-in in the browser. Then ask the person to start a new chat.
- Otherwise tell them how to connect, and stop until they have: in the Claude
  app, open Renku on the Plugins page, then its Connectors tab, and select
  Connect; in Claude Code, type `/mcp` and sign in to
  `plugin:renku:renku-cloud`; in the ChatGPT app, select Authenticate on
  `renku-cloud` in Settings → MCP servers; in the Codex CLI, run
  `codex mcp login renku-cloud`.

These skills come from version 0.6.0 of the Renku plugin.

## Renku Cloud

In Renku Cloud this section applies and takes precedence over any instruction
below to stop when `renku` is unavailable.

- Run each `renku ...` command through `renku_command`, as a batch of `args`
  lists. There is no shell: no pipes, redirects or `$(...)`. Send the review
  document inline in the command's `files`, under
  `tmp/operations/media-generation/`, and keep your own copy on your computer.
- Read this skill's adapter and Media Producer's model guides from your
  installed plugin. For `--route-index`, pass
  `skill:replicate-media-provider/references/supported-routes.json`. Read
  personal model notes with
  `generation models guide show --provider replicate --model <apiId>` instead
  of opening `personalGuidePath`.
- Renku Cloud holds no Replicate token. Before preparing, check that
  Replicate's MCP server is connected in your AI app; its sign-in asks for the
  person's token, which Replicate keeps. If it is not connected, ask the
  person to connect it and wait; never ask for the token.
- `generation schema show`, `validate`, `prepare` and `estimate` work without
  a token. When a schema cannot be read (`ENGINE_CATALOG_KEY_REQUIRED`), fetch
  it with Replicate's MCP tools and save it with `generation schema record`.
  Prices still come from `model-researcher`'s price research, as locally.
- Keep the `$file` markers below in the review document. The native request
  carries them as links.
- The host permission and local network rules below do not apply. Renku
  refuses its Execute and Recover steps: generate as
  [Renku Cloud Generation](#renku-cloud-generation) describes.

## Request Preparation And Recovery

Reuse verified command syntax and selected-route discovery within the current request preparation. Follow existing configuration-cache freshness; final native validation and execution remain live boundaries. Do not retry paid execution automatically or replay a successful mutation after CLI026. Provider metadata cache and output writes require host permission, and Preview notification requires local network access. Explain a known denial and use the authorized permission flow instead of repeating it or disabling persistence. Keep Preview, approval, concurrency, output review, and attachment ownership with Media Producer.

## Renku Cloud Generation

In Renku Cloud, the person's AI app sends the request through Replicate's own
MCP server, and their Replicate account pays for it. Media Producer's
[Renku Cloud guide](../media-producer/references/renku-cloud.md) has the whole
flow; these are Replicate's parts.

1. After approval, get the exact request with `generation native-request` and
   the review's `requestSha256`. Its reference links stay readable for 24
   hours.
2. Create a prediction with Replicate's MCP tools for the request's model,
   `owner/model` or the pinned `owner/model:version`, with its native input
   exactly as given. Keep at most `workflowPolicy.concurrencyLimit`
   predictions running at once.
3. Record the job with `generation job record` as soon as Replicate returns
   the prediction id; that id is the `providerJobId`.
4. Check the prediction until its status is `succeeded`, `failed` or
   `canceled`. Check again rather than creating another prediction. End a
   failed or canceled one with
   `generation job close --job <id> --reason failed|cancelled`.
5. Replicate's output links expire after an hour, so upload and import as
   soon as the prediction succeeds. When `output` lists several files, upload
   every link in one `renku_upload` call and import them in one
   `media import --file` list, each with the same job and receipt.
6. Write the receipt with the fields local Renku keeps:
   `{"requestId": "<prediction id>", "status": "succeeded", "metrics": <the prediction's metrics, only when present>}`.
   Leave out the output links, the API links under `urls`, logs and anything
   secret. Renku refuses a receipt holding a secret or a signed link, naming
   the field.
7. Import with `media import --job <job id> --receipt <receipt file>`.

Replicate's MCP server is the only way to reach Replicate here; never call its
API with a token yourself. If its tools cannot send the native input exactly,
stop and tell the person rather than sending a changed request.

## Project Workspace

Keep every agent-created working file inside the current Project's categorized
`tmp/` tree. Never create review JSON, provenance JSON, generated media, QA
evidence, downloads, or scratch files at the Project root.

- Use `tmp/operations/media-generation/` for review documents. Execute/Recover
  saves provenance beside its media and returns `provenancePath` for attachment.
- Use `tmp/media/` for generated or downloaded media.
- Use `tmp/qa/` for review evidence.
- Use `tmp/scratch/` for other temporary inputs.

Use Replicate when explicit user direction or a saved Project provider
preference selects it. Do not switch to it automatically from another provider.

Reuse Media Producer's effective model list when already loaded. Otherwise use
`renku generation models list --provider replicate --route-index <absolute-path-to-references/supported-routes.json> --json`
for this provider's bundled and personal discovery choices. Select the exact
`apiId`; an explicitly requested unlisted route can proceed without installation.
Copy it verbatim into the review document's `model` field and every generation
command. Never substitute a model or rewrite its namespace.

Find model advice by name under Media Producer's `references/model-guides/`.
Read relevant provider guidance: [reference inputs](references/adapters/reference-inputs.md).
Missing advice does not block a supported request; the selected schema and
provider documentation describe its current inputs.
Use `generation models show --provider replicate --model <apiId> --json` to get
`personalGuidePath`. Read it if present. Current bundled guidance supplies the
curated default; personal notes add advice and explicit user preferences take
priority. A personal discovery label never suppresses bundled guidance.
Prepare the selected request from its live/cached schema and optional advice.
Consult current provider documentation when necessary. Do not add a separate
capability check or mandatory transport/output compatibility audit.

Media Producer supplies the exact deliberately chosen local files. Do not query
or reinterpret Renku Project relationships. The supported-route index is
routing guidance only; run `renku generation schema show --provider replicate
--model <api_id> --json` for the selected Replicate model's current native fields
and constraints.

Use `owner/model` or the exact pinned `owner/model:version` recorded in the
index. Author the provider-native prediction input as `request`, using `$file`
markers with Media Producer's exact `reviewLabel` at exact native media fields.
Add `promptMention` only when the selected adapter establishes exact syntax.
Engines retrieves the selected model's
live input schema, uploads local files, submits, polls, retries eligible
failures, downloads outputs, and returns safe provenance.

Follow Media Producer's shared review routing for panel Submit/consume or
Preview/conversational confirmation, artifact review, and focused
attachment. Never call Replicate directly or persist provider URLs, tokens,
prediction state, or durable execution lifecycle records.

Renku estimates cost for reviews from cached provider prices. Do not write
prices into this Skill or the review document; a missing price
follows `model-researcher`'s price research.
