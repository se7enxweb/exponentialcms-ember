# Performance

**What this is.** What the store saves, what it costs, and the settings that matter. **When to use it.** Tuning an app,
or seeing rate limits.

Quick example, counting the requests the store actually sends:

```ts
import { createExponentialStore, type QueryClient } from '@exponentialcms/ember';

let requests = 0;
const counting: QueryClient = {
  execute: (document, variables, options) => {
    requests++;
    return client.execute(document, variables, options);
  },
};
const measured = createExponentialStore(counting);
await measured.load('{ siteaccess { name } }');
await measured.load('{ siteaccess { name } }');
console.log(requests); // 1
```

## What the store saves

| Without the store | With it |
|---|---|
| a request per route visit, also back and forward | one request per key until it is dropped |
| a request per component that needs the same data | one shared request |
| a full reload to see changes | live updates drop only what changed |

Anonymous visitors share the site's per-address rate limit only when they share an IP address; a browser app's
requests count against each visitor's own address (120 per minute by default). FastBoot servers share **one**
address for all visitors: cache, or give the FastBoot server a key with its own limit (server-side only).

## Costs

- Memory: one entry holds one answer's data and tags. 500 entries of typical pages is a few megabytes; lower
  `maxEntries` on memory-tight devices.
- `stableKey()` runs on every `load()`, `peek()` and `tagsOf()`: cheap for normal variables; avoid huge variable
  objects.
- `invalidate()` walks every entry once.
- Live updates hold one open connection per app instance (and one PHP process on the server).

## Settings

| Setting | Effect |
|---|---|
| `maxEntries` | memory vs. hits |
| `ttlMs` | freshness vs. requests, without live updates |
| one query per route | the server batches loading: one larger query beats many small ones |
| ask only for shown fields and image aliases | smaller answers, lower complexity |
