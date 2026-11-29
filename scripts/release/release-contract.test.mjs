import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import test from 'node:test';
import {
  PLUGIN_VERSION_MANIFESTS,
  REQUIRED_RELEASE_FILE,
  assertReleaseTagAtHead,
  bumpSemver,
  compareSemver,
  githubReleaseCreateArgs,
  parseReleaseArguments,
  parseReleaseTag,
  readPluginVersion,
  readRequiredRelease,
  skillFiles,
  skillVersionLine,
  writePluginVersion,
  writeRequiredRelease,
} from './release-contract.mjs';

test('plugin manifests own one independent strict SemVer version', () => {
  const root = createPluginFixture('0.1.0');
  assert.equal(readPluginVersion(root), '0.1.0');
  assert.equal(bumpSemver('0.1.0', 'patch'), '0.1.1');
  assert.equal(bumpSemver('0.1.0', 'minor'), '0.2.0');
  assert.equal(bumpSemver('0.1.0', 'major'), '1.0.0');
  assert.equal(parseReleaseTag('v0.1.0'), '0.1.0');
});

test('version updates change only version fields in both existing manifests', () => {
  const root = createPluginFixture('0.1.0');
  const before = PLUGIN_VERSION_MANIFESTS.map((relativePath) =>
    JSON.parse(readFileSync(path.join(root, relativePath), 'utf8'))
  );
  const written = writePluginVersion('0.2.0', root);
  const after = PLUGIN_VERSION_MANIFESTS.map((relativePath) =>
    JSON.parse(readFileSync(path.join(root, relativePath), 'utf8'))
  );
  for (let index = 0; index < before.length; index += 1) {
    assert.deepEqual(after[index], { ...before[index], version: '0.2.0' });
  }
  assert.deepEqual(written, [...PLUGIN_VERSION_MANIFESTS, ...skillFiles(root)]);
  for (const skill of ['director', 'producer']) {
    assert.equal(readFileSync(path.join(root, 'skills', skill, 'SKILL.md'), 'utf8'), skillFixture(skill, '0.2.0'));
  }
});

test('a skill without the version line stops the version update before anything is written', () => {
  const root = createPluginFixture('0.1.0');
  writeFileSync(path.join(root, 'skills', 'producer', 'SKILL.md'), '---\nname: producer\n---\n\n## Where Renku Runs\n\nThe text.\n');
  assert.throws(() => writePluginVersion('0.2.0', root), /SKILLS_RELEASE028 .*skills\/producer\/SKILL\.md/);
  assert.equal(readPluginVersion(root), '0.1.0');
  assert.equal(readFileSync(path.join(root, 'skills', 'director', 'SKILL.md'), 'utf8'), skillFixture('director', '0.1.0'));
});

test('the bump type is the one word that is not an option, so --required is never the bump', () => {
  assert.deepEqual(parseReleaseArguments([]), { bumpType: 'patch', dryRun: false, required: false });
  assert.deepEqual(parseReleaseArguments(['minor', '--', '--required']), { bumpType: 'minor', dryRun: false, required: true });
  assert.deepEqual(parseReleaseArguments(['--required', 'minor']), { bumpType: 'minor', dryRun: false, required: true });
  assert.deepEqual(parseReleaseArguments(['--required']), { bumpType: 'patch', dryRun: false, required: true });
  assert.deepEqual(parseReleaseArguments(['major', '--dry-run', '--required']), { bumpType: 'major', dryRun: true, required: true });
  assert.throws(() => parseReleaseArguments(['minor', '--requried']), /SKILLS_RELEASE025/);
  assert.throws(() => parseReleaseArguments(['minor', 'major']), /SKILLS_RELEASE017/);
  assert.throws(() => parseReleaseArguments(['minr']), /SKILLS_RELEASE017/);
  assert.throws(() => parseReleaseArguments(['minor', '--dry-run'], ['--required']), /SKILLS_RELEASE025/);
});

test('versions compare by major, then minor, then patch', () => {
  assert.ok(compareSemver('0.6.0', '0.5.9') > 0);
  assert.ok(compareSemver('0.5.10', '0.5.9') > 0);
  assert.ok(compareSemver('1.0.0', '0.99.99') > 0);
  assert.equal(compareSemver('0.5.0', '0.5.0'), 0);
  assert.ok(compareSemver('0.4.2', '0.5.0') < 0);
});

test('the required release is null, or a tag no newer than the plugin manifests', () => {
  const root = createPluginFixture('0.6.0');
  assert.throws(() => readRequiredRelease(root), /SKILLS_RELEASE026/);
  writeFileSync(path.join(root, REQUIRED_RELEASE_FILE), `${JSON.stringify({ requiredRelease: null }, null, 2)}\n`);
  assert.equal(readRequiredRelease(root), null);
  writeRequiredRelease('v0.6.0', root);
  assert.deepEqual(JSON.parse(readFileSync(path.join(root, REQUIRED_RELEASE_FILE), 'utf8')), { requiredRelease: 'v0.6.0' });
  assert.equal(readRequiredRelease(root), 'v0.6.0');
  writeRequiredRelease('v0.5.0', root);
  assert.equal(readRequiredRelease(root), 'v0.5.0');
  writeRequiredRelease('v0.7.0', root);
  assert.throws(() => readRequiredRelease(root), /SKILLS_RELEASE027/);
  for (const value of ['0.6.0', 'v0.6', 'latest']) {
    writeFileSync(path.join(root, REQUIRED_RELEASE_FILE), JSON.stringify({ requiredRelease: value }));
    assert.throws(() => readRequiredRelease(root), /SKILLS_RELEASE003/);
  }
  for (const contents of [{ requiredRelease: 6 }, {}]) {
    writeFileSync(path.join(root, REQUIRED_RELEASE_FILE), JSON.stringify(contents));
    assert.throws(() => readRequiredRelease(root), /SKILLS_RELEASE026/);
  }
  assert.throws(() => writeRequiredRelease('0.6.0', root), /SKILLS_RELEASE003/);
});

test('this repository\'s required release is valid', () => {
  const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..');
  const requiredRelease = readRequiredRelease(root);
  assert.ok(requiredRelease === null || typeof requiredRelease === 'string');
});

test('release validation requires an annotated tag at the manifest commit', () => {
  const root = createPluginFixture('0.1.0');
  runGit(root, ['init', '-b', 'main']);
  runGit(root, ['config', 'user.email', 'release-test@gorenku.com']);
  runGit(root, ['config', 'user.name', 'Renku Release Test']);
  runGit(root, ['add', '.']);
  runGit(root, ['commit', '-m', 'release fixture']);
  runGit(root, ['tag', '-a', 'v0.1.0', '-m', 'release: v0.1.0']);
  assert.equal(assertReleaseTagAtHead('v0.1.0', root).version, '0.1.0');
});

test('the GitHub Release is created from the verified tag', () => {
  assert.deepEqual(githubReleaseCreateArgs('v0.2.0').slice(0, 4), [
    'release',
    'create',
    'v0.2.0',
    '--verify-tag',
  ]);
});

test('release tooling cannot write or trigger the Studio repository', () => {
  const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..');
  const scripts = readdirSync(path.join(root, 'scripts/release')).filter((name) => name.endsWith('.mjs') && !name.endsWith('.test.mjs'));
  assert.ok(scripts.length > 0);
  for (const name of scripts) {
    const contents = readFileSync(path.join(root, 'scripts/release', name), 'utf8');
    assert.doesNotMatch(contents, /GoRenku\/studio(?:[^-]|$)|\.\.\/studio(?:\/|$)/);
  }
});

test('the release commands read studio-skills/.env', () => {
  const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..');
  const scripts = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8')).scripts;
  for (const name of ['release', 'release:minor', 'release:major', 'release:prepare', 'release:publish']) {
    assert.match(scripts[name], /^node --env-file-if-exists=\.env scripts\/release\//, name);
  }
});

test('release validation runs every media-generation guide and eval validator', () => {
  const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..');
  for (const validator of [
    'scripts/validate-media-generation-skills.mjs',
    'scripts/validate-media-purpose-evals.mjs',
  ]) {
    const result = spawnSync(process.execPath, [validator], {
      cwd: root,
      encoding: 'utf8',
    });
    assert.equal(result.status, 0, `${validator}\n${result.stdout}\n${result.stderr}`);
  }
});

test('shipped skills separate temporary working files from retained Previs authoring', () => {
  const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..');
  const skillsRoot = path.join(root, 'skills');
  const skillDirectories = readdirSync(skillsRoot, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => path.join(skillsRoot, entry.name));

  for (const skillDirectory of skillDirectories) {
    if (path.basename(skillDirectory) === 'model-researcher') {
      continue; // Personal model research requires no Project.
    }
    const skill = readFileSync(path.join(skillDirectory, 'SKILL.md'), 'utf8');
    assert.match(skill, /^## Project Workspace$/m, skillDirectory);
    assert.match(skill, /Project root/, skillDirectory);
    for (const category of ['media', 'operations', 'qa', 'scratch']) {
      assert.match(skill, new RegExp(`tmp/${category}/`), skillDirectory);
    }
    assert.match(skill, /tmp\/operations\/media-generation\//, skillDirectory);
  }

  for (const skillName of ['blender-shot-planner', 'movie-director', 'shot-planner', 'media-producer']) {
    const skill = readFileSync(path.join(skillsRoot, skillName, 'SKILL.md'), 'utf8');
    assert.match(skill, /previs\/source\//, `${skillName} must distinguish retained Previs source from temporary work`);
  }

  for (const markdownPath of listMarkdownFiles(skillsRoot)) {
    if (markdownPath.startsWith(path.join(skillsRoot, 'model-researcher') + path.sep)) {
      continue; // Global library imports can use temporary files without a Project.
    }
    const contents = readFileSync(markdownPath, 'utf8');
    for (const match of contents.matchAll(/--file\s+([^\s`\\]+)/g)) {
      const fileArgument = match[1];
      if (!/json/i.test(fileArgument)) {
        continue;
      }
      if (/^<[a-z-]*skill-dir>\/references\//.test(fileArgument)) {
        continue; // A Skill's own bundled reference file, not Project working data.
      }
      assert.match(
        fileArgument,
        /^tmp\/operations\//,
        `${markdownPath} uses an uncategorized JSON --file argument: ${fileArgument}`
      );
    }
  }
});

function createPluginFixture(version) {
  const root = mkdtempSync(path.join(os.tmpdir(), 'renku-skills-release-'));
  for (const relativePath of PLUGIN_VERSION_MANIFESTS) {
    const destination = path.join(root, relativePath);
    mkdirSync(path.dirname(destination), { recursive: true });
    writeFileSync(
      destination,
      `${JSON.stringify({ name: 'renku', version, untouched: relativePath }, null, 2)}\n`
    );
  }
  for (const skill of ['director', 'producer']) {
    mkdirSync(path.join(root, 'skills', skill), { recursive: true });
    writeFileSync(path.join(root, 'skills', skill, 'SKILL.md'), skillFixture(skill, version));
  }
  return root;
}

function skillFixture(skill, version) {
  return `---\nname: ${skill}\n---\n\n## Where Renku Runs\n\nThe text.\n\n${skillVersionLine(version)}\n\n## Renku Cloud\n\nMentions 9.9.9 of something else.\n`;
}

function runGit(root, args) {
  const result = spawnSync('git', args, { cwd: root, encoding: 'utf8' });
  assert.equal(result.status, 0, `${result.stdout}\n${result.stderr}`);
}

function listMarkdownFiles(root) {
  const files = [];
  for (const entry of readdirSync(root, { withFileTypes: true })) {
    const absolutePath = path.join(root, entry.name);
    if (entry.isDirectory()) {
      files.push(...listMarkdownFiles(absolutePath));
    } else if (entry.isFile() && entry.name.endsWith('.md')) {
      files.push(absolutePath);
    }
  }
  return files;
}
