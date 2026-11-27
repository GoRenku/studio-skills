// The Renku plugin's built connection files, one per AI app, from the source
// cloud.mcp.json (Renku Cloud) and local.mcp.json (Renku on the computer).
//
// - Claude Code reads claude.mcp.json: Renku Cloud only. Its headersHelper is
//   the same command in every release: it prints renku-plugin-version.json,
//   which the build writes beside it (Claude Code runs a plugin's
//   headersHelper in the plugin's folder). claude.ai records a notice for each
//   release whose MCP settings change, so this file must not change between
//   releases. Claude runs Renku on the computer through the `renku` command,
//   so it needs no local connection.
// - Codex reads codex.mcp.json: Renku Cloud with the version in http_headers,
//   and the local connection for the review panels, shipped switched off.
//   Renku's setup switches the local connection on, so a computer without
//   Renku never starts a `renku` command that isn't there.
//
// Neither version field changes the address or the saved sign-in, so a new
// release keeps the person signed in. Pure, so it is tested without a build.
import { parseSemver } from './release/release-contract.mjs';

export const PLUGIN_VERSION_HEADER = 'Renku-Plugin-Version';
export const CLAUDE_CONNECTION_FILE = 'claude.mcp.json';
export const CODEX_CONNECTION_FILE = 'codex.mcp.json';
export const PLUGIN_VERSION_FILE = 'renku-plugin-version.json';
export const RENKU_CLOUD_SERVER = 'renku-cloud';
export const LOCAL_SERVER = 'renku';

/**
 * Each built connection file for `version`, by its name in the plugin folder,
 * from the parsed source files cloud.mcp.json and local.mcp.json.
 */
export function pluginConnectionFiles({ cloud, local }, version) {
  parseSemver(version);
  const cloudServer = cloud?.mcpServers?.[RENKU_CLOUD_SERVER];
  if (!cloudServer || cloudServer.type !== 'http' || typeof cloudServer.url !== 'string') {
    throw new Error(`SKILLS_PLUGIN001 cloud.mcp.json has no http server named ${RENKU_CLOUD_SERVER}.`);
  }
  const localServer = local?.mcpServers?.[LOCAL_SERVER];
  if (!localServer || localServer.type !== 'stdio' || localServer.command !== 'renku' || localServer.enabled !== false) {
    throw new Error(`SKILLS_PLUGIN002 local.mcp.json has no stdio server named ${LOCAL_SERVER} that runs renku and is switched off ("enabled": false).`);
  }
  const header = { [PLUGIN_VERSION_HEADER]: version };
  return {
    [CLAUDE_CONNECTION_FILE]: { mcpServers: { [RENKU_CLOUD_SERVER]: { ...cloudServer, headersHelper: `cat ${PLUGIN_VERSION_FILE}` } } },
    [CODEX_CONNECTION_FILE]: { mcpServers: { [RENKU_CLOUD_SERVER]: { ...cloudServer, http_headers: header }, [LOCAL_SERVER]: localServer } },
    [PLUGIN_VERSION_FILE]: header,
  };
}
