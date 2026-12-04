# Examples

**What this is.** Runnable programs, one feature each, covering every export of `@exponentialcms/ember`. They run on
Node against the mock site in [`_mock/site.ts`](_mock/site.ts), with stand-ins for Ember in
[`_mock/ember.ts`](_mock/ember.ts), assert what they print, and run in CI. **When to use it.** Copy the one closest to
your need.

Quick example:

```bash
npm ci && npm run build && npm run examples
```

| # | Example | Shows |
|---|---|---|
| 01 | [quickstart-store](01-quickstart-store/) | `createExponentialStore`, `load` as a model hook |
| 02 | [dedupe-force-peek](02-dedupe-force-peek/) | shared requests, `LoadOptions.force`, `peek`, `tagsOf`, `size`, errors not stored |
| 03 | [invalidation](03-invalidation/) | `invalidate`, `ez-all`, `onInvalidate`, `onError`, `clear`, answers from before a change |
| 04 | [bounds-ttl-request-options](04-bounds-ttl-request-options/) | `maxEntries`, `ttlMs`, `now`, `requestOptions` |
| 05 | [stable-key](05-stable-key/) | `stableKey` |
| 06 | [rich-text-helper](06-rich-text-helper/) | `expRichText` |
| 07 | [image-helpers](07-image-helpers/) | `expImageSrc`, `expImageAttributes` |
| 08 | [live-updates](08-live-updates/) | `subscribeToChanges`, `SubscribeToChangesOptions`, `changesDocument`, `stop`, `done` |
| 09 | [service-wiring](09-service-wiring/) | the README's service with `router.refresh()`; `QueryClient`, `SubscribeClient`, `ExponentialStore` |
| 10 | [fastboot-per-request](10-fastboot-per-request/) | a store per request under FastBoot |

Run one: `npm run examples -- 08`. Against a real site: drop `fetch: site.fetch` and set `url`; the assertions then
need your content.
