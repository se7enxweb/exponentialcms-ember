# FastBoot, prerendering and the browser

**What this is.** How the package behaves when Ember renders in the browser, on a FastBoot server, or ahead of time
(prerendering). **When to use it.** Deploying an Ember app that reads Exponential.

Quick example, the service is the same everywhere:

```ts
import { createClient } from '@exponentialcms/client';
import { createExponentialStore } from '@exponentialcms/ember';

const perRequestStore = createExponentialStore(createClient({ url: 'https://www.example.com', siteaccess: 'site' }));
```

## In the browser

The default: the store lives as long as the tab. Needs CORS on the site for your origin, with the cache-tag header
exposed.

## FastBoot (server-side rendering)

- FastBoot creates services **per request**, so a store in a service field is per request: one visitor never gets
  another visitor's stored answers. Never keep a store in a module-level variable on the server.
- The client runs in Node (20+); no CORS is involved on the server.
- Do not start `subscribeToChanges()` under FastBoot: guard it with the `fastboot` service's `isFastBoot`. A
  per-request subscription would hold a connection open for nothing.

```js
// app/services/exponential.js
export default class ExponentialService extends Service {
  @service fastboot;
  client = createClient({ url: 'https://www.example.com' });
  store = createExponentialStore(this.client);

  constructor() {
    super(...arguments);
    if (!this.fastboot.isFastBoot) {
      this.changes = subscribeToChanges(this.client, this.store);
    }
  }
}
```

- FastBoot's shoebox can carry the store's answers to the browser. The store has no export or import, so put what the
  page needs into the shoebox yourself, and `load()` again in the browser (the request is cheap, or skip it with your
  own check).

## Prerendering (static output)

Prerender tools (such as Prember) run the app under FastBoot for each URL, so the rules above apply. Rebuild when
content changes: point a webhook at your build hook through a small receiver that verifies the signature
(`createWebhookReceiver()` of `@exponentialcms/client`).

## Edge runtimes

The package itself runs anywhere (no Node API, no Ember import). Ember apps are not rendered at the edge today; the
client's edge support is described in `@exponentialcms/edge`.
