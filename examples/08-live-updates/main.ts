// subscribeToChanges(): content events of the site drop the store's entries by their cache tags.
import assert from 'node:assert/strict';
import { apiKey, createClient, type ContentEvent } from '@exponentialcms/client';
import { changesDocument, createExponentialStore, subscribeToChanges } from '@exponentialcms/ember';
import { mockSite, show } from '../_mock/site.js';

const event = (e: Partial<ContentEvent>) => ({ data: { contentEvents: { id: 'e', event: 'update', time: '2026-12-04T10:00:00Z', ...e } } });
const site = mockSite({
  operations: {
    Article: () => ({ data: { name: 'Article' }, cacheTags: ['ez-all', 'c312', 'l868'] }),
    About: () => ({ data: { name: 'About' }, cacheTags: ['ez-all', 'c58', 'l60'] }),
    ExponentialChanges: () => ({
      events: [
        { id: '1.1', data: event({ objectId: 312, nodeIds: [868] }) },
        { id: '1.2', data: event({ event: 'clear' }) },
        { event: 'complete' },
      ],
    }),
  },
});
// in a browser: sign in as the visitor (bearerToken); never an API key in an Ember app. This is a server-side test.
const client = createClient({ url: 'https://www.example.com', auth: apiKey('expk_1_test'), fetch: site.fetch });
const store = createExponentialStore(client);
await store.load('query Article { a }');
await store.load('query About { a }');

const dropped: string[][] = [];
store.onInvalidate((tags) => dropped.push(tags));
const handled: string[] = [];
const changes = subscribeToChanges(client, store, {
  classes: ['ng_article'],
  subtreeId: 2,
  onEvent: (e, tags) => handled.push(`${e.event}: ${tags.join(' ')}`),
  onError: (error) => assert.fail(String(error)),
});
await changes.done;
show(handled);

assert.deepEqual(dropped[0], ['c312', 'l868', 'dq']); // dq: lists and searches can change with any content
assert.deepEqual(dropped[1], ['ez-all']); // a cache clear on the site empties the store
assert.equal(store.size, 0);

// the document it sends: filters travel as variables
const sent = site.requests.find((r) => r.operationName === 'ExponentialChanges');
assert.deepEqual(sent?.variables, { classes: ['ng_article'], subtreeId: 2 });
assert.equal(changesDocument().variables && Object.keys(changesDocument().variables).length, 0);
assert.match(changesDocument({ classes: ['folder'] }).document, /contentEvents\(classes: \$classes\)/);

// stop() ends a subscription; done settles without an error
const second = subscribeToChanges(client, store);
second.stop();
await second.done;
