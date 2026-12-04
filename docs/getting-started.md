# Getting started

**What this is.** A step-by-step path from an Ember app to pages that read Exponential content, stay cached, and
refresh when editors publish. **When to use it.** Your first hour with the package.

Quick example, the three pieces of an app:

```js
// app/services/exponential.js
import Service from '@ember/service';
import { createClient } from '@exponentialcms/client';
import { createExponentialStore } from '@exponentialcms/ember';

export default class ExponentialService extends Service {
  client = createClient({ url: 'https://www.example.com', siteaccess: 'site' });
  store = createExponentialStore(this.client);
}
```

## Before you start

| You need | Why |
|---|---|
| Ember 4.5 or later (Octane; 5.x and 6.x work) | plain functions as template helpers need 4.5 |
| an Exponential 6 site with the GraphQL API on | the client talks to `/api/graphql` |
| CORS on the site for your app's origin, with the cache-tag header exposed | the store reads `X-Exponential-Cache-Tags` in the browser |

The site-side checklist is in [exponential-background.md](exponential-background.md#cors-for-browsers-on-another-host).

## Step 1: install

```bash
npm install @exponentialcms/client @exponentialcms/richtext @exponentialcms/ember
```

`@exponentialcms/client` and `@exponentialcms/richtext` are peer dependencies: your app owns their versions.

## Step 2: a service

The package imports nothing of Ember. Your app wraps it in a service, so routes and components share one client and
one store:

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

Put `exponentialUrl` in `config/environment.js`. The client is anonymous: it reads what the site's role *Anonymous*
may read. Never put an API key here; see [authentication.md](authentication.md).

## Step 3: a route

```js
// app/routes/article.js
import Route from '@ember/routing/route';
import { service } from '@ember/service';

const ARTICLE = `query Article($id: Int) {
  node(id: $id) {
    name
    ... on ng_article { body { xml } image { alt variations(aliases: ["i480", "i1200"]) { alias url width height } } }
  }
}`;

export default class ArticleRoute extends Route {
  @service exponential;
  model(params) {
    return this.exponential.store.load(ARTICLE, { id: Number(params.id) });
  }
}
```

The first visit asks the site; visiting again (back, forward, a link) answers from the store at once. Two components
that load the same thing at the same time share one request.

## Step 4: a component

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
    {{#let (expImageAttributes @node.image "i1200" srcSetAliases=(array "i480" "i1200") sizes="100vw") as |img|}}
      {{#if img}}<img src={{img.src}} alt={{img.alt}} width={{img.width}} height={{img.height}} srcset={{img.srcset}} sizes={{img.sizes}}>{{/if}}
    {{/let}}
    {{this.body}}
  </template>
}
```

`expRichText()` escapes everything, so `htmlSafe()` on it is safe. With classic `.hbs` templates, see
[templates-and-helpers.md](templates-and-helpers.md#classic-hbs-templates).

## Step 5: refresh when content changes

Either a subscription (no server of your own needed) or your own invalidation:

```js
// app/services/exponential.js
import Service, { service } from '@ember/service';
import { createClient, bearerToken } from '@exponentialcms/client';
import { createExponentialStore, subscribeToChanges } from '@exponentialcms/ember';

export default class ExponentialService extends Service {
  @service router;
  @service session; // your app's sign-in; subscriptions need a signed-in visitor
  client = createClient({ url: 'https://www.example.com', auth: bearerToken(() => this.session.token) });
  store = createExponentialStore(this.client);

  constructor() {
    super(...arguments);
    this.changes = subscribeToChanges(this.client, this.store);
    this.store.onInvalidate(() => this.router.refresh());
  }

  willDestroy() {
    super.willDestroy();
    this.changes.stop();
  }
}
```

`router.refresh()` (Ember 4.1+) runs the model hooks of the current route again; the dropped entries are loaded
fresh. Details and alternatives: [live-updates.md](live-updates.md).

## Where next

| You want to | Read |
|---|---|
| understand keys, sharing and bounds | [store.md](store.md) |
| render on the server | [rendering-ssr-ssg-edge.md](rendering-ssr-ssg-edge.md) |
| test routes and components | [testing.md](testing.md) |
| every option | [configuration.md](configuration.md) |
| runnable programs | [examples/](../examples/README.md) |
