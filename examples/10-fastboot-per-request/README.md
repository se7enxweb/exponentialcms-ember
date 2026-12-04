# 10: FastBoot: one store per request

**Shows:** why the store must belong to a per-request service under FastBoot: each visitor's answers stay theirs.

```bash
npm run build && npm run examples -- 10
```

FastBoot creates services per request, so a store created in a service field is per request too. Never keep a store
in a module variable on the server: it would hand one visitor's stored answers to the next. See
[docs/rendering-ssr-ssg-edge.md](../../docs/rendering-ssr-ssg-edge.md).
