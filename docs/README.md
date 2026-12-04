# Documentation of @exponentialcms/ember

**What this is.** The map of every page about `@exponentialcms/ember`, the Ember integration for Exponential:
template helpers for rich text and images, a store for route `model()` hooks, and live invalidation over a
subscription. **When to use it.** Start here.

Quick example:

```ts
import { createClient } from '@exponentialcms/client';
import { createExponentialStore } from '@exponentialcms/ember';

const exponential = createExponentialStore(createClient({ url: 'https://www.example.com', siteaccess: 'site' }));
const data = await exponential.load('{ siteaccess { name } }');
```

## Start here

| You are | Read, in this order |
|---|---|
| **new to Exponential or to this package** | [getting-started.md](getting-started.md), [exponential-background.md](exponential-background.md), [examples 01, 06, 07](../examples/README.md), [glossary.md](glossary.md) |
| **an Ember developer** wiring it into an app | [getting-started.md](getting-started.md), [store.md](store.md), [templates-and-helpers.md](templates-and-helpers.md), [live-updates.md](live-updates.md), [rendering-ssr-ssg-edge.md](rendering-ssr-ssg-edge.md), [testing.md](testing.md) |
| **operations** (the CMS side, deploying) | [authentication.md](authentication.md), [security.md](security.md), [performance.md](performance.md), [troubleshooting.md](troubleshooting.md), [live-updates.md](live-updates.md#what-the-site-needs) |
| **a maintainer** of this package | [maintainers.md](maintainers.md), [api-reference.md](api-reference.md), [upgrading.md](upgrading.md), [testing.md](testing.md) |

## All pages

| Page | What it covers |
|---|---|
| [getting-started.md](getting-started.md) | a service, a route, a component, live updates: step by step |
| [installation.md](installation.md) | npm, pnpm, Yarn, Bun, Deno; Ember versions and builds |
| [configuration.md](configuration.md) | every option of every function, with type, default and example |
| [api-reference.md](api-reference.md) | every export, generated from the source's TSDoc |
| [guide.md](guide.md) | the one-page tour |
| [store.md](store.md) | deep dive: keys, sharing, forcing, invalidation, bounds, time to live |
| [live-updates.md](live-updates.md) | deep dive: subscriptions, refreshing routes, what the site needs |
| [templates-and-helpers.md](templates-and-helpers.md) | deep dive: rich text and image helpers in `.gjs`, `.gts` and classic `.hbs` |
| [authentication.md](authentication.md) | anonymous, visitor tokens, why never a key |
| [errors-and-retries.md](errors-and-retries.md) | what fails where, error substates, retries |
| [caching.md](caching.md) | the store as a cache, cache tags, CDNs |
| [rendering-ssr-ssg-edge.md](rendering-ssr-ssg-edge.md) | FastBoot, prerendering, the browser |
| [i18n.md](i18n.md) | languages and siteaccesses |
| [testing.md](testing.md) | the mock, test doubles, Ember tests |
| [security.md](security.md) | the model and your part |
| [performance.md](performance.md) | requests saved, memory, rate limits |
| [troubleshooting.md](troubleshooting.md), [faq.md](faq.md) | help |
| [exponential-background.md](exponential-background.md) | the server: end point, keys, content model, cache tags, events |
| [glossary.md](glossary.md), [upgrading.md](upgrading.md), [maintainers.md](maintainers.md) | terms, policy, development |

Every TypeScript block of these pages is compiled in CI against the built package; `client` and `store` stand for
your service's client and store (`scripts/doc-globals.d.ts`). JavaScript blocks are parsed; Glimmer (`gjs`, `gts`,
`hbs`) blocks are counted, not compiled.
