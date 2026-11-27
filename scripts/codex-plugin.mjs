#!/usr/bin/env node
// Development commands for trying this repository's Renku plugin in Codex, as
// renku@renku-dev. Codex reads a plugin from its own copy, made at install;
// `codex plugin add` on an installed plugin makes a fresh copy. Only Codex's
// public commands and its app-server settings requests are used: nothing
// writes Codex's plugin cache or settings files directly.
//
//   dev    build the plugin, copy it afresh into Codex, and switch on both of
//          its connections (Renku on this computer and Renku Cloud)
//   watch  refresh it whenever a plugin file changes
//
// After a refresh, start a new Codex chat.
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { readdirSync, statSync, watch } from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';
import { DEV_MARKETPLACE, DEV_PLUGIN_ID, devConnectionSettings, devInstallCommands, devInstallProblems } from './codex-dev-plugin.mjs';

const repositoryRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const devMarketplace = path.join(repositoryRoot, 'dist', `${DEV_MARKETPLACE}-marketplace`);
const devSource = path.join(devMarketplace, 'renku');
const WATCHED_FOLDERS = ['skills', '.codex-plugin'];
const WATCHED_ROOT_FILES = ['cloud.mcp.json', 'local.mcp.json'];
const WATCH_SETTLE_MS = 500;
const COMMANDS = { dev: () => install().then(report), watch: watchPluginFiles };

const command = COMMANDS[process.argv[2]];
if (!command) {
  throw new Error('SKILLS_CODEX_PLUGIN003 Usage: codex-plugin.mjs dev|watch');
}
await command();

async function install() {
  buildDevMarketplace();
  for (const args of devInstallCommands(installedPlugins())) {
    codex(args);
  }
  const problems = devInstallProblems(installedPlugins(), devSource);
  if (problems.length > 0) {
    throw new Error(`SKILLS_CODEX_PLUGIN004 ${problems.join(' ')}`);
  }
  await switchOnConnections();
  return DEV_PLUGIN_ID;
}

function report(pluginId) {
  console.log(`${pluginId} is installed with the current files and both connections on. Start a new Codex chat to use it.`);
}

function buildDevMarketplace() {
  execFileSync(process.execPath, [path.join(repositoryRoot, 'scripts', 'build-plugin.mjs'), '--marketplace', DEV_MARKETPLACE], { stdio: ['ignore', 'ignore', 'inherit'] });
  const registered = marketplaces().find((marketplace) => marketplace.name === DEV_MARKETPLACE);
  if (!registered) {
    codex(['plugin', 'marketplace', 'add', devMarketplace]);
  } else if (registered.root !== devMarketplace) {
    throw new Error(`SKILLS_CODEX_PLUGIN006 Codex's ${DEV_MARKETPLACE} marketplace is ${registered.root}, not ${devMarketplace}. Remove it with codex plugin marketplace remove ${DEV_MARKETPLACE}.`);
  }
}

/** Switches on the connections not set yet, through Codex's own config/read and config/value/write requests. */
async function switchOnConnections() {
  const server = codexAppServer();
  try {
    const read = await server.request('config/read', { includeLayers: false });
    for (const { keyPath, value } of devConnectionSettings(read.config?.plugins)) {
      await server.request('config/value/write', { keyPath, value, mergeStrategy: 'replace' });
    }
  } finally {
    server.stop();
  }
}

// File events only prompt a check: Codex reading the folder while it copies
// raises a change event for every file, so a refresh happens only when a
// file's modification time or size differs from the last check.
function watchPluginFiles() {
  if (!installedPlugins().some((plugin) => plugin.pluginId === DEV_PLUGIN_ID)) {
    throw new Error(`SKILLS_CODEX_PLUGIN007 ${DEV_PLUGIN_ID} is not installed. Run pnpm codex:dev first.`);
  }
  let snapshot = snapshotPluginFiles();
  let timer = null;
  const check = () => {
    const next = snapshotPluginFiles();
    const changed = [...new Set([...snapshot.keys(), ...next.keys()])].filter((file) => snapshot.get(file) !== next.get(file));
    snapshot = next;
    if (changed.length > 0) refresh(` after changes to ${changed.join(', ')}`);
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
  refresh('');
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

// One refresh at a time: changes made while one runs prompt the next check.
let refreshing = Promise.resolve();
function refresh(reason) {
  refreshing = refreshing.then(() => install()).then(
    (pluginId) => console.log(`${new Date().toLocaleTimeString()} ${pluginId} refreshed${reason}. Start a new Codex chat to use it.`),
    (error) => console.error(`${new Date().toLocaleTimeString()} ${error.message}`),
  );
}

function installedPlugins() {
  return JSON.parse(codex(['plugin', 'list', '--json'])).installed;
}

function marketplaces() {
  return JSON.parse(codex(['plugin', 'marketplace', 'list', '--json'])).marketplaces;
}

function codex(args) {
  const result = spawnSync('codex', args, { encoding: 'utf8' });
  if (result.error?.code === 'ENOENT') {
    throw new Error('SKILLS_CODEX_PLUGIN008 The codex command is not on PATH. Install the Codex CLI.');
  }
  if (result.status !== 0) {
    throw new Error(`SKILLS_CODEX_PLUGIN009 codex ${args.join(' ')} failed: ${(result.stderr || result.stdout).trim()}`);
  }
  return result.stdout;
}

/** A short-lived `codex app-server` over stdio, for Codex's settings requests. */
function codexAppServer() {
  const child = spawn('codex', ['app-server'], { stdio: ['pipe', 'pipe', 'ignore'] });
  const waiting = new Map();
  let next = 0;
  readline.createInterface({ input: child.stdout }).on('line', (line) => {
    let message;
    try { message = JSON.parse(line); } catch { return; }
    const settle = waiting.get(message.id);
    if (!settle) return;
    waiting.delete(message.id);
    settle(message);
  });
  const send = (message) => child.stdin.write(`${JSON.stringify(message)}\n`);
  const ask = (method, params) => new Promise((resolve, reject) => {
    const id = next++;
    waiting.set(id, (message) => (message.error
      ? reject(new Error(`SKILLS_CODEX_PLUGIN010 codex app-server ${method} failed: ${message.error.message ?? JSON.stringify(message.error)}`))
      : resolve(message.result)));
    send({ method, id, params });
  });
  const ready = ask('initialize', { clientInfo: { name: 'renku_dev_plugin', title: 'Renku development plugin', version: '1.0.0' } })
    .then(() => send({ method: 'initialized' }));
  return {
    request: (method, params) => ready.then(() => ask(method, params)),
    stop: () => child.kill(),
  };
}
