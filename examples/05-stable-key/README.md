# 05: stableKey

**Shows:** `stableKey(value)`, the key the store builds from the variables.

```bash
npm run build && npm run examples -- 05
```

It is JSON with object keys sorted, `undefined` properties left out, `undefined` in arrays as `null`, and values with
`toJSON()` (a `Date`) as what they send. Two variable objects get the same key exactly when they send the same
request. Use it for keys of your own caches.
