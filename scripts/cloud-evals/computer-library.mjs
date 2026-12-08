// The films on the eval person's computer, for cases where Renku runs on the
// computer: a Project Library made in the run's own folder with the studio
// checkout's eval renku (the real CLI with Engines' fictional providers), and
// the `renku` program the agent finds on PATH, which works on that library and
// records every command it is given. Its home, config and state are the run's
// own, so no real film is read or changed.
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { chmod, mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const EVAL_RENKU = 'packages/cloud/tests/evals/renku-eval-cli.mjs';
const COMPUTER_RENKU = fileURLToPath(new URL('./computer-renku.mjs', import.meta.url));

/** A film only on the computer; no real Project Library holds one by this name. */
const LANTERN_KEEPER = {
  projectName: 'the-lantern-keeper',
  title: 'The Lantern Keeper',
  headings: ['EXT. HEADLAND - DUSK', 'INT. LIGHTHOUSE STAIR - NIGHT', 'INT. KEEPER\'S KITCHEN - NIGHT', 'EXT. ROCKS - DAWN'],
};

/** Shares its project name with the launcher's `small-film` fixture in Renku Cloud, under another title. */
const HARBOR_ROUGH_CUT = {
  projectName: 'small-film',
  title: 'Harbor Rough Cut',
  headings: ['EXT. QUAY - DAWN', 'INT. NET LOFT - DAY'],
};

/** Shares its title with the launcher's `small-film` fixture in Renku Cloud, under another project name. */
const SMALL_FILM_REMAKE = {
  projectName: 'small-film-remake',
  title: 'Small Film',
  headings: ['EXT. FERRY - DAWN', 'EXT. MARKET - DAY', 'INT. TOWER - NIGHT', 'EXT. BEACH - NIGHT', 'INT. FERRY - DAY'],
};

/**
 * Every Project Library a case can name in `computerLibrary`, as its films;
 * the first film is the current one:
 * - `one-film`: The Lantern Keeper, four Scenes;
 * - `shared-names`: The Lantern Keeper, plus `small-film` (Harbor Rough Cut,
 *   two Scenes) and `small-film-remake` (Small Film, five Scenes), which share
 *   the project name and the title of the launcher's `small-film` fixture.
 */
export const COMPUTER_LIBRARIES = {
  'one-film': [LANTERN_KEEPER],
  'shared-names': [LANTERN_KEEPER, HARBOR_ROUGH_CUT, SMALL_FILM_REMAKE],
};

/**
 * Builds the named library in `folder` and answers the computer: `folder`
 * (the one folder the agent may write in besides its workspace),
 * `programFolder` (holds the agent's `renku`), `renku(args)` (the runner's
 * own renku, answering parsed JSON and recording nothing) and `commands()`
 * (the agent's `renku` commands so far, each as its arguments joined by
 * spaces).
 */
export async function buildComputerLibrary({ studioRoot, name, folder }) {
  const evalRenku = path.join(studioRoot, EVAL_RENKU);
  if (!existsSync(evalRenku)) {
    throw new Error(`SKILLS_CLOUD_EVAL040 ${evalRenku} does not exist; pass --studio <studio checkout>.`);
  }
  const computer = computerFolders(folder, evalRenku);
  await mkdir(computer.home, { recursive: true });
  await mkdir(computer.inputFolder, { recursive: true });
  await mkdir(computer.programFolder, { recursive: true });
  await computer.renku(['init', computer.library, '--json'], computer.home);
  const films = COMPUTER_LIBRARIES[name];
  for (const film of films) {
    await createFilm(computer, film);
  }
  await computer.renku(['project', 'open', films[0].projectName, '--json'], computer.home);
  await writeFile(computer.commandLog, '');
  await writeAgentRenku(computer);
  return {
    folder,
    programFolder: computer.programFolder,
    renku: (args) => computer.renku(args, computer.home),
    commands: async () => parseCommandLog(await readFile(computer.commandLog, 'utf8')),
  };
}

function computerFolders(folder, evalRenku) {
  const home = path.join(folder, 'home');
  const computer = {
    folder,
    evalRenku,
    home,
    library: path.join(folder, 'library'),
    inputFolder: path.join(folder, 'fixture-input'),
    programFolder: path.join(folder, 'bin'),
    commandLog: path.join(folder, 'renku-commands.jsonl'),
  };
  return { ...computer, renku: (args, cwd) => runEvalRenku(computer, args, cwd) };
}

/**
 * The variables that make `home` the eval person's whole Renku install, as
 * the launcher pins them: config, state and the current Project.
 */
function renkuHomeVariables(home) {
  return {
    HOME: home,
    XDG_CONFIG_HOME: path.join(home, '.config'),
    XDG_STATE_HOME: path.join(home, '.local', 'state'),
    RENKU_TELEMETRY_DISABLED: '1',
  };
}

/** A developer's own database override never reaches the eval's renku. */
const UNSET_VARIABLES = ['RENKU_PROJECT_DATABASE_PATH'];

async function createFilm(computer, film) {
  await computer.renku(['create', film.projectName, '--title', film.title, '--json'], computer.home);
  const document = path.join(computer.inputFolder, `${film.projectName}-screenplay.json`);
  await writeFile(document, JSON.stringify({ operations: film.headings.map(sceneAdd) }, null, 2));
  await computer.renku(['screenplay', 'apply', '--project', film.projectName, '--file', document, '--json'], computer.home);
}

function sceneAdd(heading, index) {
  const key = `scene-${index + 1}`;
  return {
    operation: 'scene.add',
    scene: { key, heading, blocks: [{ key: `${key}-action`, type: 'action', text: 'The light changes.' }] },
    structureEntryKey: `${key}-entry`,
    placement: { at: 'end' },
  };
}

/** Writes the agent's `renku`: a shell script that runs computer-renku.mjs with the library's home, recording each command. */
async function writeAgentRenku(computer) {
  const unset = UNSET_VARIABLES.map((name) => `-u ${name}`).join(' ');
  const assignments = Object.entries(renkuHomeVariables(computer.home)).map(([name, value]) => `${name}=${shellQuote(value)}`).join(' ');
  const script = `#!/bin/sh\nexec env ${unset} ${assignments} ${shellQuote(process.execPath)} ${shellQuote(COMPUTER_RENKU)} ${shellQuote(computer.commandLog)} ${shellQuote(computer.evalRenku)} "$@"\n`;
  const program = path.join(computer.programFolder, 'renku');
  await writeFile(program, script);
  await chmod(program, 0o755);
}

/** Every recorded command, as its arguments joined by spaces. */
export function parseCommandLog(text) {
  return text.split('\n').filter((line) => line.trim() !== '').map((line) => JSON.parse(line).args.join(' '));
}

function shellQuote(value) {
  return `'${String(value).replaceAll("'", "'\\''")}'`;
}

/** Runs the eval renku in `cwd` for the library's home; answers its parsed JSON, or fails with renku's own error. */
async function runEvalRenku(computer, args, cwd) {
  const child = spawn(process.execPath, [computer.evalRenku, ...args], {
    cwd,
    env: { ...Object.fromEntries(Object.entries(process.env).filter(([name]) => !UNSET_VARIABLES.includes(name))), ...renkuHomeVariables(computer.home) },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let stdout = '';
  let stderr = '';
  child.stdout.on('data', (chunk) => (stdout += chunk.toString('utf8')));
  child.stderr.on('data', (chunk) => (stderr += chunk.toString('utf8')));
  const exitCode = await new Promise((resolve, reject) => {
    child.once('error', reject);
    child.once('close', (code) => resolve(code ?? 1));
  });
  if (exitCode !== 0) {
    throw new Error(`SKILLS_CLOUD_EVAL041 renku ${args.join(' ')} on the computer exited with ${exitCode}: ${(stderr || stdout).trim().slice(0, 600)}`);
  }
  return JSON.parse(stdout);
}
