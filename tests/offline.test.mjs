import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import vm from 'node:vm';

const worker = await fs.readFile(new URL('../public/sw.js', import.meta.url), 'utf8');
for (const failure of ['offline', 'server error']) {
  test(`offline shell uses the current release with an older cache present: ${failure}`, async () => {
    const handlers = {};
    const fresh = new Response('current release');
    const stale = new Response('previous release');
    vm.runInNewContext(worker, {
      self: { location: { origin: 'https://form.example' }, addEventListener: (name, handler) => { handlers[name] = handler; } },
      URL, Response,
      caches: {
        match: async () => stale,
        open: async () => ({ match: async () => fresh }),
      },
      fetch: async () => { if (failure === 'offline') throw new Error('Offline'); return new Response('Unavailable', { status: 503 }); },
    });
    let response;
    handlers.fetch({ request: { method: 'GET', url: 'https://form.example/', mode: 'navigate' }, respondWith: value => { response = value; } });
    assert.equal(await (await response).text(), 'current release');
  });
}
