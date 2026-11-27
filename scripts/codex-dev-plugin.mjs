// The development copy of the Renku plugin in Codex, renku@renku-dev, built
// from this repository. Pure functions over `codex plugin list --json` and
// Codex's `config/read` answer, so they are tested without Codex. Used by
// codex-plugin.mjs.
import { LOCAL_SERVER, RENKU_CLOUD_SERVER } from './plugin-connection.mjs';

export const DEV_MARKETPLACE = 'renku-dev';
export const DEV_PLUGIN_ID = `renku@${DEV_MARKETPLACE}`;

/**
 * The Codex commands that copy the development plugin afresh: `codex plugin
 * add` on an installed plugin re-copies it and turns it on. Refuses while
 * another plugin named renku is installed, such as the released renku@renku:
 * both carry the same skills, and Codex would list every skill twice.
 */
export function devInstallCommands(installed) {
  const others = installed.filter((plugin) => plugin.name === 'renku' && plugin.pluginId !== DEV_PLUGIN_ID);
  if (others.length > 0) {
    throw new Error(`SKILLS_CODEX_PLUGIN001 ${others.map((plugin) => plugin.pluginId).join(', ')} is installed as well. Remove it with codex plugin remove before using ${DEV_PLUGIN_ID}.`);
  }
  return [['plugin', 'add', DEV_PLUGIN_ID]];
}

/** What is wrong after an install; empty when the development plugin is installed, on, and copied from `source`. */
export function devInstallProblems(installed, source) {
  const plugin = installed.find((entry) => entry.pluginId === DEV_PLUGIN_ID);
  if (!plugin) return [`${DEV_PLUGIN_ID} is not installed.`];
  const problems = [];
  if (!plugin.enabled) problems.push(`${DEV_PLUGIN_ID} is turned off.`);
  if (plugin.source?.path !== source) problems.push(`${DEV_PLUGIN_ID} is copied from ${plugin.source?.path}, not ${source}.`);
  return problems;
}

/**
 * The Codex settings that switch on both of the development plugin's
 * connections, for a developer who uses Renku on the computer and Renku
 * Cloud: only those not set yet, so a switch the developer set stays.
 * `plugins` is the `plugins` table of Codex's `config/read` answer.
 */
export function devConnectionSettings(plugins) {
  const servers = plugins?.[DEV_PLUGIN_ID]?.mcp_servers ?? {};
  return [LOCAL_SERVER, RENKU_CLOUD_SERVER]
    .filter((server) => typeof servers[server]?.enabled !== 'boolean')
    .map((server) => ({ keyPath: `plugins.${DEV_PLUGIN_ID}.mcp_servers.${server}.enabled`, value: true }));
}
