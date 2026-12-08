# The Renku Plugin For Codex And Claude Code

Renku has one plugin, `renku`. It carries this repository's skills and works
with Renku installed on the person's computer, with Renku Cloud at
`https://app.gorenku.com`, or with both in the same session. Nobody installs or
removes a plugin to switch between them (studio plan 0269, ADR 0145).

The plugin is installed in two AI apps, Codex and Claude Code. This document
covers what each app reads, the files in this repository, how the plugin is
built, installed, signed in and updated, and what has been tried.

## Words Used Here

| Word | Meaning |
|---|---|
| Plugin | A folder an AI app installs: the skills, a manifest, and the connection files. |
| Manifest | The plugin's `plugin.json`: its name, version and description, and where its skills and connection file are. |
| Connection | An MCP server the plugin names. The app starts it (`stdio`) or connects to it (`http`). |
| Connection file | A `*.mcp.json` file naming the plugin's connections. |
| Marketplace | A list file saying which plugins can be installed from a folder or Git repository. Both apps call it a marketplace. |
| Install id | `<plugin>@<marketplace>`, the name the install command takes: `renku@renku`. |
| Switch | Codex's per-plugin setting `[plugins."renku@renku".mcp_servers.<connection>] enabled`, which turns one connection on or off without turning off the plugin. |

## What Each App Reads

Each app reads these files only at fixed paths. A file under any other name is
never read.

| | Codex | Claude Code |
|---|---|---|
| Marketplace file | `<root>/.agents/plugins/marketplace.json` | `<root>/.claude-plugin/marketplace.json` |
| Manifest | `<plugin folder>/.codex-plugin/plugin.json` | `<plugin folder>/.claude-plugin/plugin.json` |
| Skills | The folder the manifest's `skills` names (`./skills/`) | `<plugin folder>/skills/`, found without being named |
| Connection file | The file the manifest's `mcpServers` names: `codex.mcp.json` | The file the manifest's `mcpServers` names: `claude.mcp.json` |
| Add a marketplace | `codex plugin marketplace add <folder, owner/repo[@ref] or Git URL>` | `claude plugin marketplace add <folder, owner/repo[#ref] or Git URL>` |
| Add a marketplace in the app | ChatGPT desktop app: Settings → Manage plugins, skills, and MCPs → Add → Add a marketplace. ChatGPT on the web cannot add one. | The Plugins page on claude.ai or in the Claude desktop app: Add → Add marketplace. A plugin added there is saved to the Claude account and reaches Cowork, the desktop app's Code tab and a terminal `claude` (as `renku@synced`). |
| Install a plugin | `codex plugin add renku@renku` | `claude plugin install renku@renku` (user scope by default) |
| Sign in to a connection | `codex mcp login renku-cloud`, or Authenticate in the ChatGPT app | `/mcp` in a session, or `claude mcp login plugin:renku:renku-cloud` |
| Remove a plugin | `codex plugin remove renku@renku` | `claude plugin uninstall renku@renku` |
| One name, two copies | Two plugins with the same skills both list them; only one Renku plugin is installed. | The same plugin name from two origins loads once: an installed marketplace copy wins over the account's synced copy. |

## What The Plugin Holds

| Part | Codex | Claude Code |
|---|---|---|
| Skills | every skill in `skills/` | the same |
| `renku-cloud` connection | `https://app.gorenku.com/mcp`, with the plugin version in `http_headers` | the same address, with `headersHelper: cat renku-plugin-version.json`; on a computer with Renku, left out of the folder Claude reads until `renku cloud sign-in` (see [Keeping Both Apps Quiet](#keeping-both-apps-quiet)) |
| `renku` connection | `renku studio mcp` on the computer, for the review panels, shipped with `"enabled": false` | none: Claude runs `renku` commands in the terminal and shows no panels |

The skills load whether or not the person signs in to Renku Cloud. Each
skill's **Where Renku Runs** section tells the agent where to work:

- Renku Cloud is available when the Renku Cloud tools (`renku_command`,
  `renku_upload`, `renku_download`, `renku_view`, `renku_guide`) are present.
  The computer is available when the `renku` command runs.
- With one place, the agent uses it and says nothing about the other: no note
  that it is not connected, no caveat about films kept there, no suggestion to
  sign in.
- With both, the agent first lists the films in each place
  (`project list --json`) and reads each place's current film
  (`project current --json`), before any other command, also when the person
  names a film. A film in one place is worked on there, and its commands never
  run in the other place. A film whose title or project name is in both places
  makes the agent say so and ask which one before it reads or changes
  anything. When no film is named, it shows both places' films, current ones
  marked, and asks which one.
- Renku Cloud's MCP instructions carry the same rule, so an agent that has
  opened no skill, for a quick question, still checks both places.
- The section ends with the plugin version the skills ship in ("These skills
  come from version X.Y.Z of the Renku plugin."), written by the release. In
  Claude's apps Renku Cloud gets no version header, because a claude.ai
  connector sends none, so the agent compares this version with the releases
  Renku Cloud names.
- When the person asks for Renku Cloud and its tools are missing, the agent
  runs `renku cloud sign-in` on a computer with Renku, or gives the app's
  Connect steps.
- While working on the computer, it doesn't bring up Renku Cloud unless asked.

## Keeping Both Apps Quiet

Codex starts every switched-on connection at each new thread. It warns about
one that can't start, or that nobody signed in to: "The renku-cloud MCP
server is not logged in. Run `codex mcp login renku-cloud`." (Codex source,
`codex-mcp` startup; checked on 2026-11-27.) So each Codex connection is
switched off wherever it would fail:

| This computer | `renku` (local panels) | `renku-cloud` |
|---|---|---|
| Renku Cloud only | off, as shipped | on, signed in |
| Renku only | on, switched by Renku's setup | off, switched by Renku's setup |
| Both | on | on, switched by `renku cloud sign-in` |
| Both, after `renku cloud sign-out` | on | off |

Renku's setup writes a switch only when it isn't set yet. It leaves
`renku-cloud` on when Codex already holds a Renku Cloud sign-in. It writes
through Codex's own `config/value/write` request to `codex app-server`, so
Codex edits its own `config.toml`. A running Codex picks up a changed switch
at its next new thread.

Claude has no per-connection switch a person's setup can write without editing
a Claude settings file, and an agent told that `renku-cloud` needs sign-in
brings it up on ordinary questions about films on the computer. Claude loads a
plugin added from a local folder in place, at every session start, so on a
computer with Renku installed the connection is kept out of the folder Claude
reads:

| This computer | `renku-cloud` in Renku's Claude folder |
|---|---|
| Renku only | left out by Renku's setup |
| Both | put in by `renku cloud sign-in`, or kept by setup when Claude reports it signed in |
| Both, after `renku cloud sign-out` | taken out |

Renku's setup builds that folder, `<install folder>/plugins/claude/renku`,
from its clean clone of `GoRenku/renku-plugin` in
`<install folder>/plugins/claude/source`. It is the published plugin, with the
same name, version and skills; the one difference is that the connection file
has no `renku-cloud` entry until `renku cloud sign-in`. `renku cloud sign-out`
takes the entry out again. A Claude session started after the change reads it.
Renku never edits a Claude settings file: Claude's settings change only
through Claude's own `claude plugin` and `claude mcp` commands.

A plugin added on the Plugins page of claude.ai or the Claude desktop app, with
no Renku on the computer, carries the connection as published, so Connect
works there.

## How People Install It

| Case | What they do |
|---|---|
| Renku on the computer | Install Renku. Its setup adds the marketplace `GoRenku/renku-plugin` to Codex and Renku's own folder to Claude Code, and installs `renku@renku` in both. Then it sets Codex's switches. Neither app mentions Renku Cloud. |
| Renku Cloud, Claude app | The Plugins page: Add → Add marketplace `GoRenku/renku-plugin`, then add Renku, then Connect on its Connectors tab. Once Renku is in Anthropic's directory, Discover finds it without the marketplace step. |
| Renku Cloud, ChatGPT app | Add the marketplace `GoRenku/renku-plugin`, install Renku, sign in when the app asks, start a new chat. |
| Adding Renku Cloud to a computer with Renku | `renku cloud sign-in`. It signs Renku in, switches `renku-cloud` on in Codex, puts the connection into Renku's Claude folder, and opens Codex's and Claude Code's Renku Cloud sign-in. Start a new session afterwards. |
| Terminal | `claude plugin marketplace add GoRenku/renku-plugin`, `claude plugin install renku@renku`, `claude mcp login plugin:renku:renku-cloud`; `codex plugin marketplace add GoRenku/renku-plugin`, `codex plugin add renku@renku`, `codex mcp login renku-cloud`. |

Renku's installer keeps its own clone of `GoRenku/renku-plugin` for Claude
(studio ADR 0110), builds the folder Claude reads from it, and adds the GitHub
marketplace for Codex. `renku update` and `renku update skills` refresh all
of them. When Claude already has the marketplace `renku` from
`GoRenku/renku-plugin` on GitHub, because the person added Renku Cloud first,
setup replaces it with Renku's folder and keeps Renku Cloud in when Claude
reports it signed in.

## Files In This Repository

```text
.codex-plugin/plugin.json          the manifest for Codex: skills ./skills/, connection ./codex.mcp.json (built)
.claude-plugin/plugin.json         the manifest for Claude Code: connection ./claude.mcp.json (built)
cloud.mcp.json                     the Renku Cloud connection the build starts from: renku-cloud, https://app.gorenku.com/mcp
local.mcp.json                     the local panel connection for Codex: renku, `renku studio mcp`, switched off
cloud-plugin-required-release.json the oldest release that still works with Renku Cloud, or null
skills/                            the skills
scripts/build-plugin.mjs           builds the plugin into dist/
scripts/plugin-connection.mjs      the built connection files, each with the plugin version
scripts/codex-plugin.mjs           pnpm codex:dev and codex:watch, for trying the plugin in Codex
scripts/release/plugin-mirror.mjs        publishes the built plugin to GoRenku/renku-plugin
scripts/release/plugin-mirror-files.mjs  that repository's generated README, commit message and push refspecs
.env.example                       the release's setting: RENKU_PLUGIN_DEPLOY_KEY
```

This repository is the source, not a marketplace: the apps install the built
plugin from `GoRenku/renku-plugin`.

## How The Plugin Is Built

`pnpm build:plugin` deletes and rebuilds `dist/renku-marketplace/`:

```text
dist/renku-marketplace/
  .agents/plugins/marketplace.json   Codex marketplace "renku": plugin renku in ./renku
  .claude-plugin/marketplace.json    Claude marketplace "renku": plugin renku in ./renku
  renku/
    .codex-plugin/plugin.json
    .claude-plugin/plugin.json
    claude.mcp.json                  renku-cloud, the same in every release (see below)
    codex.mcp.json                   renku-cloud with the plugin version, and renku switched off
    renku-plugin-version.json        the plugin version, as the header Claude Code sends
    LICENSE
    skills/                          the files under skills/ that git tracks
```

- Every request to Renku Cloud says which plugin version sent it, in
  `Renku-Plugin-Version`. Neither version field is part of the key each app
  saves its sign-in under, so a release keeps the person signed in.
  `claude.mcp.json` stays the same in every release, because claude.ai records
  a notice for each release whose MCP settings change.
- `claude plugin validate --strict` passes on the built plugin and its
  marketplace.
- `--marketplace <name>` builds the same plugin under another marketplace
  name, for development.

## Trying It In Codex

`pnpm codex:dev` builds the plugin as `renku@renku-dev` in
`dist/renku-dev-marketplace/`, copies it into Codex and switches on both
connections that aren't set yet. `pnpm codex:watch` refreshes it whenever a
plugin file changes. Both refuse while another plugin named `renku` is
installed, because Codex would list every skill twice. Start a new Codex chat
after a refresh.

## Versions And Updates

`pnpm release` sets one version in both manifests. Claude Code only loads
updated plugin files when the manifest version changes.

| Install | How it gets a release | To get it now |
|---|---|---|
| Renku's setup (Codex and Claude Code) | `renku update` or `renku update skills` | the same |
| Claude account (the Plugins page) | When the account's copy of the marketplace re-syncs, which so far has needed **Check for updates**. Once Renku is in Anthropic's directory, new versions reach accounts by themselves. The desktop app checks for plugin updates only on its full sync, so an update can take up to about 80 minutes to arrive. | Plugins → Add → Manage marketplaces → **⋯** on `renku-plugin` → **Check for updates**, then a new session. |
| Codex (the ChatGPT app or `codex`) | When Codex's app-server starts, it refreshes every Git marketplace without a pinned ref and reinstalls the plugins installed from it. The ChatGPT app keeps that server running while it is open, often for days. | Quit the ChatGPT app completely and reopen it, then a new chat; or `codex plugin marketplace upgrade renku`. |

### Renku Cloud Tells The Agent

Renku Cloud reads the plugin's version from each session and puts a notice at
the start of the instructions it sends the agent, with both update paths:
`renku update skills` when Renku is on the computer, otherwise the app's steps
above.

- **A newer plugin is out:** the agent mentions it once.
- **The plugin is older than the required release:** the agent says Renku may
  fail or give wrong results until the person updates, and asks whether to go
  on before any Renku work.
- **No version arrived:** a sentence asks the agent to give the steps once.

Renku Cloud learns the latest and the required release from the skills it is
deployed with, so deploy Renku Cloud after each release.

**Required releases.** `cloud-plugin-required-release.json` names the oldest
release that still works with the Renku Cloud running now. Only the release
writes it: `pnpm release:minor -- --required` writes the new tag into it.

## Publishing

`GoRenku/renku-plugin` is a public, generated repository. Its `main` holds
exactly what `pnpm build:plugin` makes, plus a generated `README.md` and the
`LICENSE`.

- **The maintainer edits only this repository** and runs `pnpm release`.
- **`pnpm release` updates it.** `scripts/release/publish.mjs` pushes `main`,
  the tag and the GitHub Release. Then `scripts/release/plugin-mirror.mjs`
  builds the plugin and pushes it as one commit, `Renku Skills vX.Y.Z`, tagged
  `vX.Y.Z`, never forced. The same tag with other files is refused
  (`SKILLS_RELEASE022`), and so is a repository changed outside the release
  (`SKILLS_RELEASE023`).
- **Only the release can.** Two rulesets on the repository refuse creating,
  updating, deleting and force-pushing branches and tags, except from its
  deploy key.
- **The key.** This repository's git-ignored `.env` names the deploy key's
  private key file in `RENKU_PLUGIN_DEPLOY_KEY` (see `.env.example`).

## What Has Been Tried

On 2026-11-15, with `codex-cli 0.167.0` and Claude Code 2.1.317, in throwaway
profiles (`CODEX_HOME` and `CLAUDE_CONFIG_DIR` set to empty folders), with
`dist/renku-cloud-marketplace` added as a folder marketplace:

- **Codex:** marketplace `renku-cloud` added; `renku-cloud@renku-cloud`
  installed into `plugins/cache/renku-cloud/renku-cloud/0.1.0`;
  `codex mcp list` showed `renku` at `https://app.gorenku.com/mcp`, status
  `Not logged in`.
- **Claude Code:** marketplace `renku-cloud` added in user settings;
  `renku-cloud@renku-cloud` installed at user scope and enabled;
  `claude mcp list` showed `plugin:renku-cloud:renku` at
  `https://app.gorenku.com/mcp` (HTTP), `Needs authentication`.

On 2026-11-18, on Windows 11 in the Claude desktop app, the marketplace
`GoRenku/renku-cloud-plugin` was added from the app, with no terminal, and
`renku-cloud@renku-cloud` 0.2.0 installed from GitHub through Claude's own
download; studio ADR 0110's Windows download failure did not happen. The
connection stayed `needs_auth` because nobody had signed in. Without the
`renku_` tools, the 0.2.0 skills used an older local Renku installed on that
computer. The skills' Renku Cloud sections now stop and ask for the sign-in
instead.

On 2026-11-19, after v0.4.0 was published, the Windows PC's Claude desktop app
and ChatGPT app (with the marketplace added from inside the app) both kept
their older version and showed no update. The ChatGPT app could uninstall the
plugin but offered no way to remove or refresh the marketplace, and ChatGPT on
the web had no way to add one. A read-only check on that PC found:

- **Claude:** only the Code-tab copy, `renku-cloud@renku-cloud` 0.3.1, with
  its marketplace copy last refreshed on 2026-11-18 17:02 UTC and no
  `autoUpdate`. No account copy: the desktop app had no `rpm` folder.
- **Codex:** the marketplace without a pinned ref, its snapshot at 0.3.2, and
  the ChatGPT app's app-server running since 2026-11-18 18:50, when 0.3.2 was
  the newest release. The plugin itself was no longer installed.

The Claude account, checked on claude.ai the same day:

- It had the marketplace, as `renku-cloud-plugin`, at "Synced commit:
  f6a6190" (v0.3.0), with Sync automatically off. It had no Renku Cloud
  plugin: Renku cloud's page offered **Add**. Renku Cloud had been added in
  the Windows desktop app's Plugins page, which installed it into Claude Code
  on that PC only; the Plugins list showed that copy as **Installed locally**.
  Everything below was done on claude.ai in a browser.
- **Check for updates** moved the synced commit to `ccafed7` (v0.4.0) in about
  15 seconds, and the plugin's page then said v0.4.0.
- **Sync automatically**, turned on, was still on after a reload.
- **Add** put Renku Cloud 0.4.0 on the account. The desktop apps downloaded
  it at their next sync: the Windows PC's about 4 minutes later, into
  `%APPDATA%\Claude\rpm\<organization>\<account>\plugin_01RyMhWT1guL7Qp1PgnCYwzD\`,
  and the Mac's 7 minutes later, into
  `local-agent-mode-sessions/<account>/<organization>/rpm/plugin_01RyMhWT1guL7Qp1PgnCYwzD/`.
- A Code-tab session started after that loaded its `renku-cloud` skills from
  that account copy (0.4.0), one set of them, although
  `renku-cloud@renku-cloud` 0.2.0 was still installed and enabled. The desktop
  log showed `2 plugin(s) go to Claude Code over stdin` for that session and
  `1` for every earlier one.

Two more releases the same day:

- **v0.4.1** (14:18 CET): Check for updates on claude.ai brought it to the
  account. The Mac's desktop app ran a sync six seconds after the release and
  kept 0.4.0; its quick syncs log "kept 1 user-installed plugin(s) without
  checking them for updates", and only a full sync checks. Its next full
  sync, at 15:26, logged "Refreshed 1 stale user-installed plugin(s)
  (remote_newer)" and brought 0.4.1 in, 68 minutes after Check for updates.
- **v0.4.2** (14:31 CET): with Sync automatically on, the account was still at
  v0.4.1 (`ff24d00`) five minutes later. On the Windows PC, quitting the
  ChatGPT app and reopening it at 14:32 started new Codex server processes,
  which refreshed the marketplace to 0.4.2; Renku Cloud 0.4.2 was then
  installed in Codex.

On macOS, the same day:

- **Codex starts by refreshing.** In a throwaway profile
  (`codex-cli 0.169.0-alpha.11.1`), `renku-cloud@renku-cloud` was installed
  from the marketplace pinned to `v0.3.2`, then the pin was removed from
  `config.toml`. Starting `codex app-server` replaced the installed 0.3.2 with
  0.4.0 with no command. The ChatGPT app's own app-server
  (`codex app-server --listen unix:// --managed-daemon`) had been running
  since 2026-11-18 05:20, and the VS Code extension's since October.
- **`codex plugin marketplace upgrade renku-cloud`** alone replaced the
  installed plugin. An app-server already running answered `skills/list` with
  the new version straight after, without a restart.
- **Claude Code commands work inside a session.** In a throwaway
  `CLAUDE_CONFIG_DIR`, run from a Claude Code session through
  `$CLAUDE_CODE_EXECPATH`: `claude plugin marketplace update renku-cloud` and
  `claude plugin update renku-cloud@renku-cloud` moved 0.3.2 to 0.4.0, with
  `Restart to apply changes.`
- **This Mac's own Claude Code** had `renku-cloud@renku-cloud` 0.2.0 installed,
  its marketplace copy at 0.3.0, and no synced `renku-cloud`.

On 2026-11-19, on macOS, which connection fields keep the sign-in across a
release (studio plan 0267). Each case ran in empty throwaway profiles, with
the desktop app's Claude Code 2.1.326 and the ChatGPT app's `codex`
0.169.0-alpha.11.1, against a local fake Renku Cloud with OAuth that logged
every request: install 0.4.0, sign in, release 0.4.1, update, check the sign-in.

| What changes each release | Claude Code | Codex |
|---|---|---|
| Nothing (version only) | still signed in | still signed in |
| a fixed `headers` value | asks for a new sign-in | ignores `headers`; never sent |
| the address (`/mcp?plugin=0.4.1`) | asks for a new sign-in | asks for a new sign-in |
| `http_headers` | ignored | sent with the old token |
| `headersHelper: echo '{…}'` | sent with the old token | ignored |
| both `http_headers` and `headersHelper` | sent with the old token | sent with the old token |
| `headersHelper` printing bad output | connects, without the header | — |

Codex files its saved sign-in under the server name and a hash of the address
with empty headers. Claude Code's docs say folder trust gates `headersHelper`
only for servers in a project's `.mcp.json` or at local scope, so a plugin's
helper runs in any folder; account plugins load through the same plugin
loader. On Windows, Claude Code runs commands in Git Bash, or in PowerShell
without it, and the single-quoted `echo` prints the same JSON in both.

On 2026-11-20, after v0.5.0 and the Renku Cloud deploy that reads the header:

- **The built plugin, against the fake server.** In throwaway profiles, the
  plugin `pnpm build:cloud-plugin` made, installed at 0.5.0, signed in, then
  rebuilt at 0.5.1 and updated: Claude Code and the ChatGPT app's `codex`
  (0.171.0-alpha.13) both sent `Renku-Plugin-Version: 0.5.1` with the old
  token, and neither asked for a new sign-in.
- **Against Renku Cloud, with this Mac's own sign-in.** This Mac's Code-tab
  sessions take `renku-cloud` from the Claude account (the desktop app's copy
  under `local-agent-mode-sessions/<account>/<organization>/rpm/`, then
  0.4.1); `claude plugin list` lists no `renku-cloud`. `claude -p` with
  `--plugin-dir` on that copy connected with the existing sign-in, and the
  instructions began with the no-version sentence ("The latest is 0.5.0.").
  With `--plugin-dir` on the built 0.5.0 plugin, the same sign-in worked, the
  instructions had no notice, and `renku_command` answered. `wrangler tail`
  showed `pluginVersion: null` then `"0.5.0"`, `aiApp: "other"`.
- **The account's marketplace had not synced by itself.** With Sync
  automatically on since 2026-11-19, claude.ai still showed synced commit
  `ff24d00` (v0.4.1), missing v0.4.2 and v0.5.0. **Check for updates** moved it
  to `e92d565` (v0.5.0) in about 3 seconds, with "1 notice": the sync record
  says `exec_surface_changed`, "Executable files or settings in this version
  (such as scripts, hooks, MCP servers, or the sites it declares it calls)
  differ from the version org members were using before this sync. This
  version was not held for approval." The new `headersHelper` is such a
  change, and since it holds the version, every release changes it.
- **The account copy.** The Mac's desktop app downloaded 0.5.0 into its
  account copy 24 minutes after Check for updates, with both version fields.
  `claude -p --plugin-dir` on that copy connected with the existing sign-in;
  `wrangler tail` showed `pluginVersion: "0.5.0"`, `notice: "none"`, and
  `renku_command` answered.

On 2026-11-21, a Claude Code connection that stays the same in every release
(studio plan 0268), against the fake server in throwaway profiles:

- `headersHelper: cat renku-plugin-version.json`, with the version file in the
  plugin's folder: Claude Code sent 0.4.0, then 0.4.1 after the update, with
  the old token, from an installed plugin and from `--plugin-dir` with the
  session started in another folder. The helper runs in the plugin's folder.
- The built plugin with `claude.mcp.json` and `codex.mcp.json`: installed at
  0.5.0, signed in, rebuilt at 0.5.1 and updated. Claude Code and the ChatGPT
  app's `codex` 0.171.0-alpha.13 both sent 0.5.1 with the old token; each
  signed in once.
- Codex has its own `http_headers_helper`, but its error text says it is
  "only supported for local MCP servers" (not tried), so Codex keeps
  `http_headers`.

On 2026-11-27, one plugin with a switched-off local connection (studio plan
0269), in throwaway `CODEX_HOME` profiles with the ChatGPT app's own Codex
server (`codex-cli 0.172.0`) and its bundled CLI (0.171.0-alpha.13.2):

- A plugin connection shipped with `"enabled": false` stayed off. The
  per-plugin switch turned it on, from `~/.codex/config.toml` or from a
  trusted folder's `.codex/config.toml` (there only in that folder).
- A new thread on the shipped plugin started only the Renku Cloud connection,
  which failed with "The demo-cloud MCP server is not logged in. Run `codex mcp
  login demo-cloud`."
- `config/value/write` to `codex app-server`, with keyPath
  `plugins.<plugin>@<marketplace>.mcp_servers.<server>.enabled`, wrote both
  tables. Another process wrote them while a first `codex app-server` kept
  running; that server's next thread started `renku studio mcp` ("ready") and
  not Renku Cloud.
- The built `renku@renku` installed from `dist/renku-marketplace`: Codex listed
  `renku` off and `renku-cloud` on and not logged in. Claude Code listed
  `plugin:renku:renku-cloud` as needing authentication. `claude plugin
  validate --strict` passed on the plugin and its marketplace.
- A terminal `claude mcp list` showed the desktop app's Renku Cloud sign-in
  as connected, so the terminal and the desktop Code tab share one sign-in
  store.

Earlier, on 2026-08-10 (studio `docs/operations/distribution-and-release.md`),
a throwaway Codex profile added `GoRenku/studio-skills --ref main` and
installed `renku@renku`.

Not tried yet:

- finishing the sign-in to `https://app.gorenku.com` from each app;
- whether Sync automatically brings in a release later than five minutes;
- a new Code-tab session on Windows loading the account copy;
- whether quitting the ChatGPT app on macOS restarts its Codex server, which
  runs there as a separate background service
  (`codex app-server --managed-daemon`).
