# 08: Live updates without a webhook

**Shows:** `subscribeToChanges(client, store, options)`, `SubscribeToChangesOptions` (`classes`, `subtreeId`,
`signal`, `onEvent`, `onError`), the returned `{ stop, done }`, and `changesDocument()`.

```bash
npm run build && npm run examples -- 08
```

Each content event of the site becomes cache tags (`tagsForEvent()`), and `store.invalidate(tags)` drops what they
name. A `clear` event, or an event without ids, invalidates `ez-all`: the store empties. Errors of `onEvent` or of the
store are reported to `onError` and the subscription goes on; a subscription that fails for good after the client's
retries is reported once. `stop()` (or the `signal`) ends it, and `done` settles without an error.

The server refuses anonymous subscriptions unless `AnonymousSubscriptions` is on. In a browser, sign in as the visitor;
see [docs/live-updates.md](../../docs/live-updates.md).
