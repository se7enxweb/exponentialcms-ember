# FAQ

**What this is.** Short answers. **When to use it.** Before opening an issue.

Quick example: *Can I use the store outside Ember?* Yes, it imports nothing of Ember:

```ts
import { createExponentialStore } from '@exponentialcms/ember';
const plain = createExponentialStore(client);
```

**Does it replace Ember Data?** No. It caches GraphQL answers by query; it has no models, relationships or records.
Use it from `model()` hooks next to Ember Data, or alone.

**Why does it import nothing of Ember?** So it works with every Ember version and build (classic, Embroider, Vite) and
can be tested on Node.

**Does it cancel requests when leaving a route?** When you pass a `signal` to `load()` and abort it in the route's `deactivate()`; see [store.md](store.md#cancelling-a-load).

**Is stored data reactive?** No; it is plain data. Refresh the route (`router.refresh()`) after an invalidation.

**Can I use it with TypeScript?** Yes; `load()` takes typed documents (`gql<Data, Variables>`).

**Which Ember versions?** 4.5 and later for plain-function helpers; the store works on any version.

**Does it work with FastBoot?** Yes, with a store per request (a service field). Do not start live updates there.

**Where are the server's docs?** [exponential-background.md](exponential-background.md) has the essentials.

**License?** MIT, GNU LGPL v2.1 or later, or GNU GPL v2.0 or later, at your choice (see [LICENSING.md](../LICENSING.md)).
