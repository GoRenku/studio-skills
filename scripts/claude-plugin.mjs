#!/usr/bin/env node
// Development commands for trying this repository's Renku plugin in Claude
// Code, as renku@renku-dev. Claude Code reads a plugin from a local-folder
// marketplace in place, so a rebuild is all a change needs: run
// /reload-plugins in the session (or start a new one) to load it. Only Claude
// Code's public `claude plugin` commands are used.
//
//   dev    build the plugin, register the renku-dev marketplace, and install
//          and turn on renku@renku-dev
//   watch  rebuild it whenever a plugin file changes
import { execFileSync, spawnSync } from 'node:child_process';
import { readdirSync, statSync, watch } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DEV_MARKETPLACE = 'renku-dev';
const DEV_PLUGIN_ID = `renku@${DEV_MARKETPLACE}`;
const repositoryRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const devMarketplace = path.join(repositoryRoot, 'dist', `${DEV_MARKETPLACE}-marketplace`);
const WATCHED_FOLDERS = ['skills', '.claude-plugin'];
const WATCHED_ROOT_FILES = ['cloud.mcp.json', 'local.mcp.json'];
const WATCH_SETTLE_MS = 500;
const COMMANDS = { dev: install, watch: watchPluginFiles };

const command = COMMANDS[process.argv[2]];
if (!command) {
  throw new Error('SKILLS_CLAUDE_PLUGIN001 Usage: claude-plugin.mjs dev|watch');
}
command();

function install() {
  build();
  const registered = marketplaces().find((marketplace) => marketplace.name === DEV_MARKETPLACE);
  if (!registered) {
    claude(['plugin', 'marketplace', 'add', devMarketplace]);
  } else if (registered.path !== devMarketplace) {
    throw new Error(`SKILLS_CLAUDE_PLUGIN002 Claude Code's ${DEV_MARKETPLACE} marketplace is ${registered.path ?? registered.source}, not ${devMarketplace}. Remove it with claude plugin marketplace remove ${DEV_MARKETPLACE}.`);
  }
  const plugin = installedPlugins().find((entry) => entry.id === DEV_PLUGIN_ID);
  if (!plugin) {
    claude(['plugin', 'install', DEV_PLUGIN_ID, '--scope', 'user']);
  } else if (!plugin.enabled) {
    claude(['plugin', 'enable', DEV_PLUGIN_ID]);
  }
  const others = installedPlugins().filter((entry) => entry.enabled && entry.id !== DEV_PLUGIN_ID && /^renku(-cloud)?@/.test(entry.id));
  for (const other of others) {
    console.warn(`${other.id} is on as well, so Renku skills may be listed twice. Turn it off with: claude plugin disable ${other.id}`);
  }
  console.log(`${DEV_PLUGIN_ID} is installed from ${devMarketplace}. Run /reload-plugins in a session, or start a new one.`);
}

function build() {
  execFileSync(process.execPath, [path.join(repositoryRoot, 'scripts', 'build-plugin.mjs'), '--marketplace', DEV_MARKETPLACE], { stdio: ['ignore', 'ignore', 'inherit'] });
}

function watchPluginFiles() {
  if (!installedPlugins().some((entry) => entry.id === DEV_PLUGIN_ID)) {
    throw new Error(`SKILLS_CLAUDE_PLUGIN003 ${DEV_PLUGIN_ID} is not installed. Run pnpm claude:dev first.`);
  }
  let snapshot = snapshotPluginFiles();
  let timer = null;
  const check = () => {
    const next = snapshotPluginFiles();
    const changed = [...new Set([...snapshot.keys(), ...next.keys()])].filter((file) => snapshot.get(file) !== next.get(file));
    snapshot = next;
    if (changed.length > 0) rebuild(` after changes to ${changed.join(', ')}`);
  };
  const queue = () => {
    clearTimeout(timer);
    timer = setTimeout(check, WATCH_SETTLE_MS);
  };
  for (const folder of WATCHED_FOLDERS) {
    watch(path.join(repositoryRoot, folder), { recursive: true }, queue);
  }
  watch(repositoryRoot, (_event, file) => WATCHED_ROOT_FILES.includes(file) && queue());
  console.log(`Watching ${[...WATCHED_FOLDERS, ...WATCHED_ROOT_FILES].join(', ')}. Press Ctrl+C to stop.`);
  rebuild('');
}

function rebuild(reason) {
  try {
    build();
    console.log(`${new Date().toLocaleTimeString()} ${DEV_PLUGIN_ID} rebuilt${reason}. Run /reload-plugins to load it.`);
  } catch (error) {
    console.error(`${new Date().toLocaleTimeString()} ${error.message}`);
  }
}

/** Project-relative path → "mtime:size" for every watched file. */
function snapshotPluginFiles() {
  const files = new Map();
  const record = (file) => {
    const stats = statSync(file, { throwIfNoEntry: false });
    if (stats) files.set(path.relative(repositoryRoot, file), `${stats.mtimeMs}:${stats.size}`);
  };
  for (const folder of WATCHED_FOLDERS) {
    for (const entry of readdirSync(path.join(repositoryRoot, folder), { recursive: true, withFileTypes: true })) {
      if (entry.isFile()) record(path.join(entry.parentPath, entry.name));
    }
  }
  for (const file of WATCHED_ROOT_FILES) record(path.join(repositoryRoot, file));
  return files;
}

function installedPlugins() {
  return JSON.parse(claude(['plugin', 'list', '--json']));
}

function marketplaces() {
  return JSON.parse(claude(['plugin', 'marketplace', 'list', '--json']));
}

function claude(args) {
  const result = spawnSync('claude', args, { encoding: 'utf8' });
  if (result.error?.code === 'ENOENT') {
    throw new Error('SKILLS_CLAUDE_PLUGIN004 The claude command is not on PATH. Install Claude Code.');
  }
  if (result.status !== 0) {
    throw new Error(`SKILLS_CLAUDE_PLUGIN005 claude ${args.join(' ')} failed: ${(result.stderr || result.stdout).trim()}`);
  }
  return result.stdout;
}
