import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { buildComputerLibrary, COMPUTER_LIBRARIES, parseCommandLog } from './computer-library.mjs';
import { bothPlacesEnvironment, computerOnlyEnvironment } from './local-programs.mjs';

/** A stand-in for the studio checkout's eval renku: it records each call with the home and database override it saw, and answers its arguments. */
const FAKE_EVAL_RENKU = `import { appendFileSync } from 'node:fs';
import path from 'node:path';
const args = process.argv.slice(2);
appendFileSync(path.join(process.env.HOME, '..', 'eval-renku-calls.jsonl'), JSON.stringify({ args, home: process.env.HOME, database: process.env.RENKU_PROJECT_DATABASE_PATH ?? null }) + '\\n');
process.stdout.write(JSON.stringify({ args }));
`;

async function fakeStudio(folder) {
  const evalRenku = path.join(folder, 'studio', 'packages', 'cloud', 'tests', 'evals', 'renku-eval-cli.mjs');
  await mkdir(path.dirname(evalRenku), { recursive: true });
  await writeFile(evalRenku, FAKE_EVAL_RENKU);
  return path.join(folder, 'studio');
}

async function evalRenkuCalls(computerFolder) {
  return (await readFile(path.join(computerFolder, 'eval-renku-calls.jsonl'), 'utf8')).trim().split('\n').map((line) => JSON.parse(line));
}

test('the library is made with the eval renku in the run\'s own home, every film with its scenes, the first film current', async () => {
  const folder = await mkdtemp(path.join(os.tmpdir(), 'cloud-eval-computer-'));
  try {
    const computerFolder = path.join(folder, 'computer');
    await buildComputerLibrary({ studioRoot: await fakeStudio(folder), name: 'shared-names', folder: computerFolder });
    const calls = await evalRenkuCalls(computerFolder);
    assert.ok(calls.every((call) => call.home === path.join(computerFolder, 'home')));
    assert.deepEqual(calls.map((call) => call.args.slice(0, 2).join(' ')), [
      `init ${path.join(computerFolder, 'library')}`,
      'create the-lantern-keeper', 'screenplay apply',
      'create small-film', 'screenplay apply',
      'create small-film-remake', 'screenplay apply',
      'project open',
    ]);
    assert.deepEqual(calls.filter((call) => call.args[0] === 'create').map((call) => call.args[1]), COMPUTER_LIBRARIES['shared-names'].map((film) => film.projectName));
    assert.deepEqual(calls.at(-1).args, ['project', 'open', 'the-lantern-keeper', '--json']);
    const screenplay = JSON.parse(await readFile(calls[2].args[calls[2].args.indexOf('--file') + 1], 'utf8'));
    assert.deepEqual(screenplay.operations.map((operation) => operation.scene.heading), COMPUTER_LIBRARIES['shared-names'][0].headings);
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
});

test('the agent\'s renku comes first on PATH, works in the run\'s home without a database override, and records each command', async () => {
  const folder = await mkdtemp(path.join(os.tmpdir(), 'cloud-eval-computer-'));
  try {
    const computerFolder = path.join(folder, 'computer');
    const computer = await buildComputerLibrary({ studioRoot: await fakeStudio(folder), name: 'one-film', folder: computerFolder });
    const environment = { PATH: '/usr/bin:/bin', HOME: '/home/eval', RENKU_PROJECT_DATABASE_PATH: '/home/eval/real.sqlite' };
    for (const placed of [bothPlacesEnvironment(environment, computer), computerOnlyEnvironment(environment, computer)]) {
      assert.equal(placed.HOME, '/home/eval');
      assert.equal(placed.PATH, `${computer.programFolder}${path.delimiter}/usr/bin:/bin`);
    }
    const renku = spawnSync('renku', ['project', 'list', '--json'], { env: bothPlacesEnvironment(environment, computer), cwd: folder, encoding: 'utf8' });
    assert.equal(renku.status, 0, renku.stderr);
    assert.deepEqual(JSON.parse(renku.stdout), { args: ['project', 'list', '--json'] });
    assert.deepEqual((await evalRenkuCalls(computerFolder)).at(-1), { args: ['project', 'list', '--json'], home: path.join(computerFolder, 'home'), database: null });
    await computer.renku(['screenplay', 'show', '--project', 'the-lantern-keeper', '--json']);
    assert.deepEqual(await computer.commands(), ['project list --json']);
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
});

test('a missing eval renku fails before anything is made', async () => {
  await assert.rejects(buildComputerLibrary({ studioRoot: '/no/studio', name: 'one-film', folder: '/no/computer' }), /SKILLS_CLOUD_EVAL040/);
});

test('the command log reads one command per line, as its arguments joined by spaces', () => {
  assert.deepEqual(parseCommandLog('{"args":["project","list","--json"],"cwd":"/w"}\n\n{"args":["about"],"cwd":"/w"}\n'), ['project list --json', 'about']);
});
