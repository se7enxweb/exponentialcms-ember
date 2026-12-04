// maxEntries (least recently used go first), ttlMs with an injected clock, and requestOptions on every request.
import assert from 'node:assert/strict';
import { createClient } from '@exponentialcms/client';
import { createExponentialStore, type ExponentialStoreOptions } from '@exponentialcms/ember';
import { mockSite, show } from '../_mock/site.js';

const site = mockSite({ fallback: (request) => ({ data: { id: request.variables?.['id'] ?? null } }) });
const client = createClient({ url: 'https://www.example.com', fetch: site.fetch });

let clock = 1_000;
const options: ExponentialStoreOptions = {
  maxEntries: 2,
  ttlMs: 60_000,
  now: () => clock,
  requestOptions: { headers: { 'X-Front-End': 'ember' } },
};
const store = createExponentialStore(client, options);
const DOC = 'query Node($id: Int) { node(id: $id) { name } }';

await store.load(DOC, { id: 1 });
await store.load(DOC, { id: 2 });
store.peek(DOC, { id: 1 }); // reading counts as a use: 1 is now the most recent
await store.load(DOC, { id: 3 }); // a third entry: the least recently used (2) goes
assert.equal(store.size, 2);
assert.ok(store.peek(DOC, { id: 1 }));
assert.equal(store.peek(DOC, { id: 2 }), undefined);

// after the time to live an entry is stale: peek gives nothing and load asks again
clock += 60_000;
assert.equal(store.peek(DOC, { id: 1 }), undefined);
const before = site.requests.length;
await store.load(DOC, { id: 1 });
assert.equal(site.requests.length, before + 1);

assert.equal(site.requests[0]?.headers.get('X-Front-End'), 'ember');
show('entries', store.size, 'requests', site.requests.length);
