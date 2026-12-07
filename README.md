# @exponentialcms/ember

[![CI](https://github.com/se7enxweb/exponentialcms-ember/actions/workflows/ci.yml/badge.svg)](https://github.com/se7enxweb/exponentialcms-ember/actions/workflows/ci.yml) [![Live integration](https://github.com/se7enxweb/exponentialcms-ember/actions/workflows/live.yml/badge.svg)](https://github.com/se7enxweb/exponentialcms-ember/actions/workflows/live.yml) [![License: MIT OR LGPL-2.1-or-later OR GPL-2.0-or-later](https://img.shields.io/badge/license-MIT%20OR%20LGPL--2.1--or--later%20OR%20GPL--2.0--or--later-blue)](LICENSING.md)

Ember (Octane, 4.5 and later, and 5) integration for the [Exponential CMS](https://github.com/se7enxweb/exponential):
plain-function template helpers for rich text and images, a store for route `model()` hooks that sends one request for
the same query and drops answers by their cache tags, and live invalidation over a subscription, without a webhook.
TypeScript, ESM and CommonJS, no runtime dependencies, and no import of Ember: it fits any build.

> New here? The [5-minute Hello World](https://github.com/se7enxweb/create-exponentialcms/blob/main/docs/getting-started.md) runs Exponential 6 in a container and puts a typed query on a page.

## Install

> Not on npm yet: the first release is being prepared. Until then install it from GitHub:
> `npm i github:se7enxweb/exponentialcms-ember` (and the same for `exponentialcms-client` and `exponentialcms-richtext`).

```sh
npm i @exponentialcms/ember @exponentialcms/client @exponentialcms/richtext
```

| Peer dependency | Version |
|---|---|
| `@exponentialcms/client` | `^1.0.0` |
| `@exponentialcms/richtext` | `^1.0.0` (renders the rich text of `expRichText()`) |
| Ember (in your app, not a peer) | 4.5 or later for plain-function helpers; the store works with any version |

No runtime dependencies of its own. Exponential 6.0.15 or later (main) with the GraphQL API switched on serves the
queries and the `links` of a rich text field; live updates need its subscriptions (Server-Sent Events) switched on.

## Quick start

```js
// app/services/exponential.js
import Service, { service } from '@ember/service';
import { createClient } from '@exponentialcms/client';
import { createExponentialStore, subscribeToChanges } from '@exponentialcms/ember';
import config from 'my-app/config/environment';

export default class ExponentialService extends Service {
  @service router;
  client = createClient({ url: config.exponentialUrl, siteaccess: 'site' });
  store = createExponentialStore(this.client);

  constructor() {
    super(...arguments);
    // optional: live updates over Server-Sent Events (see "Live updates")
    this.changes = subscribeToChanges(this.client, this.store);
    this.store.onInvalidate(() => this.router.refresh());
  }

  willDestroy() {
    super.willDestroy();
    this.changes.stop();
  }
}
```

```js
// app/routes/article.js
import Route from '@ember/routing/route';
import { service } from '@ember/service';

const ARTICLE = 'query ($id: Int) { node(id: $id) { name body { xml links { urlId nodeId objectId href anchor } } image { alt variations(aliases: ["i480", "i1200"]) { alias url width height } } } }';

export default class ArticleRoute extends Route {
  @service exponential;
  model(params) {
    return this.exponential.store.load(ARTICLE, { id: Number(params.id) });
  }
}
```

```gjs
// app/components/article-body.gjs
import Component from '@glimmer/component';
import { htmlSafe } from '@ember/template';
import { array } from '@ember/helper';
import { expRichText, expImageAttributes } from '@exponentialcms/ember';

export default class ArticleBody extends Component {
  get body() {
    const { xml, links } = this.args.node.body;
    return htmlSafe(expRichText(xml, { links, headingOffset: 1, resolveLink: (l) => (l.nodeId ? `/node/${l.nodeId}` : undefined) }));
  }
  <template>
    {{#let (expImageAttributes @node.image "i1200" srcSetAliases=(array "i480" "i1200") sizes="100vw") as |img|}}
      {{#if img}}
        <img src={{img.src}} alt={{img.alt}} width={{img.width}} height={{img.height}} srcset={{img.srcset}} sizes={{img.sizes}} loading="lazy" decoding="async">
      {{/if}}
    {{/let}}
    {{this.body}}
  </template>
}
```

The helpers are plain functions, so the same calls work in a test or a service:

```ts
import { expImageAttributes, expRichText } from '@exponentialcms/ember';

const html = expRichText('<section><paragraph>See <link node_id="60">our team</link>.</paragraph></section>', {
  links: [{ nodeId: 60, href: '/about/team' }],
});
// '<p>See <a href="/about/team">our team</a>.</p>'
const img = expImageAttributes({ alt: 'Harbour', variations: [{ alias: 'i480', url: '/i480.jpg', width: 480, height: 320 }] }, 'i480');
// { src: '/i480.jpg', alt: 'Harbour', width: 480, height: 320 }
```

### Rich text and images: how this compares to the components of the other packages

The React, Vue, Svelte, Astro and Angular packages ship a `RichText` and an `ExpImage` component. Ember gets the same
output from two plain-function helpers, so the package stays free of Ember imports and fits any build:

| Component elsewhere | Here | Notes |
|---|---|---|
| `RichText` / `ExpRichText` | `htmlSafe(expRichText(xml, options))` | the same tree, the same safe links (`links`, `resolveLink`, `safeHref`), `rel="noopener noreferrer"` on `_blank`, `headingOffset` within h1 to h6; text and attributes are escaped by `toHtml()` of `@exponentialcms/richtext`, so `htmlSafe()` on it is safe. Embeds and custom tags: `renderEmbed` / `renderCustom` return HTML you escape (`escapeHtml`) |
| `ExpImage` | `expImageAttributes(image, alias, { srcSetAliases, sizes, alt })` on an `<img>` | `src`, `alt`, `width`, `height`, `srcset`, `sizes`, safe addresses only; write `loading="lazy" decoding="async"` on the element as above |

### Features

- **Template helpers** as plain functions: `expRichText()` (escaped HTML, safe links), `expImageSrc()` and
  `expImageAttributes()` (safe `<img>` attributes with a srcset).
- **A store for `model()` hooks**: answers keyed by document and variables, one request for loads at once, forced
  reloads, a size bound and an optional time to live.
- **Invalidation by cache tags**: `invalidate(tags)` drops exactly the entries that show changed content; `ez-all`
  empties it; listeners refresh the route; answers from before a change are never stored.
- **Live updates without a webhook**: `subscribeToChanges()` follows the site's content events over Server-Sent
  Events.
- **No Ember import**: any Ember 4.5+ version and build; testable on Node.

## API reference

Every export with its signature and an example: [docs/api-reference.md](docs/api-reference.md), generated from the
TSDoc of the source (`npm run docs:api`). The main exports:

| Export | What it does |
|---|---|
| `expRichText(xmlOrDocument, options?)` | escaped HTML of a rich text with safe links (`links`, `resolveLink`); wrap it with `htmlSafe()` |
| `expImageSrc(image, alias)` | the safe address of an image alias, or undefined |
| `expImageAttributes(image, alias, options?)` | `src`, `alt`, `width`, `height`, `srcset`, `sizes` of an image alias, or null |
| `createExponentialStore(client, options?)` | `load(document, variables, { force })`, `peek`, `tagsOf`, `invalidate(tags)`, `clear`, `onInvalidate(listener)`, `size`; options `maxEntries` (500), `ttlMs` (0: until a tag drops it), `requestOptions`, `onError` (a listener that threw; default console.error); `ez-all` empties it |
| `subscribeToChanges(client, store, options?)` | follows the content events of the site and invalidates the store by their tags; `{ stop, done }`; options `classes`, `subtreeId`, `signal`, `onEvent`, `onError` (default console.error; a failing handler never stops the loop) |
| `changesDocument(options?)` | the subscription document it sends |
| `stableKey(value)` | JSON with sorted keys (and `toJSON()`, as for a Date): the store's key of the variables |

All helpers are plain functions, which Ember 4.5 and later calls as template helpers (named arguments arrive as the
last argument). With classic `.hbs` templates, re-export one as an app helper:
`// app/helpers/exp-image-src.js` `export { expImageSrc as default } from '@exponentialcms/ember';`.

## Configuration

Every option with type and default: [docs/configuration.md](docs/configuration.md). The client itself (URL,
siteaccess, keys, timeouts, retries) is configured in `@exponentialcms/client`.

| Option | Of | Type | Default | Description |
|---|---|---|---|---|
| `maxEntries` | `createExponentialStore` | `number` | `500` | entries kept at most; the least recently used go first |
| `ttlMs` | `createExponentialStore` | `number` | `0` | milliseconds an entry is fresh; `0`: until a tag drops it |
| `requestOptions` | `createExponentialStore` | `Omit<RequestOptions, 'signal'>` | `{}` | passed to every `execute()` |
| `onError` | `createExponentialStore` | `(error: unknown) => void` | `console.error` | a listener of `onInvalidate()` that threw |
| `force`, `signal` | `store.load` | `boolean`, `AbortSignal` | `false`, none | ask the server again; cancel the request |
| `classes`, `subtreeId` | `subscribeToChanges` | `string[]`, `number` | all | which content events to follow |
| `signal`, `onEvent`, `onError` | `subscribeToChanges` | | none, none, `console.error` | stop it; see each event; report failures |
| `links`, `resolveLink`, `headingOffset`, `renderEmbed`, `renderCustom` | `expRichText` | `RenderOptions` of `@exponentialcms/richtext` | none, none, `0` | link addresses, heading levels, embeds and custom tags |
| `srcSetAliases`, `sizes`, `alt` | `expImageAttributes` | `string[]`, `string`, `string` | none | the srcset aliases, `sizes` (with a srcset only), fallback alternative text |

## Errors

The package defines no error classes; it passes on those of the client and of the rich text parser. Details:
[docs/errors-and-retries.md](docs/errors-and-retries.md).

| Function | Failure | Result |
|---|---|---|
| `store.load()` | any error of `client.execute()` (`ExponentialError` subclasses of the client) | the promise rejects with it; nothing is stored; the next `load()` asks again |
| `store.load()` with a signal | the signal aborts | rejects with `ExponentialAbortError`; nothing is stored |
| `store.invalidate()` | a listener throws | reported to `onError`; the other listeners run |
| `subscribeToChanges()` | `onEvent` or the store throws; the subscription fails for good | reported to `onError`; the loop goes on, or `done` resolves |
| `expRichText()` | malformed XML | the parser's error is thrown (`XmlParseError` of `@exponentialcms/richtext`) |
| `expImageSrc()`, `expImageAttributes()` | missing alias, unsafe URL | `undefined` / `null`, never an error |

## Runtime compatibility

| Runtime | Supported | Tested in CI |
|---|---|---|
| Node.js 20, 22, 24 | yes | yes (every push; tests use stand-ins for Ember) |
| Ember 4.5+, 5.x, 6.x (helpers); any version (store) | yes | not tested in CI (no Ember import: plain functions and objects) |
| FastBoot, Embroider, Vite, classic builds | current | not tested in CI |
| Browsers | current | not tested in CI (no Node-only API) |
| TypeScript 5.x; ESM and CommonJS, typed | yes | yes |
| Exponential | 6.0.15 or later (main), GraphQL API on | the daily live smoke test |

## Security

- `expRichText()` escapes every text and attribute and keeps links with a safe scheme only, so `htmlSafe()` on its
  output is safe. HTML of your own `renderEmbed` or `renderCustom` is inserted as it is: escape what you put in it.
- The image helpers return nothing for a `javascript:` or `data:` address.
- The store keys entries by the document and the variables; values travel as GraphQL variables. An answer whose
  request was on its way while the content changed is returned but never stored.
- `load()` and `peek()` return the stored data itself, not a copy: never change it in place, or every later reader
  sees the change. Copy it first (`structuredClone()`) when a route needs to edit it.
- With FastBoot, make the store per request (FastBoot creates services per request): one store for all visitors
  could hand one visitor's answers to another.
- The app runs in the browser: the client is anonymous or signs in as the visitor. Never put an API key into an Ember
  app; a build makes it public.

More in [docs/guide.md](docs/guide.md).

## Related packages

- [@exponentialcms/client](https://github.com/se7enxweb/exponentialcms-client): the GraphQL client, subscriptions, image attributes
- [@exponentialcms/richtext](https://github.com/se7enxweb/exponentialcms-richtext): the rich text parser and the HTML renderer behind `expRichText()`
- [@exponentialcms/query](https://github.com/se7enxweb/exponentialcms-query): a typed query builder for `store.load()`
- [@exponentialcms/react](https://github.com/se7enxweb/exponentialcms-react), [@exponentialcms/vue](https://github.com/se7enxweb/exponentialcms-vue): the same rich text and images as components

## Documentation

Start at **[docs/README.md](docs/README.md)** (reading paths for beginners, Ember developers, operations and
maintainers). Highlights: [getting started](docs/getting-started.md), [configuration](docs/configuration.md),
[API reference](docs/api-reference.md), [the store](docs/store.md), [live updates](docs/live-updates.md),
[templates and helpers](docs/templates-and-helpers.md), [FastBoot](docs/rendering-ssr-ssg-edge.md),
[security](docs/security.md), [troubleshooting](docs/troubleshooting.md), and [10 runnable examples](examples/README.md).

Exponential itself: [doc.exponential.earth](https://doc.exponential.earth/) and
[github.com/se7enxweb/exponential](https://github.com/se7enxweb/exponential).

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).

### Development

```bash
npm ci
npm run lint && npm run typecheck && npm test && npm run build && npm run check:cjs && npm run docs:check && npm run examples
```

## License

Available under the MIT License, the GNU Lesser General Public License v2.1 or later, or the GNU General Public
License v2.0 or later, at your choice: `MIT OR LGPL-2.1-or-later OR GPL-2.0-or-later`.

Copyright (c) 2026 7x (se7enx.com); Copyright (C) Exponential Foundation and 7x. See [LICENSING.md](LICENSING.md)
and the license texts [LICENSE-MIT](LICENSE-MIT), [LICENSE-LGPL-2.1-or-later](LICENSE-LGPL-2.1-or-later) and
[LICENSE-GPL-2.0-or-later](LICENSE-GPL-2.0-or-later).
