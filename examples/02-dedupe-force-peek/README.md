# 02: Shared requests, reloads and reading the store

**Shows:** concurrent `load()` calls sharing one request, `LoadOptions.force`, `peek()`, `tagsOf()`, `size`, and
that errors are never stored.

```bash
npm run build && npm run examples -- 02
```

| Call | Request? | Stores? |
|---|---|---|
| `load(doc, vars)` with an entry | no | no |
| `load(doc, vars)` while the same load is on its way | no, joins it | when it answers |
| `load(doc, vars, { force: true })` | always | yes, the latest request wins |
| `peek(doc, vars)` / `tagsOf(doc, vars)` | never | no |
| a load that fails | yes | no: the next load asks again |
