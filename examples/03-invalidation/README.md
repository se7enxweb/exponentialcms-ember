# 03: Invalidation

**Shows:** `invalidate(tags)`, `ez-all`, `onInvalidate(listener)` and its unsubscribe function, the `onError` option
for a listener that throws, `clear()`, and why an answer from before a change is not stored.

```bash
npm run build && npm run examples -- 03
```

- `invalidate(tags)` drops every entry whose answer carried one of the tags and returns how many it dropped.
- `ez-all` empties the whole store, also entries whose answer did not carry `ez-all`.
- Every `invalidate()` (even one that drops nothing) calls each listener with the tags and the count. A listener that
  throws is reported to `onError` (default `console.error`); the others still run.
- A request that was on its way while `invalidate()` ran is returned to its caller but not stored: it may show content
  from before the change.
- `clear()` empties the store without calling listeners.
