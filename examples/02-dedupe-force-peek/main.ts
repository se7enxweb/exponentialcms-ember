// One request for loads at once, force: true for a reload, peek() and tagsOf() without a request.
import assert from 'node:assert/strict';
import { createClient } from '@exponentialcms/client';
import { createExponentialStore, type LoadOptions } from '@exponentialcms/ember';
import { mockSite, show } from '../_mock/site.js';

let version = 1;
const site = mockSite({
  operations: {
    Menu: () => new Promise((resolve) => setTimeout(() => resolve({ data: { menu: [`v${version}`] }, cacheTags: ['ez-all', 'pl2'] }), 20)),
  },
});
const client = createClient({ url: 'https://www.example.com', fetch: site.fetch });
const store = createExponentialStore(client);
const MENU = 'query Menu { menu: children(parentId: 2) { nodes { name } } }';

// three loads at once (three components of one page): one request
const [a, b, c] = await Promise.all([store.load(MENU), store.load(MENU), store.load(MENU)]);
assert.equal(site.requests.length, 1);
assert.ok(a === b && b === c);

// peek and tagsOf read the store only
assert.deepEqual(store.peek(MENU), { menu: ['v1'] });
assert.deepEqual(store.tagsOf(MENU), ['ez-all', 'pl2']);
assert.equal(store.peek('query Other { x }'), undefined);
assert.equal(store.tagsOf('query Other { x }'), undefined);

// force: true asks the server again (a "reload" button) and stores the new answer
version = 2;
const reload: LoadOptions = { force: true };
const fresh = await store.load<{ menu: string[] }>(MENU, undefined, reload);
show(fresh, 'requests:', site.requests.length);
assert.deepEqual(fresh, { menu: ['v2'] });
assert.equal(site.requests.length, 2);
assert.deepEqual(store.peek(MENU), { menu: ['v2'] });

// an error is not stored: the next load asks again
const failing = createExponentialStore({ execute: () => Promise.reject(new Error('down')) });
await assert.rejects(failing.load(MENU), /down/);
assert.equal(failing.size, 0);

// signal: leaving the route cancels the request; the cancelled answer is not stored
const SIDEBAR = 'query Menu { sidebar: children(parentId: 60) { nodes { name } } }';
const leave = new AbortController();
const leaving = store.load(SIDEBAR, undefined, { signal: leave.signal, force: true });
setTimeout(() => leave.abort(), 5);
await assert.rejects(leaving, { name: 'ExponentialAbortError' });
assert.equal(store.peek(SIDEBAR), undefined);
