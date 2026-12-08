---
name: previs-staging
description: Stage and iteratively direct a Previs Shot Plan in Renku Studio's 3D Staging view, with blocky stand-ins on a rough Location set, positions, walks, poses, looks, cameras, camera moves, cuts and dialogue timing, then record it as a Previs revision. Use for any new previs unless the user asks for Blender by name, and for every revision of a plan that already has a staging.
---

# Previs Staging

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

In Renku Cloud this section applies.

- Run the `renku ...` commands a step needs as one `renku_command` batch:
  `{"commands": [{"args": ["shot-plan", "staging", "show", "--shot-plan", "<id>", "--json"]}], "onFailure": "stop"}`.
  There is no shell, so no pipes, redirects or `$(...)`. A command that needs
  an id from an earlier answer goes in a second batch.
- Your workbench is on your computer: the documents you write, saved answers
  and notes. Send a document a command reads in that command's `files`, keyed
  by the `tmp/` path the command names.
- An answer over 100,000 characters, or any answer when `saveAnswers` is true,
  comes back as a download link. Fetch it with `curl` and read it with jq,
  sed or a script on your computer.
- Files go up in one `renku_upload` call; use the path each upload reports.
  Library files come down in one `renku_download` call. Read this skill's own
  files from the installed plugin.

For staging:

- Read a document with `show` in one batch, change the JSON on your computer,
  then write the whole document back with `--expected-version` in the next.
- `shot-plan staging record` prints a `recorderUrl` and keeps waiting. Give
  the person that link to open in their own browser, which records the
  staging and saves the revision. When `renku_command` hands back a run id,
  pass it back until the command prints the new revision.
  `CLI_STAGING_CHROME_MISSING` does not apply in the cloud.
- Read the newest revision with
  `shot-plan previs show --shot-plan <id> --revision latest --json`, or pass
  its exact revision id to `--revision`.
- Download the video with `renku_download` and extract event frames with
  ffmpeg on your computer. Download selected dialogue audio to hear the
  speaker and where a line starts.
- Look at sheets and hero images with `renku_view`, or download the originals
  to judge geography and heights at full size.
- Upload a reference image before `shot-plan reference import` and pass the
  uploaded path as `--source`.

Stage a Scene as a 3D previs the director can watch, adjust by hand in Studio's
Staging tab and keep directing through you. Everything you change is a whole,
Core-validated JSON document written with `renku`; there is no per-plan code.
The director sees your writes live in an open Staging tab, and you see theirs on
your next `show`.

1. Read `references/directing-workflow.md`. Resolve the exact Project, Scene and
   plan, read current story context and inspect the relevant sheet visuals.
2. Make sure the shared pieces exist: the Location's set layout and a stand-in
   for each Cast Member and Prop in the shot. Read
   `references/sets-and-stand-ins.md`. They are shared by every scene that uses
   them, so extend or correct them; never fork a copy for one plan.
3. Create a new `previs` Shot Plan and write its staging. Read
   `references/staging-documents.md` for coordinates, marks, cameras, cuts,
   extra coverage, lines and every command. A plan that already has Blender
   revisions stays with `blender-shot-planner`; stage the scene in a new plan
   instead.
4. Record a revision with `renku shot-plan staging record`, inspect event
   frames, and iterate with the director. One recording saves the edit video
   and a video of each camera run with extra coverage. Read
   `references/recording-and-handoff.md`.
5. For an AI video, hand `media-producer` the reviewed revision id and the
   name of the video the director chose (the edit or a coverage video); it
   continues as for a Blender previs.

Every write carries the version you read (`--expected-version`). A version
conflict means the director or another session changed the document: read it
again, apply your change to the new version and write again. Never overwrite
their edits from an old copy.

Keep creative interpretation in the director/agent loop. Studio validates the
document's structure and references, never the meaning of cue notes, lines or
the description.

## Efficient Command Use

Use `--project <project-name>` on every staging, set layout, stand-in and Shot
Plan command. Print each contract once with its `schema` command when you need
it, then reuse it. Read with `show`, change the JSON, write the whole document.
A write report already contains the resolved result, so do not read it back.
Do not discover syntax by attempting mutations. `CLI026` means the mutation
succeeded: report the notification warning without replaying the mutation.

## Project Workspace

Keep temporary files out of the Project root: staging, set layout and stand-in
documents you write in `tmp/operations/previs/`, extracted frames and other
intermediates in `tmp/media/`, review evidence in `tmp/qa/`, and other scratch
inputs in `tmp/scratch/`. Generation working evidence uses
`tmp/operations/media-generation/`. A staging plan keeps no files in its
`previs/source/` folder: Core stores the staging in the Project database and
each recorded revision keeps its own copy under `previs/revisions/`.
