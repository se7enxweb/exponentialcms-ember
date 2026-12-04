# 04: Size bound, time to live and request options

**Shows:** the `ExponentialStoreOptions` `maxEntries`, `ttlMs`, `now` and `requestOptions`.

```bash
npm run build && npm run examples -- 04
```

| Option | Default | Effect |
|---|---|---|
| `maxEntries` | 500 | the least recently used entries go first (a `load` or `peek` hit counts as a use) |
| `ttlMs` | 0 | 0 keeps entries until a tag drops them; otherwise an older entry is stale and removed when read |
| `requestOptions` | none | passed to every `execute()` (headers, `method`, `operationName` ...); never a `signal` |
| `now` | `Date.now` | the clock, for tests |
