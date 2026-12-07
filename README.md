# @exponentialcms/ember

[![CI](https://github.com/se7enxweb/exponentialcms-ember/actions/workflows/ci.yml/badge.svg)](https://github.com/se7enxweb/exponentialcms-ember/actions/workflows/ci.yml) [![Live integration](https://github.com/se7enxweb/exponentialcms-ember/actions/workflows/live.yml/badge.svg)](https://github.com/se7enxweb/exponentialcms-ember/actions/workflows/live.yml) [![License: MIT OR LGPL-2.1-or-later OR GPL-2.0-or-later](https://img.shields.io/badge/license-MIT%20OR%20LGPL--2.1--or--later%20OR%20GPL--2.0--or--later-blue)](LICENSING.md) ![npm: not published yet](https://img.shields.io/badge/npm-not%20published%20yet-lightgrey)

Ember (Octane, 4.5 and later, and 5) integration for the [Exponential CMS](https://github.com/se7enxweb/exponential):
plain-function template helpers for rich text and images, a store for route `model()` hooks that sends one request for
the same query and drops answers by their cache tags, and live invalidation over a subscription, without a webhook.
TypeScript, ESM and CommonJS, no runtime dependencies, and no import of Ember: it fits any build.

> Status: 1.0.0, not published yet. Peers: `@exponentialcms/client`, `@exponentialcms/richtext` (Ember 4.5+ in your app).

> New here? The [5-minute Hello World](https://github.com/se7enxweb/create-exponentialcms/blob/main/docs/getting-started.md) runs Exponential 6 in a container and puts a typed query on a page.

```sh
npm install @exponentialcms/client @exponentialcms/richtext @exponentialcms/ember
```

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

const ARTICLE = 'query ($id: Int) { node(id: $id) { name body { xml } image { alt variations(aliases: ["i480", "i1200"]) { alias url width height } } } }';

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
import { expRichText, expImageAttributes } from '@exponentialcms/ember';

export default class ArticleBody extends Component {
  get body() {
    return htmlSafe(expRichText(this.args.node.body.xml, { resolveLink: (l) => (l.nodeId ? `/node/${l.nodeId}` : undefined) }));
  }
  <template>
    {{#let (expImageAttributes @node.image "i1200") as |img|}}
      {{#if img}}<img src={{img.src}} alt={{img.alt}} width={{img.width}} height={{img.height}}>{{/if}}
    {{/let}}
    {{this.body}}
  </template>
}
```

## Features

- **Template helpers** as plain functions: `expRichText()` (escaped HTML, safe links), `expImageSrc()` and
  `expImageAttributes()` (safe `<img>` attributes with a srcset).
- **A store for `model()` hooks**: answers keyed by document and variables, one request for loads at once, forced
  reloads, a size bound and an optional time to live.
- **Invalidation by cache tags**: `invalidate(tags)` drops exactly the entries that show changed content; `ez-all`
  empties it; listeners refresh the route; answers from before a change are never stored.
- **Live updates without a webhook**: `subscribeToChanges()` follows the site's content events over Server-Sent
  Events.
- **No Ember import**: any Ember 4.5+ version and build; testable on Node.

## Compatibility

| | Supported | Tested in CI |
|---|---|---|
| Node.js | 20, 22, 24 | yes |
| Ember | 4.5+ (plain-function helpers), 5.x, 6.x; the store on any version | no (stand-ins) |
| FastBoot, Embroider, Vite, classic builds | current | no |
| TypeScript | 5.x | yes |
| ESM and CommonJS | both typed | yes |
| Exponential | 6.0 and later | via the live smoke test |

## Documentation

Start at **[docs/README.md](docs/README.md)** (reading paths for beginners, Ember developers, operations and
maintainers). Highlights: [getting started](docs/getting-started.md), [configuration](docs/configuration.md),
[API reference](docs/api-reference.md), [the store](docs/store.md), [live updates](docs/live-updates.md),
[templates and helpers](docs/templates-and-helpers.md), [FastBoot](docs/rendering-ssr-ssg-edge.md),
[security](docs/security.md), [troubleshooting](docs/troubleshooting.md), and [10 runnable examples](examples/README.md).

## Development

```bash
npm ci
npm run lint && npm run typecheck && npm test && npm run build && npm run check:cjs && npm run docs:check && npm run examples
```

## API

| Export | What it does |
|---|---|
| `expRichText(xmlOrDocument, options?)` | escaped HTML of a rich text with safe links; wrap it with `htmlSafe()` |
| `expImageSrc(image, alias)` | the safe address of an image alias, or undefined |
| `expImageAttributes(image, alias, options?)` | `src`, `alt`, `width`, `height`, `srcset`, `sizes` of an image alias, or null |
| `createExponentialStore(client, options?)` | `load(document, variables, { force })`, `peek`, `tagsOf`, `invalidate(tags)`, `clear`, `onInvalidate(listener)`, `size`; options `maxEntries` (500), `ttlMs` (0: until a tag drops it), `requestOptions`, `onError` (a listener that threw; default console.error); `ez-all` empties it |
| `subscribeToChanges(client, store, options?)` | follows the content events of the site and invalidates the store by their tags; `{ stop, done }`; options `classes`, `subtreeId`, `signal`, `onEvent`, `onError` (default console.error; a failing handler never stops the loop) |
| `changesDocument(options?)` | the subscription document it sends |
| `stableKey(value)` | JSON with sorted keys (and `toJSON()`, as for a Date): the store's key of the variables |

All helpers are plain functions, which Ember 4.5 and later calls as template helpers (named arguments arrive as the
last argument). With classic `.hbs` templates, re-export one as an app helper:
`// app/helpers/exp-image-src.js` `export { expImageSrc as default } from '@exponentialcms/ember';`.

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

## License

Available under the MIT License, the GNU Lesser General Public License v2.1 or later, or the GNU General Public
License v2.0 or later, at your choice: `MIT OR LGPL-2.1-or-later OR GPL-2.0-or-later`.

Copyright (c) 2026 7x (se7enx.com); Copyright (C) Exponential Foundation and 7x. See [LICENSING.md](LICENSING.md)
and the license texts [LICENSE-MIT](LICENSE-MIT), [LICENSE-LGPL-2.1-or-later](LICENSE-LGPL-2.1-or-later) and
[LICENSE-GPL-2.0-or-later](LICENSE-GPL-2.0-or-later).
