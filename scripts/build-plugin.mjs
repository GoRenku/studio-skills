#!/usr/bin/env node
// Assembles the installable Renku plugin: one plugin for Renku on the
// computer, Renku Cloud, or both. Output: dist/<marketplace>-marketplace/ with
// Codex and Claude Code marketplace files and the plugin in renku/. Committed
// skill files only. The built connection files carry the plugin version (see
// plugin-connection.mjs).
//
//   build-plugin.mjs                         marketplace "renku", for releases
//   build-plugin.mjs --marketplace renku-dev  a development copy (pnpm codex:dev)
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pluginConnectionFiles } from './plugin-connection.mjs';
import { readPluginVersion } from './release/release-contract.mjs';

export const PLUGIN_NAME = 'renku';
export const RELEASE_MARKETPLACE = 'renku';

const repositoryRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** The folder build-plugin.mjs writes for `marketplace`. */
export function builtMarketplaceFolder(marketplace = RELEASE_MARKETPLACE) {
  return path.join(repositoryRoot, 'dist', `${marketplace}-marketplace`);
}

function readMarketplaceName(args) {
  const index = args.indexOf('--marketplace');
  if (index < 0) return RELEASE_MARKETPLACE;
  const name = args[index + 1];
  if (!name || !/^[a-z][a-z0-9-]*$/.test(name)) {
    throw new Error('SKILLS_PLUGIN003 Usage: build-plugin.mjs [--marketplace <lowercase-name>]');
  }
  return name;
}

function build(marketplace) {
  const output = builtMarketplaceFolder(marketplace);
  const plugin = path.join(output, PLUGIN_NAME);
  const readSource = (file) => JSON.parse(readFileSync(path.join(repositoryRoot, file), 'utf8'));
  const copy = (from, to) => {
    const target = path.join(plugin, to);
    mkdirSync(path.dirname(target), { recursive: true });
    cpSync(path.join(repositoryRoot, from), target);
  };

  rmSync(output, { recursive: true, force: true });
  mkdirSync(plugin, { recursive: true });
  copy('.codex-plugin/plugin.json', '.codex-plugin/plugin.json');
  copy('.claude-plugin/plugin.json', '.claude-plugin/plugin.json');
  const connectionFiles = pluginConnectionFiles({ cloud: readSource('cloud.mcp.json'), local: readSource('local.mcp.json') }, readPluginVersion(repositoryRoot));
  for (const [name, contents] of Object.entries(connectionFiles)) {
    writeJson(path.join(plugin, name), contents);
  }
  copy('LICENSE', 'LICENSE');
  for (const file of execFileSync('git', ['-C', repositoryRoot, 'ls-files', 'skills'], { encoding: 'utf8' }).split('\n').filter(Boolean)) {
    copy(file, file);
  }

  writeJson(path.join(output, '.claude-plugin', 'marketplace.json'), {
    name: marketplace,
    description: 'Renku, one plugin for Renku on your computer, Renku Cloud, or both.',
    owner: { name: 'Kerem Karatal' },
    plugins: [{ name: PLUGIN_NAME, source: `./${PLUGIN_NAME}`, description: 'Renku filmmaking skills, with Renku on your computer, in Renku Cloud, or both.' }],
  });
  writeJson(path.join(output, '.agents', 'plugins', 'marketplace.json'), {
    name: marketplace,
    interface: { displayName: 'Renku' },
    plugins: [{ name: PLUGIN_NAME, source: { source: 'local', path: `./${PLUGIN_NAME}` }, policy: { installation: 'AVAILABLE', authentication: 'ON_USE' }, category: 'Video / Media' }],
  });
  return output;
}

function writeJson(file, value) {
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.stdout.write(`${build(readMarketplaceName(process.argv.slice(2)))}\n`);
}
