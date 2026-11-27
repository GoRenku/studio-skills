// The text and refspecs the release writes into GoRenku/renku-plugin, the
// generated repository that holds the built Renku plugin. Pure functions only.
import { parseReleaseTag } from './release-contract.mjs';

export const PLUGIN_MIRROR_REPOSITORY = 'GoRenku/renku-plugin';
export const PLUGIN_SOURCE_REPOSITORY = 'GoRenku/studio-skills';

/** The mirror's README: generated, what it is, and how to install and update the plugin from it. */
export function mirrorReadme({ version, sourceCommit }) {
  assertCommit(sourceCommit);
  return `# Renku plugin

> **Generated. Do not edit.** The Renku Skills release makes this repository from
> [${PLUGIN_SOURCE_REPOSITORY}](https://github.com/${PLUGIN_SOURCE_REPOSITORY})
> v${version} (commit \`${sourceCommit}\`). Every release replaces its contents,
> and GitHub refuses changes from anything but the release. Make skill changes in
> ${PLUGIN_SOURCE_REPOSITORY}.

Renku's filmmaking skills for Claude and Codex. One plugin works with Renku on
your computer, with Renku Cloud at https://app.gorenku.com, or with both: the
agent works wherever the film you pick lives. Renku Cloud is invite only: sign
in with the email address your invitation was sent to.

## Install

**Renku on your computer:** install Renku from https://gorenku.com. Its setup
adds this plugin to Claude and Codex for you. To add Renku Cloud later, run
\`renku cloud sign-in\`.

**Claude:** on the Plugins page of claude.ai or the Claude desktop app, select
**Add** → **Add marketplace** and enter \`${PLUGIN_MIRROR_REPOSITORY}\`. Then
search \`renku\`, open **Renku**, and select **Add**. For Renku Cloud, open its
**Connectors** tab, select **Connect** for \`renku-cloud\` and sign in. Start a
new session.

**ChatGPT (Codex):** use the ChatGPT desktop app; ChatGPT on the web can't add
a marketplace. Settings → Manage plugins, skills, and MCPs → Add → Add a
marketplace, with Source \`${PLUGIN_MIRROR_REPOSITORY}\` and the Git ref left
empty. Install Renku and sign in to Renku Cloud when the app asks. Start a new
chat.

**Terminal** (the last line of each is for Renku Cloud):

\`\`\`bash
claude plugin marketplace add ${PLUGIN_MIRROR_REPOSITORY}
claude plugin install renku@renku
claude mcp login plugin:renku:renku-cloud
\`\`\`

\`\`\`bash
codex plugin marketplace add ${PLUGIN_MIRROR_REPOSITORY}
codex plugin add renku@renku
codex mcp login renku-cloud
\`\`\`

## Update

With Renku on your computer, run \`renku update skills\`. Otherwise your app
keeps its own copy of this repository and shows a new version after it
refreshes that copy. Your agent tells you when a newer version is out, and says
so plainly when Renku Cloud needs a newer one to work correctly.

**Claude:** on the Plugins page, **Add** → **Manage marketplaces** → **⋯** on
\`renku-plugin\` → **Check for updates**. The desktop app can take up to about
an hour and a half to download it; then start a new session.

**ChatGPT (Codex):** Codex looks for a new version when it starts, and the
ChatGPT app keeps it running while the app is open, often for days. Quit the
ChatGPT app completely (closing its window isn't enough) and open it again,
then start a new chat. With \`codex\` in your terminal,
\`codex plugin marketplace upgrade renku\` does the same.

More: https://gorenku.com/renku-plugins/
`;
}

/** The message of the mirror commit for one release. */
export function mirrorCommitMessage({ version, sourceCommit }) {
  assertCommit(sourceCommit);
  return `Renku Skills v${version}\n\nGenerated from ${PLUGIN_SOURCE_REPOSITORY} at ${sourceCommit}.\n`;
}

/** The message of the mirror's annotated release tag. */
export function mirrorTagMessage(version) {
  return `Renku Skills v${version}`;
}

/**
 * Who GitHub says an SSH key signed in as, from its "Hi <name>! You've successfully
 * authenticated" answer: a user's login, or "<owner>/<repo>" for a deploy key.
 */
export function githubSignedInName(sshAnswer) {
  return /Hi ([^!\s]+)! You've successfully authenticated/.exec(sshAnswer)?.[1] ?? null;
}

/** What one mirror push sends: its main branch and the release tag. Never forced. */
export function mirrorPushRefspecs(tag) {
  parseReleaseTag(tag);
  return ['HEAD:refs/heads/main', `refs/tags/${tag}:refs/tags/${tag}`];
}

function assertCommit(commit) {
  if (!/^[0-9a-f]{40}$/.test(commit)) {
    throw new Error(`SKILLS_RELEASE016 Invalid release commit: ${commit}`);
  }
}
