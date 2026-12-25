// Two Nearcast computers find each other by broadcast.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDiscovery } from '../server/utils/discovery.js';

test('two computers see each other, and one that leaves is forgotten', async (t) => {
  const port = 40000 + Math.floor(Math.random() * 20000);
  const make = (name, httpPort) => createDiscovery({ name, httpPort, httpsPort: null, port, intervalMs: 300 });
  const a = make('Office PC', 3002);
  const b = make('Living Room PC', 3102);
  t.after(() => { a.close(); b.close(); });
  const until = async (check) => {
    for (let i = 0; i < 40 && !check(); i++) await new Promise((r) => setTimeout(r, 100));
    assert.ok(check());
  };
  await until(() => a.list().length === 1 && b.list().length === 1);
  assert.equal(a.list()[0].name, 'Living Room PC');
  assert.equal(b.list()[0].httpPort, 3002);
  assert.deepEqual(Object.keys(a.list()[0]).sort(), ['httpPort', 'httpsPort', 'ip', 'name']);
  b.close();
  await until(() => a.list().length === 0);
});
