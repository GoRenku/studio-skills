// The Renku plugin as a Renku Cloud eval uses it: built once by
// scripts/build-plugin.mjs (`pnpm build:plugin`), then copied for each eval
// with its Renku Cloud server's address replaced by the launcher's.
import { execFileSync } from 'node:child_process';
import { cp, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { CLAUDE_CONNECTION_FILE, CODEX_CONNECTION_FILE, RENKU_CLOUD_SERVER } from '../plugin-connection.mjs';

/** Builds the plugin from the committed skill files and returns its folder. */
export function buildCloudPlugin(repositoryRoot) {
  const marketplace = execFileSync(process.execPath, [path.join(repositoryRoot, 'scripts', 'build-plugin.mjs')], { encoding: 'utf8' }).trim();
  return path.join(marketplace, 'renku');
}

/** Copies the built plugin to `target` with its Renku Cloud server at `mcpUrl`, in both apps' connection files. */
export async function copyCloudPlugin(builtPlugin, target, mcpUrl) {
  await cp(builtPlugin, target, { recursive: true });
  for (const name of [CLAUDE_CONNECTION_FILE, CODEX_CONNECTION_FILE]) {
    const configFile = path.join(target, name);
    await writeFile(configFile, `${JSON.stringify(withRenkuAddress(JSON.parse(await readFile(configFile, 'utf8')), mcpUrl), null, 2)}\n`);
  }
  return target;
}

/** The plugin's MCP settings with the Renku Cloud server's address replaced. */
export function withRenkuAddress(config, mcpUrl) {
  const server = config?.mcpServers?.[RENKU_CLOUD_SERVER];
  if (!server || server.type !== 'http') {
    throw new Error(`SKILLS_CLOUD_EVAL030 The plugin's connection file has no http server named ${RENKU_CLOUD_SERVER}.`);
  }
  return { ...config, mcpServers: { ...config.mcpServers, [RENKU_CLOUD_SERVER]: { ...server, url: mcpUrl } } };
}
