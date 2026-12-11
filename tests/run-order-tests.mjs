import { build } from 'esbuild';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
const directory = await mkdtemp(join(tmpdir(), 'zoki-orders-'));
try {
  const suites = ['order', 'telegram', 'notifications', 'notification-handlers', 'sheets-sync'];
  await build({entryPoints:suites.map(name => `tests/${name}.test.ts`), bundle:true, platform:'node', format:'cjs', outdir:directory, outExtension:{'.js':'.cjs'}, logLevel:'warning'});
  const result = spawnSync(process.execPath, ['--test', ...suites.map(name => join(directory, `${name}.test.cjs`))], {stdio:'inherit', env:process.env});
  process.exitCode = result.status ?? 1;
} finally { await rm(directory, {recursive:true, force:true}); }
