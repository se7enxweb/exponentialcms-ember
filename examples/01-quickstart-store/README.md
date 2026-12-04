# 01: Quick start with the store

**Shows:** `createExponentialStore(client)` and `store.load(document, variables)` as a route's `model()` hook.

```bash
npm run build && npm run examples -- 01
```

The first `load()` sends a request; a second `load()` of the same document and variables answers from the store with
the same object, without a request. In an app the store lives in a service (`app/services/exponential.js`) and the
route calls `this.exponential.store.load(...)`; see example 09 and [docs/store.md](../../docs/store.md).
