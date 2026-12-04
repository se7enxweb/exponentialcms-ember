# Live updates (deep dive)

**What this is.** How `subscribeToChanges()` keeps the store current: the subscription it opens, how events become
invalidations, how the page refreshes, failures, and what the site needs. **When to use it.** An app that should show
editors' changes without a reload and without a webhook endpoint of your own.

Quick example:

```ts
import { subscribeToChanges } from '@exponentialcms/ember';

const changes = subscribeToChanges(client, store, { classes: ['ng_article'] });
store.onInvalidate(() => console.log('refresh the route'));
changes.stop(); // in the service's willDestroy()
```

## What it sends

`changesDocument(options)` builds the document:

```graphql
subscription ExponentialChanges($classes: [String!], $subtreeId: Int) {
  contentEvents(classes: $classes, subtreeId: $subtreeId) {
    id event time objectId nodeIds mainNodeId parentNodeIds oldParentNodeId newParentNodeId
  }
}
```

Only the declared filters are included; with none it is `contentEvents { ... }`. The client posts it to
`/api/graphql/subscribe` and reads Server-Sent Events, reconnecting with `Last-Event-ID` when the server ends a
stream (every 280 s), so no event the server's journal still holds is lost.

## From event to invalidation

| Event | Tags invalidated |
|---|---|
| `publish`, `update`, `hide`, `reveal`, `trash`, `delete`, `move` | `tagsForEvent(event)`: `c<object>`, `l<node>`, `pl<parent>`, `l<parent>`, `p<parent>` (old and new parent of a move), and `dq` (searches and lists that can change with any content) |
| `clear` (the site's caches were cleared) | `ez-all`: the store empties |
| an event with no ids | `ez-all` |

After each event: `store.invalidate(tags)`, then `onEvent(event, tags)`.

## Refreshing the page

The store only drops entries. To show the change, refresh the current route from a listener:

```js
this.store.onInvalidate((tags, dropped) => {
  if (dropped > 0) this.router.refresh(); // Ember 4.1+: runs the model hooks again
});
```

Checking `dropped` avoids refreshing for changes the page does not show.

## Failures

| Failure | What happens |
|---|---|
| `onEvent` throws | reported to `onError`; the next events still arrive |
| `store.invalidate()` throws (a listener's error is already caught inside the store) | reported to `onError`; the loop goes on |
| the connection drops or the server ends the stream | the client reconnects with its retry settings |
| the subscription fails for good (401 without refresh, `FORBIDDEN`, `SUBSCRIPTION_LIMIT`, retries used up) | reported to `onError` once; `done` resolves |
| `stop()` or the `signal` aborts | the stream is closed; `done` resolves; nothing is reported |

`done` never rejects, so `await changes.done` is safe in `willDestroy()` or tests.

## What the site needs

- Subscriptions on (`Subscriptions=enabled`, the default).
- Signed-in subscribers: anonymous subscriptions are off by default (`AnonymousSubscriptions=disabled`). In a browser,
  sign the visitor in with an OAuth token (`bearerToken()`); **never** an API key, which the built app would make
  public. An administrator may switch anonymous subscriptions on for a public site.
- CORS for your origin on `/api/graphql/subscribe`.
- A reverse proxy that does not buffer `text/event-stream`.
- Limits: 5 open subscriptions per user and 10 per IP address by default. One per app instance is enough; do not
  open one per component.

## Without subscriptions

- A short `ttlMs` on the store.
- Webhooks to a server of yours that tells the app (or invalidates a FastBoot cache).
- Invalidating after the app's own mutations (see [store.md](store.md#invalidation)).
