# Caching

**What this is.** How the store caches answers in the browser, how cache tags drop them, and how that combines with
the server's caches and a CDN. **When to use it.** Deciding how fresh pages must be.

Quick example:

```ts
const tags = store.tagsOf('query ($id: Int) { node(id: $id) { name } }', { id: 868 }); // ['ez-all', 'c312', 'l868', ...]
if (tags) store.invalidate(['c312']);
```

## The caches involved

| Cache | Where | Freshness |
|---|---|---|
| the store | the browser tab (or one FastBoot request) | until a tag drops an entry, `ttlMs`, or the size bound |
| the server's response cache | the Exponential host | persisted queries only; expired on every publish |
| a CDN in front of the API | between the browser and the site | ad-hoc answers are `private, no-store`: not cached; anonymous persisted `GET`s may be |
| a CDN in front of FastBoot pages | your hosting | as your FastBoot server sets `Cache-Control` |

## Cache tags in the store

Every answer of a query carries `X-Exponential-Cache-Tags` (`ez-all c312 ct16 s1 l868 pl556 p2 p556`). The store
keeps them per entry (`tagsOf()`), and `invalidate(tags)` drops the entries that carry any of them. In the browser
the header must be exposed by CORS (`ExposedHeaders[]`), or every answer has no tags and only `ez-all`, `clear()`,
`ttlMs` or the size bound drop entries.

## Choosing a freshness strategy

| Site | Strategy |
|---|---|
| content changes rarely, no sign-in | `ttlMs` of a few minutes |
| content changes during the day, visitors sign in | `subscribeToChanges()` and `router.refresh()` |
| the app itself writes content | invalidate the tags of what it wrote, or `{ force: true }` on the next load |
| a FastBoot site behind a CDN | short CDN lifetimes, or purge the CDN from a webhook receiver on your server |

## Persisted queries

`requestOptions` applies to `execute()` only; the store has no persisted-query path. For anonymous public pages that
need the server's response cache, call `client.persisted()` in the route yourself.
