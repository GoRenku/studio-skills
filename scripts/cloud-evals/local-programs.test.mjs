import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { cloudOnlyEnvironment } from './local-programs.mjs';

test('an eval agent finds no working renku on PATH, and keeps every other program', () => {
  const folder = mkdtempSync(path.join(os.tmpdir(), 'renku-eval-path-'));
  try {
    const environment = cloudOnlyEnvironment({ PATH: '/usr/bin:/bin', HOME: '/home/eval' }, path.join(folder, 'no-local-renku'));
    assert.equal(environment.HOME, '/home/eval');
    assert.equal(environment.PATH, `${path.join(folder, 'no-local-renku')}${path.delimiter}/usr/bin:/bin`);
    const renku = spawnSync('renku', ['project', 'current'], { env: environment, encoding: 'utf8' });
    assert.equal(renku.status, 127);
    assert.match(renku.stderr, /renku: command not found/);
    assert.equal(spawnSync('sh', ['-c', 'command -v ls'], { env: environment }).status, 0);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
});
