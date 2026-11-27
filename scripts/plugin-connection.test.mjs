import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  CLAUDE_CONNECTION_FILE,
  CODEX_CONNECTION_FILE,
  PLUGIN_VERSION_FILE,
  PLUGIN_VERSION_HEADER,
  pluginConnectionFiles,
} from './plugin-connection.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (file) => JSON.parse(readFileSync(path.join(root, file), 'utf8'));
const sources = { cloud: read('cloud.mcp.json'), local: read('local.mcp.json') };
const local = { type: 'stdio', command: 'renku', args: ['studio', 'mcp'], enabled: false };

test('Claude Code gets Renku Cloud only; Codex gets Renku Cloud and the local connection, switched off', () => {
  assert.deepEqual(pluginConnectionFiles(sources, '0.5.1'), {
    'claude.mcp.json': {
      mcpServers: { 'renku-cloud': { type: 'http', url: 'https://app.gorenku.com/mcp', headersHelper: 'cat renku-plugin-version.json' } },
    },
    'codex.mcp.json': {
      mcpServers: {
        'renku-cloud': { type: 'http', url: 'https://app.gorenku.com/mcp', http_headers: { 'Renku-Plugin-Version': '0.5.1' } },
        renku: local,
      },
    },
    'renku-plugin-version.json': { 'Renku-Plugin-Version': '0.5.1' },
  });
});

test('Claude Code\'s connection is the same in every release; only the version file changes', () => {
  const first = pluginConnectionFiles(sources, '0.5.1');
  const next = pluginConnectionFiles(sources, '0.6.0');
  assert.deepEqual(next[CLAUDE_CONNECTION_FILE], first[CLAUDE_CONNECTION_FILE]);
  assert.notDeepEqual(next[PLUGIN_VERSION_FILE], first[PLUGIN_VERSION_FILE]);
  assert.equal(next[CLAUDE_CONNECTION_FILE].mcpServers['renku-cloud'].headersHelper, `cat ${PLUGIN_VERSION_FILE}`);
});

test('the version file is the JSON object Codex sends', () => {
  const files = pluginConnectionFiles(sources, '1.12.3');
  assert.deepEqual(files[PLUGIN_VERSION_FILE], files[CODEX_CONNECTION_FILE].mcpServers['renku-cloud'].http_headers);
  assert.equal(files[PLUGIN_VERSION_FILE][PLUGIN_VERSION_HEADER], '1.12.3');
});

test('the address stays the source file\'s, whatever the version', () => {
  for (const version of ['0.5.1', '0.6.0', '2.0.0']) {
    const files = pluginConnectionFiles(sources, version);
    for (const name of [CLAUDE_CONNECTION_FILE, CODEX_CONNECTION_FILE]) {
      assert.equal(files[name].mcpServers['renku-cloud'].url, sources.cloud.mcpServers['renku-cloud'].url);
    }
  }
});

test('a version that is not strict X.Y.Z is refused', () => {
  for (const version of ['0.5', 'v0.5.0', "0.5.0'; rm -rf /", '0.5.0-beta']) {
    assert.throws(() => pluginConnectionFiles(sources, version), /SKILLS_RELEASE001/);
  }
});

test('a cloud source without an http renku-cloud server is refused', () => {
  assert.throws(() => pluginConnectionFiles({ ...sources, cloud: { mcpServers: {} } }, '0.5.0'), /SKILLS_PLUGIN001/);
  assert.throws(() => pluginConnectionFiles({ ...sources, cloud: { mcpServers: { 'renku-cloud': { type: 'stdio', command: 'renku' } } } }, '0.5.0'), /SKILLS_PLUGIN001/);
});

test('a local connection that would start on every computer is refused', () => {
  assert.throws(() => pluginConnectionFiles({ ...sources, local: { mcpServers: { renku: { ...local, enabled: true } } } }, '0.5.0'), /SKILLS_PLUGIN002/);
  assert.throws(() => pluginConnectionFiles({ ...sources, local: { mcpServers: { renku: { type: 'stdio', command: 'renku', args: ['studio', 'mcp'] } } } }, '0.5.0'), /SKILLS_PLUGIN002/);
  assert.throws(() => pluginConnectionFiles({ ...sources, local: { mcpServers: {} } }, '0.5.0'), /SKILLS_PLUGIN002/);
});
