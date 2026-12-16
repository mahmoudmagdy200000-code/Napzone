import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
const root = fileURLToPath(new URL('../', import.meta.url));
// Stay below the package root so emitted modules can resolve installed packages.
const output = await mkdtemp(join(root, '.api-runtime-'));

try {
  const compile = spawnSync(process.execPath, [
    require.resolve('typescript/lib/tsc.js'),
    '--outDir', output, '--rootDir', root,
    '--target', 'ES2022', '--module', 'NodeNext', '--moduleResolution', 'NodeNext',
    '--strict', '--skipLibCheck',
    'api/catalog.ts', 'api/order.ts', 'api/notifications.ts'
  ], { cwd: root, stdio: 'inherit' });
  assert.equal(compile.status, 0, 'The API must compile as native Node ES modules');
  await writeFile(join(output, 'package.json'), '{"type":"module"}\n');

  const catalogUrl = pathToFileURL(join(output, 'api/catalog.js')).href;
  const orderUrl = pathToFileURL(join(output, 'api/order.js')).href;
  const notificationsUrl = pathToFileURL(join(output, 'api/notifications.js')).href;
  const script = `
    import assert from 'node:assert/strict';
    import catalog from ${JSON.stringify(catalogUrl)};
    import order from ${JSON.stringify(orderUrl)};
    import notifications from ${JSON.stringify(notificationsUrl)};
    function response() {
      return {
        statusCode: 200, body: undefined,
        setHeader() {},
        status(code) { this.statusCode = code; return this; },
        json(body) { this.body = body; return this; }
      };
    }
    const catalogResponse = response();
    await catalog({method: 'GET'}, catalogResponse);
    assert.equal(catalogResponse.statusCode, 200);
    assert.deepEqual(catalogResponse.body.products.map(product => product.price), [1300, 1100, 1100, 1300]);
    const cargo = catalogResponse.body.products.find(product => product.id === 'ZK009');
    assert.equal(cargo.images.length, 5);
    assert.equal(cargo.variants[0].color, 'Fuchsia');
    assert.deepEqual(cargo.variants[0].sizeOptions, ['6','8','10','12','14','16']);
    const knit = catalogResponse.body.products.find(product => product.id === 'ZK008');
    assert.equal(knit.price, 1100);
    assert.deepEqual(knit.variants.map(v => v.color), ['Ivory', 'Grey', 'Chocolate', 'Burgundy']);
    assert.equal(knit.colorways.length, 4);
    assert.equal(catalogResponse.body.checkoutEnabled, false);
    const orderResponse = response();
    await order({method: 'GET'}, orderResponse);
    assert.equal(orderResponse.statusCode, 405);
    const notificationsResponse = response();
    await notifications({method: 'GET', headers: {}}, notificationsResponse);
    assert.equal(notificationsResponse.statusCode, 401);
    assert.deepEqual(notificationsResponse.body, {error: 'Unauthorized'});
    console.log('Native ESM API import and handler smoke test passed.');
  `;
  const runtime = spawnSync(process.execPath, ['--input-type=module', '--eval', script], {
    cwd: root, stdio: 'inherit',
    env: { ...process.env, ZOKI_CATALOG_SOURCE: 'launch', ZOKI_CHECKOUT_ENABLED: 'false' }
  });
  assert.equal(runtime.status, 0, 'Emitted API handlers must run in Node without bundling');
} finally {
  await rm(output, { recursive: true, force: true });
}
