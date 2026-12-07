# Configuration reference

**What this is.** Every option of every function of `@exponentialcms/ember`, with type, default and an example.
**When to use it.** Whenever you set an option.

Quick example, a store and live updates with every option set:

```ts
import { createExponentialStore, subscribeToChanges } from '@exponentialcms/ember';

const configured = createExponentialStore(client, {
  maxEntries: 300,
  ttlMs: 5 * 60_000,
  requestOptions: { headers: { 'X-Front-End': 'ember' } },
  onError: (error) => console.warn(error),
  now: Date.now,
});
const controller = new AbortController();
subscribeToChanges(client, configured, {
  classes: ['ng_article'],
  subtreeId: 2,
  signal: controller.signal,
  onEvent: (event, tags) => console.log(event.event, tags),
  onError: (error) => console.warn(error),
});
```

## `createExponentialStore(client, options)`

| Option | Type | Default | Description |
|---|---|---|---|
| `maxEntries` | `number` | `500` | Entries kept at most; rounded down, at least 1. The least recently used go first; a `load()` or `peek()` hit counts as a use. |
| `ttlMs` | `number` | `0` | Milliseconds an entry is fresh. `0`: until a tag drops it. A stale entry is removed when read. Negative counts as 0. |
| `requestOptions` | `Omit<RequestOptions, 'signal'>` | `{}` | Passed to every `execute()`: `headers`, `method`, `operationName`, `allowPartial`, `mutation`. |
| `onError` | `(error: unknown) => void` | `console.error` | Called with the error of an `onInvalidate()` listener that threw; the other listeners still run. |
| `now` | `() => number` | `Date.now` | The clock in milliseconds, for tests. |

`client` is anything with `execute()` (`QueryClient`): an `ExponentialClient`, or a test double.

```ts
import { createExponentialStore } from '@exponentialcms/ember';

// a store that never keeps anything for more than a minute (a site without live updates)
createExponentialStore(client, { ttlMs: 60_000 });
// a big catalogue: more entries
createExponentialStore(client, { maxEntries: 5_000 });
```

## `store.load(document, variables, options)`

| Option | Type | Default | Description |
|---|---|---|---|
| `force` | `boolean` | `false` | Ask the server even when the store has the answer or a request is on its way; the latest forced request wins. |
| `signal` | `AbortSignal` | none | Cancels the request: it rejects with `ExponentialAbortError` and nothing is stored. A signalled load gets a request of its own, never shared. |

`document` is a query string or a `TypedDocument` (`gql<Data, Variables>`); `variables` an object (optional).

## `subscribeToChanges(client, store, options)`

| Option | Type | Default | Description |
|---|---|---|---|
| `classes` | `string[]` | all | Only events of content of these class identifiers (sent as the variable `classes`). |
| `subtreeId` | `number` | all | Only events of content at or below this node. |
| `signal` | `AbortSignal` | none | Stops the subscription, like `stop()`. An already aborted signal starts nothing. |
| `onEvent` | `(event: ContentEvent, tags: string[]) => void` | none | Called after each event with the tags it invalidated. |
| `onError` | `(error: unknown) => void` | `console.error` | Called with an error of `onEvent` or of the store (the subscription goes on), and once when the subscription fails for good. |

`client` is anything with `subscribe()` (`SubscribeClient`); `store` anything with `invalidate(tags)`. The returned
object is `{ stop(): void; done: Promise<void> }`; `done` never rejects.

## `changesDocument(options)`

Takes `classes` and `subtreeId` as above and returns `{ document, variables }`.

## Helpers

| Function | Arguments | Options |
|---|---|---|
| `expRichText(xmlOrDocument, options)` | XML string, parsed document, `null` or `undefined` | the `RenderOptions` of `@exponentialcms/richtext` `toHtml()`: `links` (the field `links` of the GraphQL answer), `resolveLink`, `headingOffset` (not a finite number: 0), `renderEmbed`, `renderCustom` ... |
| `expImageSrc(image, alias)` | Image value, alias | none |
| `expImageAttributes(image, alias, options)` | Image value, alias | `srcSetAliases: string[]`, `sizes: string` (only with a srcset), `alt: string` (fallback) |

In a template, options are named arguments: `{{expImageAttributes @image "i1200" sizes="100vw"}}`.

## The client's options

The store uses the client you give it. Its options (`url`, `siteaccess`, `auth`, `timeoutMs`, `retry`, `fetch`,
`middleware` ...) are those of `@exponentialcms/client`; see its configuration reference.

## Server-side settings

What the site must allow (CORS origins, exposed headers, `AnonymousSubscriptions`) is in
[exponential-background.md](exponential-background.md#server-settings-that-matter-to-a-client).
