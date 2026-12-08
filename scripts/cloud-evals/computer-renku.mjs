// The `renku` an eval's agent runs in the terminal on the eval person's
// computer (see computer-library.mjs): records the command in the run's log,
// then runs the studio checkout's eval renku with it.
//
//   node computer-renku.mjs <command log> <eval renku> <renku arguments>...
import { appendFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const [commandLog, evalRenku] = process.argv.splice(2, 2);
appendFileSync(commandLog, `${JSON.stringify({ args: process.argv.slice(2), cwd: process.cwd() })}\n`);
await import(pathToFileURL(evalRenku).href);
