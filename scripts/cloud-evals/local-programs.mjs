// Finds the programs an eval needs on this computer: the AI apps themselves
// and anything a case `requires`, such as Blender.
import { accessSync, constants, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

/** Where a program is installed outside PATH, by name. */
const APP_LOCATIONS = {
  blender: ['/Applications/Blender.app/Contents/MacOS/Blender'],
};

/** The program's path, from PATH or its known install location; null when it is not installed. */
export function findProgram(name, { searchPath = process.env.PATH ?? '', locations = APP_LOCATIONS } = {}) {
  const candidates = [...searchPath.split(path.delimiter).filter(Boolean).map((folder) => path.join(folder, name)), ...(locations[name] ?? [])];
  return candidates.find(isExecutable) ?? null;
}

function isExecutable(file) {
  try {
    accessSync(file, constants.X_OK);
    return true;
  } catch {
    return false;
  }
}

/**
 * The environment an eval's agent runs in: a `renku` that says it is not
 * installed comes first on PATH, so the agent sees a computer without Renku,
 * the way a Renku Cloud user's computer is. Without it, an agent on a computer
 * with Renku would find both places and ask which film to work on.
 * Writes the stand-in into `folder`.
 */
export function cloudOnlyEnvironment(environment, folder) {
  mkdirSync(folder, { recursive: true });
  writeFileSync(path.join(folder, 'renku'), '#!/bin/sh\necho "renku: command not found" >&2\nexit 127\n', { mode: 0o755 });
  return { ...environment, PATH: [folder, environment.PATH].filter(Boolean).join(path.delimiter) };
}
