import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { once } from 'node:events';
import { createServer } from 'node:http';
import test from 'node:test';
import vm from 'node:vm';
import * as THREE from '../vendor/three/build/three.module.js';

const assets = JSON.parse(await readFile(new URL('../stl-models.json', import.meta.url), 'utf8'));
const context = vm.createContext({ TextDecoder });
const threeModule = new vm.SyntheticModule(Object.keys(THREE), function () {
  for (const [name, value] of Object.entries(THREE)) this.setExport(name, value);
}, { context });
const loaderModule = new vm.SourceTextModule(await readFile(
  new URL('../vendor/three/examples/jsm/loaders/STLLoader.js', import.meta.url), 'utf8',
), { context });
await loaderModule.link(() => threeModule);
await loaderModule.evaluate();
const loader = new loaderModule.namespace.STLLoader();

test('the STL collection covers both encodings and a range of complexity', () => {
  assert.equal(assets.length, 24);
  assert.equal(new Set(assets.map((asset) => asset.sha256)).size, assets.length);
  assert.deepEqual(new Set(assets.map((asset) => asset.encoding)), new Set(['ASCII', 'Binary']));
  assert.deepEqual(new Set(assets.map((asset) => asset.complexity)), new Set(['Low', 'Medium', 'High']));
  assert.equal(assets[0].triangles, 12);
  assert.equal(assets.at(-1).triangles, 225706);
  for (let i = 1; i < assets.length; i++) assert.ok(assets[i - 1].triangles <= assets[i].triangles);
});

for (const asset of assets) {
  test(`the real STLLoader parses ${asset.name} with matching geometry and provenance`, async () => {
    const data = await readFile(new URL(`../${asset.url}`, import.meta.url));
    assert.equal(data.length, asset.bytes);
    assert.equal(createHash('sha256').update(data).digest('hex'), asset.sha256);
    assert.match(asset.source, /^https:\/\/github\.com\/[^/]+\/[^/]+\/blob\/[a-f0-9]{40}\//);
    assert.match(asset.licenseUrl, /^https:\/\//);
    const geometry = loader.parse(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength));
    try {
      const positions = geometry.getAttribute('position');
      assert.equal(positions.count, asset.triangles * 3);
      assert.ok(positions.array.every(Number.isFinite));
      geometry.computeBoundingBox();
      assert.ok(!geometry.boundingBox.isEmpty());
      assert.ok(geometry.boundingBox.getSize(new THREE.Vector3()).length() > 0);
      if (asset.encoding === 'Binary') {
        assert.equal(data.length, 84 + data.readUInt32LE(80) * 50);
      } else {
        assert.match(data.toString('utf8'), /^solid/);
        assert.ok(geometry.groups.length > 0);
      }
      if (asset.name === 'Colored STL sample') {
        assert.equal(geometry.hasColors, true);
        assert.equal(geometry.getAttribute('color').count, positions.count);
        assert.ok(geometry.alpha >= 0 && geometry.alpha <= 1);
      }
    } finally {
      geometry.dispose();
    }
  });
}

test('the bundled STL addon loads ASCII and binary files over HTTP with the bundled Three.js build', async () => {
  const samples = [
    assets.find((asset) => asset.name === 'Slotted disk'),
    assets.find((asset) => asset.name === 'Colored STL sample'),
  ];
  const bodies = await Promise.all(samples.map((asset) => readFile(new URL(`../${asset.url}`, import.meta.url))));
  const server = createServer((request, response) => {
    const body = bodies[Number(request.url.slice(1))];
    response.writeHead(200, { 'Content-Type': 'model/stl', 'Content-Length': body.length });
    response.end(body);
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const previousProgressEvent = globalThis.ProgressEvent;
  // Node provides fetch but not the browser progress event used by FileLoader.
  globalThis.ProgressEvent = class extends Event {
    constructor(type, init) { super(type); Object.assign(this, init); }
  };
  try {
    for (const [index, asset] of samples.entries()) {
      const geometry = await loader.loadAsync(`http://127.0.0.1:${server.address().port}/${index}`);
      try {
        assert.equal(geometry.getAttribute('position').count, asset.triangles * 3);
        if (asset.name === 'Colored STL sample') assert.equal(geometry.hasColors, true);
      } finally {
        geometry.dispose();
      }
    }
  } finally {
    if (previousProgressEvent === undefined) delete globalThis.ProgressEvent;
    else globalThis.ProgressEvent = previousProgressEvent;
    await new Promise((resolve) => server.close(resolve));
  }
});
