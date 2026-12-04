# Testing

**What this is.** How to test routes, components and services that use `@exponentialcms/ember` without a site: a mock
fetch for the client, test doubles for the store, and Ember's own test helpers. **When to use it.** Unit and
acceptance tests, CI.

Quick example, a store over a test double (no network at all):

```ts
import { createExponentialStore, type QueryClient } from '@exponentialcms/ember';

const fake: QueryClient = { execute: async () => ({ data: { node: { name: 'Test' } }, cacheTags: ['c1'] }) as never };
const testStore = createExponentialStore(fake);
const data = await testStore.load('{ node(id: 2) { name } }');
```

## Three levels

| Level | Replace | Good for |
|---|---|---|
| store logic | the client with a `QueryClient` object | your own invalidation, listeners, keys |
| client and store together | the client's `fetch` with a mock site | real headers, cache tags, errors, subscriptions |
| the Ember app | the `exponential` service, or the client's `fetch` | acceptance tests of routes and templates |

## A mock site

[`examples/_mock/site.ts`](../examples/_mock/site.ts) answers like `/api/graphql` by operation name, with cache tags,
errors, rate limits and Server-Sent Events. Copy it into your tests:

```ts
import { createClient } from '@exponentialcms/client';
import { createExponentialStore } from '@exponentialcms/ember';
import { mockSite } from '../examples/_mock/site.js';

const site = mockSite({ operations: { Article: () => ({ data: { node: { name: 'A' } }, cacheTags: ['c312'] }) } });
const mocked = createExponentialStore(createClient({ url: 'https://test.invalid', fetch: site.fetch }));
await mocked.load('query Article { node(id: 868) { name } }');
mocked.invalidate(['c312']);
```

The `@exponentialcms/mock` package (a full GraphQL mock of a site) can stand in for the site the same way, once it is
published.

## In an Ember app

Replace the service in a test:

```js
// tests/acceptance/article-test.js
import { module, test } from 'qunit';
import { setupApplicationTest } from 'my-app/tests/helpers';
import { visit } from '@ember/test-helpers';
import Service from '@ember/service';
import { createExponentialStore } from '@exponentialcms/ember';

module('Acceptance | article', function (hooks) {
  setupApplicationTest(hooks);

  test('shows the article', async function (assert) {
    this.owner.register('service:exponential', class extends Service {
      store = createExponentialStore({ execute: async () => ({ data: { node: { name: 'Test article' } }, cacheTags: [] }) });
    });
    await visit('/article/868');
    assert.dom('h1').hasText('Test article');
  });
});
```

## Testing live updates

Give `subscribeToChanges()` a `SubscribeClient` whose `subscribe()` yields the events you want, then `await done`:

```ts
import { createExponentialStore, subscribeToChanges, type SubscribeClient } from '@exponentialcms/ember';

const oneEvent: SubscribeClient = {
  subscribe: async function* () {
    yield { id: '1', data: { contentEvents: { id: 'e', event: 'update', time: 't', objectId: 312 } } } as never;
  },
};
const target = createExponentialStore({ execute: async () => ({ data: {}, cacheTags: ['c312'] }) as never });
await target.load('{ a }');
await subscribeToChanges(oneEvent, target).done;
// target.size === 0
```

## What a mock cannot tell you

Whether your queries fit the site's schema, whether CORS exposes the cache tags, whether subscriptions are allowed.
Keep one test against a test site (never production).
