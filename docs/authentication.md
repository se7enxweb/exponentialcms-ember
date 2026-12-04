# Authentication

**What this is.** Who an Ember app's requests run as, and how to sign a visitor in. **When to use it.** Before you
read anything the site's role *Anonymous* may not read, and before live updates.

Quick example, a visitor's OAuth token:

```ts
import { bearerToken, createClient } from '@exponentialcms/client';
import { createExponentialStore } from '@exponentialcms/ember';

declare const session: { token: string; refresh(): Promise<boolean> };
const visitor = createClient({ url: 'https://www.example.com', auth: bearerToken(() => session.token, () => session.refresh()) });
const visitorStore = createExponentialStore(visitor);
```

## The rule

An Ember app runs in the visitor's browser, and everything in its build is public. So:

| Credential | In an Ember app? |
|---|---|
| none (anonymous) | yes: the default; reads what the role *Anonymous* allows |
| the visitor's OAuth token (`bearerToken`) | yes: the visitor's own policies |
| a public read key (`apiKey` with a key made with `--public`) | yes, if you accept that it is public: read-only, own rate limit |
| a personal API key | **never**: anybody can copy it from the build |

This package does no authentication itself: the store and the subscription use whatever client you give them.

## Signing a visitor in

Obtaining the token (the site's OAuth flow, `ember-simple-auth` or your own session service) is your app's job. Give
the client a function, so it reads the current token before every request, and a refresh callback for a 401:

```js
// app/services/exponential.js
import Service, { service } from '@ember/service';
import { bearerToken, createClient } from '@exponentialcms/client';
import { createExponentialStore } from '@exponentialcms/ember';

export default class ExponentialService extends Service {
  @service session;
  client = createClient({
    url: 'https://www.example.com',
    auth: bearerToken(() => this.session.data.authenticated.access_token, () => this.session.refresh()),
  });
  store = createExponentialStore(this.client);
}
```

## Signing out, or switching users

The store keeps answers made for the user who asked. When the user changes, empty it, or answers made for one user
are shown to the next:

```ts
// on sign-in and sign-out
store.clear();
```

## Live updates

Subscriptions need a signed-in visitor unless the site enables `AnonymousSubscriptions`. Every event is checked
against the subscriber's policies on the server.
