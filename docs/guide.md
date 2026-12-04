# Guide: Exponential with Ember

**What this is.** The one-page tour of `@exponentialcms/ember`: service, routes, invalidation, live updates, rich
text, images, FastBoot. **When to use it.** For an overview; the deep dives are [store.md](store.md),
[live-updates.md](live-updates.md) and [templates-and-helpers.md](templates-and-helpers.md).

Quick example:

```ts
import { createExponentialStore } from '@exponentialcms/ember';

const tour = createExponentialStore(client, { maxEntries: 300 });
```

This package imports nothing of Ember. It gives plain functions and a store; your app wraps them in a service and uses
them in routes and templates. That keeps it independent of the Ember version and of the build (classic, Embroider,
Vite).

## Setup: a service

```js
// app/services/exponential.js
import Service from '@ember/service';
import { createClient } from '@exponentialcms/client';
import { createExponentialStore } from '@exponentialcms/ember';
import config from 'my-app/config/environment';

export default class ExponentialService extends Service {
  client = createClient({ url: config.exponentialUrl, siteaccess: 'site' });
  store = createExponentialStore(this.client, { maxEntries: 300 });
}
```

The client runs in the visitor's browser: it is anonymous (the default), or signs in as the visitor with
`bearerToken()`. Never configure an API key in an Ember app.

## Routes

```js
// app/routes/article.js
export default class ArticleRoute extends Route {
  @service exponential;
  model(params) {
    return this.exponential.store.load(ARTICLE, { id: Number(params.id) });
  }
}
```

- `load(document, variables)` answers from the store when it has the entry, joins a request that is on its way for the
  same document and variables, or sends a new one. The key ignores the order of the variables' keys.
- `{ force: true }` asks the server even when the store has the answer (a "reload" button). A forced request that
  started later always wins over an earlier answer.
- Errors are not stored: the next `load()` asks again, and Ember's error substates see the error of the client
  (`ExponentialError` with `kind`, `status`, `requestId`).
- `peek(document, variables)` reads the store without a request; `tagsOf()` gives the cache tags of an entry.
- `load()` and `peek()` return the stored data by reference, not a copy. Treat it as read-only; copy it
  (`structuredClone()`) before a route or component changes it, or every later reader sees the change.
- `maxEntries` bounds the store (least recently used go first); `ttlMs` makes entries go stale after a time, for sites
  without live invalidation.

Build documents with `@exponentialcms/query` when selections come from configuration; the store keys by the built
document and its variables.

## Invalidation

Every answer carries the cache tags of what it shows (`ez-all c87 l89 pl2 ...`). `store.invalidate(tags)` drops the
entries that carry one of them, and tells the listeners of `onInvalidate()`:

```js
this.store.onInvalidate(() => this.router.refresh()); // run the model hooks of the current route again
```

A request that was on its way while `invalidate()` ran may show the content from before the change: its answer is
returned to its caller but not stored, and a later `load()` sends a new request.

## Live updates without a webhook

An Ember app has no server route for webhooks. Instead, `subscribeToChanges()` follows the content events of the site
over Server-Sent Events and invalidates the store by their tags:

```js
// app/services/exponential.js
export default class ExponentialService extends Service {
  @service router;
  client = createClient({ url: config.exponentialUrl });
  store = createExponentialStore(this.client);

  constructor() {
    super(...arguments);
    this.changes = subscribeToChanges(this.client, this.store, {
      classes: ['ng_article', 'ng_frontpage'],   // optional filters, sent as variables
      onError: (error) => console.warn('live updates', error), // default: console.error
    });
    this.store.onInvalidate(() => this.router.refresh());
  }
  willDestroy() {
    super.willDestroy();
    this.changes.stop();
  }
}
```

- A cache clear on the site (event `clear`), or an event without ids, invalidates `ez-all`, which empties the whole
  store, also entries whose answers carried no `ez-all` tag. The listeners of `onInvalidate()` hear it too.
- A listener of `onInvalidate()` or an `onEvent` that throws is reported through `onError` (of the store or of
  `subscribeToChanges()`, by default `console.error`); the other listeners run and the next events still arrive.
- The client reconnects with `Last-Event-ID` when the server ends a stream, so no event the journal still has is lost.
- The server allows anonymous subscriptions only when `AnonymousSubscriptions` is on. Otherwise the client must sign
  in as the visitor; without that, `onError` reports the refusal and the store keeps working without live updates
  (use `ttlMs` then).

## Rich text

```js
import Component from '@glimmer/component';
import { service } from '@ember/service';
import { htmlSafe } from '@ember/template';
import { expRichText } from '@exponentialcms/ember';

export default class ArticleBody extends Component {
  @service router;
  get body() {
    return htmlSafe(expRichText(this.args.xml, { resolveLink: (l) => (l.nodeId ? this.router.urlFor('node', l.nodeId) : undefined) }));
  }
}
```

`expRichText()` is `toHtml()` of `@exponentialcms/richtext`: every text escaped, links with a safe scheme only, links
into the site through `resolveLink`. Ember escapes plain strings, which is why the output needs `htmlSafe()`; it is the
only place this package's output is marked safe, and it is safe because of the escaping above.

## Images

```hbs
<img src={{expImageSrc @node.image "i480"}} alt="">
{{#let (expImageAttributes @node.image "i1200" srcSetAliases=(array "i480" "i1200") sizes="100vw") as |img|}}
  {{#if img}}<img src={{img.src}} alt={{img.alt}} width={{img.width}} height={{img.height}} srcset={{img.srcset}} sizes={{img.sizes}}>{{/if}}
{{/let}}
```

Ask for the variations in the query: `image { alt variations(aliases: ["i480", "i1200"]) { alias url width height } }`.

## FastBoot

With FastBoot, create the store per request (a service is per request there) so no visitor sees another's answers,
and do not start `subscribeToChanges()` on the server (`if (!this.fastboot.isFastBoot)`).

## Troubleshooting

- A route shows old content after an edit: no invalidation reached the store. Start `subscribeToChanges()` or set
  `ttlMs`.
- The subscription stops at once with 401 or 403: anonymous subscriptions are off on the server.
- Two routes send the same query twice: the variables differ (a string id against a number id); convert them first.
