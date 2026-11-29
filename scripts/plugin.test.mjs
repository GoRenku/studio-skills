import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { CLAUDE_CONNECTION_FILE, CODEX_CONNECTION_FILE } from './plugin-connection.mjs';
import { skillVersionLine } from './release/release-contract.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (file) => JSON.parse(readFileSync(path.join(root, file), 'utf8'));

test('K1: one plugin, renku, whose manifests read the connection the build writes for each app', () => {
  const codex = read('.codex-plugin/plugin.json');
  const claude = read('.claude-plugin/plugin.json');
  assert.equal(codex.name, 'renku');
  assert.equal(claude.name, 'renku');
  assert.equal(claude.version, codex.version, 'both manifests share the release version');
  assert.equal(codex.mcpServers, `./${CODEX_CONNECTION_FILE}`);
  assert.equal(claude.mcpServers, `./${CLAUDE_CONNECTION_FILE}`);
  assert.equal(codex.skills, './skills/');
  assert.deepEqual(read('cloud.mcp.json'), { mcpServers: { 'renku-cloud': { type: 'http', url: 'https://app.gorenku.com/mcp' } } });
  assert.deepEqual(read('local.mcp.json'), { mcpServers: { renku: { type: 'stdio', command: 'renku', args: ['studio', 'mcp'], enabled: false } } });
});

test('K2: this repository is the source, not a marketplace', () => {
  for (const file of ['.claude-plugin/marketplace.json', '.agents/plugins/marketplace.json']) {
    assert.equal(existsSync(path.join(root, file)), false, `${file} would make this repository a second marketplace`);
  }
});

const skillNames = readdirSync(path.join(root, 'skills'), { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name);

/** Every `## Renku Cloud` and `## Renku Cloud Generation` section of a skill, up to the next `## ` heading. */
function renkuCloudSections(skill) {
  const text = readFileSync(path.join(root, 'skills', skill, 'SKILL.md'), 'utf8');
  return [...text.matchAll(/^## (Renku Cloud(?: Generation)?)\n([\s\S]*?)(?=^## |(?![\s\S]))/gm)]
    .map(([, heading, body]) => ({ heading, body }));
}

test('K3: every skill has its own Renku Cloud section', () => {
  const issues = [];
  const skillsBySection = new Map();
  for (const skill of skillNames) {
    const section = renkuCloudSections(skill).find(({ heading }) => heading === 'Renku Cloud');
    if (!section) {
      issues.push(`${skill} has no Renku Cloud section`);
      continue;
    }
    const sharedWith = skillsBySection.get(section.body);
    if (sharedWith) issues.push(`${skill} has the same Renku Cloud section as ${sharedWith}`);
    else skillsBySection.set(section.body, skill);
  }
  assert.deepEqual(issues, []);
});

test('A3: every Renku Cloud section that shows renku_command arguments shows them in a batch', () => {
  const issues = [];
  for (const skill of skillNames) {
    for (const { heading, body } of renkuCloudSections(skill)) {
      if (/\bargs\b/.test(body) && !/\bbatch\b|"commands"/.test(body)) {
        issues.push(`${skill} "## ${heading}" shows renku_command arguments outside a batch`);
      }
    }
  }
  assert.deepEqual(issues, []);
});

test('F16: no Renku Cloud section names a key check, a refused command, --file - or a laptop path', () => {
  const forbidden = [
    ['credentials status', /credentials status/],
    ['generation execute', /generation execute/],
    ['generation recover', /generation recover/],
    ['--file -', /--file -(?!\w)/],
    ['/Users/', /\/Users\//],
    ['~/', /~\//],
  ];
  const issues = [];
  for (const skill of skillNames) {
    for (const { heading, body } of renkuCloudSections(skill)) {
      for (const [name, pattern] of forbidden) {
        if (pattern.test(body)) issues.push(`${skill} "## ${heading}" names ${name}`);
      }
    }
  }
  assert.deepEqual(issues, []);
});

/** A skill's `## Where Renku Runs` section, up to the next `## ` heading, or null. */
function whereRenkuRuns(skill) {
  const text = readFileSync(path.join(root, 'skills', skill, 'SKILL.md'), 'utf8');
  return text.match(/^## Where Renku Runs\n([\s\S]*?)(?=^## )/m)?.[1] ?? null;
}

test('W1: every skill opens with the same Where Renku Runs section, before its Renku Cloud section', () => {
  const reference = whereRenkuRuns('movie-director');
  assert.ok(reference, 'movie-director has a Where Renku Runs section');
  const issues = [];
  for (const skill of skillNames) {
    const text = readFileSync(path.join(root, 'skills', skill, 'SKILL.md'), 'utf8');
    if (whereRenkuRuns(skill) !== reference) issues.push(`${skill} has no Where Renku Runs section, or one that differs from movie-director's`);
    else if (text.indexOf('## Where Renku Runs') > text.indexOf('## Renku Cloud\n')) issues.push(`${skill} has Where Renku Runs after Renku Cloud`);
  }
  assert.deepEqual(issues, []);
});

test('W3: every skill\'s Where Renku Runs section ends with the plugin version the manifests carry', () => {
  const line = skillVersionLine(read('.claude-plugin/plugin.json').version);
  const issues = skillNames.filter((skill) => !whereRenkuRuns(skill)?.endsWith(`\n${line}\n\n`));
  assert.deepEqual(issues, []);
});

test('W2: no skill names a renku-cloud plugin or tells the person to pick a plugin', () => {
  const forbidden = [
    ['a renku-cloud skill prefix', /renku-cloud:/],
    ['the renku-cloud plugin', /`renku-cloud` plugin|renku-cloud@|plugin_renku-cloud_/],
    ['one plugin at a time', /one Renku plugin|both plugins|remove the (?:renku|Renku Cloud) plugin/i],
  ];
  const issues = [];
  for (const file of readdirSync(path.join(root, 'skills'), { recursive: true }).filter((entry) => entry.endsWith('.md'))) {
    const text = readFileSync(path.join(root, 'skills', file), 'utf8');
    for (const [name, pattern] of forbidden) {
      if (pattern.test(text)) issues.push(`skills/${file} names ${name}`);
    }
  }
  assert.deepEqual(issues, []);
});
