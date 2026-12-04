# The store (deep dive)

**What this is.** Everything `createExponentialStore()` does: keys, shared requests, forced reloads, invalidation,
bounds, time to live, and the edge cases. **When to use it.** Designing data loading for an Ember app.

Quick example:

```ts
import { createExponentialStore } from '@exponentialcms/ember';

const articles = createExponentialStore(client, { maxEntries: 300 });
const page = await articles.load('query ($id: Int) { node(id: $id) { name } }', { id: 868 });
articles.invalidate(['c312']); // an editor published object 312
```

## The key of an entry

`document` + `stableKey(variables)`. `stableKey` sorts object keys, leaves out `undefined` properties, turns
`undefined` in arrays into `null`, and uses `toJSON()` (a `Date` becomes its ISO string). So:

| These two loads | Same entry? |
|---|---|
| `load(Q, { a: 1, b: 2 })` and `load(Q, { b: 2, a: 1 })` | yes |
| `load(Q, { a: 1, b: undefined })` and `load(Q, { a: 1 })` | yes |
| `load(Q, { day: new Date(0) })` and `load(Q, { day: new Date(1) })` | no |
| `load(Q)` and `load(Q, {})` | no (`null` and `{}`) |
| the same query with other whitespace | no: the document text is part of the key |

Keep each query in one constant, so the text is always the same.

## Loading

| Situation | `load()` does |
|---|---|
| a fresh entry exists | resolves with its data, no request; marks it most recently used |
| the same key is on its way | returns the same promise (one request) |
| neither | sends `client.execute(document, variables, requestOptions)` and stores the answer |
| `force: true` | always sends; the newest forced request is the one that is stored |
| the request fails | rejects with the client's error; nothing is stored, and the next load asks again |

Data is stored by reference and returned as is: never change it in place, or every later reader sees the change. Copy
it with `structuredClone()` before editing.

`peek()` and `tagsOf()` read an entry without a request; both count as a use and both remove a stale entry.

## Invalidation

`invalidate(tags)` drops every entry whose answer's cache tags include one of `tags`, and returns how many it dropped.

- `ez-all` in the list empties the store, also entries whose answer did not carry `ez-all`.
- Every call bumps an internal generation and forgets the requests on their way: an answer that arrives after the
  call is returned to its caller but not stored (it may show the content from before the change), and a new `load()`
  of the same key sends a new request instead of joining the old one.
- Every call, even one that drops nothing, calls each `onInvalidate()` listener with the tags and the count. A
  listener that throws is reported to `onError`; the others still run.

Where tags come from: the webhook receiver of `@exponentialcms/client` (on a server of yours), `subscribeToChanges()`
(in the app), or your own code after a mutation.

```ts
// after a mutation in the app: drop what it changed
import { tagsForEvent } from '@exponentialcms/client';

store.invalidate(tagsForEvent({ objectId: 312, nodeIds: [868], parentNodeIds: [556] }));
```

`clear()` empties the store and forgets requests on their way, without calling listeners.

## Bounds and time to live

- `maxEntries` (500): past it, the least recently used entry goes. Each entry holds one answer's data and its tags.
- `ttlMs` (0): with a value, an entry older than that is stale; it is removed when read, and `load()` asks again.
  Use it on sites without live updates, as a safety net.

## Cancelling a load

Pass `signal` to `load()` to cancel its request, typically when the visitor leaves the route before it answered:

```ts
import { createExponentialStore } from '@exponentialcms/ember';

declare const store: ReturnType<typeof createExponentialStore>;
const controller = new AbortController();
const pending = store.load('query Menu { siteaccess { name } }', undefined, { signal: controller.signal });
controller.abort(); // pending rejects with the client's ExponentialAbortError
await pending.catch(() => undefined);
```

In a route, keep the controller and abort it when the route is left:

```ts
import { createExponentialStore } from '@exponentialcms/ember';

declare const store: ReturnType<typeof createExponentialStore>;
class ArticleRoute {
  private controller: AbortController | undefined;
  model(params: { id: string }): Promise<unknown> {
    this.controller?.abort();
    this.controller = new AbortController();
    return store.load('query A($id: Int!) { node(id: $id) { name } }', { id: Number(params.id) }, { signal: this.controller.signal });
  }
  deactivate(): void {
    this.controller?.abort(); // Ember calls deactivate when the route is left
  }
}
```

| | Without `signal` | With `signal` |
|---|---|---|
| a stored, fresh answer | returned at once | returned at once |
| a request of the same key on its way | shared | not shared: a request of its own, so cancelling it never cancels another load |
| cancelled | (cannot be) | rejects with `ExponentialAbortError`; nothing is stored |
| answered | stored | stored, unless it was cancelled, `invalidate()` ran meanwhile, or another request of the key is on its way |

## Edge cases

- A query whose answer carries no cache tags (a mutation, an old server) is only dropped by `ez-all`, by `clear()`,
  by the size bound or by `ttlMs`.
- `requestOptions` cannot carry a signal; pass one per load instead (see [Cancelling a load](#cancelling-a-load)).
- One store belongs to one client and so one siteaccess and one set of credentials. Use two stores for two
  siteaccesses.
- Under FastBoot each request gets its own service and so its own store; see
  [rendering-ssr-ssg-edge.md](rendering-ssr-ssg-edge.md).
