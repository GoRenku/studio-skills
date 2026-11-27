import assert from 'node:assert/strict';
import { test } from 'node:test';
import { devConnectionSettings, devInstallCommands, devInstallProblems } from './codex-dev-plugin.mjs';

const dev = { pluginId: 'renku@renku-dev', name: 'renku', enabled: true, source: { path: '/repo/dist/renku-dev-marketplace/renku' } };
const released = { pluginId: 'renku@renku', name: 'renku', enabled: true, source: { path: '/cache/renku' } };
const unrelated = { pluginId: 'github@openai-curated', name: 'github', enabled: true, source: { path: '/cache/github' } };

test('installing the development plugin copies it afresh, installed or not', () => {
  assert.deepEqual(devInstallCommands([unrelated]), [['plugin', 'add', 'renku@renku-dev']]);
  assert.deepEqual(devInstallCommands([unrelated, dev]), [['plugin', 'add', 'renku@renku-dev']]);
});

test('another Renku plugin stops the install, so no skill is listed twice', () => {
  assert.throws(() => devInstallCommands([released, dev]), /SKILLS_CODEX_PLUGIN001 renku@renku is installed/);
});

test('an install is complete when the development plugin is on and copied from its build', () => {
  assert.deepEqual(devInstallProblems([unrelated, dev], dev.source.path), []);
  assert.deepEqual(devInstallProblems([{ ...dev, enabled: false }], '/elsewhere'), [
    'renku@renku-dev is turned off.',
    'renku@renku-dev is copied from /repo/dist/renku-dev-marketplace/renku, not /elsewhere.',
  ]);
  assert.deepEqual(devInstallProblems([], dev.source.path), ['renku@renku-dev is not installed.']);
});

test('both connections are switched on, except a switch the developer already set', () => {
  assert.deepEqual(devConnectionSettings({}), [
    { keyPath: 'plugins.renku@renku-dev.mcp_servers.renku.enabled', value: true },
    { keyPath: 'plugins.renku@renku-dev.mcp_servers.renku-cloud.enabled', value: true },
  ]);
  assert.deepEqual(devConnectionSettings({ 'renku@renku-dev': { enabled: true, mcp_servers: { 'renku-cloud': { enabled: false } } } }), [
    { keyPath: 'plugins.renku@renku-dev.mcp_servers.renku.enabled', value: true },
  ]);
});
