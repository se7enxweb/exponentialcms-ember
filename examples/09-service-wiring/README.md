# 09: Wiring it into an Ember service

**Shows:** the service of the README's quick start (client, store, live updates, `router.refresh()` on invalidation,
`stop()` in `willDestroy()`), run on Node with stand-ins for Ember's `Service` and router; and the structural types
`QueryClient`, `SubscribeClient` and `ExponentialStore`.

```bash
npm run build && npm run examples -- 09
```

In an app the service uses `@service router;` and is created by Ember; see
[docs/getting-started.md](../../docs/getting-started.md).
