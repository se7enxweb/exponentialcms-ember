// Dropping entries by cache tags, ez-all, listeners, and answers from before a change never stored.
import assert from 'node:assert/strict';
import { createClient } from '@exponentialcms/client';
import { createExponentialStore } from '@exponentialcms/ember';
import { mockSite, show } from '../_mock/site.js';

let slowRelease: (() => void) | undefined;
const site = mockSite({
  operations: {
    Article: () => ({ data: { name: 'Article' }, cacheTags: ['ez-all', 'c312', 'l868', 'pl556'] }),
    About: () => ({ data: { name: 'About' }, cacheTags: ['ez-all', 'c58', 'l60', 'pl2'] }),
    Slow: () => new Promise((resolve) => (slowRelease = () => resolve({ data: { name: 'old content' }, cacheTags: ['c999'] }))),
  },
});
const client = createClient({ url: 'https://www.example.com', fetch: site.fetch });
const errors: unknown[] = [];
const store = createExponentialStore(client, { onError: (error) => errors.push(error) });

const seen: string[] = [];
const stopListening = store.onInvalidate((tags, dropped) => seen.push(`${tags.join(' ')} -> ${dropped}`));
store.onInvalidate(() => {
  throw new Error('a broken listener');
});

await store.load('query Article { a }');
await store.load('query About { a }');
assert.equal(store.size, 2);

// an editor publishes object 312: only the article goes
assert.equal(store.invalidate(['c312', 'l868']), 1);
assert.equal(store.peek('query Article { a }'), undefined);
assert.ok(store.peek('query About { a }'));
// the broken listener was reported, the other one still ran
assert.equal(errors.length, 1);
assert.deepEqual(seen, ['c312 l868 -> 1']);

// a request on its way while invalidate() runs is answered, but not stored
const pending = store.load('query Slow { a }');
await new Promise((resolve) => setTimeout(resolve, 5));
store.invalidate(['c999']);
slowRelease?.();
assert.deepEqual(await pending, { name: 'old content' });
assert.equal(store.peek('query Slow { a }'), undefined);

// ez-all (a whole cache clear) empties the store
stopListening();
assert.equal(store.invalidate(['ez-all']), 1);
assert.equal(store.size, 0);
show(seen);

// clear() empties it without telling listeners
await store.load('query About { a }');
store.clear();
assert.equal(store.size, 0);
assert.equal(seen.length, 2);
